import React, { useState, useEffect } from 'react';
import { 
  Lock, 
  ArrowRight, 
  ArrowLeft, 
  AlertCircle,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  Plus
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { BrandLogo } from '../common/BrandLogo';
import { syncSharedDb } from '../../lib/localAuth';

interface LoginPageProps {
  onNavigateHome: () => void;
  onLoginSuccess: (role?: 'patient' | 'admin') => void;
  initialTab?: 'admin';
}

export const LoginPage: React.FC<LoginPageProps> = ({ 
  onNavigateHome, 
  onLoginSuccess
}) => {
  const { 
    loginWithSupabase, 
    loginWithLocalCredentials
  } = useHospitalOS();

  // Admin / Sector Credentials Form State (Empty by default)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    syncSharedDb();
  }, []);

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (!adminEmail.trim() || !adminPassword.trim()) {
        setErrorMsg('Please enter both your email address and password.');
        return;
      }

      // Sync latest credentials from shared store before authenticating
      await syncSharedDb();

      // 1. Try Local Authentication First (Immediate Offline Response)
      const localRes = loginWithLocalCredentials(adminEmail.trim(), adminPassword.trim());
      if (localRes.success) {
        onLoginSuccess('admin');
        return;
      }

      // 2. Fallback to Cloud Authentication
      const res = await loginWithSupabase(adminEmail.trim(), adminPassword.trim());
      if (!res.success) {
        const displayErr =
          res.error && !res.error.toLowerCase().includes('not configured') && !res.error.toLowerCase().includes('unreachable')
            ? res.error
            : (localRes.error || res.error || 'Authentication failed. Please verify your email and password.');
        setErrorMsg(displayErr);
        return;
      }

      onLoginSuccess('admin');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-4 sm:p-5 text-[#0E2614] overflow-hidden select-none bg-[#E5E8CE]">
      {/* ══════════════════════════════════════════════════════════════════
          LAVISH AMBIENT LIGHTING & SILKY TEXTURE OVERLAYS
          ══════════════════════════════════════════════════════════════════ */}
      {/* Top porcelain radiance */}
      <div 
        aria-hidden="true" 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background: `
            radial-gradient(ellipse 80% 55% at 50% 0%, #FFFFFF 0%, rgba(255, 255, 255, 0.75) 40%, transparent 75%),
            radial-gradient(ellipse 65% 55% at 92% 90%, rgba(120, 149, 117, 0.28) 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 8% 85%, rgba(14, 38, 20, 0.14) 0%, transparent 60%)
          `
        }}
      />

      {/* ══════════════════════════════════════════════════════════════════
          1. ELEGANT EMERALD CORNER WAVES & GLOWING ACCENTS
          ══════════════════════════════════════════════════════════════════ */}
      {/* Top-Left Deep Forest Corner Wave with Luminous Mint Highlight */}
      <div 
        aria-hidden="true" 
        className="fixed top-0 left-0 w-[400px] h-[320px] pointer-events-none z-0 opacity-90 anim-wave-sway-1"
      >
        <svg viewBox="0 0 400 320" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          {/* Subtle translucent shadow ribbon */}
          <path
            d="M-50 -50 H340 C290 75 220 135 160 165 C85 210 45 260 5 305 C-18 330 -50 335 -50 335 Z"
            fill="#789575"
            fillOpacity="0.18"
          />
          {/* Deep Forest Gradient Wave */}
          <path
            d="M-40 -40 H310 C270 65 200 120 145 150 C75 190 40 240 0 285 C-20 310 -40 315 -40 315 Z"
            fill="url(#topWaveGrad)"
          />
          {/* Luminous Neon-Emerald Contour Line */}
          <path
            d="M-20 20 C85 50 155 120 100 200 C65 250 15 285 -20 305"
            stroke="#4ADE80"
            strokeWidth="2.2"
            strokeOpacity="0.85"
            className="filter drop-shadow-[0_0_10px_rgba(74,222,128,0.7)]"
          />
          <defs>
            <linearGradient id="topWaveGrad" x1="0" y1="0" x2="310" y2="310" gradientUnits="userSpaceOnUse">
              <stop stopColor="#082817" />
              <stop offset="0.65" stopColor="#1B4E28" />
              <stop offset="1" stopColor="#789575" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Bottom-Right Deep Forest Corner Wave */}
      <div 
        aria-hidden="true" 
        className="fixed bottom-0 right-0 w-[500px] h-[350px] pointer-events-none z-0 opacity-90 anim-wave-sway-2"
      >
        <svg viewBox="0 0 500 350" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          {/* Translucent Sage Under-Ribbon */}
          <path
            d="M-40 370 C130 320 220 265 320 195 C400 140 450 65 510 15 V370 H-40 Z"
            fill="#789575"
            fillOpacity="0.15"
          />
          {/* Deep Forest Gradient Wave */}
          <path
            d="M-20 370 C145 330 240 275 340 210 C420 155 470 80 520 35 V370 H-20 Z"
            fill="url(#botWaveGrad)"
          />
          {/* Luminous Mint Accent Line */}
          <path
            d="M0 350 C165 315 260 255 360 195 C435 145 480 80 520 40"
            stroke="#A3E635"
            strokeWidth="2"
            strokeOpacity="0.75"
            className="filter drop-shadow-[0_0_8px_rgba(163,230,53,0.6)]"
          />
          <defs>
            <linearGradient id="botWaveGrad" x1="500" y1="350" x2="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop stopColor="#082817" />
              <stop offset="0.7" stopColor="#164E2D" />
              <stop offset="1" stopColor="#789575" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Floating Medical Plus Accents */}
      <div className="fixed pointer-events-none text-[#789575] opacity-35" style={{ top: '14%', right: '15%' }}>
        <Plus size={34} strokeWidth={3} className="animate-pulse" />
      </div>
      <div className="fixed pointer-events-none text-[#789575] opacity-25" style={{ bottom: '18%', left: '12%' }}>
        <Plus size={30} strokeWidth={3} className="animate-pulse" />
      </div>

      {/* Bottom Continuous ECG Waveform */}
      <div className="fixed bottom-10 left-0 w-full md:w-[580px] h-[75px] pointer-events-none z-0 opacity-70">
        <svg viewBox="0 0 580 75" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <path
            d="M0 45 H120 L135 18 L150 65 L165 8 L180 70 L195 45 H580"
            stroke="#789575"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.4"
          />
          <path
            d="M0 45 H120 L135 18 L150 65 L165 8 L180 70 L195 45 H580"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="filter drop-shadow-[0_0_8px_#FFFFFF]"
            strokeDasharray="120 480"
            style={{ animation: 'hospitalEcgPulse 4s linear infinite' }}
          />
        </svg>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          2. LUXURY TOP NAVIGATION BAR
          ═══════════════════════════════════════════════════════════════ */}
      <header className="relative z-20 max-w-5xl w-full mx-auto flex items-center justify-between pb-1">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-white/90 border border-[#789575]/25 shadow-xs backdrop-blur-md">
            <BrandLogo variant="light" size="md" subtitle="Hospital Operating System" />
          </div>
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 border border-[#789575]/30 shadow-xs backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#16A34A]" />
            </span>
            <span className="text-[10.5px] font-bold text-[#14301B]">Multi-Hospital Cluster Online</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateHome}
          className="group px-4 py-1.5 rounded-full border-2 border-[#789575]/35 bg-white/90 hover:bg-[#0E2614] hover:text-white hover:border-[#0E2614] text-xs font-black text-[#0E2614] flex items-center gap-2 transition-all duration-300 shadow-xs backdrop-blur-md hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
          <span>Back to Home</span>
        </button>
      </header>

      {/* ═══════════════════════════════════════════════════════════════
          3. PROPERLY PROPORTIONED, BALANCED & LUXURIOUS AUTHENTICATION CARD
          ═══════════════════════════════════════════════════════════════ */}
      <div className="relative z-20 flex-1 flex items-center justify-center my-auto py-2">
        <div className="relative max-w-[390px] w-full mx-auto">
          {/* Luminous Mint Halo for Crisp 3D Contrast */}
          <div 
            aria-hidden="true" 
            className="absolute -inset-5 rounded-[36px] bg-gradient-to-tr from-[#789575]/30 via-[#4ADE80]/25 to-[#A3E635]/20 blur-2xl opacity-75 pointer-events-none"
          />

          {/* Crisp, Radiant White Porcelain Enamel Card */}
          <div className="relative overflow-hidden bg-white/98 backdrop-blur-3xl rounded-[28px] border-[2px] border-white ring-1 ring-[#789575]/20 shadow-[0_24px_55px_-12px_rgba(10,35,18,0.2),0_8px_20px_-4px_rgba(120,149,117,0.12)] p-5 sm:p-6 space-y-3.5">
            {/* Top Silky Sheen Highlight Accent */}
            <div 
              aria-hidden="true" 
              className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#789575] via-[#4ADE80] to-[#164E2D]"
            />

            {/* Error Alert */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FFF5F5] border-2 border-[#E57373] text-[#991B1B] text-[11px] flex items-start gap-2 animate-in fade-in shadow-xs">
                <AlertCircle className="w-3.5 h-3.5 text-[#991B1B] flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed font-bold">{errorMsg}</p>
              </div>
            )}

            {/* Card Header with 3D Key Icon */}
            <div className="text-center space-y-1 pt-0.5">
              <div className="relative inline-block mb-0.5">
                {/* Rotating 3D Orbital Light Ring */}
                <div 
                  aria-hidden="true" 
                  className="absolute -inset-3 pointer-events-none flex items-center justify-center anim-orbital-rotate"
                >
                  <div className="w-[62px] h-[62px] rounded-full border border-[#789575]/40 shadow-[0_0_12px_rgba(74,222,128,0.35)] relative">
                    <div className="w-2 h-2 rounded-full bg-white shadow-[0_0_6px_#ffffff,0_0_10px_#4ade80] absolute -top-1 left-1/2 -translate-x-1/2" />
                  </div>
                </div>

                {/* Pure White Squircle Key Badge with Ivory/Gold Ambient Glow */}
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-white via-[#F5FAF0] to-[#E5E8CE] border-2 border-[#789575]/35 text-[#0E2614] flex items-center justify-center mx-auto shadow-[0_4px_16px_rgba(120,149,117,0.22)]">
                  <KeyRound className="w-5 h-5 text-[#164E2D]" />
                </div>
              </div>

              <h2 className="text-xl sm:text-[22px] font-black text-[#0A2612] tracking-tight leading-tight">
                Clinical <span className="text-[#1B5E20]">Access</span>
              </h2>
              <p className="text-[11px] font-semibold text-[#4A6B4F] max-w-xs mx-auto">
                Institutional sign-in for clinical operations & governance
              </p>
            </div>

            {/* Form Container */}
            <form onSubmit={handleAdminLoginSubmit} className="space-y-3 pt-0.5">
              {/* Email Address Field (Proper Height, Spacious & Smooth Enamel Texture) */}
              <div className="space-y-1">
                <label className="text-[10.5px] font-black text-[#0E2614] uppercase tracking-[0.06em] flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-[#164E2D]" />
                  <span>Email Address *</span>
                </label>
                <div className="relative flex items-center group">
                  <div className="absolute left-3.5 pointer-events-none text-[#789575] group-focus-within:text-[#164E2D] transition-colors">
                    <Mail className="w-4 h-4 text-[#164E2D]" />
                  </div>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 bg-[#F8FAF6] hover:bg-white border-2 border-[#CCD9BF] rounded-xl text-[13.5px] text-[#0A2612] font-sans placeholder-[#889C86] focus:bg-white focus:outline-none focus:border-[#164E2D] focus:ring-3 focus:ring-[#789575]/20 transition-all duration-200 font-semibold shadow-[0_1px_4px_rgba(20,50,28,0.03),inset_0_1px_2px_rgba(255,255,255,0.9)]"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-black text-[#0E2614] uppercase tracking-[0.06em] flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-[#164E2D]" />
                    <span>Password *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[11px] text-[#164E2D] hover:underline font-extrabold flex items-center gap-1 cursor-pointer py-0.5 px-1 rounded-md"
                  >
                    {showPassword ? <EyeOff size={12} /> : <Eye size={12} />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <div className="relative flex items-center group">
                  <div className="absolute left-3.5 pointer-events-none text-[#789575] group-focus-within:text-[#164E2D] transition-colors">
                    <Lock className="w-4 h-4 text-[#164E2D]" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-11 bg-[#F8FAF6] hover:bg-white border-2 border-[#CCD9BF] rounded-xl text-[13.5px] text-[#0A2612] font-sans placeholder-[#889C86] focus:bg-white focus:outline-none focus:border-[#164E2D] focus:ring-3 focus:ring-[#789575]/20 transition-all duration-200 font-semibold shadow-[0_1px_4px_rgba(20,50,28,0.03),inset_0_1px_2px_rgba(255,255,255,0.9)]"
                  />
                </div>
              </div>

              {/* Executive Sign In Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="group relative w-full h-11 rounded-full bg-gradient-to-r from-[#072413] via-[#164E2D] to-[#072413] hover:from-[#0B351E] hover:via-[#1E6838] hover:to-[#0B351E] text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(7,36,19,0.32)] hover:shadow-[0_12px_28px_rgba(22,78,45,0.4)] transition-all duration-300 active:scale-[0.98] disabled:opacity-50 border border-white/25 cursor-pointer overflow-hidden mt-3"
              >
                {/* Silky sweep sheen on hover */}
                <span className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-25deg] transition-all duration-700 -left-full group-hover:left-[180%] pointer-events-none" />

                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Authenticating...</span>
                  </span>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Empty Balanced Footer */}
      <footer className="relative z-20 max-w-5xl w-full mx-auto py-1" />
    </div>
  );
};
