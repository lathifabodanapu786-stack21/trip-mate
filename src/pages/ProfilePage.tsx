import { useEffect, useState } from 'react';
import { Check, Loader2, LogOut, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { updateUserProfile } from '../services/tripService';

interface ProfilePageProps {
  onSignedOut: () => void;
  onRequireSignIn: () => void;
}

export function ProfilePage({ onSignedOut, onRequireSignIn }: ProfilePageProps) {
  const { user, profile, logout, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [preferredAccommodation, setPreferredAccommodation] = useState('Comfortable Mid-Range Hotel');
  const [preferredFood, setPreferredFood] = useState('Local Cuisine & Vegetarian Options');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setHomeCity(profile?.homeCity || '');
    setPreferredAccommodation(profile?.preferredAccommodation || 'Comfortable Mid-Range Hotel');
    setPreferredFood(profile?.preferredFood || 'Local Cuisine & Vegetarian Options');
  }, [profile, user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#142B4A]">Account Profile</h1>
        <p className="text-sm text-[#718096]">Sign in to manage your travel defaults and saved trips.</p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="rounded-lg bg-[#142B4A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203E63] cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError(null);
    try {
      await updateUserProfile({
        displayName: displayName.trim() || user.displayName || 'Traveller',
        homeCity: homeCity.trim(),
        preferredAccommodation,
        preferredFood,
      });
      await refreshProfile();
      setSavedOk(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={displayName || 'Profile avatar'}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full object-cover border border-[#E3EAF2]"
            />
          ) : (
            <div className="h-14 w-14 rounded-full bg-[#EAF4FF] text-[#142B4A] flex items-center justify-center">
              <User className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-[#142B4A]">
              {profile?.displayName || user.displayName || 'Traveller'}
            </h1>
            <p className="text-sm text-[#718096]">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await logout();
            onSignedOut();
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E3EAF2] bg-white px-4 py-2 text-sm font-medium text-[#202B3C] hover:border-red-300 hover:text-red-600 transition-colors cursor-pointer self-start"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-2xl bg-white border border-[#E3EAF2] p-6 sm:p-8 space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-[#142B4A]">Default Travel Preferences</h2>

        {error && (
          <p className="rounded-lg bg-[#FF9F43]/10 border border-[#FF9F43]/40 px-4 py-2.5 text-xs text-[#202B3C]">
            {error}
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="prof-name" className="block text-sm font-medium text-[#202B3C]">
            Display name
          </label>
          <input
            id="prof-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-city" className="block text-sm font-medium text-[#202B3C]">
            Default starting city
          </label>
          <input
            id="prof-city"
            type="text"
            value={homeCity}
            onChange={(e) => setHomeCity(e.target.value)}
            placeholder="e.g. Tirupati, India"
            className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="prof-stay" className="block text-sm font-medium text-[#202B3C]">
              Preferred stay
            </label>
            <input
              id="prof-stay"
              type="text"
              value={preferredAccommodation}
              onChange={(e) => setPreferredAccommodation(e.target.value)}
              className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-food" className="block text-sm font-medium text-[#202B3C]">
              Food preference
            </label>
            <input
              id="prof-food"
              type="text"
              value={preferredFood}
              onChange={(e) => setPreferredFood(e.target.value)}
              className="w-full rounded-lg border border-[#E3EAF2] bg-[#F5F7FA]/40 px-4 py-2.5 text-sm text-[#202B3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#13B8A6]/40"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#13B8A6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F9687] transition-colors cursor-pointer disabled:opacity-70"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save Preferences
          </button>
          {savedOk && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#13B8A6]">
              <Check className="h-4 w-4" aria-hidden="true" />
              Preferences updated
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
