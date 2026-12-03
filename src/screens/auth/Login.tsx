import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { login, getMe, toApiPhone, ApiError } from '@/lib/api';

type Role = 'customer' | 'helper';

// Logging in with an existing account: the toggle is cosmetic there, since
// the backend is the source of truth for which role an existing account
// actually is. But tapping "Create an account" from here is a fresh signup,
// so the toggle does drive that path — it seeds AuthSetupContext's role and
// jumps straight into the matching onboarding track.
export function Login() {
  const navigate = useNavigate();
  const { phone, setPhone, setRole, notice, setNotice } = useAuthSetup();
  const { lastKnownPhone, lastKnownRole, setTokens } = useAuth();
  const [selectedRole, setSelectedRole] = useState<Role>(lastKnownRole ?? 'customer');
  const [value, setValue] = useState(phone || lastKnownPhone || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const tokens = await login(toApiPhone(value), password);
      // The backend is the source of truth for role — never the toggle above.
      const { role: apiRole } = await getMe(tokens.access_token);
      const resolvedRole = apiRole === 'helper' ? 'helper' : 'customer';
      setTokens(tokens, resolvedRole, value);
      setRole(resolvedRole);
      setPhone(value);
      setNotice(null);
      navigate(resolvedRole === 'helper' ? '/helper/home' : '/home');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <FlowScreenShell>
      <form onSubmit={submit} className="px-5 md:px-8 pt-8 flex-1 flex flex-col">
        <div className="w-[52px] h-[52px] rounded-2xl bg-brand flex items-center justify-center text-white font-black font-display text-lg">
          UH
        </div>

        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-6">
          Welcome back
        </h1>
        <p className="text-ink-soft text-base mt-2">
          Log in with your phone number and password to pick up where you left off.
        </p>

        {notice && (
          <div aria-live="polite" className="mt-4 rounded-2xl bg-[#EDF2FC] px-4 py-3 text-sm text-ink">{notice}</div>
        )}

        <div className="flex p-1 bg-panel-2 rounded-pill mt-6">
          {(['customer', 'helper'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRole(r)}
              className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${
                selectedRole === r ? 'bg-panel text-ink' : 'text-ink-soft'
              }`}
            >
              {r === 'customer' ? 'Customer' : 'Helper'}
            </button>
          ))}
        </div>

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
              onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
              placeholder="803 456 7890"
              className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-faint"
            />
          </div>
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Password</span>
          <div className="relative mt-2">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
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
        <button
          type="button"
          onClick={() => navigate('/forgot-password')}
          className="text-brand font-semibold text-sm mt-2 self-start"
        >
          Forgot password?
        </button>

        <div className="flex items-center gap-2.5 mt-4">
          <Lock className="w-[18px] h-[18px] text-ink-soft shrink-0" />
          <p className="text-ink-soft text-sm">Your password stays private and encrypted.</p>
        </div>

        {error && <p className="text-red-600 text-sm mt-3">{error}</p>}

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-3">
          <button
            type="submit"
            disabled={value.length < 10 || !password || loading}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {loading ? (
              <>
                <Spinner className="w-4 h-4" /> Logging in…
              </>
            ) : (
              'Log in'
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setRole(selectedRole);
              navigate(selectedRole === 'helper' ? '/helper/onboarding' : '/onboarding');
            }}
            className="text-ink-soft font-semibold text-sm text-center"
          >
            New here? Create an account
          </button>
        </div>
      </form>
    </FlowScreenShell>
  );
}
