import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminListVerifications, ApiError, type AdminVerificationItem } from '@/lib/api';

const PAGE_SIZE = 20;

export function AdminVerifications() {
  const navigate = useNavigate();
  const { accessToken } = useAdminAuth();
  const [items, setItems] = useState<AdminVerificationItem[]>([]);
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    adminListVerifications({ status, page: 1, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (!cancelled) setItems(res.items);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load verifications.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, status]);

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="font-display font-semibold text-xl text-ink">Identity verifications</h1>

      <div className="flex gap-2 mt-4">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`h-9 px-4 rounded-full text-sm font-semibold border capitalize ${
              status === s ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink-soft'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner className="w-6 h-6 text-ink-faint" />
        </div>
      )}
      {!loading && items.length === 0 && <p className="text-ink-soft text-sm mt-6">No submissions here.</p>}

      <div className="flex flex-col gap-3 mt-4">
        {items.map((v) => (
          <div
            key={v.id}
            onClick={() => navigate(`${ADMIN_BASE}/verifications/${v.id}`, { state: { verification: v } })}
            className="bg-panel border border-line rounded-card-lg p-4 cursor-pointer hover:border-brand flex items-center justify-between gap-4"
          >
            <div>
              <div className="font-semibold text-ink text-sm">{v.user_full_name}</div>
              <div className="text-ink-soft text-xs">{v.user_phone} · {v.user_role}</div>
              <div className="text-ink-faint text-xs mt-1 capitalize">{v.document_type.replace('_', ' ')}</div>
            </div>
            {v.status === 'rejected' && v.rejection_reason ? (
              <span className="text-red-600 text-xs shrink-0 max-w-[160px] text-right">{v.rejection_reason}</span>
            ) : (
              <span className="text-brand text-sm font-semibold shrink-0">Review →</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
