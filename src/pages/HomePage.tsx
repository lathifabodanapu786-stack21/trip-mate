import { useState } from 'react';
import {
  ArrowRight,
  Plane,
  Building2,
  CalendarDays,
  Wallet,
  Compass,
  Sparkles,
  Search,
} from 'lucide-react';
import { DESTINATIONS, HERO_IMAGE_URL, type DestinationItem } from '../data/destinations';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { formatInr } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
  onSelectDestination: (destination: DestinationItem) => void;
  onQuickSearch: (origin: string, destination: string) => void;
}

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Enter travel details',
    description: 'Share your starting city, destination, dates, travellers, INR budget, and interests.',
  },
  {
    step: '02',
    title: 'AI researches travel options',
    description: 'Specialised agents search real airlines, transport options, and well-located hotels.',
  },
  {
    step: '03',
    title: 'AI generates your itinerary',
    description: 'Your day-by-day schedule groups nearby sights, dining spots, and realistic timings.',
  },
  {
    step: '04',
    title: 'View your complete travel plan',
    description: 'Review costs, interactive maps, follow-up chat, save to My Trips, or export a PDF.',
  },
];

const FEATURES = [
  {
    icon: Plane,
    title: 'Smart Flight Research',
    description: 'Compare carriers, typical schedules, and estimated INR fares with live API support and clear source labels.',
  },
  {
    icon: Building2,
    title: 'Hotel Recommendations',
    description: 'Discover real stays matched to your budget tier, location preference, and key facilities without fake availability claims.',
  },
  {
    icon: CalendarDays,
    title: 'AI Itinerary Generator',
    description: 'Structured morning, afternoon, and evening plans tailored to your pace, food choices, and must-see sights.',
  },
  {
    icon: Wallet,
    title: 'Smart Budget Calculator',
    description: 'Accurate INR arithmetic across transit, stays, meals, local travel, activities, shopping, and per-person totals.',
  },
  {
    icon: Compass,
    title: 'Destination Discovery',
    description: 'Curated guides across iconic Indian gateways and international cities with seasonal advice and highlights.',
  },
  {
    icon: Sparkles,
    title: 'Personalised Recommendations',
    description: 'Practical guidance on saving money, choosing neighbourhoods, pacing your days, and sampling regional food.',
  },
];

export function HomePage({ onNavigate, onSelectDestination, onQuickSearch }: HomePageProps) {
  const [quickOrigin, setQuickOrigin] = useState('Tirupati, India');
  const [quickDest, setQuickDest] = useState('Hyderabad, India');

  const handleQuickPlan = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch(quickOrigin.trim() || 'Tirupati, India', quickDest.trim() || 'Hyderabad, India');
  };

  return (
    <div className="bg-[#F5F7FA]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#142B4A]">
        <img
          src={HERO_IMAGE_URL}
          alt="Coastal headland and sunlit bay at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#142B4A]/95 via-[#142B4A]/80 to-[#142B4A]/40"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-2xl space-y-6 animate-fade-up">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-white leading-[1.1]">
              Explore More. Plan Smarter. Travel Better.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#EAF4FF]/90 max-w-xl">
              Your AI-powered travel companion helps you discover destinations, compare travel
              options, manage your budget, and create personalised itineraries.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('plan')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0F9687] transition-colors cursor-pointer whitespace-nowrap"
              >
                Plan My Trip
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 backdrop-blur-sm border border-white/25 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Destinations
              </button>
            </div>
          </div>

          {/* Quick Route Bar below headline */}
          <form
            onSubmit={handleQuickPlan}
            className="mt-12 max-w-4xl rounded-xl bg-white p-3 shadow-lg border border-[#E3EAF2] grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3"
          >
            <div className="px-3 py-1.5">
              <label htmlFor="hero-origin" className="block text-xs font-medium text-[#718096]">
                Starting location
              </label>
              <input
                id="hero-origin"
                type="text"
                value={quickOrigin}
                onChange={(e) => setQuickOrigin(e.target.value)}
                placeholder="e.g. Tirupati, India"
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-[#202B3C] focus:outline-none placeholder:text-[#718096]/60"
              />
            </div>
            <div className="px-3 py-1.5 md:border-l border-[#E3EAF2]">
              <label htmlFor="hero-destination" className="block text-xs font-medium text-[#718096]">
                Destination
              </label>
              <input
                id="hero-destination"
                type="text"
                value={quickDest}
                onChange={(e) => setQuickDest(e.target.value)}
                placeholder="e.g. Hyderabad, India"
                className="mt-0.5 w-full bg-transparent text-sm font-medium text-[#202B3C] focus:outline-none placeholder:text-[#718096]/60"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#142B4A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Start Planning
            </button>
          </form>
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#142B4A]">
              Popular Destinations
            </h2>
            <p className="text-sm sm:text-base text-[#718096] max-w-xl">
              Start with curated Indian favourites and global cities — click any card to preview
              highlights or pre-fill your personalised itinerary.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#13B8A6] hover:text-[#0F9687] transition-colors cursor-pointer whitespace-nowrap"
          >
            View all destinations
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {DESTINATIONS.map((dest) => (
            <article
              key={dest.id}
              className="group flex flex-col rounded-xl bg-white border border-[#E3EAF2] overflow-hidden shadow-xs hover:shadow-md transition-all duration-200"
            >
              <DestinationArtwork destination={dest} className="h-44 w-full" />
              <div className="flex flex-1 flex-col p-5 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#718096]">
                    <span>{dest.country}</span>
                    <span className="tabular-nums">Est. {formatInr(dest.typicalBudgetInr)}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#142B4A]">{dest.name}</h3>
                </div>
                <p className="text-sm text-[#718096] leading-relaxed line-clamp-2 flex-1">
                  {dest.description}
                </p>
                <div className="pt-2 border-t border-[#E3EAF2] flex items-center justify-between text-xs text-[#718096]">
                  <span>{dest.suggestedDays} days · {dest.bestSeason}</span>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(dest)}
                    className="inline-flex items-center gap-1 font-semibold text-[#13B8A6] hover:text-[#142B4A] transition-colors cursor-pointer"
                  >
                    Explore
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-[#E3EAF2]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-xl mb-12 space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#142B4A]">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-[#718096]">
              From rough travel idea to a complete, downloadable itinerary in four clear stages.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="space-y-3">
                <div className="font-mono text-sm font-semibold text-[#13B8A6] tabular-nums">
                  {item.step}.
                </div>
                <h3 className="font-display text-lg font-bold text-[#142B4A]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[#718096]">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-xl mb-12 space-y-2">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#142B4A]">
            Built for Smarter Journeys
          </h2>
          <p className="text-sm sm:text-base text-[#718096]">
            Coordinated research, realistic budgeting, and clear transparency across every section of your plan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-xl bg-white border border-[#E3EAF2] p-6 space-y-3"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF4FF] text-[#142B4A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-bold text-[#142B4A]">{feat.title}</h3>
                <p className="text-sm leading-relaxed text-[#718096]">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
        <div className="rounded-2xl bg-[#EAF4FF] border border-[#E3EAF2] px-6 py-12 sm:px-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#142B4A]">
              Ready to build your next itinerary?
            </h2>
            <p className="text-sm sm:text-base text-[#203E63]">
              Compare travel options, see real mapped stops, keep expenses in INR, and download your plan as a PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer whitespace-nowrap"
          >
            Plan My Trip
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
