import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  Plane,
  Send,
  Star,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatInr,
  type ConversationMessage,
  type TravelPlanResponse,
  type TravelRequest,
} from '../shared/types';
import { InteractiveMap } from '../components/InteractiveMap';
import { downloadTravelPlanPdf } from '../services/pdfService';
import { addTripMessage, loadTripMessages, saveTripToFirestore } from '../services/tripService';
import { useAuth } from '../contexts/AuthContext';

interface ResultsDashboardProps {
  request: TravelRequest;
  plan: TravelPlanResponse;
  isSavedInitially?: boolean;
  onEditTrip: (request: TravelRequest) => void;
  onRequireSignIn: () => void;
  onTripSaved?: () => void;
}

const CHART_COLORS = ['#142B4A', '#13B8A6', '#FF9F43', '#203E63', '#4B8BBE', '#718096', '#94A3B8'];

const SOURCE_LABEL: Record<string, string> = {
  live_api: 'Live AviationStack Feed',
  web_search: 'Web-Researched Estimate',
  estimated: 'Estimated Value',
  unavailable: 'Unavailable',
};

export function ResultsDashboard({
  request,
  plan,
  isSavedInitially = false,
  onEditTrip,
  onRequireSignIn,
  onTripSaved,
}: ResultsDashboardProps) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(isSavedInitially);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState<number>(1);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    setSaved(isSavedInitially);
    setActiveDay(plan.daily_itinerary[0]?.day ?? 1);
  }, [isSavedInitially, plan.trip_id, plan.daily_itinerary]);

  // Load persisted messages when opening a saved trip while signed in
  useEffect(() => {
    if (!user || !saved) return;
    let active = true;
    loadTripMessages(plan.trip_id)
      .then((loaded) => {
        if (active) setMessages(loaded);
      })
      .catch((err) => {
        console.warn('Could not load saved conversation:', err);
      });
    return () => {
      active = false;
    };
  }, [user, saved, plan.trip_id]);

  const handleSaveTrip = async () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    setSaving(true);
    setSaveMessage(null);
    try {
      await saveTripToFirestore(request, plan);
      setSaved(true);
      setSaveMessage('Saved to My Trips.');
      onTripSaved?.();
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Unable to save trip right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatSending) return;
    setChatSending(true);
    setChatError(null);
    setChatInput('');

    const optimisticUser: ConversationMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, optimisticUser];
    setMessages(nextHistory);

    try {
      if (user && saved) {
        await addTripMessage(plan.trip_id, 'user', text);
      }

      const res = await fetch('/api/travel/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          plan: {
            trip_id: plan.trip_id,
            origin: plan.origin,
            destination: plan.destination,
            travel_dates: plan.travel_dates,
            travellers: plan.travellers,
            summary: plan.summary,
            budget_breakdown: plan.budget_breakdown,
            daily_itinerary: plan.daily_itinerary,
            hotel_recommendations: plan.hotel_recommendations,
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not retrieve reply.');
      }

      const replyMsg: ConversationMessage = {
        id: `local-ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, replyMsg]);

      if (user && saved) {
        await addTripMessage(plan.trip_id, 'assistant', data.reply);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send follow-up question.');
    } finally {
      setChatSending(false);
    }
  };

  const budgetData = [
    { name: 'Flights / Transit', value: plan.budget_breakdown.flight },
    { name: 'Hotels', value: plan.budget_breakdown.hotel },
    { name: 'Food', value: plan.budget_breakdown.food },
    { name: 'Local Transport', value: plan.budget_breakdown.transport },
    { name: 'Activities', value: plan.budget_breakdown.activities },
    { name: 'Shopping', value: plan.budget_breakdown.shopping || 0 },
    { name: 'Other Buffer', value: plan.budget_breakdown.other },
  ].filter((item) => item.value > 0);

  const selectedDayObj =
    plan.daily_itinerary.find((d) => d.day === activeDay) ?? plan.daily_itinerary[0];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* A. Trip Overview Header */}
      <section className="rounded-2xl bg-[#142B4A] text-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#EAF4FF]/80">
              <span className="font-mono">{plan.trip_id}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#13B8A6]">
                {plan.status === 'success' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#FF9F43]" aria-hidden="true" />
                )}
                {plan.status === 'success' ? 'Complete Travel Plan' : 'Partial Travel Plan'}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {plan.origin.split(',')[0]} to {plan.destination.split(',')[0]}
            </h1>
            <p className="text-sm sm:text-base text-[#EAF4FF]/85 leading-relaxed">
              {plan.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveTrip()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer disabled:opacity-70 whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : saved ? (
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
              {saved ? 'Saved' : 'Save Trip'}
            </button>
            <button
              type="button"
              onClick={() => downloadTravelPlanPdf(plan)}
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => onEditTrip(request)}
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/25 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              Edit
            </button>
          </div>
        </div>

        {saveMessage && (
          <p className="text-xs font-medium text-[#13B8A6]">{saveMessage}</p>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/15">
          <div>
            <div className="text-xs text-[#EAF4FF]/70">Travel Dates</div>
            <div className="mt-1 font-display text-sm sm:text-base font-bold tabular-nums">
              {plan.travel_dates.departure} – {plan.travel_dates.return}
            </div>
            <div className="text-xs text-[#EAF4FF]/65 tabular-nums">
              {plan.travel_dates.days} days · {plan.travel_dates.nights} nights
            </div>
          </div>
          <div>
            <div className="text-xs text-[#EAF4FF]/70">Travellers</div>
            <div className="mt-1 font-display text-sm sm:text-base font-bold tabular-nums">
              {plan.travellers} {plan.travellers === 1 ? 'Person' : 'People'}
            </div>
            <div className="text-xs text-[#EAF4FF]/65">
              {plan.travel_class} · {plan.transport_preference}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#EAF4FF]/70">Estimated Total</div>
            <div className="mt-1 font-mono text-base sm:text-lg font-bold text-[#13B8A6] tabular-nums">
              {formatInr(plan.budget_breakdown.total)}
            </div>
            <div className="text-xs text-[#EAF4FF]/65 tabular-nums">
              Target: {formatInr(plan.budget_breakdown.user_budget)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#EAF4FF]/70">Per Traveller</div>
            <div className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums">
              {formatInr(plan.budget_breakdown.per_person)}
            </div>
            <div className="text-xs text-[#FF9F43]">
              {plan.budget_breakdown.status === 'within_budget'
                ? 'Within budget'
                : plan.budget_breakdown.status === 'tight'
                ? 'Close to limit'
                : 'Over target budget'}
            </div>
          </div>
        </div>
      </section>

      {/* Honest Partial/Estimate Warnings */}
      {plan.warnings.length > 0 && (
        <section className="rounded-xl bg-[#FF9F43]/10 border border-[#FF9F43]/40 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#142B4A]">
            <AlertTriangle className="h-4 w-4 text-[#FF9F43]" aria-hidden="true" />
            Availability & Estimation Notes
          </div>
          <ul className="space-y-1 text-xs text-[#202B3C] leading-relaxed list-disc pl-5">
            {plan.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {/* B. Flight Information */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Plane className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#142B4A]">
              Flight & Transit Options
            </h2>
          </div>
          <span className="text-xs text-[#718096]">
            Source status: {SOURCE_LABEL[plan.flight_status] || plan.flight_status}
          </span>
        </div>

        {plan.flight_details.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#E3EAF2] p-6 text-sm text-[#718096]">
            Live flight information is currently unavailable for this route. Check airline websites
            directly for schedules and fares.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plan.flight_details.map((flight, idx) => (
              <div
                key={`${flight.airline}-${idx}`}
                className="rounded-xl bg-white border border-[#E3EAF2] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#142B4A]">
                        {flight.airline}
                      </h3>
                      <p className="text-xs font-mono text-[#718096]">{flight.flight_number}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-[#142B4A] tabular-nums">
                        {flight.price_label}
                      </div>
                      <div className="text-[11px] text-[#718096]">
                        {SOURCE_LABEL[flight.source] || flight.source}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E3EAF2] grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#718096] block">Departure</span>
                      <span className="font-semibold text-[#202B3C]">{flight.departure_location}</span>
                      <span className="block text-[#718096] tabular-nums">{flight.departure_time}</span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Arrival</span>
                      <span className="font-semibold text-[#202B3C]">{flight.arrival_location}</span>
                      <span className="block text-[#718096] tabular-nums">{flight.arrival_time}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-[#718096] pt-2 border-t border-[#E3EAF2]">
                  <span>
                    {flight.duration} · {flight.stops}
                  </span>
                  {flight.website_url && (
                    <a
                      href={flight.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#13B8A6] hover:text-[#142B4A]"
                    >
                      Airline site
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* C. Hotel Recommendations */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#142B4A]">
              Hotel Recommendations
            </h2>
          </div>
          <span className="text-xs text-[#718096]">
            Source status: {SOURCE_LABEL[plan.hotel_status] || plan.hotel_status}
          </span>
        </div>

        {plan.hotel_recommendations.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#E3EAF2] p-6 text-sm text-[#718096]">
            Hotel details are unavailable at the moment. Please confirm accommodation availability
            directly on booking websites.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plan.hotel_recommendations.map((hotel, idx) => (
              <div
                key={`${hotel.name}-${idx}`}
                className="rounded-xl bg-white border border-[#E3EAF2] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#718096]">
                        {hotel.category}
                        {hotel.rating !== null && (
                          <>
                            {' · '}
                            <span className="inline-flex items-center gap-0.5 font-semibold text-[#142B4A] tabular-nums">
                              <Star className="h-3 w-3 fill-[#FF9F43] text-[#FF9F43]" aria-hidden="true" />
                              {hotel.rating.toFixed(1)}
                              {hotel.rating_verified ? '' : ' (est.)'}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#142B4A] mt-0.5">
                        {hotel.name}
                      </h3>
                      <p className="inline-flex items-center gap-1 text-xs text-[#718096]">
                        <MapPin className="h-3.5 w-3.5 text-[#13B8A6]" aria-hidden="true" />
                        {hotel.location}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-[#142B4A] tabular-nums">
                        {hotel.price_label}
                      </div>
                      <div className="text-[11px] text-[#718096]">Check availability</div>
                    </div>
                  </div>
                  {hotel.description && (
                    <p className="text-xs leading-relaxed text-[#202B3C]">{hotel.description}</p>
                  )}
                  {hotel.facilities.length > 0 && (
                    <p className="text-xs text-[#718096]">
                      Facilities: {hotel.facilities.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E3EAF2] text-xs">
                  <span className="text-[#718096]">{hotel.source_note || 'Verify room rates live'}</span>
                  {hotel.website_url && (
                    <a
                      href={hotel.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#13B8A6] hover:text-[#142B4A] shrink-0"
                    >
                      Website
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* D. Day-by-Day Itinerary */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Day-by-Day Itinerary
          </h2>
        </div>

        {/* Day selector tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-print">
          {plan.daily_itinerary.map((d) => (
            <button
              key={d.day}
              type="button"
              onClick={() => setActiveDay(d.day)}
              className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDayObj?.day === d.day
                  ? 'bg-[#142B4A] border-[#142B4A] text-white'
                  : 'bg-white border-[#E3EAF2] text-[#718096] hover:border-[#13B8A6] hover:text-[#142B4A]'
              }`}
            >
              Day {d.day} · {d.date.slice(5)}
            </button>
          ))}
        </div>

        {selectedDayObj && (
          <div className="rounded-2xl bg-white border border-[#E3EAF2] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E3EAF2]">
              <div>
                <div className="text-xs font-mono text-[#13B8A6] tabular-nums">
                  Day {selectedDayObj.day} · {selectedDayObj.date}
                </div>
                <h3 className="font-display text-xl font-bold text-[#142B4A]">
                  {selectedDayObj.theme}
                </h3>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs text-[#718096]">Est. daily group spend</div>
                <div className="font-mono text-base font-bold text-[#142B4A] tabular-nums">
                  {formatInr(selectedDayObj.estimated_daily_cost_inr)}
                </div>
              </div>
            </div>

            <div className="space-y-5">
              {selectedDayObj.slots.map((slot, i) => (
                <div key={i} className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 sm:gap-6">
                  <div className="text-xs font-semibold text-[#203E63] pt-0.5">
                    <div>{slot.time_of_day}</div>
                    <div className="text-[#718096] font-normal mt-0.5">{slot.duration}</div>
                  </div>
                  <div className="space-y-1 pb-5 border-b border-[#E3EAF2] last:border-b-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-display text-base font-bold text-[#142B4A]">
                        {slot.title}
                      </h4>
                      {slot.estimated_cost_inr > 0 && (
                        <span className="font-mono text-xs font-semibold text-[#718096] tabular-nums shrink-0">
                          {formatInr(slot.estimated_cost_inr)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-[#202B3C]">{slot.description}</p>
                    {slot.location && (
                      <p className="text-xs text-[#718096] inline-flex items-center gap-1 pt-0.5">
                        <MapPin className="h-3 w-3 text-[#13B8A6]" aria-hidden="true" />
                        {slot.location}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {(selectedDayObj.recommended_places.length > 0 ||
              selectedDayObj.food_recommendations.length > 0) && (
              <div className="pt-4 border-t border-[#E3EAF2] grid grid-cols-1 md:grid-cols-2 gap-6">
                {selectedDayObj.recommended_places.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="font-display text-xs font-bold text-[#142B4A]">
                      Recommended Places
                    </h4>
                    <p className="text-xs text-[#718096] leading-relaxed">
                      {selectedDayObj.recommended_places.join(' · ')}
                    </p>
                  </div>
                )}
                {selectedDayObj.food_recommendations.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="font-display text-xs font-bold text-[#142B4A] inline-flex items-center gap-1.5">
                      <Utensils className="h-3.5 w-3.5 text-[#FF9F43]" aria-hidden="true" />
                      Local Food Picks
                    </h4>
                    <p className="text-xs text-[#718096] leading-relaxed">
                      {selectedDayObj.food_recommendations.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* E. Budget Dashboard */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Wallet className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">Budget Breakdown</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E3EAF2] p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={budgetData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {budgetData.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatInr(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E3EAF2',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetData} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={102}
                      tick={{ fontSize: 11, fill: '#202B3C' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => formatInr(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E3EAF2',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {budgetData.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {plan.budget_breakdown.notes.length > 0 && (
              <div className="pt-4 border-t border-[#E3EAF2] space-y-1 text-xs text-[#718096]">
                {plan.budget_breakdown.notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[#E3EAF2] p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#142B4A]">Cost Summary (INR)</h3>
            <dl className="space-y-2.5 text-sm">
              {budgetData.map((row, idx) => (
                <div key={row.name} className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-[#718096]">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      aria-hidden="true"
                    />
                    {row.name}
                  </dt>
                  <dd className="font-mono font-medium text-[#202B3C] tabular-nums">
                    {formatInr(row.value)}
                  </dd>
                </div>
              ))}
              <div className="pt-3 border-t border-[#E3EAF2] flex items-center justify-between">
                <dt className="font-bold text-[#142B4A]">Total Estimated</dt>
                <dd className="font-mono font-bold text-[#142B4A] tabular-nums">
                  {formatInr(plan.budget_breakdown.total)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-xs">
                <dt className="text-[#718096]">Cost per traveller</dt>
                <dd className="font-mono font-semibold text-[#13B8A6] tabular-nums">
                  {formatInr(plan.budget_breakdown.per_person)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-xs">
                <dt className="text-[#718096]">Your target budget</dt>
                <dd className="font-mono font-semibold text-[#202B3C] tabular-nums">
                  {formatInr(plan.budget_breakdown.user_budget)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Interactive Map */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <MapPin className="h-5 w-5 text-[#13B8A6]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">Interactive Route Map</h2>
        </div>
        <div className="rounded-2xl bg-white border border-[#E3EAF2] p-5">
          <InteractiveMap
            locations={plan.map_locations}
            originName={plan.origin}
            destinationName={plan.destination}
          />
        </div>
      </section>

      {/* F. Final Recommendations */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#142B4A]">
          Personalised Recommendations
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plan.travel_recommendations.map((rec, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white border border-[#E3EAF2] p-5 space-y-2"
            >
              <div className="text-xs font-semibold text-[#13B8A6]">{rec.category}</div>
              <h3 className="font-display text-base font-bold text-[#142B4A]">{rec.title}</h3>
              <p className="text-xs leading-relaxed text-[#718096]">{rec.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Grounded Sources */}
      {plan.sources.length > 0 && (
        <section className="rounded-xl bg-white border border-[#E3EAF2] p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-[#142B4A]">Research Sources</h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
            {plan.sources.map((src, i) => (
              <a
                key={`${src.url}-${i}`}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#203E63] hover:text-[#13B8A6]"
              >
                <span>{src.title}</span>
                <span className="text-[#718096]">({src.section})</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Follow-up Planning Conversation */}
      <section className="rounded-2xl bg-white border border-[#E3EAF2] p-6 space-y-4 no-print">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#142B4A]">
            Continue Planning This Trip
          </h2>
          <p className="text-xs text-[#718096]">
            Ask follow-up questions about packing, local transport, vegetarian cafés, or swapping an activity.
            {saved && user
              ? ' Messages are saved with your trip in My Trips.'
              : ' Save this trip while signed in to keep conversation history.'}
          </p>
        </div>

        {messages.length > 0 && (
          <div className="max-h-80 overflow-y-auto space-y-3 rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-white border border-[#E3EAF2] text-[#202B3C]'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        )}

        {chatError && <p className="text-xs text-red-600">{chatError}</p>}

        <form onSubmit={(e) => void handleSendChat(e)} className="flex items-center gap-3">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={`Ask about Day 2, local transit, or shopping in ${plan.destination.split(',')[0]}...`}
            className="flex-1 rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/50 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
          />
          <button
            type="submit"
            disabled={chatSending || !chatInput.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer disabled:opacity-50"
          >
            {chatSending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
