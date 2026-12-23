import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, MapPin, Search, X } from 'lucide-react';
import { DESTINATIONS, type DestinationItem } from '../data/destinations';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { formatInr } from '../shared/types';

interface ExplorePageProps {
  initialDestination?: DestinationItem | null;
  onPlanDestination: (destinationName: string, suggestedDays: number, suggestedBudget: number) => void;
}

export function ExplorePage({ initialDestination = null, onPlanDestination }: ExplorePageProps) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<'All' | 'India' | 'International'>('All');
  const [activeDest, setActiveDest] = useState<DestinationItem | null>(initialDestination);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESTINATIONS.filter((d) => {
      if (region !== 'All' && d.region !== region) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [query, region]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#142B4A]">
          Explore Destinations
        </h1>
        <p className="text-sm sm:text-base text-[#718096]">
          Compare iconic Indian and international destinations, review ideal seasons and highlights,
          and jump straight into personalised planning.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#718096]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city, country, or landmark..."
            className="w-full rounded-lg bg-white border border-[#E3EAF2] pl-10 pr-4 py-2.5 text-sm text-[#202B3C] placeholder:text-[#718096]/70 focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40 focus:border-[#13B8A6]"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E3EAF2] p-1 self-start">
          {(['All', 'India', 'International'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRegion(tab)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                region === tab
                  ? 'bg-[#142B4A] text-white'
                  : 'text-[#718096] hover:text-[#142B4A]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-white border border-[#E3EAF2] p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#142B4A]">
            No destinations match “{query}”
          </p>
          <p className="text-sm text-[#718096]">
            Try clearing your filter — or plan any custom destination worldwide inside the planner.
          </p>
          <button
            type="button"
            onClick={() => onPlanDestination(query.trim() || 'Hyderabad, India', 4, 25000)}
            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer"
          >
            Plan Custom Trip
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dest) => (
            <article
              key={dest.id}
              className="group flex flex-col rounded-xl bg-white border border-[#E3EAF2] overflow-hidden hover:shadow-md transition-shadow"
            >
              <DestinationArtwork destination={dest} className="h-48 w-full" />
              <div className="flex flex-1 flex-col p-5 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#718096]">
                    <span>{dest.country} · {dest.region}</span>
                    <span className="font-mono tabular-nums">~{formatInr(dest.typicalBudgetInr)}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#142B4A]">{dest.name}</h2>
                  <p className="text-xs font-medium text-[#13B8A6]">{dest.tagline}</p>
                </div>

                <p className="text-sm text-[#718096] leading-relaxed flex-1">{dest.description}</p>

                <div className="text-xs text-[#718096]">
                  Top stops: {dest.highlights.slice(0, 3).join(' · ')}
                </div>

                <div className="pt-3 border-t border-[#E3EAF2] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveDest(dest)}
                    className="text-sm font-medium text-[#203E63] hover:text-[#142B4A] cursor-pointer"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPlanDestination(
                        `${dest.name}, ${dest.country}`,
                        dest.suggestedDays,
                        dest.typicalBudgetInr
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Plan trip
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {activeDest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dest-modal-title"
        >
          <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-[#E3EAF2] shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <button
              type="button"
              onClick={() => setActiveDest(null)}
              aria-label="Close destination details"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#142B4A] hover:bg-white shadow-sm cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <DestinationArtwork destination={activeDest} className="h-56 w-full shrink-0" />

            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#718096]">
                  <MapPin className="h-3.5 w-3.5 text-[#13B8A6]" aria-hidden="true" />
                  <span>{activeDest.country}</span>
                  <span aria-hidden="true">·</span>
                  <Calendar className="h-3.5 w-3.5 text-[#13B8A6]" aria-hidden="true" />
                  <span>Best time: {activeDest.bestSeason}</span>
                </div>
                <h2 id="dest-modal-title" className="font-display text-2xl font-bold text-[#142B4A]">
                  {activeDest.name}
                </h2>
                <p className="text-sm font-medium text-[#13B8A6]">{activeDest.tagline}</p>
              </div>

              <p className="text-sm leading-relaxed text-[#202B3C]">{activeDest.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-4">
                <div>
                  <div className="text-xs text-[#718096]">Suggested stay</div>
                  <div className="font-display text-base font-bold text-[#142B4A] tabular-nums">
                    {activeDest.suggestedDays} Days
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#718096]">Typical budget</div>
                  <div className="font-display text-base font-bold text-[#142B4A] tabular-nums">
                    {formatInr(activeDest.typicalBudgetInr)}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="text-xs text-[#718096]">Best season</div>
                  <div className="font-display text-base font-bold text-[#142B4A]">
                    {activeDest.bestSeason}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold text-[#142B4A]">Key Attractions</h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#202B3C]">
                  {activeDest.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#13B8A6] shrink-0" aria-hidden="true" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-[#E3EAF2] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveDest(null)}
                  className="rounded-lg border border-[#E3EAF2] px-4 py-2.5 text-sm font-medium text-[#718096] hover:text-[#142B4A] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = activeDest;
                    setActiveDest(null);
                    onPlanDestination(
                      `${chosen.name}, ${chosen.country}`,
                      chosen.suggestedDays,
                      chosen.typicalBudgetInr
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer"
                >
                  Plan Trip to {activeDest.name}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
