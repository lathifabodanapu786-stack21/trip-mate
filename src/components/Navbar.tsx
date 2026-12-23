import { useState } from 'react';
import { Menu, X, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../contexts/AuthContext';

export type AppRoute =
  | 'home'
  | 'plan'
  | 'explore'
  | 'trips'
  | 'results'
  | 'about'
  | 'signin'
  | 'signup'
  | 'profile';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'plan', label: 'Plan Your Trip' },
  { id: 'explore', label: 'Explore' },
  { id: 'trips', label: 'My Trips' },
  { id: 'about', label: 'About' },
];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const { user, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#142B4A] border-b border-[#203E63] no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zone 1: Brand wordmark + pin/plane mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13B8A6] rounded-lg"
          aria-label="TripMate AI Home"
        >
          <BrandLogo inverted />
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              currentRoute === item.id ||
              (item.id === 'plan' && currentRoute === 'results');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13B8A6] rounded ${
                  active ? 'text-white' : 'text-[#EAF4FF]/80 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#13B8A6]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action (Sign In or Profile) */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-[#203E63] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#13B8A6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13B8A6]"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={profile?.displayName || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <User className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="max-w-[120px] truncate">
                {(profile?.displayName || user.displayName || 'Account').split(' ')[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('signin')}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#13B8A6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Sign In
            </button>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg p-2 text-[#EAF4FF] hover:bg-[#203E63] transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#142B4A] border-t border-[#203E63] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#203E63] text-white'
                    : 'text-[#EAF4FF]/85 hover:bg-[#203E63]/60 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#203E63]">
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#13B8A6] hover:bg-[#203E63]/60 cursor-pointer"
              >
                Profile ({profile?.displayName || user.displayName || 'Account'})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('signin')}
                className="block w-full text-center rounded-lg bg-[#13B8A6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
