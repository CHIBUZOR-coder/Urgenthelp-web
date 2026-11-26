import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { sendOtp, verifyOtp, toApiPhone, maskPhone, ApiError } from '@/lib/api';

export function VerifyCode() {
  const navigate = useNavigate();
  const { phone, role, firstName, lastName, email, setStep } = useAuthSetup();
  const { setTokens } = useAuth();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(42);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!phone) navigate('/phone', { replace: true });
  }, [phone, navigate]);

  useEffect(() => {
    setStep('verify');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const complete = digits.every((d) => d !== '');
  const mins = Math.floor(cooldown / 60);
  const secs = String(cooldown % 60).padStart(2, '0');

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

  useEffect(() => {
    if (complete && !verifying) submit();
  }, [complete]);

  async function submit() {
    if (!complete || verifying) return;
    setError(null);
    setVerifying(true);
    try {
      const tokens = await verifyOtp(toApiPhone(phone), digits.join(''));
      setTokens(tokens, role, phone, `${firstName} ${lastName}`.trim(), email);
      setStep(null); // account is verified now — AuthContext's own persistence takes over
      navigate('/address');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify code. Please try again.');
      setDigits(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  }

  async function resend() {
    if (resending) return;
    setError(null);
    setResending(true);
    try {
      await sendOtp(toApiPhone(phone));
      setCooldown(42);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend code. Please try again.');
    } finally {
      setResending(false);
    }
  }

  return (
    <FlowScreenShell>
      <FlowHeader step={2} totalSteps={3} hideForward />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink">
          Enter the 6-digit code
        </h1>
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          <span className="text-ink-soft text-base">Sent to +234{maskPhone(phone)}</span>
          <button onClick={() => navigate('/phone')} className="text-brand font-semibold text-base">
            Change
          </button>
        </div>

        <div className="flex gap-2 mt-6">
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
            {cooldown > 0 ? `Didn't get it? Resend in ${mins}:${secs}` : "Didn't get it?"}
          </p>
          {cooldown === 0 && (
            <button
              onClick={resend}
              disabled={resending}
              className="inline-flex items-center gap-1.5 text-brand font-semibold text-sm mt-1 disabled:opacity-40"
            >
              {resending && <Spinner className="w-3.5 h-3.5" />}
              {resending ? 'Resending…' : 'Resend code'}
            </button>
          )}
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-2 px-[18px] h-11 rounded-full bg-panel-2 text-ink text-sm font-bold"
          >
            <MessageCircle className="w-4 h-4" />
            Send code by WhatsApp instead
          </button>
        </div>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8">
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
    </FlowScreenShell>
  );
}
