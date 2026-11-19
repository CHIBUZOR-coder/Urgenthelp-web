import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { forgotPassword, resetPassword, ApiError } from '@/lib/api';

const RESEND_COOLDOWN = 42;

function parseWaitSeconds(message: string): number | null {
  const match = message.match(/wait (\d+) seconds?/i);
  return match ? Number(match[1]) : null;
}

export function ForgotPassword() {
  const navigate = useNavigate();
  const { email: setupEmail } = useAuthSetup();
  const [phase, setPhase] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState(setupEmail);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await forgotPassword({ email });
      setSentMessage(res.message || 'If an account exists for that email, we have sent a verification code.');
      setCooldown(RESEND_COOLDOWN);
      setPhase('reset');
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not send a verification code. Please try again.';
      const waitSeconds = parseWaitSeconds(message);
      if (waitSeconds) {
        setCooldown(waitSeconds);
      } else {
        setError(message);
      }
    } finally {
      setSending(false);
    }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(code, password);
      setPhase('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset your password. The code may have expired.');
    } finally {
      setResetting(false);
    }
  }

  if (phase === 'done') {
    return (
      <FlowScreenShell>
        <FlowHeader />
        <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
          <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink">
            Password updated
          </h1>
          <p className="text-ink-soft text-base mt-2">
            Your password has been reset. Log in with your new password.
          </p>
          <div className="mt-auto pb-8 pt-8">
            <button onClick={() => navigate('/welcome-back')} className="btn btn-primary w-full">
              Log in
            </button>
          </div>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <FlowHeader />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink">
          Reset your password
        </h1>
        <p className="text-ink-soft text-base mt-2">
          {phase === 'request'
            ? "Enter your email and we'll send you a verification code to reset your password."
            : 'Enter the verification code we emailed you, then choose a new password.'}
        </p>

        {sentMessage && (
          <div aria-live="polite" className="mt-4 rounded-2xl bg-[#EDF2FC] px-4 py-3 text-sm text-ink">{sentMessage}</div>
        )}

        {phase === 'request' && (
          <form onSubmit={sendCode} className="flex-1 flex flex-col">
            <label className="mt-6 block">
              <span className="text-sm font-semibold text-ink">Email</span>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-2 w-full bg-white border-2 border-brand rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint"
              />
            </label>

            {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}
            {!error && cooldown > 0 && (
              <p aria-live="polite" className="text-ink-soft text-sm mt-4">
                Please wait {cooldown}s before requesting another code.
              </p>
            )}

            <div className="mt-auto pb-8 pt-8">
              <button
                type="submit"
                disabled={!email || sending || cooldown > 0}
                className="btn btn-primary w-full disabled:opacity-40"
              >
                {sending ? (
                  <>
                    <Spinner className="w-4 h-4" /> Sending…
                  </>
                ) : cooldown > 0 ? (
                  `Try again in ${cooldown}s`
                ) : (
                  'Send reset instructions'
                )}
              </button>
            </div>
          </form>
        )}

        {phase === 'reset' && (
          <form onSubmit={submitReset} className="flex-1 flex flex-col">
            <label className="mt-6 block">
              <span className="text-sm font-semibold text-ink">Verification code</span>
              <input
                type="text"
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter the code sent to your email"
                className="mt-2 w-full bg-white border-2 border-brand rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint"
              />
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-semibold text-ink">New password</span>
              <div className="relative mt-2">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full bg-white border border-line rounded-2xl pl-4 pr-12 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-semibold text-ink">Confirm new password</span>
              <div className="relative mt-2">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full bg-white border border-line rounded-2xl pl-4 pr-12 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </label>

            <div className="mt-4">
              <p className="text-ink-soft text-sm">
                {cooldown > 0 ? `Didn't get the code? Resend in ${cooldown}s` : "Didn't get the code?"}
              </p>
              {cooldown === 0 && (
                <button
                  type="button"
                  onClick={() => sendCode()}
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 text-brand font-semibold text-sm mt-1 disabled:opacity-40"
                >
                  {sending && <Spinner className="w-3.5 h-3.5" />}
                  {sending ? 'Resending…' : 'Resend code'}
                </button>
              )}
            </div>

            {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

            <div className="mt-auto pb-8 pt-8">
              <button
                type="submit"
                disabled={!code || !password || !confirmPassword || resetting}
                className="btn btn-primary w-full disabled:opacity-40"
              >
                {resetting ? (
                  <>
                    <Spinner className="w-4 h-4" /> Resetting…
                  </>
                ) : (
                  'Reset password'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </FlowScreenShell>
  );
}
