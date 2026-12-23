import { useState } from 'react';
import { ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandLogo } from '../components/BrandLogo';

interface AuthPageProps {
  mode: 'signin' | 'signup';
  onSwitchMode: (mode: 'signin' | 'signup') => void;
  onSuccess: () => void;
}

export function AuthPage({ mode, onSwitchMode, onSuccess }: AuthPageProps) {
  const { signInWithGoogle, authError } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    try {
      const user = await signInWithGoogle();
      if (user) onSuccess();
    } catch {
      // Error surfaced via authError
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
      <div className="rounded-2xl bg-white border border-[#E3EAF2] p-8 sm:p-10 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogo />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#142B4A]">
            {mode === 'signin' ? 'Welcome back' : 'Create your traveller account'}
          </h1>
          <p className="text-sm text-[#718096] leading-relaxed">
            {mode === 'signin'
              ? 'Sign in with Google to access your saved itineraries, follow-up conversations, and PDF exports across devices.'
              : 'Continue with your verified Google account to save trips privately and pick up planning anytime.'}
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-lg bg-[#FF9F43]/10 border border-[#FF9F43]/40 px-4 py-3 text-xs text-[#202B3C]"
          >
            {authError}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogleSignIn()}
          className="w-full inline-flex items-center justify-center gap-3 rounded-lg bg-[#142B4A] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#203E63] transition-colors cursor-pointer disabled:opacity-70"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1H12v2.9h5.35c-.24 1.38-1.45 4.04-5.35 4.04-3.22 0-5.85-2.67-5.85-5.96S8.78 6.12 12 6.12c1.83 0 3.06.78 3.76 1.46l2.56-2.46C16.68 3.59 14.54 2.7 12 2.7 6.86 2.7 2.7 6.86 2.7 12s4.16 9.3 9.3 9.3c5.36 0 8.92-3.77 8.92-9.08 0-.61-.07-1.08-.17-1.52z"
              />
            </svg>
          )}
          {busy
            ? 'Opening Google Sign-In...'
            : mode === 'signin'
            ? 'Continue with Google'
            : 'Sign up with Google'}
          {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>

        <div className="flex items-start gap-2.5 rounded-xl bg-[#EAF4FF] p-3.5 text-xs text-[#203E63] leading-relaxed">
          <ShieldCheck className="h-4 w-4 text-[#13B8A6] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Each account’s saved travel plans and chat history are strictly isolated in Cloud
            Firestore using verified Google identity.
          </span>
        </div>

        <div className="pt-2 text-center text-sm text-[#718096]">
          {mode === 'signin' ? (
            <>
              New to TripMate AI?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('signup')}
                className="font-semibold text-[#13B8A6] hover:text-[#142B4A] cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('signin')}
                className="font-semibold text-[#13B8A6] hover:text-[#142B4A] cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
