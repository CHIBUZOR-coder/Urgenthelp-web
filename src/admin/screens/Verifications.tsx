import { useEffect, useState } from 'react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { adminListVerifications, adminApproveVerification, adminRejectVerification, ApiError, type AdminVerificationItem } from '@/lib/api';

const PAGE_SIZE = 20;

export function AdminVerifications() {
  const { accessToken } = useAdminAuth();
  const [items, setItems] = useState<AdminVerificationItem[]>([]);
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  function load() {
    if (!accessToken) return;
    setLoading(true);
    adminListVerifications({ status, page: 1, page_size: PAGE_SIZE }, accessToken)
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load verifications.'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [accessToken, status]);

  async function approve(id: string) {
    if (!accessToken) return;
    setActingId(id);
    setError(null);
    try {
      await adminApproveVerification(id, accessToken);
      setItems((current) => current.filter((v) => v.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not approve this submission.');
    } finally {
      setActingId(null);
    }
  }

  async function reject(id: string) {
    if (!accessToken || rejectReason.trim().length < 5) return;
    setActingId(id);
    setError(null);
    try {
      await adminRejectVerification(id, rejectReason.trim(), accessToken);
      setItems((current) => current.filter((v) => v.id !== id));
      setRejectingId(null);
      setRejectReason('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reject this submission.');
    } finally {
      setActingId(null);
    }
  }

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
          <div key={v.id} className="bg-panel border border-line rounded-card-lg p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-ink text-sm">{v.user_full_name}</div>
                <div className="text-ink-soft text-xs">{v.user_phone} · {v.user_role}</div>
                <div className="text-ink-faint text-xs mt-1 capitalize">{v.document_type.replace('_', ' ')}</div>
              </div>
              <a href={v.document_url} target="_blank" rel="noreferrer" className="text-brand text-sm font-semibold shrink-0">
                View document
              </a>
            </div>

            {v.status === 'pending' && (
              <div className="mt-3 pt-3 border-t border-line">
                {rejectingId === v.id ? (
                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Reason for rejection (min 5 characters)"
                      className="bg-white border border-line rounded-xl px-3 h-9 text-sm outline-none focus:border-brand focus:border-2"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => reject(v.id)}
                        disabled={actingId === v.id || rejectReason.trim().length < 5}
                        className="h-9 px-4 rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-50"
                      >
                        Confirm reject
                      </button>
                      <button onClick={() => setRejectingId(null)} className="h-9 px-4 rounded-xl border border-line text-sm">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => approve(v.id)}
                      disabled={actingId === v.id}
                      className="h-9 px-4 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => setRejectingId(v.id)}
                      disabled={actingId === v.id}
                      className="h-9 px-4 rounded-xl border border-line text-sm font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            )}

            {v.status === 'rejected' && v.rejection_reason && (
              <p className="text-red-600 text-xs mt-2">Rejected: {v.rejection_reason}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
