import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';

const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const StaffLoginView: React.FC = () => {
  const {
    user,
    staffRole,
    authBusy,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithAccessCode,
    logout,
  } = usePlatform();

  const [identifier, setIdentifier] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !accessCode.trim()) return;
    await signInWithAccessCode(identifier, accessCode);
  };

  return (
    <div className="min-h-screen bg-[#070F1D] text-white grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
      {/* Left Column — Clean Minimalistic Authentication Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 sm:px-12 lg:px-14 py-7 relative z-10 bg-[#070F1D]">
        {/* Top Brand Row */}
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <img
              src="/images/logo.png"
              alt="MFM Guitar Choir"
              loading="lazy"
              decoding="async"
              className="w-9 h-9 rounded-full object-cover bg-white p-0.5 shrink-0"
            />
            <span className="font-display text-base font-semibold text-white tracking-tight">
              MFM <span className="text-[#E879F9]">Guitar Choir</span>
            </span>
          </Link>
        </div>

        {/* Center Auth Form */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
          className="w-full max-w-md mx-auto py-10 space-y-6"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to website</span>
          </Link>

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              <span className="text-white">MFM GTCH </span>
              <span className="text-[#D946EF]">Staff Portal</span>
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed pt-1">
              Authorised personnel only — for GTCH Staff, Regional Leaders, Group Leaders, and
              MFM GTCH Leadership.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 bg-red-950/60 border border-red-400/35 text-xs text-red-200 leading-relaxed"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="staff-identifier"
                className="block text-xs font-semibold text-slate-200"
              >
                Staff Account ID or Email
              </label>
              <input
                id="staff-identifier"
                type="text"
                autoComplete="username"
                required
                placeholder="GTCH-STF-XXXXX or staff email"
                value={identifier}
                onChange={(e) => {
                  if (authError) clearAuthError();
                  setIdentifier(e.target.value);
                }}
                className="w-full px-3.5 py-3 bg-[#0A1628] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:border-[#D946EF] focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-access-code"
                className="block text-xs font-semibold text-slate-200"
              >
                Access Code
              </label>
              <div className="relative">
                <input
                  id="staff-access-code"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="GTCH-XXXX-XXXX-XXXX"
                  value={accessCode}
                  onChange={(e) => {
                    if (authError) clearAuthError();
                    setAccessCode(e.target.value);
                  }}
                  className="w-full pl-3.5 pr-11 py-3 bg-[#0A1628] border border-white/15 text-sm text-white font-mono-tabular placeholder:font-sans placeholder:text-slate-500 focus:border-[#D946EF] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-1"
                >
                  {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3.5 px-4 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <span>{authBusy ? 'Verifying...' : 'Sign in'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Subtle Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-white/12" />
            <span className="px-3 text-[11px] font-medium uppercase tracking-widest text-slate-500">
              OR
            </span>
            <div className="flex-1 border-t border-white/12" />
          </div>

          {/* Authorised Google Sign-In */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="w-full py-3 px-4 bg-[#0A1628] border border-white/15 hover:border-white/35 text-sm font-medium text-white transition-colors cursor-pointer inline-flex items-center justify-center gap-2.5 disabled:opacity-50"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {user && !staffRole && (
              <button
                type="button"
                onClick={logout}
                className="w-full py-2.5 px-4 border border-white/15 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                Sign out ({user.email})
              </button>
            )}
          </div>
        </motion.div>

        {/* Quiet Footer Row */}
        <div className="flex items-center justify-end text-xs text-slate-500 pt-4 border-t border-white/8">
          <div className="flex items-center gap-4">
            <Link to="/programmes#guidelines" className="hover:text-slate-300 transition-colors">
              Guidelines
            </Link>
            <Link to="/connect" className="hover:text-slate-300 transition-colors">
              Administration Help
            </Link>
          </div>
        </div>
      </div>

      {/* Right Column — Full-Bleed Authentic MFM Guitar Choir Photography with Curved Accent Seam */}
      <div className="hidden lg:block lg:col-span-6 xl:col-span-7 relative bg-[#0A1628] overflow-hidden">
        <img
          src="/images/MFM%20GTCH%20CHOIR%201.jpg"
          alt="MFM Guitar Choir worship ministration"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Measured brand navy contrast scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#070F1D]/80 via-[#0A1628]/35 to-[#0A1628]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070F1D]/85 via-transparent to-[#0A1628]/30" />

        {/* Subtle flowing curved seam echoing the reference layout in brand navy & pink */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 1000"
          preserveAspectRatio="none"
          className="absolute left-0 inset-y-0 h-full w-20 pointer-events-none"
        >
          <path d="M0,0 L72,0 C20,300 95,680 42,1000 L0,1000 Z" fill="#070F1D" />
          <path
            d="M72,0 C20,300 95,680 42,1000"
            fill="none"
            stroke="#D946EF"
            strokeOpacity="0.55"
            strokeWidth="2.5"
          />
        </svg>

        {/* Restrained Bottom Anchor */}
        <div className="absolute bottom-8 right-10 left-24 flex items-end justify-between gap-6">
          <p className="font-display text-2xl font-semibold text-white">
            Administration &amp; Registration Workspace
          </p>
          <img
            src="/images/logo.png"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="w-12 h-12 rounded-full object-cover bg-white p-0.5 shrink-0 opacity-90"
          />
        </div>
      </div>
    </div>
  );
};
