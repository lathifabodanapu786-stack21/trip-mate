import { ArrowRight, Compass, Layers, Shield, Wallet } from 'lucide-react';
import type { AppRoute } from '../components/Navbar';

interface AboutPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="max-w-3xl space-y-4">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#142B4A]">
          About TripMate AI
        </h1>
        <p className="text-base leading-relaxed text-[#718096]">
          TripMate AI is a smart travel companion built to take the guesswork out of trip planning.
          Whether you are planning a weekend getaway in India or an international city break, our
          coordinated multi-agent workflow researches travel options, maps real landmarks, calculates
          transparent INR budgets, and produces an itinerary you can refine and download.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          {
            icon: Layers,
            title: 'Multi-Agent Coordination',
            body: 'Five focused planning stages — Flights, Hotels, Itinerary, Budget Estimation, and Personalised Recommendations — share a validated workflow state so partial external outages never wipe out your trip.',
          },
          {
            icon: Shield,
            title: 'Honest Data Labeling',
            body: 'Every flight and hotel option clearly labels whether it came from a live API feed, grounded web search, or an estimate. We never invent booking confirmations or fake coordinates.',
          },
          {
            icon: Wallet,
            title: 'Exact INR Budget Arithmetic',
            body: 'Transport, stay, meals, local transit, activities, shopping, and buffer amounts are summed deterministically with per-person totals and variance against your stated budget.',
          },
          {
            icon: Compass,
            title: 'Saved Trips & Follow-Up Chat',
            body: 'Sign in with Google to save itineraries privately, revisit previous plans, continue conversations to adjust activities, and export formatted PDF itineraries anytime.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-xl bg-white border border-[#E3EAF2] p-6 space-y-3"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF4FF] text-[#142B4A]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#142B4A]">{card.title}</h2>
              <p className="text-sm leading-relaxed text-[#718096]">{card.body}</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl bg-white border border-[#E3EAF2] p-8 space-y-6">
        <div className="space-y-2">
          <h2 className="font-display text-xl font-bold text-[#142B4A]">Privacy & Terms Summary</h2>
          <p className="text-sm leading-relaxed text-[#718096]">
            Your saved trips, preferences, and follow-up messages are stored privately under your
            verified Google account and are accessible only to you. Map coordinates are resolved
            from OpenStreetMap Nominatim. Always verify live flight fares, ticket availability, visa
            rules, and hotel cancellation policies directly with the provider before completing any
            booking.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer"
        >
          Start Planning a Trip
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
