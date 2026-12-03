import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { register, toApiPhone, ApiError } from '@/lib/api';

export function YourName() {
  const navigate = useNavigate();
  const { phone, role, firstName, lastName, email, setNameFields, setNotice, setPhone, setStep } = useAuthSetup();
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [mail, setMail] = useState(email);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The phone was free when checked on the previous screen, but could have
  // been taken in the meantime (race, or re-submitting after going back) —
  // stay here and offer a way to log in instead, rather than navigating away.
  const [phoneTaken, setPhoneTaken] = useState(false);

  useEffect(() => {
    if (!phone) navigate('/phone', { replace: true });
  }, [phone, navigate]);

  useEffect(() => {
    setStep('name');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPhoneTaken(false);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const apiPhone = toApiPhone(phone);
    try {
      await register({
        phone: apiPhone,
        email: mail,
        full_name: `${first} ${last}`.trim(),
        role,
        password,
      });
      setNameFields(first, last, mail);
      navigate('/verify');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AUTH_PHONE_TAKEN') {
        setPhoneTaken(true);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function goToLogin() {
    setPhone(phone);
    setNotice('This phone number already has an account. Please log in instead.');
    navigate('/welcome-back');
  }

  return (
    <FlowScreenShell>
      <FlowHeader />
      <form onSubmit={submit} className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink">
          What should we call you?
        </h1>
        <p className="text-ink-soft text-base mt-2">Helpers see your first name only.</p>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-ink">First name</span>
          <input
            type="text"
            required
            autoFocus
            value={first}
            onChange={(e) => setFirst(e.target.value)}
            placeholder="Tolu"
            className="mt-2 w-full bg-white border-2 border-brand rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint"
          />
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Last name</span>
          <input
            type="text"
            required
            value={last}
            onChange={(e) => setLast(e.target.value)}
            placeholder="Adeyemi"
            className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
          />
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Email</span>
          <input
            type="email"
            required
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            placeholder="you@example.com"
            className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
          />
          <span className="text-xs text-ink-soft mt-1.5 block">For receipts and account recovery.</span>
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Password</span>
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
          <span className="text-xs text-ink-soft mt-1.5 block">You'll use this with your phone number to log in.</span>
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Confirm password</span>
          <div className="relative mt-2">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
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

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
        {phoneTaken && (
          <div className="mt-4 rounded-2xl bg-[#EDF2FC] px-4 py-3 text-sm text-ink">
            This phone number already has an account.{' '}
            <button type="button" onClick={goToLogin} className="text-brand font-semibold underline">
              Log in instead
            </button>
          </div>
        )}

        <div className="mt-auto pb-8 pt-8">
          <button
            type="submit"
            disabled={!first || !last || !mail || !password || !confirmPassword || loading}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {loading ? (
              <>
                <Spinner className="w-4 h-4" /> Creating account…
              </>
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </form>
    </FlowScreenShell>
  );
}
