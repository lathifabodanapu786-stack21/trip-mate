import type {
  BudgetBreakdown,
  DayItinerary,
  FlightOption,
  HotelRecommendation,
  TravelRequest,
} from '../../src/shared/types.ts';
import { calculateTripDays } from '../../src/shared/types.ts';

function pickMedian(values: number[]): number | null {
  const clean = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 0 ? (clean[mid - 1] + clean[mid]) / 2 : clean[mid];
}

/**
 * Deterministic arithmetic Budget Estimation Agent.
 * Uses real values from Flight & Hotel agents when available, otherwise transparent
 * budget-weighted assumptions. All sums and per-person totals are exact integers.
 */
export function runBudgetAgent(params: {
  request: TravelRequest;
  flights: FlightOption[];
  hotels: HotelRecommendation[];
  itinerary: DayItinerary[];
}): BudgetBreakdown {
  const { request, flights, hotels, itinerary } = params;
  const { nights, days } = calculateTripDays(request.departureDate, request.returnDate);
  const travellers = request.adults + request.children;
  const roomsNeeded = Math.max(1, Math.ceil(request.adults / 2));
  const notes: string[] = [];

  // 1. Flight / Intercity Transport estimate (round trip for group)
  const flightPrices = flights
    .map((f) => f.estimated_price_inr)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const lowOrMedianFlight = flightPrices.length > 0 ? Math.min(...flightPrices) : null;

  let flightTotal = 0;
  if (lowOrMedianFlight !== null) {
    // If price looks very small (likely one-way domestic), multiply by 2 for round trip unless already > 45% of budget
    const isLikelyRoundTrip =
      flights.some((f) => /round/i.test(f.price_label)) || lowOrMedianFlight * travellers > request.budgetInr * 0.55;
    const perPersonTrip = isLikelyRoundTrip ? lowOrMedianFlight : lowOrMedianFlight * 2;
    flightTotal = Math.round(perPersonTrip * travellers);
    notes.push(
      `Intercity transit calculated from lowest web-researched ${isLikelyRoundTrip ? 'round-trip' : 'estimated round-trip'} fare (~₹${Math.round(perPersonTrip).toLocaleString('en-IN')}/person).`
    );
  } else {
    const share =
      request.transportPreference === 'Flight'
        ? 0.34
        : request.transportPreference === 'Train'
        ? 0.16
        : 0.18;
    flightTotal = Math.round(request.budgetInr * share);
    notes.push(
      `No live fare available; allocated ${Math.round(share * 100)}% of budget for ${request.transportPreference.toLowerCase()} travel.`
    );
  }

  // 2. Hotel estimate
  const hotelPrices = hotels
    .map((h) => h.estimated_price_per_night_inr)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const chosenNightly = pickMedian(hotelPrices) ?? null;

  let hotelTotal = 0;
  if (chosenNightly !== null) {
    // Prefer a budget-aligned option when the user's budget is tight
    const minHotel = Math.min(...hotelPrices);
    const maxHotelShare = request.budgetInr * 0.45;
    const nightlyRate =
      chosenNightly * nights * roomsNeeded > maxHotelShare ? minHotel : chosenNightly;
    hotelTotal = Math.round(nightlyRate * nights * roomsNeeded);
    notes.push(
      `Accommodation estimated at ₹${Math.round(nightlyRate).toLocaleString('en-IN')}/night × ${nights} nights × ${roomsNeeded} room(s).`
    );
  } else {
    hotelTotal = Math.round(request.budgetInr * 0.32);
    notes.push('No hotel rate available; allocated 32% of budget for accommodation.');
  }

  // 3. Food, Activities, Local Transport & Shopping
  const itineraryGroupSum = itinerary.reduce(
    (sum, d) => sum + (Number.isFinite(d.estimated_daily_cost_inr) ? d.estimated_daily_cost_inr : 0),
    0
  );

  // Split daily costs cleanly with transparent minimums for realistic Indian/global travel
  const foodBaseline = Math.round(days * travellers * 450);
  const activitiesBaseline = Math.round(
    itinerary.reduce(
      (sum, d) => sum + d.slots.reduce((s, slot) => s + (slot.estimated_cost_inr || 0), 0),
      0
    )
  );
  const wantsShopping = request.preferences.interests.some((i) => /shop/i.test(i));

  const foodTotal = Math.max(foodBaseline, Math.round(itineraryGroupSum * 0.45));
  const activitiesTotal = Math.max(
    Math.round(days * travellers * 180),
    activitiesBaseline > 0 ? Math.round(activitiesBaseline * 0.7) : Math.round(itineraryGroupSum * 0.3)
  );
  const transportTotal = Math.max(Math.round(days * 450), Math.round(itineraryGroupSum * 0.25));
  const shoppingTotal = wantsShopping
    ? Math.max(1500, Math.round(request.budgetInr * 0.1))
    : Math.round(request.budgetInr * 0.04);

  const subtotal =
    flightTotal + hotelTotal + foodTotal + transportTotal + activitiesTotal + shoppingTotal;
  const otherTotal = Math.max(500, Math.round(subtotal * 0.05));

  const total =
    flightTotal +
    hotelTotal +
    foodTotal +
    transportTotal +
    activitiesTotal +
    shoppingTotal +
    otherTotal;

  const perPerson = Math.round(total / Math.max(1, travellers));
  const varianceInr = Math.round(request.budgetInr - total);

  let status: BudgetBreakdown['status'] = 'within_budget';
  if (total > request.budgetInr * 1.05) {
    status = 'over_budget';
    notes.push(
      `Estimated total exceeds your ₹${Math.round(request.budgetInr).toLocaleString('en-IN')} budget by ₹${Math.abs(varianceInr).toLocaleString('en-IN')}. Consider train travel, fewer nights, or a value-tier hotel.`
    );
  } else if (total > request.budgetInr * 0.9) {
    status = 'tight';
    notes.push('Estimated cost is close to your target budget; book transit and stays early to lock lower rates.');
  } else {
    notes.push(
      `Estimated plan leaves roughly ₹${varianceInr.toLocaleString('en-IN')} buffer under your stated budget.`
    );
  }

  return {
    flight: flightTotal,
    hotel: hotelTotal,
    food: foodTotal,
    transport: transportTotal,
    activities: activitiesTotal,
    shopping: shoppingTotal,
    other: otherTotal,
    total,
    per_person: perPerson,
    user_budget: Math.round(request.budgetInr),
    variance_inr: varianceInr,
    status,
    notes,
  };
}
