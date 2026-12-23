import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, AlertTriangle } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminListDisputes, adminResolveDispute, adminSuspendUser, ApiError, type AdminDisputeItem } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const SCAN_PAGE_SIZE = 50;

// No single-dispute-by-id endpoint either — same bounded-scan fallback as
// the verification detail page, for a direct link or a refresh.
async function findDispute(disputeId: string, accessToken: string): Promise<AdminDisputeItem | null> {
  let page = 1;
  while (true) {
    const res = await adminListDisputes({ status: null, includeAll: true, page, page_size: SCAN_PAGE_SIZE }, accessToken);
    const found = res.items.find((d) => d.id === disputeId);
    if (found) return found;
    if (page * SCAN_PAGE_SIZE >= res.total) return null;
    page += 1;
  }
}

const STATUS_BADGE: Record<AdminDisputeItem['status'], { text: string; className: string }> = {
  open: { text: 'Open', className: 'bg-amber-100 text-amber-800' },
  resolved_completed: { text: 'Resolved · released to helper', className: 'bg-emerald-100 text-emerald-700' },
  resolved_cancelled: { text: 'Resolved · refunded customer', className: 'bg-panel-2 text-ink-soft' },
};

export function AdminDisputeDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { disputeId } = useParams<{ disputeId: string }>();
  const { accessToken } = useAdminAuth();
  const stateDispute = (location.state as { dispute?: AdminDisputeItem } | null)?.dispute;
  const [dispute, setDispute] = useState<AdminDisputeItem | null>(stateDispute ?? null);
  const [loading, setLoading] = useState(!stateDispute);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [outcome, setOutcome] = useState<'release_to_helper' | 'refund_customer' | null>(null);
  const [notes, setNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const [actingSuspend, setActingSuspend] = useState<'customer' | 'helper' | null>(null);
  const [suspendResult, setSuspendResult] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!accessToken || !disputeId) return;
    let cancelled = false;
    if (!stateDispute) setLoading(true);
    findDispute(disputeId, accessToken)
      .then((found) => {
        if (cancelled) return;
        if (found) setDispute(found);
        else if (!stateDispute) setNotFound(true);
      })
      .catch((err) => {
        if (!cancelled && !stateDispute) setError(err instanceof ApiError ? err.message : 'Could not load this dispute.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, disputeId]);

  async function resolve() {
    if (!accessToken || !disputeId || !outcome || notes.trim().length < 5) return;
    setResolving(true);
    setError(null);
    try {
      const updated = await adminResolveDispute(disputeId, outcome, notes.trim(), accessToken);
      setDispute(updated);
      setOutcome(null);
      setNotes('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resolve this dispute.');
    } finally {
      setResolving(false);
    }
  }

  async function suspend(userId: string, who: 'customer' | 'helper') {
    if (!accessToken) return;
    setActingSuspend(who);
    try {
      await adminSuspendUser(userId, accessToken);
      setSuspendResult((r) => ({ ...r, [who]: `${who === 'customer' ? 'Customer' : 'Helper'} suspended.` }));
    } catch (err) {
      setSuspendResult((r) => ({ ...r, [who]: err instanceof ApiError ? err.message : 'Could not suspend this user.' }));
    } finally {
      setActingSuspend(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="w-6 h-6 text-ink-faint" />
      </div>
    );
  }

  if (!dispute) {
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => navigate(`${ADMIN_BASE}/disputes`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Back to disputes
        </button>
        <p className="text-red-600 text-sm">{notFound ? 'This dispute could not be found.' : error ?? 'Something went wrong.'}</p>
      </div>
    );
  }

  const d = dispute;
  const badge = STATUS_BADGE[d.status];
  const openerRole = d.opened_by === d.customer_id ? 'customer' : d.opened_by === d.helper_id ? 'helper' : null;

  return (
    <div className="p-6 max-w-3xl">
      <button onClick={() => navigate(`${ADMIN_BASE}/disputes`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
        <ChevronLeft className="w-4 h-4" /> Back to disputes
      </button>

      <div className="bg-panel border border-line rounded-card-lg p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h1 className="font-display font-semibold text-xl text-ink">{d.category_name ?? 'Service'}</h1>
              <p className="text-ink-faint text-xs">Booking #{d.booking_id.slice(0, 8)} · <span className="capitalize">{d.booking_status.replace('_', ' ')}</span></p>
            </div>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${badge.className}`}>{badge.text}</span>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-line text-sm">
          <div>
            <dt className="text-ink-faint">Customer</dt>
            <dd className="text-ink">{d.customer_name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Helper</dt>
            <dd className="text-ink">{d.helper_name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Agreed price</dt>
            <dd className="text-ink">{d.agreed_price != null ? formatNgn(d.agreed_price) : '—'}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Opened by</dt>
            <dd className="text-ink">{d.opener_name ?? '—'}{openerRole && <span className="text-ink-faint capitalize"> ({openerRole})</span>}</dd>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-1.5">Reason</div>
          <p className="text-ink text-sm capitalize">{d.reason.replace(/_/g, ' ')}</p>
          <div className="text-ink-faint text-xs uppercase tracking-wide mt-3 mb-1.5">Details</div>
          <p className="text-ink-soft text-sm whitespace-pre-wrap">{d.details}</p>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Evidence</div>
          {d.evidence_photo_urls.length === 0 ? (
            <p className="text-ink-soft text-sm">No evidence photos submitted.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {d.evidence_photo_urls.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className="block">
                  <img src={url} alt={`Evidence ${i + 1}`} className="w-full h-28 object-cover rounded-xl border border-line hover:border-brand" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Timeline</div>
          <div className="flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Opened</span>
              <span className="text-ink">{new Date(d.created_at).toLocaleString()}</span>
            </div>
            {d.resolved_at && (
              <div className="flex justify-between">
                <span className="text-ink-soft">Resolved</span>
                <span className="text-ink">{new Date(d.resolved_at).toLocaleString()}</span>
              </div>
            )}
          </div>
          {d.resolution_notes && (
            <p className="text-ink-soft text-sm mt-2 bg-panel-2 rounded-xl p-3">{d.resolution_notes}</p>
          )}
        </div>

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

        {d.status === 'open' && (
          <div className="mt-5 pt-5 border-t border-line">
            <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Resolve dispute</div>
            {outcome ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-ink">
                  {outcome === 'release_to_helper' ? 'Release the agreed price to the helper.' : 'Refund the customer.'}
                </p>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Resolution notes (min 5 characters) — recorded on the booking"
                  rows={3}
                  className="bg-white border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-brand focus:border-2 resize-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={resolve}
                    disabled={resolving || notes.trim().length < 5}
                    className="h-11 px-5 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {resolving ? 'Saving…' : 'Confirm resolution'}
                  </button>
                  <button onClick={() => { setOutcome(null); setNotes(''); }} className="h-11 px-5 rounded-xl border border-line text-sm font-semibold text-ink">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setOutcome('release_to_helper')} className="h-11 px-5 rounded-xl bg-brand text-white text-sm font-semibold">
                  Release to helper
                </button>
                <button onClick={() => setOutcome('refund_customer')} className="h-11 px-5 rounded-xl border border-line text-sm font-semibold text-ink">
                  Refund customer
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Other actions</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => suspend(d.customer_id, 'customer')}
              disabled={actingSuspend === 'customer'}
              className="h-9 px-3.5 rounded-xl border border-line text-sm font-semibold text-ink disabled:opacity-50"
            >
              {actingSuspend === 'customer' ? 'Suspending…' : 'Suspend customer'}
            </button>
            {d.helper_id && (
              <button
                onClick={() => suspend(d.helper_id as string, 'helper')}
                disabled={actingSuspend === 'helper'}
                className="h-9 px-3.5 rounded-xl border border-line text-sm font-semibold text-ink disabled:opacity-50"
              >
                {actingSuspend === 'helper' ? 'Suspending…' : 'Suspend helper'}
              </button>
            )}
          </div>
          {suspendResult.customer && <p className="text-xs text-ink-soft mt-2">{suspendResult.customer}</p>}
          {suspendResult.helper && <p className="text-xs text-ink-soft mt-2">{suspendResult.helper}</p>}
        </div>
      </div>
    </div>
  );
}
