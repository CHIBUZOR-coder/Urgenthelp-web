import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminGetUser, adminSuspendUser, adminActivateUser, ApiError, type AdminUserDetailResponse } from '@/lib/api';

export function AdminUserDetail() {
  const navigate = useNavigate();
  const { userId } = useParams<{ userId: string }>();
  const { accessToken } = useAdminAuth();
  const [user, setUser] = useState<AdminUserDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function load() {
    if (!accessToken || !userId) return;
    setLoading(true);
    adminGetUser(userId, accessToken)
      .then(setUser)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this user.'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [accessToken, userId]);

  async function toggleActive() {
    if (!accessToken || !userId || !user) return;
    setActing(true);
    setError(null);
    try {
      const res = user.is_active ? await adminSuspendUser(userId, accessToken) : await adminActivateUser(userId, accessToken);
      setUser((current) => (current ? { ...current, is_active: res.user.is_active } : current));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update this account.');
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="w-6 h-6 text-ink-faint" />
      </div>
    );
  }

  if (!user) {
    return <p className="p-6 text-red-600 text-sm">{error ?? 'User not found.'}</p>;
  }

  return (
    <div className="p-6 max-w-2xl">
      <button onClick={() => navigate(`${ADMIN_BASE}/users`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
        <ChevronLeft className="w-4 h-4" /> Back to users
      </button>

      <div className="bg-panel border border-line rounded-card-lg p-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display font-semibold text-xl text-ink">{user.full_name}</h1>
            <p className="text-ink-soft text-sm capitalize">{user.role}</p>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${user.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
            {user.is_active ? 'Active' : 'Suspended'}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-4 mt-5 text-sm">
          <div>
            <dt className="text-ink-faint">Phone</dt>
            <dd className="text-ink">{user.phone}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Email</dt>
            <dd className="text-ink">{user.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Address</dt>
            <dd className="text-ink">{user.address ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Trust score</dt>
            <dd className="text-ink">{user.trust_score}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">ID verified</dt>
            <dd className="text-ink">{user.is_id_verified ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Active bookings</dt>
            <dd className="text-ink">{user.active_bookings_count}</dd>
          </div>
        </dl>

        {user.helper_profile && (
          <div className="mt-5 pt-5 border-t border-line">
            <h2 className="font-semibold text-ink text-sm mb-2">Helper profile</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-faint">Service radius</dt>
                <dd className="text-ink">{user.helper_profile.service_radius_km} km</dd>
              </div>
              <div>
                <dt className="text-ink-faint">Nearest landmark</dt>
                <dd className="text-ink">{user.helper_profile.nearest_landmark ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-ink-faint">Rating</dt>
                <dd className="text-ink">{user.helper_profile.avg_rating.toFixed(1)} ({user.helper_profile.completed_jobs_count} jobs)</dd>
              </div>
              <div>
                <dt className="text-ink-faint">Categories</dt>
                <dd className="text-ink">{user.helper_profile.categories.map((c) => c.name).join(', ') || '—'}</dd>
              </div>
            </dl>
          </div>
        )}

        {user.latest_verification && (
          <div className="mt-5 pt-5 border-t border-line">
            <h2 className="font-semibold text-ink text-sm mb-2">Latest identity verification</h2>
            <p className="text-sm text-ink-soft capitalize">
              {user.latest_verification.document_type.replace('_', ' ')} · {user.latest_verification.status}
            </p>
          </div>
        )}

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

        <button
          onClick={toggleActive}
          disabled={acting}
          className={`mt-5 h-11 px-5 rounded-xl font-semibold text-sm disabled:opacity-50 ${
            user.is_active ? 'bg-red-600 text-white' : 'bg-brand text-white'
          }`}
        >
          {acting ? 'Saving…' : user.is_active ? 'Suspend account' : 'Activate account'}
        </button>
      </div>
    </div>
  );
}
