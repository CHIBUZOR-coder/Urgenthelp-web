import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, FileText } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminListVerifications, adminApproveVerification, adminRejectVerification, ApiError, type AdminVerificationItem } from '@/lib/api';

const SCAN_PAGE_SIZE = 50;

// There's no single-verification-by-id endpoint on the backend, so a direct
// link or a page refresh on this route has to find it by scanning pages of
// the real list endpoint rather than guessing — bounded by the list's own
// reported total, so it can't silently miss something that exists.
async function findVerification(verificationId: string, accessToken: string): Promise<AdminVerificationItem | null> {
  let page = 1;
  while (true) {
    const res = await adminListVerifications({ status: null, includeAll: true, page, page_size: SCAN_PAGE_SIZE }, accessToken);
    const found = res.items.find((v) => v.id === verificationId);
    if (found) return found;
    if (page * SCAN_PAGE_SIZE >= res.total) return null;
    page += 1;
  }
}

export function AdminVerificationDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { verificationId } = useParams<{ verificationId: string }>();
  const { accessToken } = useAdminAuth();
  const stateVerification = (location.state as { verification?: AdminVerificationItem } | null)?.verification;
  const [verification, setVerification] = useState<AdminVerificationItem | null>(stateVerification ?? null);
  const [loading, setLoading] = useState(!stateVerification);
  const [acting, setActing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!accessToken || !verificationId) return;
    let cancelled = false;
    if (!stateVerification) setLoading(true);
    findVerification(verificationId, accessToken)
      .then((found) => {
        if (cancelled) return;
        if (found) setVerification(found);
        else if (!stateVerification) setNotFound(true);
      })
      .catch((err) => {
        if (!cancelled && !stateVerification) setError(err instanceof ApiError ? err.message : 'Could not load this submission.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Only re-run for a genuinely different verification; state is a one-time seed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, verificationId]);

  async function approve() {
    if (!accessToken || !verificationId) return;
    setActing(true);
    setError(null);
    try {
      const updated = await adminApproveVerification(verificationId, accessToken);
      setVerification(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not approve this submission.');
    } finally {
      setActing(false);
    }
  }

  async function reject() {
    if (!accessToken || !verificationId || rejectReason.trim().length < 5) return;
    setActing(true);
    setError(null);
    try {
      const updated = await adminRejectVerification(verificationId, rejectReason.trim(), accessToken);
      setVerification(updated);
      setRejecting(false);
      setRejectReason('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reject this submission.');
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

  if (!verification) {
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => navigate(`${ADMIN_BASE}/verifications`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Back to verifications
        </button>
        <p className="text-red-600 text-sm">{notFound ? 'This submission could not be found — it may have already been reviewed.' : error ?? 'Something went wrong.'}</p>
      </div>
    );
  }

  const v = verification;
  const statusBadge =
    v.status === 'approved'
      ? { text: 'Approved', className: 'bg-emerald-100 text-emerald-700' }
      : v.status === 'rejected'
        ? { text: 'Rejected', className: 'bg-red-100 text-red-700' }
        : { text: 'Pending review', className: 'bg-amber-100 text-amber-800' };

  return (
    <div className="p-6 max-w-3xl">
      <button onClick={() => navigate(`${ADMIN_BASE}/verifications`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
        <ChevronLeft className="w-4 h-4" /> Back to verifications
      </button>

      <div className="bg-panel border border-line rounded-card-lg p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display font-semibold text-xl text-ink">{v.user_full_name}</h1>
            <p className="text-ink-soft text-sm mt-0.5">
              {v.user_phone} · <span className="capitalize">{v.user_role}</span>
            </p>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${statusBadge.className}`}>{statusBadge.text}</span>
        </div>

        <div className="mt-5">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Identity document</div>
          <a href={v.document_url} target="_blank" rel="noreferrer" className="block group">
            <img
              src={v.document_url}
              alt={`${v.document_type.replace('_', ' ')} submitted by ${v.user_full_name}`}
              className="w-full max-h-[420px] object-contain bg-panel-2 rounded-card-lg border border-line group-hover:border-brand"
            />
          </a>
          <div className="flex items-center gap-1.5 text-ink-faint text-xs mt-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span className="capitalize">{v.document_type.replace('_', ' ')}</span>
            <span>· Click to open full size</span>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Details to review</div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-ink-faint">Email</dt>
              <dd className="text-ink">{v.user_email ?? '—'} {v.user_email_verified && <span className="text-emerald-600">(verified)</span>}</dd>
            </div>
            <div>
              <dt className="text-ink-faint">Submitted</dt>
              <dd className="text-ink">{new Date(v.created_at).toLocaleString()}</dd>
            </div>
            {v.reviewed_at && (
              <div>
                <dt className="text-ink-faint">Reviewed</dt>
                <dd className="text-ink">{new Date(v.reviewed_at).toLocaleString()}</dd>
              </div>
            )}
          </dl>
          {v.status === 'rejected' && v.rejection_reason && (
            <p className="text-red-600 text-sm mt-3">Rejected: {v.rejection_reason}</p>
          )}
        </div>

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

        {v.status === 'pending' && (
          <div className="mt-5 pt-5 border-t border-line">
            {rejecting ? (
              <div className="flex flex-col gap-2">
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reason for rejection (min 5 characters)"
                  className="bg-white border border-line rounded-xl px-3 h-10 text-sm outline-none focus:border-brand focus:border-2"
                />
                <div className="flex gap-2">
                  <button
                    onClick={reject}
                    disabled={acting || rejectReason.trim().length < 5}
                    className="h-11 px-5 rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {acting ? 'Saving…' : 'Confirm reject'}
                  </button>
                  <button onClick={() => setRejecting(false)} className="h-11 px-5 rounded-xl border border-line text-sm font-semibold text-ink">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button onClick={approve} disabled={acting} className="h-11 px-5 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50">
                  {acting ? 'Saving…' : 'Approve'}
                </button>
                <button onClick={() => setRejecting(true)} disabled={acting} className="h-11 px-5 rounded-xl border border-line text-sm font-semibold text-ink">
                  Reject
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
