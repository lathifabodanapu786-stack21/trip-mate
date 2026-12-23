import { z } from 'zod';

export const TravelPreferencesSchema = z.object({
  accommodation: z.string().min(1).max(80).default('Comfortable Mid-Range Hotel'),
  food: z.string().min(1).max(80).default('Local Cuisine & Vegetarian Options'),
  interests: z.array(z.string().max(60)).max(12).default(['Sightseeing', 'Food']),
  pace: z.enum(['Relaxed', 'Balanced', 'Packed']).default('Balanced'),
  specialNotes: z.string().max(500).optional().default(''),
});

export const TravelRequestSchema = z.object({
  origin: z.string().trim().min(2, 'Starting location is required').max(120),
  destination: z.string().trim().min(2, 'Destination is required').max(120),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  adults: z.number().int().min(1, 'At least 1 adult is required').max(20),
  children: z.number().int().min(0).max(20).default(0),
  budgetInr: z.number().finite().positive('Budget must be greater than zero').max(50000000),
  travelClass: z.enum(['Economy', 'Premium Economy', 'Business', 'First']).default('Economy'),
  transportPreference: z
    .enum(['Flight', 'Train', 'Bus', 'Road Trip', 'Flexible'])
    .default('Flight'),
  preferences: TravelPreferencesSchema,
}).refine(
  (data) => data.returnDate > data.departureDate,
  { message: 'Return date must be after departure date', path: ['returnDate'] }
);

export type TravelRequest = z.infer<typeof TravelRequestSchema>;

export const FlightOptionSchema = z.object({
  airline: z.string().min(1),
  flight_number: z.string().default('Schedule varies'),
  departure_location: z.string().min(1),
  arrival_location: z.string().min(1),
  departure_time: z.string().default('Check live schedule'),
  arrival_time: z.string().default('Check live schedule'),
  duration: z.string().default('Varies'),
  stops: z.string().default('Varies'),
  estimated_price_inr: z.number().nonnegative().nullable().default(null),
  price_label: z.string().default('Estimate unavailable'),
  source: z.enum(['live_api', 'web_search', 'estimated', 'unavailable']),
  source_note: z.string().default(''),
  website_url: z.string().default(''),
});

export type FlightOption = z.infer<typeof FlightOptionSchema>;

export const HotelRecommendationSchema = z.object({
  name: z.string().min(1),
  location: z.string().min(1),
  category: z.string().default('Hotel'),
  estimated_price_per_night_inr: z.number().nonnegative().nullable().default(null),
  price_label: z.string().default('Estimate unavailable'),
  rating: z.number().min(0).max(5).nullable().default(null),
  rating_verified: z.boolean().default(false),
  facilities: z.array(z.string()).max(10).default([]),
  description: z.string().default(''),
  website_url: z.string().default(''),
  source: z.enum(['web_search', 'estimated', 'unavailable']),
  source_note: z.string().default(''),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
});

export type HotelRecommendation = z.infer<typeof HotelRecommendationSchema>;

export const ItinerarySlotSchema = z.object({
  time_of_day: z.enum(['Morning', 'Afternoon', 'Evening']),
  title: z.string().min(1),
  description: z.string().min(1),
  location: z.string().default(''),
  duration: z.string().default('2–3 hours'),
  estimated_cost_inr: z.number().nonnegative().default(0),
});

export const DayItinerarySchema = z.object({
  day: z.number().int().positive(),
  date: z.string().min(1),
  theme: z.string().min(1),
  slots: z.array(ItinerarySlotSchema).min(1),
  recommended_places: z.array(z.string()).default([]),
  food_recommendations: z.array(z.string()).default([]),
  estimated_daily_cost_inr: z.number().nonnegative().default(0),
});

export type DayItinerary = z.infer<typeof DayItinerarySchema>;

