import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { requestEmailVerification, verifyEmailOtp, ApiError } from '@/lib/api';

export function VerifyEmail() {
  const navigate = useNavigate();
  const { accessToken, email, markEmailVerified, refreshProfile } = useAuth();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!email || !accessToken) navigate('/account', { replace: true });
  }, [email, accessToken, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const complete = digits.every((d) => d !== '');

  async function send() {
    if (!email || !accessToken || sending) return;
    setError(null);
    setSending(true);
    try {
      await requestEmailVerification(email, accessToken);
      setSent(true);
      setCooldown(42);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send a verification code. Please try again.');
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    send();
  }, []);

  function setDigit(i: number, v: string) {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 5) inputs.current[i + 1]?.focus();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = [...digits];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    inputs.current[Math.min(pasted.length, 5)]?.focus();
  }

  async function submit() {
    if (!complete || verifying || !accessToken) return;
    setError(null);
    setVerifying(true);
    try {
      await verifyEmailOtp(digits.join(''), accessToken);
      markEmailVerified();
      await refreshProfile().catch(() => {});
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify that code. Please try again.');
      setDigits(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  }

  useEffect(() => {
    if (complete && !verifying) submit();
  }, [complete]);

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink">Verify your email</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10 flex flex-col">
        <p className="text-ink-soft text-base">
          {sent ? `We sent a 6-digit code to ${email}.` : `Sending a code to ${email}…`}
        </p>

        <div className="flex gap-2 mt-6 max-w-sm">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onPaste={handlePaste}
              inputMode="numeric"
              maxLength={1}
              autoFocus={i === 0}
              aria-label={`Digit ${i + 1} of 6`}
              className={`flex-1 min-w-0 h-14 text-center text-xl font-display font-semibold bg-white rounded-2xl text-ink outline-none border ${
                i === digits.findIndex((x) => x === '') || (complete && i === 5) ? 'border-2 border-brand' : 'border-line'
              }`}
            />
          ))}
        </div>

        <div className="mt-6">
          <p className="text-ink-soft text-sm">
            {cooldown > 0 ? `Didn't get it? Resend in ${cooldown}s` : "Didn't get it?"}
          </p>
          {cooldown === 0 && (
            <button
              onClick={send}
              disabled={sending}
              className="inline-flex items-center gap-1.5 text-brand font-semibold text-sm mt-1 disabled:opacity-40"
            >
              {sending && <Spinner className="w-3.5 h-3.5" />}
              {sending ? 'Resending…' : 'Resend code'}
            </button>
          )}
        </div>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-8 max-w-sm">
          <button onClick={submit} disabled={!complete || verifying} className="btn btn-primary w-full disabled:opacity-40">
            {verifying ? (
              <>
                <Spinner className="w-4 h-4" /> Verifying…
              </>
            ) : (
              'Verify'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
