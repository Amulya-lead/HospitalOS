import React, { useState, useEffect } from 'react';
import { 
  Lock, 
  ArrowRight, 
  ArrowLeft, 
  AlertCircle,
  KeyRound,
  Mail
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

  // Admin / Sector Credentials Form State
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
        setErrorMsg(localRes.error || res.error || 'Authentication failed. Please verify your email and password.');
        return;
      }

      onLoginSuccess('admin');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-4 sm:p-6 text-[#111D12] glide-enter overflow-hidden bg-[#E5E8CE]">
      {/* Background Lighting */}
      <div 
        aria-hidden="true" 
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(120, 149, 117, 0.28) 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 85% 95%, rgba(120, 149, 117, 0.20) 0%, transparent 60%)'
        }}
      />

      {/* Top Header */}
      <div className="relative z-10 max-w-4xl w-full mx-auto flex items-center justify-between pb-4">
        <BrandLogo variant="light" size="md" subtitle="Hospital Operating System" />

        <button
          onClick={onNavigateHome}
          className="px-4 py-2 rounded-full border-2 border-[#1D3B23]/25 bg-white hover:bg-[#1D3B23] hover:text-white text-xs font-extrabold text-[#111D12] flex items-center gap-2 transition-all duration-200 shadow-sm glidable glidable-pill"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* Main Login Card - High Contrast Pure White Container */}
      <div className="relative z-10 max-w-md w-full mx-auto my-auto overflow-hidden bg-white rounded-3xl border-2 border-[#1D3B23]/15 shadow-2xl p-6 sm:p-8 space-y-6 glidable-card">
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-[#FFF5F5] border-2 border-[#E57373] text-[#991B1B] text-xs flex items-start gap-2.5 animate-in fade-in shadow-xs">
            <AlertCircle className="w-4 h-4 text-[#991B1B] flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed font-bold">{errorMsg}</p>
          </div>
        )}

        {/* Form Container */}
        <div className="space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] border-2 border-[#1D3B23]/20 text-[#1D3B23] flex items-center justify-center mx-auto shadow-xs">
              <KeyRound className="w-5 h-5 text-[#1D3B23]" />
            </div>
            <h2 className="font-display text-2xl font-black text-[#111D12]">
              Login
            </h2>
          </div>

          <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-[#111D12] uppercase tracking-[0.06em] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#1D3B23]" />
                <span>Email Address *</span>
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@hospital.com"
                className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono placeholder-[#758A73] focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/20 transition font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-[#111D12] uppercase tracking-[0.06em] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#1D3B23]" />
                  <span>Password *</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-[#1D3B23] hover:underline font-extrabold"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono placeholder-[#758A73] focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/20 transition font-semibold"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all duration-200 glidable glidable-pill active:scale-[0.98] disabled:opacity-50 border border-white/20"
            >
              {isSubmitting ? (
                <span>Authenticating Workspace...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
