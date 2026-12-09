import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { checkPhone, toApiPhone, ApiError } from '@/lib/api';

export function HelperPhone() {
  const navigate = useNavigate();
  const { setPhone } = useHelperJob();
  const { phone: setupPhone, setPhone: setAuthPhone, setNotice, setRole, setStep } = useAuthSetup();
  const [value, setValue] = useState(setupPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Phone already has an account — stay here and offer a way to log in
  // instead, rather than navigating the user away from the screen they're
  // actively filling out.
  const [phoneTaken, setPhoneTaken] = useState(false);

  useEffect(() => {
    setRole('helper');
    setStep('phone');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPhoneTaken(false);
    setLoading(true);
    try {
      const { is_registered } = await checkPhone(toApiPhone(value));
      if (is_registered) {
        setPhoneTaken(true);
        return;
      }
      setAuthPhone(value);
      setPhone(value);
      navigate('/helper/name');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify your phone number. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function goToLogin() {
    setAuthPhone(value);
    setNotice('This phone number already has an account. Please log in instead.');
    navigate('/welcome-back');
  }

  // Lets someone realize mid-form they meant to sign up as a customer
  // instead, without losing what they've already typed or backing out to
  // ChooseRole.
  function switchToCustomer() {
    setAuthPhone(value);
    navigate('/phone');
  }

  return (
    <FlowScreenShell>
      <FlowHeader />
      <form onSubmit={submit} className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="w-[52px] h-[52px] rounded-2xl bg-brand flex items-center justify-center text-white font-black font-display text-lg">
          UH
        </div>

        <div className="flex p-1 bg-panel-2 rounded-pill mt-6">
          <button
            type="button"
            onClick={switchToCustomer}
            className="flex-1 h-10 rounded-pill text-sm font-bold text-ink-soft"
          >
            Customer
          </button>
          <span className="flex-1 h-10 rounded-pill text-sm font-bold flex items-center justify-center bg-panel text-ink">
            Helper
          </span>
        </div>

        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-6">
          Let's set up your helper account
        </h1>
        <p className="text-ink-soft text-base mt-2">We'll text you a 6-digit code to confirm it's really you.</p>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-ink">Phone number</span>
          <div className="mt-2 flex items-center gap-2.5 bg-white border-2 border-brand rounded-2xl px-4 h-14">
            <span className="text-ink font-semibold">+234</span>
            <span className="w-px h-6 bg-line" />
            <input
              type="tel"
              required
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value.replace(/\D/g, ''));
                setPhoneTaken(false);
              }}
              placeholder="803 456 7890"
              className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-faint"
            />
          </div>
        </label>

        <div className="flex items-center gap-2.5 mt-4">
          <Lock className="w-[18px] h-[18px] text-ink-soft shrink-0" />
          <p className="text-ink-soft text-sm">Customers only see your number after you accept a job.</p>
        </div>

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
            disabled={value.length < 10 || loading}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {loading ? (
              <>
                <Spinner className="w-4 h-4" /> Checking…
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