export const BudgetBreakdownSchema = z.object({
  flight: z.number().nonnegative(),
  hotel: z.number().nonnegative(),
  food: z.number().nonnegative(),
  transport: z.number().nonnegative(),
  activities: z.number().nonnegative(),
  shopping: z.number().nonnegative().default(0),
  other: z.number().nonnegative(),
  total: z.number().nonnegative(),
  per_person: z.number().nonnegative(),
  user_budget: z.number().nonnegative(),
  variance_inr: z.number(),
  status: z.enum(['within_budget', 'tight', 'over_budget']),
  notes: z.array(z.string()).default([]),
});

export type BudgetBreakdown = z.infer<typeof BudgetBreakdownSchema>;

export const MapLocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['origin', 'destination', 'hotel', 'attraction']),
  latitude: z.number(),
  longitude: z.number(),
  subtitle: z.string().optional(),
  day: z.number().optional(),
});

export type MapLocation = z.infer<typeof MapLocationSchema>;

export const TravelRecommendationSchema = z.object({
  title: z.string(),
  category: z.string(),
  detail: z.string(),
});

export const AgentStatusSchema = z.object({
  agent: z.string(),
  status: z.enum(['completed', 'partial', 'unavailable']),
  note: z.string(),
});

export const SourceCitationSchema = z.object({
  title: z.string(),
  url: z.string(),
  section: z.string(),
});

export const TravelPlanResponseSchema = z.object({
  status: z.enum(['success', 'partial']),
  trip_id: z.string().min(1),
  destination: z.string().min(1),
  origin: z.string().min(1),
  travel_dates: z.object({
    departure: z.string(),
    return: z.string(),
    nights: z.number().int().nonnegative(),
    days: z.number().int().positive(),
  }),
  travellers: z.number().int().positive(),
  adults: z.number().int().positive(),
  children: z.number().int().nonnegative(),
  travel_class: z.string(),
  transport_preference: z.string(),
  summary: z.string().min(1),
  flight_status: z.enum(['live_api', 'web_search', 'estimated', 'unavailable']),
  hotel_status: z.enum(['web_search', 'estimated', 'unavailable']),
  flight_details: z.array(FlightOptionSchema),
  hotel_recommendations: z.array(HotelRecommendationSchema),
  daily_itinerary: z.array(DayItinerarySchema),
  budget_breakdown: BudgetBreakdownSchema,
  travel_recommendations: z.array(TravelRecommendationSchema),
  warnings: z.array(z.string()),
  map_locations: z.array(MapLocationSchema).default([]),
  agent_statuses: z.array(AgentStatusSchema).default([]),
  sources: z.array(SourceCitationSchema).default([]),
  generated_at: z.string(),
});

export type TravelPlanResponse = z.infer<typeof TravelPlanResponseSchema>;

export type PlanningStageId =
  | 'validating'
  | 'flights'
  | 'hotels'
  | 'itinerary'
  | 'budget'
  | 'recommendations'
  | 'geocoding'
  | 'complete';

export interface PlanningProgressEvent {
  type: 'stage' | 'complete' | 'error';
  stage?: PlanningStageId;
  stageStatus?: 'running' | 'done' | 'partial' | 'failed';
  message?: string;
  plan?: TravelPlanResponse;
  error?: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface SavedTripRecord {
  tripId: string;
  ownerId: string;
  title: string;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  travellers: number;
  budgetInr: number;
  status: 'success' | 'partial';
  request: TravelRequest;
  plan: TravelPlanResponse;
  createdAt: unknown;
  updatedAt: unknown;
}

export function calculateTripDays(departureDate: string, returnDate: string): { days: number; nights: number } {
  const start = new Date(`${departureDate}T00:00:00Z`);
  const end = new Date(`${returnDate}T00:00:00Z`);
  const diffMs = end.getTime() - start.getTime();
  const nights = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  return { nights, days: nights + 1 };
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function buildDateList(departureDate: string, days: number): string[] {
  const dates: string[] = [];
  const start = new Date(`${departureDate}T00:00:00Z`);
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}
