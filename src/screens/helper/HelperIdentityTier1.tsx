import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import {
  getVerificationStatus,
  submitTier1Verification,
  ApiError,
  type VerificationStatusResponse,
} from '@/lib/api';

const MAX_SELFIE_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function HelperIdentityTier1() {
  const navigate = useNavigate();
  const { accessToken, refreshProfile } = useAuth();
  const [status, setStatus] = useState<VerificationStatusResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nin, setNin] = useState('');
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getVerificationStatus(accessToken)
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : 'Could not load verification status.');
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function onSelfieFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSubmitError(null);
    if (file.size > MAX_SELFIE_BYTES) {
      setSubmitError('That photo is larger than 5MB. Please try again with better light instead of a bigger file.');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setSelfieDataUrl(dataUrl);
    setSelfiePreview(dataUrl);
  }

  const ninValid = /^\d{11}$/.test(nin);
  const canSubmit = ninValid && selfieDataUrl && consentAccepted && !submitting;

  async function onSubmit() {
    if (!accessToken || !selfieDataUrl || !canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitTier1Verification(nin, selfieDataUrl, accessToken);
      await refreshProfile().catch(() => {});
      if (result.status === 'rejected') {
        setSubmitError('Your verification could not be confirmed. Double-check your NIN and try a clearer selfie.');
        return;
      }
      navigate('/helper/verify-identity', { replace: true });
    } catch (err) {
      if (await handleSubmitError(err)) return;
      setSubmitError(err instanceof ApiError ? err.message : 'Could not submit your verification. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // The backend currently 502s on every real Tier 1 submission with
  // STORAGE_OPERATION_FAILED, even when the verification itself went
  // through — the only reliable way to tell is that a same-NIN resubmit
  // then comes back 409 VERIFICATION_ALREADY_REVIEWED (confirmed live
  // 2026-12-31, see submitTier1Verification in lib/api.ts). So on exactly
  // that error, retry once automatically rather than surface a raw
  // "Invalid storage object key" to someone who may have actually just
  // passed. Returns true if it resolved the submission (success handled
  // internally), false if the caller should show its own error.
  async function handleSubmitError(err: unknown): Promise<boolean> {
    if (!(err instanceof ApiError) || !accessToken || !selfieDataUrl) return false;
    if (err.code === 'VERIFICATION_ALREADY_REVIEWED') {
      await refreshProfile().catch(() => {});
      navigate('/helper/verify-identity', { replace: true });
      return true;
    }
    if (err.code !== 'STORAGE_OPERATION_FAILED') return false;
    try {
      await submitTier1Verification(nin, selfieDataUrl, accessToken);
      await refreshProfile().catch(() => {});
      navigate('/helper/verify-identity', { replace: true });
      return true;
    } catch (retryErr) {
      if (retryErr instanceof ApiError && retryErr.code === 'VERIFICATION_ALREADY_REVIEWED') {
        await refreshProfile().catch(() => {});
        navigate('/helper/verify-identity', { replace: true });
        return true;
      }
      return false;
    }
  }

  if (status?.is_id_verified) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Verify identity" hideForward />
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">You're already verified — no further action needed.</p>
          <button onClick={() => navigate('/helper/verify-identity')} className="btn btn-primary w-full mt-6">
            Back
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  const pending = status?.latest_verification?.status === 'pending';

  return (
    <FlowScreenShell>
      <FlowHeader title="Verify identity" hideForward />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col pb-8">
        <h2 className="font-display font-semibold text-lg text-ink">NIN + live selfie</h2>
        <p className="text-ink-soft text-sm mt-1">
          This confirms your real identity and unlocks payouts — it's checked automatically, usually in seconds.
        </p>

        {loadError && <p className="text-red-600 text-sm mt-4">{loadError}</p>}

        {pending && (
          <div className="bg-amber-50 rounded-card-lg p-3.5 mt-4 text-amber-800 text-sm">
            Your last submission is still being reviewed. You can submit again if it's been a while.
          </div>
        )}

        <label className="block mt-5">
          <span className="text-ink text-sm font-medium">NIN (11 digits)</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={11}
            value={nin}
            onChange={(e) => setNin(e.target.value.replace(/\D/g, ''))}
            placeholder="12345678901"
            className="mt-1.5 w-full h-12 px-4 rounded-xl border border-line bg-panel text-ink text-base"
          />
        </label>

        <div className="mt-5">
          <span className="text-ink text-sm font-medium">Live selfie</span>
          <button
            type="button"
            onClick={() => cameraInput.current?.click()}
            className="mt-1.5 w-full h-40 rounded-xl border border-dashed border-line bg-panel-2 flex flex-col items-center justify-center gap-2 overflow-hidden"
          >
            {selfiePreview ? (
              <img src={selfiePreview} alt="" className="w-full h-full object-cover" />
            ) : (
              <>
                <Camera className="w-6 h-6 text-ink-faint" />
                <span className="text-ink-soft text-sm">Take a photo</span>
              </>
            )}
          </button>
          <input ref={cameraInput} type="file" accept="image/*" capture="user" className="hidden" onChange={onSelfieFile} />
          <button type="button" onClick={() => libraryInput.current?.click()} className="text-ink-soft text-xs font-medium mt-1.5">
            Choose from device instead
          </button>
          <input ref={libraryInput} type="file" accept="image/*" className="hidden" onChange={onSelfieFile} />
        </div>

        {status?.consent_copy && (
          <label className="flex items-start gap-2.5 mt-5">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 shrink-0"
            />
            <span className="text-ink-soft text-xs">{status.consent_copy}</span>
          </label>
        )}

        {submitError && (
          <p aria-live="polite" className="text-red-600 text-sm mt-4">
            {submitError}
          </p>
        )}

        <div className="mt-auto pt-8">
          <button onClick={onSubmit} disabled={!canSubmit} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Verifying…
              </>
            ) : (
              'Submit'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
