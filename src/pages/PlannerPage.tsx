import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  TravelRequestSchema,
  calculateTripDays,
  formatInr,
  type PlanningProgressEvent,
  type PlanningStageId,
  type TravelPlanResponse,
  type TravelRequest,
} from '../shared/types';

interface PlannerPageProps {
  initialRequest: TravelRequest;
  onPlanReady: (request: TravelRequest, plan: TravelPlanResponse) => void;
}

const ACCOMMODATION_OPTIONS = [
  'Budget Hotel / Hostel',
  'Comfortable Mid-Range Hotel',
  'Boutique Heritage Stay',
  'Resort & Leisure',
  'Luxury 5-Star Hotel',
  'Serviced Apartment / Homestay',
];

const FOOD_OPTIONS = [
  'Local Cuisine & Vegetarian Options',
  'Pure Vegetarian',
  'Local Street Food & Classics',
  'Non-Vegetarian & Regional Specialties',
  'Family-Friendly & Mild',
  'Fine Dining & Cafés',
];

const INTEREST_OPTIONS = [
  'Tourist attractions',
  'Adventure activities',
  'Shopping',
  'Nature',
  'Historical places',
  'Family activities',
  'Relaxation',
  'Local food',
  'Photography',
];

const PROGRESS_STAGES: Array<{ id: PlanningStageId; label: string }> = [
  { id: 'validating', label: 'Understanding your travel request.' },
  { id: 'flights', label: 'Researching flight information.' },
  { id: 'hotels', label: 'Finding accommodation.' },
  { id: 'itinerary', label: 'Creating your itinerary.' },
  { id: 'budget', label: 'Calculating your budget.' },
  { id: 'recommendations', label: 'Preparing your travel recommendations.' },
];

type StageState = 'pending' | 'running' | 'done' | 'partial' | 'failed';

