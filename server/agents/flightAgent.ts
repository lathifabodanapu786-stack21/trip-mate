import type { FlightOption, TravelRequest, SourceCitationSchema } from '../../src/shared/types.ts';
import type { z } from 'zod';
import { callGeminiJson } from '../geminiClient.ts';

type SourceCitation = z.infer<typeof SourceCitationSchema>;

export interface FlightAgentResult {
  status: 'live_api' | 'web_search' | 'estimated' | 'unavailable';
  flights: FlightOption[];
  note: string;
  warnings: string[];
  sources: SourceCitation[];
}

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

  try {
    // AviationStack free tier supports HTTP and active flight search by route only with IATA codes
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
      visakhapatnam: 'VTZ',
      vijayawada: 'VGA',
    };

    const depKey = request.origin.split(',')[0].trim().toLowerCase();
    const arrKey = request.destination.split(',')[0].trim().toLowerCase();
    const depIata = iataMap[depKey];
    const arrIata = iataMap[arrKey];
    if (!depIata || !arrIata) return null;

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
        ? new Date(f.departure.scheduled).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        : 'Check live schedule',
      arrival_time: f.arrival?.scheduled
        ? new Date(f.arrival.scheduled).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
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
    console.warn('[flightAgent] AviationStack lookup unavailable:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function runFlightAgent(request: TravelRequest): Promise<FlightAgentResult> {
  const warnings: string[] = [];
  const totalTravellers = request.adults + request.children;

  // 1. Try real AviationStack live API when configured
  const liveFlights = await tryAviationStack(request);
  if (liveFlights && liveFlights.length > 0) {
    return {
      status: 'live_api',
      flights: liveFlights,
      note: `Retrieved ${liveFlights.length} live schedule entries from AviationStack.`,
      warnings: ['Live ticket pricing is not included in AviationStack schedule feeds; confirm fares directly with the airline.'],
      sources: [],
    };
  }

  // 2. If user specifically prefers Train/Bus/Road Trip, still provide grounded travel mode context + flight comparison
  const transportNote =
    request.transportPreference === 'Flight'
      ? 'Research real flight options and airlines flying this route.'
      : `The traveller prefers ${request.transportPreference}. Research typical ${request.transportPreference} options AND common flight connections for comparison.`;

  try {
    const { data, sources } = await callGeminiJson<{
      flights: Array<{
        airline: string;
        flight_number?: string;
        departure_location: string;
        arrival_location: string;
        departure_time?: string;
        arrival_time?: string;
        duration?: string;
        stops?: string;
        estimated_price_inr?: number | null;
        price_label?: string;
        website_url?: string;
        source_note?: string;
      }>;
      availability_note?: string;
    }>({
      label: 'FlightResearchAgent',
      useSearch: true,
      thinkingLevel: 'low',
      systemInstruction:
        'You are a careful Flight Research Agent for TripMate AI. Research real airlines, train operators, or transport carriers serving the route using Google Search. Never invent confirmed live seat availability or fake booking codes. Provide realistic estimated round-trip or one-way fare ranges in INR based on typical published fares, clearly stating they are estimates. Always include official airline or operator URLs when found.',
      prompt: `Research travel & flight options for:
- Origin: ${request.origin}
- Destination: ${request.destination}
- Departure date: ${request.departureDate}
- Return date: ${request.returnDate}
- Travellers: ${totalTravellers} (${request.adults} adults, ${request.children} children)
- Travel class: ${request.travelClass}
- Transport preference: ${request.transportPreference}
- Total trip budget: ₹${request.budgetInr}

${transportNote}

Return JSON with this exact shape:
{
  "availability_note": "short honest note explaining whether data is web-researched estimates rather than live GDS booking inventory",
  "flights": [
    {
      "airline": "Carrier or operator name (e.g. IndiGo, Air India, Indian Railways Vande Bharat)",
      "flight_number": "Route / typical code or 'Multiple daily departures'",
      "departure_location": "Airport or station name with code",
      "arrival_location": "Airport or station name with code",
      "departure_time": "Typical departure window (e.g. 07:30 AM – 09:00 AM)",
      "arrival_time": "Typical arrival window",
      "duration": "e.g. 1h 15m",
      "stops": "e.g. Non-stop or 1 stop",
      "estimated_price_inr": 4500,
      "price_label": "Est. ₹4,500 / person (one-way) or round-trip note",
      "website_url": "Official airline/booking website URL",
      "source_note": "Web-researched typical fare & schedule — verify live before booking"
    }
  ]
}
Include 3 to 4 realistic options.`,
      schema: {
        type: 'object',
        properties: {
          availability_note: { type: 'string' },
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
        },
        required: ['flights'],
      },
    });

    const normalizedFlights: FlightOption[] = (data.flights ?? []).slice(0, 5).map((f) => ({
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
      source: 'web_search',
      source_note: f.source_note || 'Web-researched estimate — not a live seat confirmation.',
      website_url: f.website_url && /^https?:\/\//i.test(f.website_url) ? f.website_url : '',
    }));

    if (normalizedFlights.length === 0) {
      warnings.push('No flight options could be verified for this route. Check airline websites directly.');
      return {
        status: 'unavailable',
        flights: [],
        note: 'No flight options returned from web research.',
        warnings,
        sources: sources.map((s) => ({ ...s, section: 'Flights' })),
      };
    }

    if (!process.env.AVIATIONSTACK_API_KEY) {
      warnings.push(
        'Live AviationStack flight feed is not configured; flight entries reflect web-researched carriers and estimated fares. Verify exact timings and prices before booking.'
      );
    }

    return {
      status: 'web_search',
      flights: normalizedFlights,
      note: data.availability_note || `Found ${normalizedFlights.length} web-researched transport options.`,
      warnings,
      sources: sources.slice(0, 5).map((s) => ({ ...s, section: 'Flights' })),
    };
  } catch (err) {
    console.error('[flightAgent] Failed:', err instanceof Error ? err.message : err);
    return {
      status: 'unavailable',
      flights: [],
      note: 'Flight research service temporarily unavailable.',
      warnings: [
        'Flight research could not be completed at this time. The itinerary and budget estimate continue using standard route assumptions.',
      ],
      sources: [],
    };
  }
}
