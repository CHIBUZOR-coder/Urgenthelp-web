import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IdCard, ScanFace, MapPin, Users, ChevronRight } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useAuth } from '@/context/AuthContext';
import { getVerificationStatus } from '@/lib/api';

type DocAction = 'id' | 'selfie' | 'none';

export function HelperVerifyIdentity() {
  const navigate = useNavigate();
  const { accessToken, profile } = useAuth();
  const [idVerified, setIdVerified] = useState(false);
  const [statusError, setStatusError] = useState(false);

  // NOT profile.is_id_verified (from /users/me) — confirmed live 2026-12-31
  // that field only tracks the older admin-reviewed document upload this
  // screen used before, and stays false even after a real Tier 1 approval.
  // The automated Tier 1 (NIN + live selfie) pipeline — the one that
  // actually unlocks bank-account payouts — has its own separate
  // is_id_verified on /verification/status, read here instead.
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getVerificationStatus(accessToken)
      .then((res) => {
        if (!cancelled) setIdVerified(res.is_id_verified);
      })
      .catch(() => {
        if (!cancelled) setStatusError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const DOCS: { icon: typeof IdCard; label: string; done: boolean; action: DocAction }[] = [
    { icon: IdCard, label: 'Government ID (NIN) + selfie', done: idVerified, action: 'id' },
    { icon: ScanFace, label: 'Profile photo', done: false, action: 'selfie' },
    {
      icon: MapPin,
      label: 'Home address',
      done: Boolean(profile?.address || (profile?.latitude != null && profile?.longitude != null)),
      action: 'none',
    },
    { icon: Users, label: 'Guarantor details', done: false, action: 'none' },
  ];

  function openDoc(action: DocAction) {
    if (action === 'id') navigate('/helper/identity-tier1');
    else if (action === 'selfie') navigate('/helper/selfie');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Verify identity" step={3} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">Customers only book verified helpers</h2>
        <p className="text-ink-soft text-sm mt-1">Complete each step below to start receiving job offers.</p>

        {statusError && (
          <p className="text-amber-700 text-xs mt-3 bg-amber-50 rounded-lg px-2.5 py-1.5">
            Couldn't check your verification status just now. If you already submitted your ID, it may still be fine,
            so try again shortly.
          </p>
        )}

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
          {DOCS.map((d) => (
            <button
              key={d.label}
              type="button"
              disabled={d.action === 'none'}
              onClick={() => openDoc(d.action)}
              className="flex items-center gap-3 py-3.5 text-left disabled:cursor-default"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  d.done ? 'bg-emerald-50 text-emerald-700' : 'bg-panel-2 text-ink-soft'
                }`}
              >
                <d.icon className="w-[18px] h-[18px]" />
              </span>
              <span className="flex-1 text-ink text-base font-medium">{d.label}</span>
              {d.done ? (
                <span className="text-emerald-700 text-xs font-bold">Done</span>
              ) : (
                d.action !== 'none' && <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/selfie')} className="btn btn-primary w-full">
            Continue
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
