import type {
  BudgetBreakdown,
  DayItinerary,
  FlightOption,
  HotelRecommendation,
  TravelRequest,
} from '../../src/shared/types.ts';
import { callGeminiJson } from '../geminiClient.ts';

export interface RecommendationAgentResult {
  summary: string;
  recommendations: Array<{
    title: string;
    category: string;
    detail: string;
  }>;
}

export async function runRecommendationAgent(params: {
  request: TravelRequest;
  flights: FlightOption[];
  hotels: HotelRecommendation[];
  itinerary: DayItinerary[];
  budget: BudgetBreakdown;
}): Promise<RecommendationAgentResult> {
  const { request, flights, hotels, itinerary, budget } = params;

  try {
    const { data } = await callGeminiJson<{
      summary: string;
      travel_recommendations: Array<{
        title: string;
        category: string;
        detail: string;
      }>;
    }>({
      label: 'TravelRecommendationAgent',
      useSearch: false,
      thinkingLevel: 'low',
      systemInstruction:
        'You are the Lead Travel Recommendation Agent for TripMate AI. Synthesize findings from flight, hotel, itinerary, and budget agents into a crisp executive trip summary and 5 concrete, actionable, personalised travel recommendations (covering packing/seasonality, transit strategy, hotel selection, food/culture, and budget optimization). No fluff or fake guarantees.',
      prompt: `Prepare final personalised recommendations for:
- Route: ${request.origin} to ${request.destination}
- Dates: ${request.departureDate} to ${request.returnDate}
- Travellers: ${request.adults} adults, ${request.children} children
- Preferences: ${request.preferences.interests.join(', ')} | Food: ${request.preferences.food} | Stay: ${request.preferences.accommodation}
- User budget: ₹${budget.user_budget} | Estimated total: ₹${budget.total} (${budget.status})
- Top flight/transit options: ${flights.slice(0, 3).map((f) => `${f.airline} (${f.price_label})`).join('; ') || 'Unavailable'}
- Top hotels: ${hotels.slice(0, 3).map((h) => `${h.name} (${h.price_label})`).join('; ') || 'Unavailable'}
- Planned days: ${itinerary.length} (${itinerary.map((d) => d.theme).join(' | ')})

Return JSON with:
- summary: 2-3 clear sentences introducing the trip plan and how it matches their preferences and budget.
- travel_recommendations: array of 5 objects with title, category (e.g. "Smart Transit", "Stay Tip", "Budget Saving", "Local Food", "Packing & Season"), and detail (1-2 concrete sentences).`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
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
        required: ['summary', 'travel_recommendations'],
      },
    });

    if (!data.summary || !Array.isArray(data.travel_recommendations) || data.travel_recommendations.length === 0) {
      throw new Error('Incomplete recommendation payload.');
    }

    return {
      summary: data.summary.trim(),
      recommendations: data.travel_recommendations.slice(0, 6),
    };
  } catch (err) {
    console.warn('[recommendationAgent] Using synthesized summary fallback from agent outputs:', err instanceof Error ? err.message : err);
    const totalTravellers = request.adults + request.children;
    const summary = `A ${itinerary.length}-day travel plan from ${request.origin} to ${request.destination} (${request.departureDate} to ${request.returnDate}) tailored for ${totalTravellers} traveller${totalTravellers > 1 ? 's' : ''} with focus on ${request.preferences.interests.slice(0, 3).join(', ')}. Estimated total cost is ₹${budget.total.toLocaleString('en-IN')} (₹${budget.per_person.toLocaleString('en-IN')} per person).`;

    const recs: RecommendationAgentResult['recommendations'] = [
      {
        title: 'Book Intercity Transit Early',
        category: 'Smart Transit',
        detail:
          flights.length > 0
            ? `Compare ${flights[0].airline} and alternative operators directly to secure lower fares for ${request.departureDate}.`
            : `Check airlines and rail operators early for ${request.origin} to ${request.destination} to avoid peak-date surges.`,
      },
      {
        title: 'Confirm Accommodation Details',
        category: 'Stay Tip',
        detail:
          hotels.length > 0
            ? `Shortlist ${hotels[0].name} near ${hotels[0].location} and verify cancellation policies, taxes, and breakfast inclusions.`
            : `Look for centrally located stays in ${request.destination} to cut daily cab and auto expenses.`,
      },
      {
        title: 'Budget Alignment Check',
        category: 'Budget Saving',
        detail:
          budget.status === 'over_budget'
            ? `This itinerary runs ₹${Math.abs(budget.variance_inr).toLocaleString('en-IN')} over your target budget. Switching to train travel or a value stay brings it back in range.`
            : `Estimated expenses leave room within your ₹${budget.user_budget.toLocaleString('en-IN')} budget; keep a small buffer for local entry tickets.`,
      },
      {
        title: 'Match Local Dining Windows',
        category: 'Local Food',
        detail: `Explore the ${request.preferences.food.toLowerCase()} recommendations highlighted in each day's plan, going slightly before peak meal hours for shorter queues.`,
      },
    ];

    return { summary, recommendations: recs };
  }
}
