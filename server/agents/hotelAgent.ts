import type { HotelRecommendation, TravelRequest, SourceCitationSchema } from '../../src/shared/types.ts';
import { calculateTripDays } from '../../src/shared/types.ts';
import type { z } from 'zod';
import { callGeminiJson } from '../geminiClient.ts';

type SourceCitation = z.infer<typeof SourceCitationSchema>;

export interface HotelAgentResult {
  status: 'web_search' | 'estimated' | 'unavailable';
  hotels: HotelRecommendation[];
  note: string;
  warnings: string[];
  sources: SourceCitation[];
}

export async function runHotelAgent(request: TravelRequest): Promise<HotelAgentResult> {
  const { nights } = calculateTripDays(request.departureDate, request.returnDate);
  const totalTravellers = request.adults + request.children;
  const approxNightlyBudget = Math.max(800, Math.round((request.budgetInr * 0.36) / Math.max(1, nights)));

  try {
    const { data, sources } = await callGeminiJson<{
      hotels: Array<{
        name: string;
        location: string;
        category?: string;
        estimated_price_per_night_inr?: number | null;
        price_label?: string;
        rating?: number | null;
        rating_verified?: boolean;
        facilities?: string[];
        description?: string;
        website_url?: string;
        source_note?: string;
      }>;
      research_note?: string;
    }>({
      label: 'HotelResearchAgent',
      useSearch: true,
      thinkingLevel: 'low',
      systemInstruction:
        'You are a careful Hotel Research Agent for TripMate AI. Use Google Search to identify real, well-known hotels and stays matching the destination and traveller budget. NEVER fabricate live room availability or unverified booking confirmation. Clearly state when ratings or nightly prices are typical estimates. Return valid official URLs when available.',
      prompt: `Find real accommodation options in ${request.destination} for:
- Check-in: ${request.departureDate}
- Check-out: ${request.returnDate} (${nights} nights)
- Guests: ${totalTravellers} (${request.adults} adults, ${request.children} children)
- Accommodation preference: ${request.preferences.accommodation}
- Total trip budget: ₹${request.budgetInr} (target ~₹${approxNightlyBudget}/night or lower if budget is tight)
- Interests: ${request.preferences.interests.join(', ')}

Return JSON with this exact shape:
{
  "research_note": "brief note clarifying that room availability must be confirmed live",
  "hotels": [
    {
      "name": "Real hotel name",
      "location": "Neighborhood / area near landmark",
      "category": "e.g. Budget / Mid-Range / Boutique / Resort / Luxury",
      "estimated_price_per_night_inr": 2500,
      "price_label": "Est. ₹2,500 / night",
      "rating": 4.2,
      "rating_verified": true,
      "facilities": ["Free Wi-Fi", "Breakfast", "AC", "Parking"],
      "description": "1-2 sentence summary of why it fits this traveller",
      "website_url": "Official hotel website URL if found",
      "source_note": "Web-researched option — verify live availability & taxes"
    }
  ]
}
Provide 4 distinct real options across value-to-comfortable tiers suited to the user's budget.`,
      schema: {
        type: 'object',
        properties: {
          research_note: { type: 'string' },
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
        },
        required: ['hotels'],
      },
    });

    const hotels: HotelRecommendation[] = (data.hotels ?? []).slice(0, 5).map((h) => ({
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
      rating_verified: Boolean(h.rating_verified && typeof h.rating === 'number'),
      facilities: Array.isArray(h.facilities) ? h.facilities.slice(0, 8) : [],
      description: h.description || '',
      website_url: h.website_url && /^https?:\/\//i.test(h.website_url) ? h.website_url : '',
      source: 'web_search',
      source_note: h.source_note || 'Web-researched stay — confirm room availability directly before booking.',
    }));

    if (hotels.length === 0) {
      return {
        status: 'unavailable',
        hotels: [],
        note: 'No hotel options returned from web research.',
        warnings: ['Hotel details could not be verified. Check booking platforms directly for live availability.'],
        sources: sources.map((s) => ({ ...s, section: 'Hotels' })),
      };
    }

    return {
      status: 'web_search',
      hotels,
      note: data.research_note || `Researched ${hotels.length} accommodation options in ${request.destination}.`,
      warnings: ['Hotel prices and ratings are web-researched estimates; real-time room availability must be confirmed before booking.'],
      sources: sources.slice(0, 5).map((s) => ({ ...s, section: 'Hotels' })),
    };
  } catch (err) {
    console.error('[hotelAgent] Failed:', err instanceof Error ? err.message : err);
    return {
      status: 'unavailable',
      hotels: [],
      note: 'Hotel research failed.',
      warnings: ['Hotel research is currently unavailable. Please verify accommodation options directly; itinerary and budget estimates remain available.'],
      sources: [],
    };
  }
}
