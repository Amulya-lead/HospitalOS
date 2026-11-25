import React, { useState } from 'react';
import {
  Stethoscope,
  Plus,
  Users,
  Shield,
  Crown,
  Sparkles,
  Lock,
  ArrowRight
} from 'lucide-react';

interface HomePageProps {
  onNavigateAdminLogin: () => void;
  onLaunchOS?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigateAdminLogin }) => {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 18;
    const y = (e.clientY / window.innerHeight - 0.5) * 18;
    setParallax({ x, y });
  };

  return (
    <div onMouseMove={handleMouseMove} className="luxe-home-root">
      {/* Ambient Gradient Orbs */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="luxe-orb luxe-orb-1" />
        <div className="luxe-orb luxe-orb-2" />
        <div className="luxe-orb luxe-orb-3" />
      </div>

      {/* Signature Organic Layered Corner Waves (Parallax Enhanced) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 460 420"
        fill="none"
        className="fixed -top-2.5 -left-2.5 w-[340px] sm:w-[460px] h-[310px] sm:h-[420px] z-[1] pointer-events-none transition-transform duration-500 ease-out"
        style={{ transform: `translate3d(${-parallax.x}px, ${-parallax.y}px, 0)` }}
      >
        <path d="M-20 -20 H310 C285 120 165 215 -20 330 Z" fill="#18472b" opacity="0.92" />
        <path d="M-20 -20 H255 C225 95 125 180 -20 275 Z" fill="#0d2a19" />
        <path d="M-10 35 C110 75 165 180 120 315" stroke="rgba(197, 160, 89, 0.45)" strokeWidth="1.5" fill="none" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 680 260"
        fill="none"
        className="fixed -bottom-2.5 -right-2.5 w-[440px] sm:w-[680px] h-[180px] sm:h-[260px] z-[1] pointer-events-none transition-transform duration-500 ease-out"
        style={{ transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)` }}
      >
        <path d="M120 260 C320 215 510 135 690 35 V260 Z" fill="#18472b" opacity="0.9" />
        <path d="M210 260 C395 225 555 155 690 70 V260 Z" fill="#0b2416" />
        <path d="M165 255 C355 205 520 128 685 28" stroke="rgba(197, 160, 89, 0.45)" strokeWidth="1.5" fill="none" />
      </svg>

      {/* Live Travelling ECG Telemetry Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="fixed top-[52%] left-0 w-full h-[120px] -translate-y-1/2 z-[1] pointer-events-none opacity-35"
      >
        <defs>
          <linearGradient id="goldEmeraldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(197,160,89,0)" />
            <stop offset="50%" stopColor="#c5a059" />
            <stop offset="85%" stopColor="#10b981" />
            <stop offset="100%" stopColor="rgba(16,185,129,0)" />
          </linearGradient>
        </defs>
        <path
          fill="none"
          stroke="rgba(22, 64, 40, 0.18)"
          strokeWidth="1.5"
          d="M0,60 L540,60 L558,60 L568,42 L578,78 L590,18 L604,98 L616,48 L628,60 L860,60 L876,45 L886,74 L898,24 L910,92 L922,52 L934,60 L1440,60"
        />
        <path
          className="luxe-ecg-pulse"
          d="M0,60 L540,60 L558,60 L568,42 L578,78 L590,18 L604,98 L616,48 L628,60 L860,60 L876,45 L886,74 L898,24 L910,92 L922,52 L934,60 L1440,60"
        />
      </svg>

      {/* Floating Interactive Clinical Satellites */}
      <div
        className="luxe-floating-tile hidden md:flex top-[16%] left-[10%]"
        style={{ animation: 'luxeFloatBob 6s ease-in-out infinite' }}
      >
        <Stethoscope className="w-5 h-5" />
        <span className="luxe-tile-tooltip left-[76px]">Autonomous Clinical Triage</span>
      </div>

      <div
        className="luxe-floating-tile hidden md:flex top-[15%] right-[11%]"
        style={{ animation: 'luxeFloatBob 7s ease-in-out infinite 1.2s' }}
      >
        <Plus className="w-6 h-6" strokeWidth={2.6} />
        <span className="luxe-tile-tooltip right-[76px]">Multi-Hospital Command</span>
      </div>

      <div
        className="luxe-floating-tile hidden md:flex bottom-[19%] right-[10.5%]"
        style={{ animation: 'luxeFloatBob 6.5s ease-in-out infinite 2.1s' }}
      >
        <Users className="w-5 h-5" />
        <span className="luxe-tile-tooltip right-[76px]">Predictive Workforce &amp; ICU</span>
      </div>

      <div
        className="luxe-floating-tile hidden md:flex bottom-[24%] left-[19%] !w-[52px] !h-[52px] !rounded-[16px]"
        style={{ animation: 'luxeFloatBob 5.8s ease-in-out infinite 0.7s' }}
      >
        <Shield className="w-[18px] h-[18px]" />
        <span className="luxe-tile-tooltip left-[64px]">HIPAA &amp; Zero-Trust Governance</span>
      </div>

      {/* Upgraded Architectural Hospital Emblem (Bottom-Left) */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed bottom-0 left-7 w-[220px] z-[6] pointer-events-none luxe-anim-up"
        style={{ animationDelay: '0.5s' }}
      >
        <svg viewBox="0 0 240 190" fill="none">
          <rect x="18" y="88" width="46" height="96" rx="6" fill="#dce6d7" />
          <rect x="64" y="42" width="96" height="142" rx="10" fill="#e8efe4" stroke="#cbd8c5" strokeWidth="1.5" />
          <rect x="160" y="76" width="44" height="108" rx="6" fill="#d5e1cf" />
          <rect x="106" y="58" width="12" height="32" rx="2" fill="#18472b" />
          <rect x="96" y="68" width="32" height="12" rx="2" fill="#18472b" />
          <g fill="#b8cab0">
            <rect x="80" y="102" width="14" height="18" rx="3" />
            <rect x="105" y="102" width="14" height="18" rx="3" />
            <rect x="130" y="102" width="14" height="18" rx="3" />
            <rect x="80" y="128" width="14" height="18" rx="3" />
            <rect x="105" y="128" width="14" height="18" rx="3" />
            <rect x="130" y="128" width="14" height="18" rx="3" />
          </g>
          <rect x="101" y="156" width="22" height="28" rx="4" fill="#164028" />
          <circle cx="38" cy="172" r="14" fill="#3a6b4c" />
          <circle cx="54" cy="166" r="18" fill="#1e4d31" />
          <circle cx="174" cy="174" r="12" fill="#3a6b4c" />
          <circle cx="192" cy="168" r="16" fill="#1e4d31" />
          <line x1="6" y1="184" x2="230" y2="184" stroke="#b5c7ad" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-4 md:px-12 md:py-6 luxe-anim-down">
        <div
          className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border shadow-[0_8px_24px_rgba(11,36,22,0.05)] text-[12.5px] font-semibold text-[#164028] tracking-wide"
          style={{
            background: 'rgba(255, 255, 255, 0.68)',
            backdropFilter: 'blur(16px)',
            borderColor: 'rgba(255, 255, 255, 0.85)'
          }}
        >
          <span className="luxe-pulse-dot relative w-2 h-2 rounded-full bg-[#10b981]" />
          <span className="truncate max-w-[200px] sm:max-w-none">Hospital Network Synced &bull; 99.998% Uptime</span>
        </div>

        <button
          onClick={onNavigateAdminLogin}
          className="px-4 py-2 rounded-full border border-[#c5a059]/35 bg-white/55 hover:bg-white hover:border-[#c5a059] backdrop-blur-md text-[12.5px] font-semibold text-[#0b2416] inline-flex items-center gap-2 cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(197,160,89,0.18)]"
        >
          <Crown className="w-3.5 h-3.5 text-[#c5a059]" />
          <span>Enterprise SSO</span>
        </button>
      </header>

      {/* Center Hero Stage */}
      <main className="relative z-[15] max-w-[920px] w-full mx-auto px-6 pt-4 pb-9 flex flex-col items-center text-center">
        {/* Orbital Emblem */}
        <div className="relative w-[132px] h-[132px] flex items-center justify-center mb-6 luxe-anim-emblem group">
          <div
            className="absolute w-[118px] h-[118px] rounded-full border border-dashed border-[#164028]/25 pointer-events-none"
            style={{ animation: 'luxeSpinSlow 24s linear infinite' }}
          />
          <div
            className="absolute w-[146px] h-[146px] rounded-full border border-[#c5a059]/30 border-t-[#c5a059] pointer-events-none"
            style={{ animation: 'luxeSpinReverse 18s linear infinite' }}
          >
            <span className="absolute -top-[3.5px] left-1/2 w-[7px] h-[7px] rounded-full bg-[#c5a059] shadow-[0_0_10px_#c5a059]" />
          </div>

          <div
            className="luxe-emblem-card w-[88px] h-[88px] rounded-[26px] border border-white/95 flex items-center justify-center relative overflow-hidden transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2"
            style={{
              background: 'linear-gradient(145deg, #ffffff 0%, #f1f6ef 100%)',
              boxShadow: '0 20px 45px rgba(11, 36, 22, 0.14), 0 0 40px rgba(52, 211, 153, 0.22), inset 0 2px 2px rgba(255, 255, 255, 1)'
            }}
          >
            <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
              <path d="M21 6L36 14L21 22L6 14L21 6Z" fill="#0d2818" />
              <path d="M6 21L21 29L36 21" stroke="#c5a059" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M6 28L21 36L36 28" stroke="#2d6a4f" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        {/* Eyebrow Tag */}
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0b2416]/5 border border-[#c5a059]/40 text-[#164028] text-[11.5px] font-bold tracking-[0.14em] uppercase mb-3.5 luxe-anim-up"
          style={{ animationDelay: '0.25s' }}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#c5a059]" />
          <span>Next-Generation Clinical Operating System</span>
        </div>

        {/* Hero Title */}
        <h1
          className="text-[clamp(3.1rem,6vw,4.75rem)] font-extrabold tracking-[-0.035em] leading-[1.04] mb-2.5 luxe-anim-up"
          style={{
            animationDelay: '0.35s',
            background: 'linear-gradient(135deg, #081c11 0%, #164429 48%, #0b2416 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}
        >
          Hospital
          <span
            className="italic font-bold pr-1"
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              background: 'linear-gradient(135deg, #9e7b36 0%, #c5a059 50%, #876627 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}
          >
            OS
          </span>
        </h1>

        {/* Mini Gold Heartbeat Divider */}
        <div className="mt-1.5 mb-4 luxe-anim-fade">
          <svg width="72" height="20" viewBox="0 0 72 20" fill="none">
            <path d="M2 10H22L27 4L33 17L39 2L44 13L48 10H70" stroke="#c5a059" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Editorial Headline & Subcopy */}
        <h2
          className="text-[clamp(1.25rem,2.3vw,1.65rem)] font-bold text-[#0b2416] leading-[1.32] max-w-[640px] mb-3 luxe-anim-up"
          style={{ animationDelay: '0.48s' }}
        >
          Autonomous Clinical Operations.
          <br />
          Multi-Hospital Governance.
        </h2>

        <p
          className="text-[15.5px] leading-[1.6] text-[#4a6354] max-w-[520px] mb-7 luxe-anim-up"
          style={{ animationDelay: '0.56s' }}
        >
          Enterprise hospital operating system engineered for unified healthcare networks, frontline clinicians, and executive administrators.
        </p>

        {/* Primary CTA Button */}
        <div
          className="flex items-center justify-center luxe-anim-up"
          style={{ animationDelay: '0.64s' }}
        >
          <button onClick={onNavigateAdminLogin} className="luxe-btn-login group min-w-[240px] justify-center">
            <Lock className="w-4 h-4" />
            <span>Login</span>
            <ArrowRight className="w-4 h-4 text-[#e5cfa0] transition-transform duration-300 group-hover:translate-x-1.5" />
          </button>
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
};
