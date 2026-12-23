import { Globe, Mail, Share2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#142B4A] text-[#EAF4FF] no-print">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <BrandLogo inverted />
            <p className="max-w-md text-sm leading-relaxed text-[#EAF4FF]/75">
              Your Smart Travel Companion. Discover Indian and international destinations, research
              travel options, compare budgets in INR, and build structured day-by-day itineraries.
            </p>
            <div className="flex items-center gap-4 pt-1 text-sm text-[#EAF4FF]/70">
              <a
                href="mailto:support@tripmate-ai.example"
                className="inline-flex items-center gap-1.5 hover:text-[#13B8A6] transition-colors"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Contact
              </a>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-1.5 hover:text-[#13B8A6] transition-colors cursor-pointer"
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
                Destinations
              </button>
              <button
                type="button"
                onClick={() => {
                  if (navigator.share) {
                    void navigator.share({
                      title: 'TripMate AI',
                      text: 'Plan smarter trips with TripMate AI.',
                      url: window.location.href,
                    });
                  } else {
                    void navigator.clipboard?.writeText(window.location.href);
                  }
                }}
                className="inline-flex items-center gap-1.5 hover:text-[#13B8A6] transition-colors cursor-pointer"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Share
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Explore</h3>
            <ul className="space-y-2 text-sm text-[#EAF4FF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('plan')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  Plan Your Trip
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('explore')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  Explore Destinations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('trips')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  My Trips
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Company</h3>
            <ul className="space-y-2 text-sm text-[#EAF4FF]/75">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  About
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#13B8A6] transition-colors cursor-pointer">
                  Terms of Service
                </button>
              </li>
              <li>
                <a href="mailto:support@tripmate-ai.example" className="hover:text-[#13B8A6] transition-colors">
                  Contact Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#203E63] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#EAF4FF]/60">
          <p>© {new Date().getFullYear()} TripMate AI. All rights reserved.</p>
          <p>Verify live ticket prices and room availability directly with providers before booking.</p>
        </div>
      </div>
    </footer>
  );
}
