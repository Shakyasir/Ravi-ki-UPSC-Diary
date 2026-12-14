import React, { useState } from 'react';
import { signInWithPopup, User } from 'firebase/auth';
import { ShieldCheck, Cloud, Smartphone, RefreshCw, AlertCircle, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { RaviAvatar } from '../components/RaviAvatar';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface LoginViewProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        onLoginSuccess(result.user);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in popup was closed. Tap the button again to continue.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Popup blocked by browser. Please allow popups for this app and try again.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network issue detected. Check your internet connection and retry.');
      } else {
        setErrorMsg((err as Error)?.message || 'Sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-slate-950 text-white flex flex-col justify-center items-center px-4 py-8 font-['Plus_Jakarta_Sans'] relative overflow-hidden">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {/* Identity Header */}
          <div className="flex flex-col items-center text-center">
            <div className="p-1.5 rounded-3xl ring-2 ring-indigo-500/40 bg-slate-800/80 shadow-xl mb-4">
              <RaviAvatar size="lg" showBadge />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 text-[11px] font-bold tracking-wider uppercase mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>IAS RAVI • UPSC 2029 Mission</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Ravi Ki UPSC Diary
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-amber-200/90 font-hindi italic">
              “चलो कुछ ऐसा कर जाएँ, कि नाम हमारा मिसाल बन जाए।”
            </p>
          </div>

          {/* Core Benefits */}
          <div className="mt-6 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-slate-800/70 border border-slate-700/60 p-3">
              <ShieldCheck className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-200">Private ID</p>
              <p className="text-[10px] text-slate-400">Your data only</p>
            </div>
            <div className="rounded-2xl bg-slate-800/70 border border-slate-700/60 p-3">
              <Cloud className="w-4 h-4 text-indigo-400 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-200">Firebase Sync</p>
              <p className="text-[10px] text-slate-400">Auto cloud save</p>
            </div>
            <div className="rounded-2xl bg-slate-800/70 border border-slate-700/60 p-3">
              <Smartphone className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <p className="text-[11px] font-bold text-slate-200">Mobile App</p>
              <p className="text-[10px] text-slate-400">Install & offline</p>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-3 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Sign In with Google ID CTA */}
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-100 active:scale-[0.99] text-slate-900 font-extrabold text-sm flex items-center justify-center gap-3 shadow-lg transition-all disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
                  <span>Signing in with Firebase...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>Sign in with Google ID</span>
                </>
              )}
            </button>

            <div className="pt-1 flex justify-center">
              <PWAInstallButton variant="full" className="w-full bg-slate-800 hover:bg-slate-700 border border-slate-700" />
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] text-slate-400 leading-relaxed">
            Sign in with your Google ID to access and sync your entire UPSC study register, timetable, diary, and roadmap across mobile and desktop via Firebase.
          </p>
        </div>
      </div>
    </div>
  );
};
