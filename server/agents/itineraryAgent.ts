import type { DayItinerary, TravelRequest } from '../../src/shared/types.ts';
import { buildDateList, calculateTripDays } from '../../src/shared/types.ts';
import { callGeminiJson } from '../geminiClient.ts';

export interface ItineraryAgentResult {
  days: DayItinerary[];
  warnings: string[];
}

export async function runItineraryAgent(request: TravelRequest): Promise<ItineraryAgentResult> {
  const { days } = calculateTripDays(request.departureDate, request.returnDate);
  // Keep very long trips crisp and fast (max 10 detailed days, note if longer)
  const plannedDaysCount = Math.min(days, 10);
  const dates = buildDateList(request.departureDate, plannedDaysCount);
  const totalTravellers = request.adults + request.children;
  const warnings: string[] = [];

  if (days > 10) {
    warnings.push(
      `Trip spans ${days} days; detailed day-by-day scheduling is provided for the first 10 days. Use the trip chat to expand remaining days.`
    );
  }

  const { data } = await callGeminiJson<{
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
  }>({
    label: 'ItineraryPlanningAgent',
    useSearch: false,
    thinkingLevel: 'low',
    systemInstruction:
      'You are an expert Itinerary Planning Agent for TripMate AI. Build practical, geographically grouped, real-world day-by-day travel itineraries. Include authentic local dishes, realistic visit durations, logical travel times between sights, and realistic per-day activity + local food + local transit costs in INR for the entire group.',
    prompt: `Create a ${plannedDaysCount}-day itinerary for:
- Origin: ${request.origin}
- Destination: ${request.destination}
- Dates: ${dates.join(', ')}
- Travellers: ${totalTravellers} (${request.adults} adults, ${request.children} children)
- Budget target: ₹${request.budgetInr} total (so keep daily sightseeing & food realistic!)
- Travel pace: ${request.preferences.pace}
- Food preference: ${request.preferences.food}
- Interests: ${request.preferences.interests.join(', ')}
- Special notes: ${request.preferences.specialNotes || 'None'}

Make Day 1 reflect arrival from ${request.origin} and Day ${plannedDaysCount} reflect departure back to ${request.origin}.
Group nearby attractions each day to minimize transit time.
For every day, provide exactly 3 slots: Morning, Afternoon, Evening.
Include specific real restaurant names or iconic local food spots for food_recommendations.
Provide realistic total group estimated_daily_cost_inr (activities + meals + local transport for all ${totalTravellers} travellers combined, excluding flights and hotel).`,
    schema: {
      type: 'object',
      properties: {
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
      },
      required: ['daily_itinerary'],
    },
  });

  const normalizedDays: DayItinerary[] = (data.daily_itinerary ?? []).map((d, idx) => {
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
    const estCost =
      typeof d.estimated_daily_cost_inr === 'number' && Number.isFinite(d.estimated_daily_cost_inr) && d.estimated_daily_cost_inr >= 0
        ? Math.round(d.estimated_daily_cost_inr)
        : slotSum;

    return {
      day: idx + 1,
      date: dates[idx] || d.date || request.departureDate,
      theme: d.theme || `Day ${idx + 1} in ${request.destination}`,
      slots: slots.length > 0 ? slots : [
        {
          time_of_day: 'Morning',
          title: `Explore ${request.destination}`,
          description: 'Guided exploration of the central district and local landmarks.',
          location: request.destination,
          duration: '3 hours',
          estimated_cost_inr: 500,
        },
      ],
      recommended_places: Array.isArray(d.recommended_places) ? d.recommended_places.slice(0, 6) : [],
      food_recommendations: Array.isArray(d.food_recommendations) ? d.food_recommendations.slice(0, 5) : [],
      estimated_daily_cost_inr: estCost,
    };
  });

  if (normalizedDays.length === 0) {
    throw new Error('Itinerary agent returned zero planned days.');
  }

  return { days: normalizedDays, warnings };
}
