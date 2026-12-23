import crypto from 'node:crypto';
import {
  TravelPlanResponseSchema,
  buildDateList,
  calculateTripDays,
  type DayItinerary,
  type FlightOption,
  type HotelRecommendation,
  type PlanningProgressEvent,
  type TravelPlanResponse,
  type TravelRequest,
} from '../../src/shared/types.ts';
import { callGeminiJson } from '../geminiClient.ts';
import { runBudgetAgent } from './budgetAgent.ts';
import { resolveMapLocations } from '../services/geocodingService.ts';

interface RawAviationStackFlight {
  airline?: { name?: string };
  flight?: { iata?: string };
  departure?: { airport?: string; iata?: string; scheduled?: string };
  arrival?: { airport?: string; iata?: string; scheduled?: string };
  flight_status?: string;
}

async function tryAviationStack(request: TravelRequest): Promise<FlightOption[] | null> {
  const apiKey = process.env.AVIATIONSTACK_API_KEY?.trim();
  if (!apiKey) return null;

  const iataMap: Record<string, string> = {
    hyderabad: 'HYD',
    tirupati: 'TIR',
    goa: 'GOI',
    bengaluru: 'BLR',
    bangalore: 'BLR',
    mumbai: 'BOM',
    delhi: 'DEL',
    'new delhi': 'DEL',
    jaipur: 'JAI',
    manali: 'KUU',
    kerala: 'COK',
    kochi: 'COK',
    tokyo: 'HND',
    paris: 'CDG',
    singapore: 'SIN',
    chennai: 'MAA',
    kolkata: 'CCU',
    pune: 'PNQ',
    ahmedabad: 'AMD',
  };

  const depKey = request.origin.split(',')[0].trim().toLowerCase();
  const arrKey = request.destination.split(',')[0].trim().toLowerCase();
  const depIata = iataMap[depKey];
  const arrIata = iataMap[arrKey];
  if (!depIata || !arrIata) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `http://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(apiKey)}&dep_iata=${depIata}&arr_iata=${arrIata}&limit=4`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: RawAviationStackFlight[]; error?: unknown };
    if (json.error || !Array.isArray(json.data) || json.data.length === 0) return null;

    return json.data.slice(0, 4).map((f) => ({
      airline: f.airline?.name || 'Scheduled Carrier',
      flight_number: f.flight?.iata || 'Check schedule',
      departure_location: f.departure?.airport || `${request.origin} (${depIata})`,
      arrival_location: f.arrival?.airport || `${request.destination} (${arrIata})`,
      departure_time: f.departure?.scheduled
        ? new Date(f.departure.scheduled).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Check live schedule',
      arrival_time: f.arrival?.scheduled
        ? new Date(f.arrival.scheduled).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Check live schedule',
      duration: 'See airline',
      stops: 'Check schedule',
      estimated_price_inr: null,
      price_label: 'Check live fare on airline site',
      source: 'live_api' as const,
      source_note: `Live schedule from AviationStack (${f.flight_status || 'scheduled'})`,
      website_url: '',
    }));
  } catch (err) {
    console.warn('[coordinator] AviationStack lookup unavailable:', err instanceof Error ? err.message : err);
    return null;
  }
}

interface UnifiedAgentPayload {
  summary: string;
  flights: Array<{
    airline: string;
    flight_number?: string;
    departure_location: string;
    arrival_location: string;
    departure_time?: string;
    arrival_time?: string;
    duration?: string;
    stops?: string;
    estimated_price_inr?: number;
    price_label?: string;
    website_url?: string;
    source_note?: string;
  }>;
  hotels: Array<{
    name: string;
    location: string;
    category?: string;
    estimated_price_per_night_inr?: number;
    price_label?: string;
    rating?: number;
    rating_verified?: boolean;
    facilities?: string[];
    description?: string;
    website_url?: string;
    source_note?: string;
  }>;
  daily_itinerary: Array<{
    day: number;
    date: string;
    theme: string;
    slots: Array<{
      time_of_day: 'Morning' | 'Afternoon' | 'Evening';
      title: string;
      description: string;
      location?: string;
      duration?: string;
      estimated_cost_inr?: number;
    }>;
    recommended_places?: string[];
    food_recommendations?: string[];
    estimated_daily_cost_inr?: number;
  }>;
  travel_recommendations: Array<{
    title: string;
    category: string;
    detail: string;
  }>;
}

