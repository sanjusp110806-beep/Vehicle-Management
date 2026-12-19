import { useEffect, useState } from 'react';
import { Car, ExternalLink, ShieldCheck, Wrench, Users, FileSpreadsheet, Code2 } from 'lucide-react';
import {
  resolveRedirectSignIn,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase.ts';
import { HERO_DEPOT_IMAGE } from '../lib/images.ts';

interface AuthErrorInfo {
  code?: string;
  message: string;
  showPopupHelp?: boolean;
}

function mapAuthError(err: unknown): AuthErrorInfo {
  const code = (err as { code?: string })?.code;
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'Your browser blocked the Google sign-in popup. Allow popups for this site, open the app in a new tab, or continue with redirect sign-in below.',
        showPopupHelp: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'The Google sign-in window was closed before finishing. Click Sign in with Google to try again.',
        showPopupHelp: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Another sign-in popup is already open. Complete or close it and try again.',
        showPopupHelp: true,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `This domain (${host}) is not yet authorized for Firebase sign-in. Add it under Firebase Console → Authentication → Settings → Authorized domains.`,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'Google Sign-In is not enabled in the Firebase project yet.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error while reaching Google Sign-In. Check your connection and retry.',
      };
    default: {
      const detail = err instanceof Error ? err.message : '';
      return {
        code,
        message: detail
          ? `Sign-in failed (${code ?? 'unknown'}): ${detail}`
          : 'Unable to complete Google sign-in. Try opening the app in a new tab or using redirect sign-in.',
        showPopupHelp: true,
      };
    }
  }
}

export function AuthScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AuthErrorInfo | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    resolveRedirectSignIn().catch((err) => {
      if (err) {
        setError(mapAuthError(err));
      }
    });
  }, []);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setError(mapAuthError(err));
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white">
      {/* Left auth panel */}
      <div className="lg:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 lg:py-14 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#0B1F3A] flex items-center justify-center shrink-0">
            <Car className="w-5 h-5 text-[#F97316]" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap">
            FleetPulse
          </span>
        </div>

        <div className="my-12 max-w-md">
          <p className="text-xs font-semibold tracking-wider text-[#EA580C] uppercase mb-3">
            Smart Vehicle Management System
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F3A] leading-tight tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Run every vehicle, driver, and service schedule from one console.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
            Track live fleet availability, assign licensed drivers, monitor insurance and document
            expiries, print audit-ready reports, and export the companion Java 21 Spring Boot +
            MySQL project.
          </p>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132E52] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 disabled:opacity-70 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#ffffff"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.38-1.02 2.55-2.18 3.33v2.77h3.52c2.06-1.9 3.25-4.7 3.25-8.01 0-.28-.03-.55-.08-.82h-.84Z"
                />
                <path
                  fill="#F97316"
                  d="M12.17 22c2.95 0 5.42-.98 7.23-2.64l-3.52-2.77c-.98.66-2.23 1.05-3.71 1.05-2.85 0-5.27-1.92-6.13-4.51H2.41v2.84C4.21 19.55 7.9 22 12.17 22Z"
                />
                <path
                  fill="#93C5FD"
                  d="M6.04 13.13a6.03 6.03 0 0 1 0-3.86V6.43H2.41a9.99 9.99 0 0 0 0 9.54l3.63-2.84Z"
                />
                <path
                  fill="#E2E8F0"
                  d="M12.17 4.76c1.61 0 3.05.55 4.19 1.64l3.14-3.14C17.59 1.49 15.12.4 12.17.4 7.9.4 4.21 2.85 2.41 6.43l3.63 2.84c.86-2.59 3.28-4.51 6.13-4.51Z"
                />
              </svg>
              <span>{loading ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            {error && (
              <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-3 space-y-2.5">
                <p className="leading-relaxed">{error.message}</p>
                {error.showPopupHelp && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0B1F3A] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open app in new tab
                    </a>
                    <button
                      type="button"
                      onClick={handleRedirectSignIn}
                      className="font-semibold text-[#EA580C] hover:underline cursor-pointer"
                    >
                      Try redirect sign-in
                    </button>
                  </div>
                )}
              </div>
            )}

            <p className="text-xs text-slate-500">
              Your first sign-in initializes an isolated admin workspace pre-loaded with sample
              vehicles, drivers, assignments, and service records stored in SQL.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Insurance & licence alerts</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Driver assignment tracking</span>
          </div>
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Maintenance cost history</span>
          </div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Printable fleet reports</span>
          </div>
          <div className="flex items-center gap-2 col-span-2">
            <Code2 className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Includes Java 21 Spring Boot + MySQL 8 export bundle</span>
          </div>
        </div>
      </div>

      {/* Right photographic hero panel */}
      <div className="hidden lg:flex lg:col-span-7 relative bg-[#0B1F3A] overflow-hidden">
        {!imgFailed ? (
          <img
            src={HERO_DEPOT_IMAGE}
            alt="Modern corporate automotive fleet depot with navy and white commercial vehicles"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#061326] via-[#0B1F3A] to-[#1D4070] flex items-center justify-center">
            <Car className="w-24 h-24 text-white/20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#061326]/90 via-[#061326]/35 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="grid grid-cols-3 gap-6 border-t border-white/20 pt-6">
            <div>
              <p className="text-2xl font-display font-bold tabular-nums">5 Tables</p>
              <p className="text-xs text-slate-300 mt-1">
                Relational SQL schema for users, vehicles, drivers, assignments &amp; service logs
              </p>
            </div>
            <div>
              <p className="text-2xl font-display font-bold tabular-nums">Live CRUD</p>
              <p className="text-xs text-slate-300 mt-1">
                Validated forms, live search, status filtering &amp; real-time alert calculation
              </p>
            </div>
            <div>
              <p className="text-2xl font-display font-bold tabular-nums">Java 21</p>
              <p className="text-xs text-slate-300 mt-1">
                Downloadable Spring Boot, Thymeleaf, Maven &amp; MySQL 8 project guide
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
