/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, type AppRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { PlannerPage } from './pages/PlannerPage';
import { ResultsDashboard } from './pages/ResultsDashboard';
import { MyTripsPage } from './pages/MyTripsPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { AboutPage } from './pages/AboutPage';
import type { DestinationItem } from './data/destinations';
import type { SavedTripRecord, TravelPlanResponse, TravelRequest } from './shared/types';

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_REQUEST: TravelRequest = {
  origin: 'Tirupati, India',
  destination: 'Hyderabad, India',
  departureDate: '2027-01-22',
  returnDate: '2027-01-28',
  adults: 2,
  children: 0,
  budgetInr: 25000,
  travelClass: 'Economy',
  transportPreference: 'Flight',
  preferences: {
    accommodation: 'Comfortable Mid-Range Hotel',
    food: 'Local Cuisine & Vegetarian Options',
    interests: ['Tourist attractions', 'Local food', 'Shopping'],
    pace: 'Balanced',
    specialNotes: '',
  },
};

function TripMateShell() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [plannerRequest, setPlannerRequest] = useState<TravelRequest>(DEFAULT_REQUEST);
  const [activePlan, setActivePlan] = useState<TravelPlanResponse | null>(null);
  const [activePlanSaved, setActivePlanSaved] = useState(false);
  const [exploreSelected, setExploreSelected] = useState<DestinationItem | null>(null);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDestination = (dest: DestinationItem) => {
    setExploreSelected(dest);
    navigate('explore');
  };

  const handleQuickSearch = (origin: string, destination: string) => {
    setPlannerRequest((prev) => ({ ...prev, origin, destination }));
    navigate('plan');
  };

  const handlePlanDestination = (
    destinationName: string,
    suggestedDays: number,
    suggestedBudget: number
  ) => {
    const dep = plannerRequest.departureDate || '2027-01-22';
    setPlannerRequest((prev) => ({
      ...prev,
      destination: destinationName,
      departureDate: dep,
      returnDate: addDays(dep, Math.max(1, suggestedDays - 1)),
      budgetInr: suggestedBudget,
    }));
    navigate('plan');
  };

  const handlePlanReady = (req: TravelRequest, plan: TravelPlanResponse) => {
    setPlannerRequest(req);
    setActivePlan(plan);
    setActivePlanSaved(false);
    navigate('results');
  };

  const handleOpenSavedTrip = (trip: SavedTripRecord) => {
    setPlannerRequest(trip.request);
    setActivePlan(trip.plan);
    setActivePlanSaved(true);
    navigate('results');
  };

  const handleEditTrip = (req: TravelRequest) => {
    setPlannerRequest(req);
    navigate('plan');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#202B3C]">
      <Navbar currentRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            onNavigate={navigate}
            onSelectDestination={handleSelectDestination}
            onQuickSearch={handleQuickSearch}
          />
        )}

        {route === 'explore' && (
          <ExplorePage
            initialDestination={exploreSelected}
            onPlanDestination={handlePlanDestination}
          />
        )}

        {route === 'plan' && (
          <PlannerPage
            key={`${plannerRequest.origin}-${plannerRequest.destination}-${plannerRequest.departureDate}-${plannerRequest.returnDate}-${plannerRequest.budgetInr}`}
            initialRequest={plannerRequest}
            onPlanReady={handlePlanReady}
          />
        )}

        {route === 'results' && activePlan && (
          <ResultsDashboard
            request={plannerRequest}
            plan={activePlan}
            isSavedInitially={activePlanSaved}
            onEditTrip={handleEditTrip}
            onRequireSignIn={() => navigate('signin')}
            onTripSaved={() => setActivePlanSaved(true)}
          />
        )}

        {route === 'results' && !activePlan && (
          <PlannerPage initialRequest={plannerRequest} onPlanReady={handlePlanReady} />
        )}

        {route === 'trips' && (
          <MyTripsPage
            onOpenTrip={handleOpenSavedTrip}
            onEditTrip={handleEditTrip}
            onStartNewTrip={() => navigate('plan')}
            onRequireSignIn={() => navigate('signin')}
          />
        )}

        {(route === 'signin' || route === 'signup') && (
          <AuthPage
            mode={route}
            onSwitchMode={(m) => navigate(m)}
            onSuccess={() => navigate(activePlan ? 'results' : 'trips')}
          />
        )}

        {route === 'profile' && (
          <ProfilePage
            onSignedOut={() => navigate('home')}
            onRequireSignIn={() => navigate('signin')}
          />
        )}

        {route === 'about' && <AboutPage onNavigate={navigate} />}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <TripMateShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