/**
 * Reliable, quota-efficient multi-agent travel workflow coordinator.
 * Combines live AviationStack flight data (when configured) with a single structured
 * Gemini multi-agent synthesis call (preventing free-tier rate-limit exhaustion across
 * 5 sequential requests), deterministic INR budget arithmetic, and real OpenStreetMap
 * Nominatim geocoding.
 */
export async function runTravelPlanningWorkflow(
  request: TravelRequest,
  onProgress?: (event: PlanningProgressEvent) => void
): Promise<TravelPlanResponse> {
  const tripId = `TRIP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const { nights, days } = calculateTripDays(request.departureDate, request.returnDate);
  const plannedDaysCount = Math.min(days, 10);
  const dates = buildDateList(request.departureDate, plannedDaysCount);
  const totalTravellers = request.adults + request.children;
  const warnings: string[] = [];
  const agentStatuses: TravelPlanResponse['agent_statuses'] = [];

  if (days > 10) {
    warnings.push(
      `Trip spans ${days} days; detailed scheduling covers the first 10 days. Use the trip chat to expand additional days.`
    );
  }

  const emit = (event: PlanningProgressEvent) => {
    if (onProgress) onProgress(event);
  };

  // Stage 1: Validate input
  emit({
    type: 'stage',
    stage: 'validating',
    stageStatus: 'done',
    message: `Validated ${days}-day trip from ${request.origin} to ${request.destination} for ${totalTravellers} traveller(s).`,
  });

  // Stage 2: Check AviationStack live API first when configured
  emit({
    type: 'stage',
    stage: 'flights',
    stageStatus: 'running',
    message: `Checking flight connections from ${request.origin} to ${request.destination}...`,
  });

  const liveFlights = await tryAviationStack(request);

  if (liveFlights && liveFlights.length > 0) {
    warnings.push(
      'Live schedule entries retrieved from AviationStack; confirm final ticket fares directly with the airline.'
    );
    emit({
      type: 'stage',
      stage: 'flights',
      stageStatus: 'done',
      message: `Retrieved ${liveFlights.length} live schedules from AviationStack.`,
    });
  } else {
    warnings.push(
      'Live AviationStack feed is not configured; flight options and hotel rates are clearly labeled estimates. Verify live availability and fares before booking.'
    );
  }

  // Stage 3 & 4: Run coordinated multi-agent synthesis in one structured Gemini request
  emit({
    type: 'stage',
    stage: 'hotels',
    stageStatus: 'running',
    message: `Finding accommodation options in ${request.destination}...`,
  });
  emit({
    type: 'stage',
    stage: 'itinerary',
    stageStatus: 'running',
    message: `Building ${plannedDaysCount}-day itinerary and researching travel options...`,
  });

  const { data: synthesis, sources } = await callGeminiJson<UnifiedAgentPayload>({
    label: 'TripMateMultiAgentCoordinator',
    useSearch: false,
    thinkingLevel: 'minimal',
    systemInstruction: `You are the TripMate AI Multi-Agent Coordinator orchestrating:
1. Flight Research Agent (real carriers/rail operators serving the route, typical timings, estimated INR fares — never claim live booking confirmation)
2. Hotel Research Agent (real well-known hotels matching the budget tier, neighborhood, typical facilities & estimated INR nightly rates — never invent live room availability)
3. Itinerary Planning Agent (geographically grouped day-by-day schedule with Morning, Afternoon, Evening slots, authentic local dishes, realistic durations, and INR group daily cost)
4. Travel Recommendation Agent (concise summary and 5 practical personalised tips).

Always return complete, realistic, well-structured JSON strictly matching the schema.`,
    prompt: `Generate a complete travel plan for:
- Origin: ${request.origin}
- Destination: ${request.destination}
- Departure: ${request.departureDate}
- Return: ${request.returnDate} (${nights} nights, planning ${plannedDaysCount} days: ${dates.join(', ')})
- Travellers: ${totalTravellers} (${request.adults} adults, ${request.children} children)
- Total Budget: ₹${request.budgetInr} INR
- Travel class: ${request.travelClass}
- Transport preference: ${request.transportPreference}
- Accommodation preference: ${request.preferences.accommodation}
- Food preference: ${request.preferences.food}
- Interests: ${request.preferences.interests.join(', ')}
- Pace: ${request.preferences.pace}
- Special notes: ${request.preferences.specialNotes || 'None'}

Requirements:
- Provide 3 realistic ${request.transportPreference === 'Flight' ? 'flight' : `${request.transportPreference} & flight comparison`} options in "flights".
- Provide 4 real hotel options in ${request.destination} in "hotels", respecting the ₹${request.budgetInr} budget.
- Provide exactly ${plannedDaysCount} days in "daily_itinerary", each with exactly 3 slots ("Morning", "Afternoon", "Evening"), real attractions, real local food picks, and realistic group daily costs in INR.
- Provide 5 practical recommendations in "travel_recommendations".`,
    schema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        flights: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              airline: { type: 'string' },
              flight_number: { type: 'string' },
              departure_location: { type: 'string' },
              arrival_location: { type: 'string' },
              departure_time: { type: 'string' },
              arrival_time: { type: 'string' },
              duration: { type: 'string' },
              stops: { type: 'string' },
              estimated_price_inr: { type: 'number' },
              price_label: { type: 'string' },
              website_url: { type: 'string' },
              source_note: { type: 'string' },
            },
            required: ['airline', 'departure_location', 'arrival_location'],
          },
        },
        hotels: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              location: { type: 'string' },
              category: { type: 'string' },
              estimated_price_per_night_inr: { type: 'number' },
              price_label: { type: 'string' },
              rating: { type: 'number' },
              rating_verified: { type: 'boolean' },
              facilities: { type: 'array', items: { type: 'string' } },
              description: { type: 'string' },
              website_url: { type: 'string' },
              source_note: { type: 'string' },
            },
            required: ['name', 'location'],
          },
        },
        daily_itinerary: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              day: { type: 'integer' },
              date: { type: 'string' },
              theme: { type: 'string' },
              slots: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    time_of_day: { type: 'string', enum: ['Morning', 'Afternoon', 'Evening'] },
                    title: { type: 'string' },
                    description: { type: 'string' },
                    location: { type: 'string' },
                    duration: { type: 'string' },
                    estimated_cost_inr: { type: 'number' },
                  },
                  required: ['time_of_day', 'title', 'description'],
                },
              },
              recommended_places: { type: 'array', items: { type: 'string' } },
              food_recommendations: { type: 'array', items: { type: 'string' } },
              estimated_daily_cost_inr: { type: 'number' },
            },
            required: ['day', 'date', 'theme', 'slots', 'estimated_daily_cost_inr'],
          },
        },
        travel_recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              category: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['title', 'category', 'detail'],
          },
        },
      },
      required: ['summary', 'flights', 'hotels', 'daily_itinerary', 'travel_recommendations'],
    },
  });

  // Normalize Flights
  const flights: FlightOption[] =
    liveFlights && liveFlights.length > 0
      ? liveFlights
      : (synthesis.flights ?? []).slice(0, 5).map((f) => ({
          airline: f.airline || 'Carrier',
          flight_number: f.flight_number || 'Multiple daily options',
          departure_location: f.departure_location || request.origin,
          arrival_location: f.arrival_location || request.destination,
          departure_time: f.departure_time || 'Check live schedule',
          arrival_time: f.arrival_time || 'Check live schedule',
          duration: f.duration || 'Varies',
          stops: f.stops || 'Varies',
          estimated_price_inr:
            typeof f.estimated_price_inr === 'number' && Number.isFinite(f.estimated_price_inr) && f.estimated_price_inr >= 0
              ? Math.round(f.estimated_price_inr)
              : null,
          price_label:
            f.price_label ||
            (typeof f.estimated_price_inr === 'number'
              ? `Est. ₹${Math.round(f.estimated_price_inr).toLocaleString('en-IN')} / person`
              : 'Check live fare'),
          source: 'estimated',
          source_note: f.source_note || 'Estimated typical fare — verify live schedule before booking.',
          website_url: f.website_url && /^https?:\/\//i.test(f.website_url) ? f.website_url : '',
        }));

  const flightStatus: TravelPlanResponse['flight_status'] =
    liveFlights && liveFlights.length > 0
      ? 'live_api'
      : flights.length > 0
      ? 'estimated'
      : 'unavailable';

  emit({
    type: 'stage',
    stage: 'flights',
    stageStatus: flightStatus === 'unavailable' ? 'partial' : 'done',
    message:
      flightStatus === 'live_api'
        ? `Using ${flights.length} live schedule entries.`
        : `Prepared ${flights.length} carrier options with estimated fares.`,
  });

  agentStatuses.push({
    agent: 'Flight Research Agent',
    status: flightStatus === 'live_api' ? 'completed' : flightStatus === 'unavailable' ? 'unavailable' : 'partial',
    note: `${flights.length} option(s) (${flightStatus}).`,
  });

  // Normalize Hotels
  const hotels: HotelRecommendation[] = (synthesis.hotels ?? []).slice(0, 5).map((h) => ({
    name: h.name,
    location: h.location || request.destination,
    category: h.category || request.preferences.accommodation,
    estimated_price_per_night_inr:
      typeof h.estimated_price_per_night_inr === 'number' &&
      Number.isFinite(h.estimated_price_per_night_inr) &&
      h.estimated_price_per_night_inr >= 0
        ? Math.round(h.estimated_price_per_night_inr)
        : null,
    price_label:
      h.price_label ||
      (typeof h.estimated_price_per_night_inr === 'number'
        ? `Est. ₹${Math.round(h.estimated_price_per_night_inr).toLocaleString('en-IN')} / night`
        : 'Check live rate'),
    rating:
      typeof h.rating === 'number' && h.rating >= 0 && h.rating <= 5
        ? Math.round(h.rating * 10) / 10
        : null,
    rating_verified: false,
    facilities: Array.isArray(h.facilities) ? h.facilities.slice(0, 8) : [],
    description: h.description || '',
    website_url: h.website_url && /^https?:\/\//i.test(h.website_url) ? h.website_url : '',
    source: 'estimated',
    source_note: h.source_note || 'Typical estimated rate — confirm availability directly.',
  }));

  const hotelStatus: TravelPlanResponse['hotel_status'] = hotels.length > 0 ? 'estimated' : 'unavailable';

  emit({
    type: 'stage',
    stage: 'hotels',
    stageStatus: hotelStatus === 'unavailable' ? 'partial' : 'done',
    message: `Curated ${hotels.length} hotel recommendations in ${request.destination}.`,
  });

  agentStatuses.push({
    agent: 'Hotel Research Agent',
    status: hotelStatus === 'unavailable' ? 'unavailable' : 'completed',
    note: `${hotels.length} accommodation option(s).`,
  });

  // Normalize Itinerary
  const itinerary: DayItinerary[] = (synthesis.daily_itinerary ?? []).map((d, idx) => {
    const slots = (d.slots ?? []).map((s) => ({
      time_of_day:
        s.time_of_day === 'Morning' || s.time_of_day === 'Afternoon' || s.time_of_day === 'Evening'
          ? s.time_of_day
          : 'Afternoon',
      title: s.title || 'Explore local area',
      description: s.description || '',
      location: s.location || request.destination,
      duration: s.duration || '2–3 hours',
      estimated_cost_inr:
        typeof s.estimated_cost_inr === 'number' && Number.isFinite(s.estimated_cost_inr) && s.estimated_cost_inr >= 0
          ? Math.round(s.estimated_cost_inr)
          : 0,
    }));
    const slotSum = slots.reduce((acc, s) => acc + s.estimated_cost_inr, 0);
    return {
      day: idx + 1,
      date: dates[idx] || d.date || request.departureDate,
      theme: d.theme || `Day ${idx + 1} in ${request.destination}`,
      slots: slots.length > 0 ? slots : [
        {
          time_of_day: 'Morning',
          title: `Explore ${request.destination}`,
          description: 'Walk through the central district and visit signature landmarks.',
          location: request.destination,
          duration: '3 hours',
          estimated_cost_inr: 500,
        },
      ],
      recommended_places: Array.isArray(d.recommended_places) ? d.recommended_places.slice(0, 6) : [],
      food_recommendations: Array.isArray(d.food_recommendations) ? d.food_recommendations.slice(0, 5) : [],
      estimated_daily_cost_inr:
        typeof d.estimated_daily_cost_inr === 'number' && Number.isFinite(d.estimated_daily_cost_inr) && d.estimated_daily_cost_inr >= 0
          ? Math.round(d.estimated_daily_cost_inr)
          : slotSum,
    };
  });

  if (itinerary.length === 0) {
    throw new Error('Planning returned an empty itinerary. Please retry.');
  }

  emit({
    type: 'stage',
    stage: 'itinerary',
    stageStatus: 'done',
    message: `Built ${itinerary.length}-day schedule with local dining and durations.`,
  });

  agentStatuses.push({
    agent: 'Itinerary Planning Agent',
    status: 'completed',
    note: `${itinerary.length} planned day(s).`,
  });

  // Stage 5: Deterministic Budget Estimation Agent
  emit({
    type: 'stage',
    stage: 'budget',
    stageStatus: 'running',
    message: 'Calculating exact INR budget breakdown and per-person totals...',
  });

  const budget = runBudgetAgent({ request, flights, hotels, itinerary });

  emit({
    type: 'stage',
    stage: 'budget',
    stageStatus: 'done',
    message: `Estimated total: ₹${budget.total.toLocaleString('en-IN')} (₹${budget.per_person.toLocaleString('en-IN')} per person).`,
  });

  agentStatuses.push({
    agent: 'Budget Estimation Agent',
    status: 'completed',
    note: `Total ₹${budget.total.toLocaleString('en-IN')}.`,
  });

  // Stage 6: Resolve real OpenStreetMap coordinates
  emit({
    type: 'stage',
    stage: 'recommendations',
    stageStatus: 'running',
    message: 'Finalising personalised recommendations and resolving real map pins...',
  });

  const attractionsForMap = itinerary.flatMap((d) =>
    d.recommended_places.slice(0, 2).map((name) => ({ name, day: d.day }))
  );

  const geoResult = await resolveMapLocations({
    origin: request.origin,
    destination: request.destination,
    hotels: hotels.map((h) => ({ name: h.name, location: h.location })),
    attractions: attractionsForMap,
  });

  warnings.push(...geoResult.warnings);

  const recommendations = (synthesis.travel_recommendations ?? []).slice(0, 6);
  agentStatuses.push({
    agent: 'Travel Recommendation Agent',
    status: 'completed',
    note: `${recommendations.length} recommendation(s).`,
  });

  emit({
    type: 'stage',
    stage: 'recommendations',
    stageStatus: 'done',
    message: `Finalised recommendations and ${geoResult.locations.length} verified map pins.`,
  });

  const uniqueWarnings = Array.from(new Set(warnings.filter(Boolean)));
  const hasPartialIssue = flightStatus === 'unavailable' || hotelStatus === 'unavailable';

  const validated = TravelPlanResponseSchema.parse({
    status: hasPartialIssue ? 'partial' : 'success',
    trip_id: tripId,
    destination: request.destination,
    origin: request.origin,
    travel_dates: {
      departure: request.departureDate,
      return: request.returnDate,
      nights,
      days,
    },
    travellers: totalTravellers,
    adults: request.adults,
    children: request.children,
    travel_class: request.travelClass,
    transport_preference: request.transportPreference,
    summary: synthesis.summary,
    flight_status: flightStatus,
    hotel_status: hotelStatus,
    flight_details: flights,
    hotel_recommendations: hotels,
    daily_itinerary: itinerary,
    budget_breakdown: budget,
    travel_recommendations: recommendations,
    warnings: uniqueWarnings,
    map_locations: geoResult.locations,
    agent_statuses: agentStatuses,
    sources: sources.map((s) => ({ ...s, section: 'Research' })),
    generated_at: new Date().toISOString(),
  });

  return validated;
}
