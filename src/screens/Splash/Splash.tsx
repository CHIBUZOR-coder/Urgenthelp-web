import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { readOnboardingProgress } from '@/context/AuthSetupContext';

// Maps a resumed pre-verification step to where to land. "verify" resumes to
// "name" rather than the OTP screen itself — codes are short-lived and there's
// no client-side resend-on-mount, so re-running register() (idempotent via the
// existing AUTH_PHONE_TAKEN -> /welcome-back fallback) is the safer target.
function resumePath(role: 'customer' | 'helper', step: 'phone' | 'name' | 'verify') {
  const target = step === 'verify' ? 'name' : step;
  return role === 'helper' ? `/helper/${target}` : `/${target}`;
}

export function Splash() {
  const navigate = useNavigate();
  const { isAuthenticated, role, lastKnownPhone } = useAuth();

  useEffect(() => {
    const inProgress = isAuthenticated ? null : readOnboardingProgress();
    const destination = isAuthenticated
      ? role === 'helper'
        ? '/helper/home'
        : '/home'
      : inProgress
        ? resumePath(inProgress.role, inProgress.step)
        : lastKnownPhone
          ? '/welcome-back'
          : '/choose-role';
    const t = setTimeout(() => navigate(destination), 1800);
    return () => clearTimeout(t);
  }, [navigate, isAuthenticated, role, lastKnownPhone]);

  return (
    <div className="min-h-screen bg-brand flex flex-col items-center justify-center px-6 text-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative w-[240px] h-[240px] flex items-center justify-center"
      >
        <span className="absolute inset-0 rounded-full border-2 border-white/15" />
        <span className="absolute inset-6 rounded-full border-2 border-white/25" />
        <span className="absolute inset-12 rounded-full border-2 border-white/40" />
        <div className="w-20 h-20 rounded-2xl bg-white flex items-center justify-center text-brand font-black text-2xl font-display">
          UH
        </div>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="font-display font-semibold text-[40px] leading-[44px] tracking-[-0.0375em] text-white mt-5"
      >
        Urgent Help
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.85 }}
        transition={{ duration: 0.5, delay: 0.45 }}
        className="text-white text-base mt-2"
      >
        Trusted help, right when you need it
      </motion.p>
    </div>
  );
}
