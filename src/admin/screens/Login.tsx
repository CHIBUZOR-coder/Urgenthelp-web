import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Spinner } from '@/components/Spinner';
import { ApiError, toApiPhone } from '@/lib/api';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';

export function AdminLogin() {
  const navigate = useNavigate();
  const { isAuthenticated, login } = useAdminAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) return <Navigate to={`${ADMIN_BASE}/overview`} replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(toApiPhone(phone.replace(/\D/g, '')), password);
      navigate(`${ADMIN_BASE}/overview`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm bg-panel border border-line rounded-card-lg p-6">
        <div className="font-display font-semibold text-xl text-ink">Admin sign in</div>
        <p className="text-ink-faint text-xs mt-1">UrgentHelp internal console</p>

        <label className="block mt-5">
          <span className="text-sm font-semibold text-ink">Phone number</span>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="08011122233"
            className="mt-1.5 w-full bg-white border border-line rounded-xl px-4 h-11 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
          />
        </label>

        <label className="block mt-3">
          <span className="text-sm font-semibold text-ink">Password</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full bg-white border border-line rounded-xl px-4 h-11 outline-none text-ink focus:border-brand focus:border-2"
          />
        </label>

        {error && <p className="text-red-600 text-sm mt-3">{error}</p>}

        <button type="submit" disabled={submitting} className="btn btn-primary w-full mt-5 disabled:opacity-50">
          {submitting ? (
            <>
              <Spinner className="w-4 h-4" /> Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
    </div>
  );
}