export function PlannerPage({ initialRequest, onPlanReady }: PlannerPageProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [form, setForm] = useState<TravelRequest>(initialRequest);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [stageStates, setStageStates] = useState<Record<PlanningStageId, StageState>>({
    validating: 'pending',
    flights: 'pending',
    hotels: 'pending',
    itinerary: 'pending',
    budget: 'pending',
    recommendations: 'pending',
    geocoding: 'pending',
    complete: 'pending',
  });
  const [stageMessages, setStageMessages] = useState<Record<string, string>>({});
  const [slowWarning, setSlowWarning] = useState(false);
  const inFlightRef = useRef(false);

  const totalTravellers = form.adults + form.children;
  const dateValid = Boolean(form.departureDate && form.returnDate && form.returnDate > form.departureDate);
  const tripMeta = dateValid ? calculateTripDays(form.departureDate, form.returnDate) : null;

  const updateField = <K extends keyof TravelRequest>(key: K, value: TravelRequest[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleInterest = (interest: string) => {
    setForm((prev) => {
      const exists = prev.preferences.interests.includes(interest);
      const nextInterests = exists
        ? prev.preferences.interests.filter((i) => i !== interest)
        : [...prev.preferences.interests, interest];
      return {
        ...prev,
        preferences: { ...prev.preferences, interests: nextInterests },
      };
    });
  };

  const validateStep = (targetStep: 1 | 2 | 3 | 4): boolean => {
    const nextErrors: Record<string, string> = {};

    if (targetStep === 1 || targetStep === 4) {
      if (!form.origin.trim() || form.origin.trim().length < 2) {
        nextErrors.origin = 'Please enter a valid starting location.';
      }
      if (!form.destination.trim() || form.destination.trim().length < 2) {
        nextErrors.destination = 'Please enter a valid destination.';
      }
      if (!form.departureDate) {
        nextErrors.departureDate = 'Departure date is required.';
      }
      if (!form.returnDate) {
        nextErrors.returnDate = 'Return date is required.';
      } else if (form.departureDate && form.returnDate <= form.departureDate) {
        nextErrors.returnDate = 'Return date must be after departure date.';
      }
    }

    if (targetStep === 2 || targetStep === 4) {
      if (!Number.isInteger(form.adults) || form.adults < 1) {
        nextErrors.adults = 'At least 1 adult is required.';
      }
      if (!Number.isInteger(form.children) || form.children < 0) {
        nextErrors.children = 'Children count cannot be negative.';
      }
      if (!Number.isFinite(form.budgetInr) || form.budgetInr <= 0) {
        nextErrors.budgetInr = 'Total budget must be greater than ₹0.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const handleGenerate = async () => {
    if (inFlightRef.current) return;
    if (!validateStep(4)) return;

    const parsed = TravelRequestSchema.safeParse(form);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const mapped: Record<string, string> = {};
      for (const [k, msgs] of Object.entries(flat)) {
        if (msgs && msgs[0]) mapped[k] = msgs[0];
      }
      setErrors(mapped);
      return;
    }

    inFlightRef.current = true;
    setIsPlanning(true);
    setPlanError(null);
    setSlowWarning(false);
    setStageMessages({});
    setStageStates({
      validating: 'running',
      flights: 'pending',
      hotels: 'pending',
      itinerary: 'pending',
      budget: 'pending',
      recommendations: 'pending',
      geocoding: 'pending',
      complete: 'pending',
    });

    const slowTimer = setTimeout(() => {
      setSlowWarning(true);
    }, 22000);

    try {
      const response = await fetch('/api/travel/plan/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        const errJson = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errJson?.error || `Planning request failed (HTTP ${response.status}).`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response is unavailable. Please retry.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let receivedPlan: TravelPlanResponse | null = null;

      const processChunk = (chunk: string) => {
        const line = chunk.trim();
        if (!line || line.startsWith(':') || !line.startsWith('data:')) return;
        const rawJson = line.slice(5).trim();
        if (!rawJson) return;

        const event = JSON.parse(rawJson) as PlanningProgressEvent;
        if (event.type === 'stage' && event.stage) {
          const st = event.stage;
          setStageStates((prev) => ({
            ...prev,
            [st]: event.stageStatus ?? 'done',
          }));
          if (event.message) {
            setStageMessages((prev) => ({ ...prev, [st]: event.message! }));
          }
        } else if (event.type === 'error') {
          throw new Error(event.error || 'Travel planning failed.');
        } else if (event.type === 'complete' && event.plan) {
          receivedPlan = event.plan;
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const chunk of parts) {
          processChunk(chunk);
        }
      }

      if (buffer.trim()) {
        for (const chunk of buffer.split('\n\n')) {
          processChunk(chunk);
        }
      }

      if (!receivedPlan || !(receivedPlan as TravelPlanResponse).daily_itinerary?.length) {
        throw new Error('Planning finished without returning a complete travel plan. Please retry.');
      }

      onPlanReady(parsed.data, receivedPlan as TravelPlanResponse);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate your travel plan.';
      setPlanError(msg);
      setIsPlanning(false);
    } finally {
      clearTimeout(slowTimer);
      inFlightRef.current = false;
    }
  };

  if (isPlanning) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl bg-white border border-[#E3EAF2] p-8 sm:p-10 shadow-sm space-y-8">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF4FF] text-[#13B8A6]">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#142B4A]">
              Planning your trip to {form.destination.split(',')[0]}
            </h1>
            <p className="text-sm text-[#718096]">
              Live updates from each TripMate AI planning stage — no simulated progress.
            </p>
          </div>

          <ol className="space-y-4">
            {PROGRESS_STAGES.map((s) => {
              const st = stageStates[s.id];
              const msg = stageMessages[s.id];
              return (
                <li
                  key={s.id}
                  className={`flex items-start gap-3.5 rounded-xl border p-4 transition-colors ${
                    st === 'running'
                      ? 'bg-[#EAF4FF]/60 border-[#13B8A6]/40'
                      : st === 'done'
                      ? 'bg-[#F5F7FA] border-[#E3EAF2]'
                      : st === 'partial'
                      ? 'bg-[#FF9F43]/5 border-[#FF9F43]/40'
                      : 'bg-white border-[#E3EAF2]/70 opacity-65'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {st === 'running' && (
                      <Loader2 className="h-5 w-5 text-[#13B8A6] animate-spin" aria-hidden="true" />
                    )}
                    {st === 'done' && (
                      <CheckCircle2 className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
                    )}
                    {st === 'partial' && (
                      <AlertCircle className="h-5 w-5 text-[#FF9F43]" aria-hidden="true" />
                    )}
                    {st === 'pending' && (
                      <div className="h-5 w-5 rounded-full border-2 border-[#E3EAF2]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#142B4A]">{s.label}</div>
                    {msg && <p className="mt-0.5 text-xs text-[#718096] leading-relaxed">{msg}</p>}
                  </div>
                </li>
              );
            })}
          </ol>

          {slowWarning && (
            <div className="rounded-xl bg-[#EAF4FF] border border-[#E3EAF2] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <p className="text-xs text-[#203E63] leading-relaxed">
                Live flight and hotel search is taking slightly longer than usual. Please keep this tab open a moment longer.
              </p>
              <button
                type="button"
                onClick={() => {
                  inFlightRef.current = false;
                  setIsPlanning(false);
                  setPlanError('Cancelled while waiting. Your entered details are preserved below.');
                }}
                className="text-xs font-semibold text-[#142B4A] hover:underline whitespace-nowrap cursor-pointer"
              >
                Cancel & edit
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#142B4A]">
          Plan Your Trip
        </h1>
        <p className="text-sm sm:text-base text-[#718096]">
          Complete four quick steps and TripMate AI will research flights, hotels, a day-by-day itinerary, and an INR budget.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Travel planning steps" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { num: 1, title: 'Route & Dates' },
          { num: 2, title: 'Travellers & Budget' },
          { num: 3, title: 'Preferences' },
          { num: 4, title: 'Review & Generate' },
        ].map((item) => {
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step || validateStep(step)) {
                  setStep(item.num as 1 | 2 | 3 | 4);
                }
              }}
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#142B4A] border-[#142B4A] text-white'
                  : completed
                  ? 'bg-[#EAF4FF] border-[#13B8A6]/40 text-[#142B4A]'
                  : 'bg-white border-[#E3EAF2] text-[#718096] hover:border-[#13B8A6]/50'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  active
                    ? 'bg-[#13B8A6] text-white'
                    : completed
                    ? 'bg-[#13B8A6] text-white'
                    : 'bg-[#F5F7FA] text-[#718096]'
                }`}
              >
                {completed ? <Check className="h-3.5 w-3.5" /> : item.num}
              </span>
              <span className="text-xs font-semibold truncate">{item.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Error banner preserving user inputs */}
      {planError && (
        <div
          role="alert"
          className="rounded-xl bg-[#FF9F43]/10 border border-[#FF9F43]/40 p-4 flex items-start gap-3"
        >
          <AlertCircle className="h-5 w-5 text-[#FF9F43] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#142B4A]">Could not generate travel plan</p>
            <p className="text-xs text-[#202B3C] leading-relaxed">{planError}</p>
          </div>
        </div>
      )}

      {/* Form Card */}
      <div className="rounded-2xl bg-white border border-[#E3EAF2] p-6 sm:p-8 shadow-xs space-y-6">
        {/* Step 1: Route & Dates */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#142B4A]">
                Step 1: Route and Dates
              </h2>
              <p className="text-sm text-[#718096] mt-1">
                Tell us where your journey begins and when you plan to travel.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="origin" className="block text-sm font-medium text-[#202B3C]">
                  Starting location
                </label>
                <input
                  id="origin"
                  type="text"
                  value={form.origin}
                  onChange={(e) => updateField('origin', e.target.value)}
                  placeholder="e.g. Tirupati, India"
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.origin && <p className="text-xs text-red-600">{errors.origin}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="destination" className="block text-sm font-medium text-[#202B3C]">
                  Destination
                </label>
                <input
                  id="destination"
                  type="text"
                  value={form.destination}
                  onChange={(e) => updateField('destination', e.target.value)}
                  placeholder="e.g. Hyderabad, India"
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.destination && <p className="text-xs text-red-600">{errors.destination}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="departureDate" className="block text-sm font-medium text-[#202B3C]">
                  Departure date
                </label>
                <input
                  id="departureDate"
                  type="date"
                  value={form.departureDate}
                  onChange={(e) => updateField('departureDate', e.target.value)}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.departureDate && (
                  <p className="text-xs text-red-600">{errors.departureDate}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="returnDate" className="block text-sm font-medium text-[#202B3C]">
                  Return date
                </label>
                <input
                  id="returnDate"
                  type="date"
                  min={form.departureDate || undefined}
                  value={form.returnDate}
                  onChange={(e) => updateField('returnDate', e.target.value)}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.returnDate && <p className="text-xs text-red-600">{errors.returnDate}</p>}
              </div>
            </div>

            {tripMeta && (
              <div className="rounded-xl bg-[#EAF4FF] px-4 py-3 text-xs font-medium text-[#142B4A]">
                Trip duration: <span className="font-bold tabular-nums">{tripMeta.days} days</span> /{' '}
                <span className="font-bold tabular-nums">{tripMeta.nights} nights</span>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Travellers & Budget */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#142B4A]">
                Step 2: Travellers and Budget
              </h2>
              <p className="text-sm text-[#718096] mt-1">
                Specify group size, total INR budget, cabin class, and transport preference.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="adults" className="block text-sm font-medium text-[#202B3C]">
                  Adults
                </label>
                <input
                  id="adults"
                  type="number"
                  min={1}
                  max={20}
                  value={form.adults}
                  onChange={(e) => updateField('adults', Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.adults && <p className="text-xs text-red-600">{errors.adults}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="children" className="block text-sm font-medium text-[#202B3C]">
                  Children
                </label>
                <input
                  id="children"
                  type="number"
                  min={0}
                  max={20}
                  value={form.children}
                  onChange={(e) => updateField('children', Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-[#202B3C]">Total travellers</span>
                <div className="rounded-lg border border-[#E3EAF2] bg-[#EAF4FF] px-4 py-2.5 text-sm font-bold text-[#142B4A] tabular-nums">
                  {totalTravellers} {totalTravellers === 1 ? 'Traveller' : 'Travellers'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="budgetInr" className="block text-sm font-medium text-[#202B3C]">
                  Total budget (INR)
                </label>
                <input
                  id="budgetInr"
                  type="number"
                  min={1000}
                  step={500}
                  value={form.budgetInr}
                  onChange={(e) => updateField('budgetInr', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm font-mono text-[#202B3C] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                />
                {errors.budgetInr && <p className="text-xs text-red-600">{errors.budgetInr}</p>}
                {form.budgetInr > 0 && (
                  <p className="text-xs text-[#718096] tabular-nums">
                    ~{formatInr(Math.round(form.budgetInr / Math.max(1, totalTravellers)))} per person
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="travelClass" className="block text-sm font-medium text-[#202B3C]">
                  Travel class
                </label>
                <select
                  id="travelClass"
                  value={form.travelClass}
                  onChange={(e) => updateField('travelClass', e.target.value as TravelRequest['travelClass'])}
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                >
                  <option value="Economy">Economy</option>
                  <option value="Premium Economy">Premium Economy</option>
                  <option value="Business">Business</option>
                  <option value="First">First</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="transportPreference" className="block text-sm font-medium text-[#202B3C]">
                  Transport preference
                </label>
                <select
                  id="transportPreference"
                  value={form.transportPreference}
                  onChange={(e) =>
                    updateField('transportPreference', e.target.value as TravelRequest['transportPreference'])
                  }
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                >
                  <option value="Flight">Flight</option>
                  <option value="Train">Train</option>
                  <option value="Bus">Bus</option>
                  <option value="Road Trip">Road Trip</option>
                  <option value="Flexible">Flexible</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Travel Preferences */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#142B4A]">
                Step 3: Travel Preferences
              </h2>
              <p className="text-sm text-[#718096] mt-1">
                Personalise hotels, food styles, pacing, and sightseeing interests.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="accommodation" className="block text-sm font-medium text-[#202B3C]">
                  Accommodation preference
                </label>
                <select
                  id="accommodation"
                  value={form.preferences.accommodation}
                  onChange={(e) =>
                    updateField('preferences', { ...form.preferences, accommodation: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                >
                  {ACCOMMODATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="food" className="block text-sm font-medium text-[#202B3C]">
                  Food preference
                </label>
                <select
                  id="food"
                  value={form.preferences.food}
                  onChange={(e) =>
                    updateField('preferences', { ...form.preferences, food: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
                >
                  {FOOD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#202B3C]">
                What would you like to include?
              </span>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const selected = form.preferences.interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleInterest(interest)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#13B8A6] border-[#13B8A6] text-white'
                          : 'bg-white border-[#E3EAF2] text-[#202B3C] hover:border-[#13B8A6]'
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#202B3C]">Daily pace</span>
              <div className="inline-flex rounded-lg bg-[#F5F7FA] border border-[#E3EAF2] p-1 gap-1">
                {(['Relaxed', 'Balanced', 'Packed'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateField('preferences', { ...form.preferences, pace: p })}
                    className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      form.preferences.pace === p
                        ? 'bg-[#142B4A] text-white'
                        : 'text-[#718096] hover:text-[#142B4A]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="specialNotes" className="block text-sm font-medium text-[#202B3C]">
                Special requests (optional)
              </label>
              <textarea
                id="specialNotes"
                rows={3}
                maxLength={500}
                value={form.preferences.specialNotes || ''}
                onChange={(e) =>
                  updateField('preferences', { ...form.preferences, specialNotes: e.target.value })
                }
                placeholder="Accessibility needs, celebration dinner, must-visit temples or markets..."
                className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
              />
            </div>
          </div>
        )}

        {/* Step 4: Review & Generate */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#142B4A]">
                Step 4: Review and Generate
              </h2>
              <p className="text-sm text-[#718096] mt-1">
                Verify your details below before launching our multi-agent travel planners.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">Route & Dates</h3>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#13B8A6] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <p className="text-sm font-medium text-[#202B3C]">
                  {form.origin} → {form.destination}
                </p>
                <p className="text-xs text-[#718096] tabular-nums">
                  {form.departureDate} to {form.returnDate}
                  {tripMeta ? ` · ${tripMeta.days} days / ${tripMeta.nights} nights` : ''}
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">
                    Travellers & Budget
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#13B8A6] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <p className="text-sm font-medium text-[#202B3C] tabular-nums">
                  {totalTravellers} travellers ({form.adults} adult{form.adults > 1 ? 's' : ''}
                  {form.children > 0 ? `, ${form.children} child` : ''})
                </p>
                <p className="text-xs text-[#718096] tabular-nums">
                  Budget: {formatInr(form.budgetInr)} · {form.travelClass} · {form.transportPreference}
                </p>
              </div>

              <div className="md:col-span-2 rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">Preferences</h3>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#13B8A6] hover:underline cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <p className="text-sm text-[#202B3C]">
                  Stay: {form.preferences.accommodation} · Food: {form.preferences.food} · Pace:{' '}
                  {form.preferences.pace}
                </p>
                <p className="text-xs text-[#718096]">
                  Interests: {form.preferences.interests.join(', ') || 'General sightseeing'}
                </p>
                {form.preferences.specialNotes && (
                  <p className="text-xs text-[#718096]">Notes: {form.preferences.specialNotes}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="pt-6 border-t border-[#E3EAF2] flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
            className={`inline-flex items-center gap-2 rounded-lg border border-[#E3EAF2] px-4 py-2.5 text-sm font-medium transition-colors ${
              step === 1
                ? 'text-[#718096]/40 cursor-not-allowed'
                : 'text-[#142B4A] hover:bg-[#F5F7FA] cursor-pointer'
            }`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer"
            >
              Continue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-6 py-3 text-sm font-bold text-white hover:bg-[#0F9687] transition-colors cursor-pointer shadow-sm"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              GENERATE MY TRAVEL PLAN
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
