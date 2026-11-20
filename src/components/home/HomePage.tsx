import React from 'react';
import { Lock, ArrowRight, Stethoscope, Plus, Users } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

interface HomePageProps {
  onNavigateAdminLogin: () => void;
  onLaunchOS?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigateAdminLogin }) => {
  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center p-6 text-[#142918] overflow-hidden select-none bg-[#E7EFE1]">
      {/* ══════════════════════════════════════════════════════════════════
          1. SOFT CREAM-TO-SAGE AMBIENT RADIAL LIGHTING
          ══════════════════════════════════════════════════════════════════ */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(circle at 50% 32%, #F4F8F0 0%, #E8EFE2 45%, #DCE5D4 100%)
          `
        }}
      />

      {/* ══════════════════════════════════════════════════════════════════
          2. TOP-LEFT ORGANIC FLOWING GREEN WAVE RIBBONS (MATCHING IMAGE)
          ══════════════════════════════════════════════════════════════════ */}
      <div aria-hidden="true" className="fixed top-0 left-0 w-80 sm:w-96 md:w-[480px] h-72 sm:h-80 md:h-96 pointer-events-none z-0">
        <svg viewBox="0 0 480 380" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          {/* Deep Forest Green Base Wave */}
          <path
            d="M-40 -40 H380 C360 80 280 140 220 170 C140 210 100 280 40 330 C-10 370 -40 380 -40 380 Z"
            fill="#16351D"
          />
          {/* Mid Sage Inner Curve with Fine Edge */}
          <path
            d="M-40 -40 H320 C280 70 210 120 150 160 C80 200 40 280 -10 320 C-30 340 -40 350 -40 350 Z"
            fill="#2B5234"
          />
          {/* Subtle Glowing Lime Contour Line */}
          <path
            d="M-30 20 C100 50 200 130 140 220 C100 280 30 330 -30 360"
            stroke="rgba(215, 235, 195, 0.45)"
            strokeWidth="1.5"
            fill="none"
          />
        </svg>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          3. BOTTOM-RIGHT & BOTTOM FLOWING GREEN WAVE RIBBONS
          ══════════════════════════════════════════════════════════════════ */}
      <div aria-hidden="true" className="fixed bottom-0 right-0 w-full md:w-[780px] h-48 sm:h-64 md:h-80 pointer-events-none z-0">
        <svg viewBox="0 0 780 320" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full preserve-3d">
          {/* Main Deep Wave */}
          <path
            d="M-40 340 C140 310 240 280 380 250 C540 210 650 140 820 120 V340 H-40 Z"
            fill="#16351D"
          />
          {/* Supporting Sage Wave Layer */}
          <path
            d="M80 340 C280 300 440 230 620 200 C700 185 760 165 820 140 V340 H80 Z"
            fill="#2B5234"
          />
          {/* Soft Luminous Green Highlight Contour */}
          <path
            d="M-20 315 C160 280 320 250 480 215 C640 180 720 135 800 115"
            stroke="rgba(215, 235, 195, 0.5)"
            strokeWidth="1.5"
            fill="none"
          />
        </svg>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          4. BOTTOM-LEFT HOSPITAL BUILDING ILLUSTRATION (AS IN IMAGE)
          ══════════════════════════════════════════════════════════════════ */}
      <div aria-hidden="true" className="fixed bottom-0 left-0 hidden md:block w-72 lg:w-96 pointer-events-none z-0 opacity-80">
        <svg viewBox="0 0 380 260" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto">
          {/* Distant Faded Wing */}
          <path d="M40 160 L120 130 V250 H40 Z" fill="#D6E0CE" />
          <path d="M120 130 L160 145 V250 H120 Z" fill="#C5D3BC" />

          {/* Main Hospital Central Tower */}
          <path d="M100 100 L200 65 V250 H100 Z" fill="#E4ECE0" />
          <path d="M200 65 L250 82 V250 H200 Z" fill="#CDDAC6" />

          {/* Roof Accent Cap */}
          <path d="M96 100 L200 62 L254 80 L150 118 Z" fill="#F4F8F0" />

          {/* Green Medical Cross on Main Tower */}
          <rect x="142" y="105" width="16" height="42" rx="3" fill="#2E5537" />
          <rect x="129" y="118" width="42" height="16" rx="3" fill="#2E5537" />

          {/* Glass Windows Grid */}
          <g fill="#A7BC9E" opacity="0.6">
            {/* Front Tower Windows */}
            <rect x="115" y="160" width="14" height="20" rx="2" />
            <rect x="135" y="160" width="14" height="20" rx="2" />
            <rect x="155" y="160" width="14" height="20" rx="2" />
            <rect x="175" y="160" width="14" height="20" rx="2" />
            <rect x="115" y="190" width="14" height="20" rx="2" />
            <rect x="135" y="190" width="14" height="20" rx="2" />
            <rect x="155" y="190" width="14" height="20" rx="2" />
            <rect x="175" y="190" width="14" height="20" rx="2" />
          </g>

          {/* Entrance Lobby Canopy */}
          <path d="M125 220 L185 200 V250 H125 Z" fill="#F4F8F0" />
          <rect x="140" y="225" width="22" height="25" rx="1" fill="#2B5234" opacity="0.85" />

          {/* Stylized Landscaping Trees */}
          <circle cx="90" cy="225" r="14" fill="#3B6543" />
          <circle cx="75" cy="230" r="11" fill="#4B7754" />
          <circle cx="215" cy="232" r="12" fill="#3B6543" />
          <circle cx="230" cy="236" r="10" fill="#4B7754" />
        </svg>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          5. FLOATING GLASSMORPHIC CARDS & SCATTERED PARTICLES (AS IN IMAGE)
          ══════════════════════════════════════════════════════════════════ */}
      {/* Top-Left Card: Minimal Stethoscope */}
      <div
        aria-hidden="true"
        className="fixed top-24 left-16 sm:left-28 md:left-36 pointer-events-none z-10 anim-float-gentle"
      >
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/70 backdrop-blur-md shadow-[0_10px_24px_rgba(29,59,35,0.08)] border border-white/80 flex items-center justify-center">
          <Stethoscope className="w-6 h-6 sm:w-7 sm:h-7 text-[#2B5234]" strokeWidth={2} />
        </div>
      </div>

      {/* Top-Right Card: Medical Cross */}
      <div
        aria-hidden="true"
        className="fixed top-20 right-16 sm:right-28 md:right-40 pointer-events-none z-10 anim-float-gentle"
        style={{ animationDelay: '1.5s' }}
      >
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/70 backdrop-blur-md shadow-[0_10px_24px_rgba(29,59,35,0.08)] border border-white/80 flex items-center justify-center">
          <Plus className="w-7 h-7 sm:w-8 sm:h-8 text-[#2B5234]" strokeWidth={3} />
        </div>
      </div>

      {/* Middle-Right: Continuous ECG Heartbeat Line */}
      <div aria-hidden="true" className="fixed top-1/2 right-0 translate-y-[-50%] hidden md:flex items-center pointer-events-none z-0 opacity-75">
        <svg width="240" height="60" viewBox="0 0 240 60" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M0 30 H80 L90 12 L100 48 L110 5 L120 55 L130 30 H240"
            stroke="#638C68"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="anim-ecg"
          />
        </svg>
      </div>

      {/* Lower-Right Card: Team / Users */}
      <div
        aria-hidden="true"
        className="fixed bottom-32 sm:bottom-36 right-16 sm:right-28 md:right-36 pointer-events-none z-10 anim-float-gentle"
        style={{ animationDelay: '3s' }}
      >
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/70 backdrop-blur-md shadow-[0_10px_24px_rgba(29,59,35,0.08)] border border-white/80 flex items-center justify-center">
          <Users className="w-6 h-6 sm:w-7 sm:h-7 text-[#2B5234]" strokeWidth={2} />
        </div>
      </div>

      {/* Subtle Floating Ambient Dots (as in image) */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[32%] left-[18%] w-2 h-2 rounded-full bg-[#2B5234]/40" />
        <div className="absolute top-[22%] left-[45%] w-1.5 h-1.5 rounded-full bg-[#2B5234]/35" />
        <div className="absolute top-[28%] right-[24%] w-2.5 h-2.5 rounded-full bg-[#2B5234]/45" />
        <div className="absolute bottom-[35%] right-[28%] w-2 h-2 rounded-full bg-[#2B5234]/40" />
        <div className="absolute bottom-[28%] left-[34%] w-2.5 h-2.5 rounded-full bg-[#2B5234]/30" />
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          6. CENTERPIECE CONTAINER
          ══════════════════════════════════════════════════════════════════ */}
      <div className="relative z-20 max-w-xl w-full text-center space-y-7 animate-in fade-in duration-700">
        {/* ─── LOGO TILE WITH TILTED 3D GLOWING ORBITAL RINGS ─── */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative anim-float-gentle group cursor-default">
            {/* Soft Ambient Lime-Green Glow aura */}
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-full bg-[#B8E2A8]/45 blur-2xl pointer-events-none"
            />

            {/* 3D Tilted Glowing Orbital Ring 1 with Satellite Bead */}
            <div
              aria-hidden="true"
              className="absolute -inset-8 pointer-events-none flex items-center justify-center anim-tilted-orbit-1"
            >
              <div className="w-36 h-36 rounded-full border border-[#D5ECCB] shadow-[0_0_12px_rgba(184,226,168,0.7)] relative">
                {/* Luminous Satellite Bead */}
                <div className="w-3 h-3 rounded-full bg-white shadow-[0_0_10px_#FFFFFF,0_0_18px_#88D072] absolute -top-1.5 left-1/2 -translate-x-1/2" />
              </div>
            </div>

            {/* 3D Tilted Glowing Orbital Ring 2 (Counter-Tilted) */}
            <div
              aria-hidden="true"
              className="absolute -inset-8 pointer-events-none flex items-center justify-center anim-tilted-orbit-2"
            >
              <div className="w-32 h-32 rounded-full border border-[#D5ECCB]/70 shadow-[0_0_8px_rgba(184,226,168,0.5)] relative">
                <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_#FFFFFF] absolute -bottom-1 left-1/2 -translate-x-1/2" />
              </div>
            </div>

            {/* White Squircle Logo Tile */}
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white shadow-[0_16px_38px_rgba(29,59,35,0.14)] border border-white/90 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
              <BrandLogo variant="light" size="lg" showWordmark={false} />
            </div>
          </div>

          {/* ─── TYPOGRAPHY: HospitalOS ─── */}
          <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-black tracking-tight text-[#16351D] mt-6 leading-none">
            HospitalOS
          </h1>

          {/* Small ECG Heartbeat Line Accent Centered Directly Under Title */}
          <div className="flex items-center justify-center my-2 text-[#2B5234]">
            <svg width="48" height="16" viewBox="0 0 48 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M0 8 H16 L20 2 L24 14 L28 4 L32 8 H48"
                stroke="#2B5234"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* ─── MOTTO & PRESERVED WORDING ─── */}
        <div className="space-y-3">
          <p className="text-xl sm:text-2xl font-black text-[#16351D] tracking-tight leading-snug">
            Autonomous Clinical Operations. Multi-Hospital Governance.
          </p>
          <p className="text-xs sm:text-sm text-[#3A563E] font-medium max-w-md mx-auto leading-relaxed">
            Enterprise hospital operating system for healthcare networks, clinicians, and administrators.
          </p>
        </div>

        {/* ─── PILL LOGIN BUTTON WITH NEON-MINT GLOW ─── */}
        <div className="pt-2 flex justify-center">
          <button
            onClick={onNavigateAdminLogin}
            className="group relative w-full sm:w-auto min-w-[240px] px-8 py-3.5 rounded-full bg-[#16351D] hover:bg-[#0D2212] text-white font-extrabold text-sm tracking-wide shadow-[0_0_28px_rgba(165,225,145,0.45)] hover:shadow-[0_0_40px_rgba(165,225,145,0.7)] flex items-center justify-center gap-3 transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] border border-white/20 cursor-pointer overflow-hidden focus:outline-none focus:ring-4 focus:ring-[#2B5234]/30"
          >
            {/* Subtle Shimmer Beam */}
            <span
              aria-hidden="true"
              className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/15 to-transparent anim-sheen pointer-events-none"
            />

            {/* Lock Icon */}
            <Lock className="w-4 h-4 text-white flex-shrink-0 transition-transform duration-300 group-hover:scale-110" />

            <span className="font-black text-sm tracking-wide">Login</span>

            {/* Right Arrow */}
            <ArrowRight className="w-4 h-4 text-white transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </div>
  );
};
