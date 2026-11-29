import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IdCard, ScanFace, MapPin, Users, ChevronRight } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { submitIdentityVerification, ApiError } from '@/lib/api';

const MAX_ID_BYTES = 5 * 1024 * 1024;

type DocAction = 'id' | 'selfie' | 'none';

export function HelperVerifyIdentity() {
  const navigate = useNavigate();
  const { accessToken, profile, refreshProfile } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const idVerified = Boolean(profile?.is_id_verified);

  const DOCS: { icon: typeof IdCard; label: string; done: boolean; pending: boolean; action: DocAction }[] = [
    { icon: IdCard, label: 'Government ID (NIN)', done: idVerified, pending: submitted && !idVerified, action: 'id' },
    { icon: ScanFace, label: 'Face match selfie', done: false, pending: false, action: 'selfie' },
    {
      icon: MapPin,
      label: 'Home address',
      done: Boolean(profile?.address || (profile?.latitude != null && profile?.longitude != null)),
      pending: false,
      action: 'none',
    },
    { icon: Users, label: 'Guarantor details', done: false, pending: false, action: 'none' },
  ];

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;

    setError(null);
    if (file.size > MAX_ID_BYTES) {
      setError('That file is larger than 5MB. Please choose a smaller file.');
      return;
    }

    setUploading(true);
    try {
      await submitIdentityVerification('nin', file, accessToken);
      setSubmitted(true);
      await refreshProfile().catch(() => {});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload your ID. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function openDoc(action: DocAction) {
    if (action === 'id') inputRef.current?.click();
    else if (action === 'selfie') navigate('/helper/selfie');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Verify identity" step={3} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">Customers only book verified helpers</h2>
        <p className="text-ink-soft text-sm mt-1">Complete each step below to start receiving job offers.</p>

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
          {DOCS.map((d) => {
            const busy = uploading && d.action === 'id';
            return (
              <button
                key={d.label}
                type="button"
                disabled={busy || d.action === 'none'}
                onClick={() => openDoc(d.action)}
                className="flex items-center gap-3 py-3.5 text-left disabled:cursor-default"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    d.done ? 'bg-emerald-50 text-emerald-700' : d.pending ? 'bg-amber-50 text-amber-700' : 'bg-panel-2 text-ink-soft'
                  }`}
                >
                  <d.icon className="w-[18px] h-[18px]" />
                </span>
                <span className="flex-1 text-ink text-base font-medium">{d.label}</span>
                {busy ? (
                  <Spinner className="w-4 h-4 text-brand" />
                ) : d.done ? (
                  <span className="text-emerald-700 text-xs font-bold">Done</span>
                ) : d.pending ? (
                  <span className="text-amber-700 text-xs font-bold">Pending</span>
                ) : (
                  d.action !== 'none' && <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          className="hidden"
          onChange={onFile}
        />

        {error && (
          <p aria-live="polite" className="text-red-600 text-sm mt-4">
            {error}
          </p>
        )}

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/selfie')} className="btn btn-primary w-full">
            Continue
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
