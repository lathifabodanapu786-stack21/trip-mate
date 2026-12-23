import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Download,
  Edit3,
  Loader2,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteSavedTrip, listUserTrips } from '../services/tripService';
import { downloadTravelPlanPdf } from '../services/pdfService';
import { formatInr, type SavedTripRecord, type TravelRequest } from '../shared/types';

interface MyTripsPageProps {
  onOpenTrip: (trip: SavedTripRecord) => void;
  onEditTrip: (request: TravelRequest) => void;
  onStartNewTrip: () => void;
  onRequireSignIn: () => void;
}

export function MyTripsPage({
  onOpenTrip,
  onEditTrip,
  onStartNewTrip,
  onRequireSignIn,
}: MyTripsPageProps) {
  const { user, authReady } = useAuth();
  const [trips, setTrips] = useState<SavedTripRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user) {
      setTrips([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    listUserTrips()
      .then((items) => {
        if (active) setTrips(items);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load saved trips.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleDelete = async (tripId: string) => {
    setDeletingId(tripId);
    try {
      await deleteSavedTrip(tripId);
      setTrips((prev) => prev.filter((t) => t.tripId !== tripId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete trip.');
    } finally {
      setDeletingId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#13B8A6]" aria-hidden="true" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-3xl font-bold text-[#142B4A]">My Trips</h1>
        <p className="text-sm sm:text-base text-[#718096]">
          Sign in with Google to view your saved travel plans, continue previous planning
          conversations, edit itineraries, and download PDFs anytime.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRequireSignIn}
            className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
          <button
            type="button"
            onClick={onStartNewTrip}
            className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#E3EAF2] px-6 py-3 text-sm font-semibold text-[#142B4A] hover:border-[#13B8A6] transition-colors cursor-pointer"
          >
            Plan a Trip
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#142B4A]">
            My Trips
          </h1>
          <p className="text-sm text-[#718096]">
            All saved itineraries and follow-up chats stored privately under your account.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewTrip}
          className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer self-start"
        >
          Plan New Trip
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FF9F43]/10 border border-[#FF9F43]/40 p-4 text-xs text-[#202B3C]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-xl bg-white border border-[#E3EAF2] animate-pulse" />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E3EAF2] p-12 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#142B4A]">No saved trips yet</h2>
          <p className="text-sm text-[#718096] max-w-md mx-auto">
            Generate your first multi-agent travel plan and click “Save Trip” to keep it synced here.
          </p>
          <button
            type="button"
            onClick={onStartNewTrip}
            className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer"
          >
            Start Planning
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((trip) => (
            <article
              key={trip.tripId}
              className="rounded-xl bg-white border border-[#E3EAF2] p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-[#718096]">
                  <span className="font-mono truncate">{trip.tripId}</span>
                  <span className="font-semibold text-[#13B8A6] shrink-0">
                    {trip.status === 'success' ? 'Complete' : 'Partial'}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#142B4A]">{trip.title}</h2>
                <div className="space-y-1.5 text-xs text-[#718096]">
                  <p className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="h-3.5 w-3.5 text-[#13B8A6]" aria-hidden="true" />
                    {trip.departureDate} to {trip.returnDate}
                  </p>
                  <p className="inline-flex items-center gap-1.5 ml-4 tabular-nums">
                    <Users className="h-3.5 w-3.5 text-[#13B8A6]" aria-hidden="true" />
                    {trip.travellers} traveller(s)
                  </p>
                </div>
                <p className="text-sm font-mono font-bold text-[#142B4A] tabular-nums">
                  Est. {formatInr(trip.plan.budget_breakdown.total)}
                  <span className="ml-2 text-xs font-sans font-normal text-[#718096]">
                    (budget {formatInr(trip.budgetInr)})
                  </span>
                </p>
              </div>

              <div className="pt-3 border-t border-[#E3EAF2] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenTrip(trip)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer"
                >
                  Open Plan
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditTrip(trip.request)}
                    title="Edit & regenerate"
                    aria-label={`Edit ${trip.title}`}
                    className="p-2 rounded-lg text-[#718096] hover:text-[#142B4A] hover:bg-[#F5F7FA] cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTravelPlanPdf(trip.plan)}
                    title="Download PDF"
                    aria-label={`Download PDF for ${trip.title}`}
                    className="p-2 rounded-lg text-[#718096] hover:text-[#13B8A6] hover:bg-[#F5F7FA] cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === trip.tripId}
                    onClick={() => void handleDelete(trip.tripId)}
                    title="Delete trip"
                    aria-label={`Delete ${trip.title}`}
                    className="p-2 rounded-lg text-[#718096] hover:text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                  >
                    {deletingId === trip.tripId ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
