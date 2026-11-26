import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export function HelperSelfie() {
  const navigate = useNavigate();
  const { accessToken, uploadProfilePhoto } = useAuth();
  const [capturing, setCapturing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;

    setError(null);
    setPreview(URL.createObjectURL(file));
    setCapturing(true);
    try {
      await uploadProfilePhoto(file);
      navigate('/helper/payout');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload your selfie. Please try again.');
      setCapturing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#173A8F] flex flex-col md:items-center md:justify-center">
      <div className="w-full md:max-w-sm flex flex-col flex-1 md:flex-none md:min-h-[720px] md:rounded-card-lg overflow-hidden relative">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="absolute left-5 top-5 w-11 h-11 rounded-full bg-white/15 flex items-center justify-center text-white z-10"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <div
            className={`w-48 h-64 rounded-full border-4 overflow-hidden relative ${
              capturing ? 'border-emerald-400' : 'border-white/40'
            } transition-colors`}
          >
            {preview ? (
              <img src={preview} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid grid-cols-4 grid-rows-5 gap-2.5 p-4">
                {Array.from({ length: 20 }).map((_, i) => (
                  <span key={i} className="w-1.5 h-1.5 rounded-full bg-white/25 m-auto" />
                ))}
              </div>
            )}
          </div>
          <h1 className="font-display font-semibold text-2xl text-white mt-6">Fit your face in the oval</h1>
          <p className="text-white/75 text-sm mt-2 max-w-xs">In good light, with no sunglasses or hat.</p>
          {error && (
            <p aria-live="polite" className="text-red-200 text-sm mt-3 max-w-xs">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 pb-10 flex flex-col gap-2.5">
          <button
            onClick={() => cameraInput.current?.click()}
            disabled={capturing}
            className="btn btn-primary w-full !bg-white !text-brand disabled:opacity-80"
          >
            {capturing ? (
              <>
                <Spinner className="w-4 h-4" /> Checking…
              </>
            ) : (
              'Take photo'
            )}
          </button>
          <button onClick={() => libraryInput.current?.click()} disabled={capturing} className="text-white/80 font-semibold text-sm disabled:opacity-60">
            Choose from device instead
          </button>
          <input ref={cameraInput} type="file" accept="image/*" capture="user" className="hidden" onChange={onFile} />
          <input ref={libraryInput} type="file" accept="image/*" className="hidden" onChange={onFile} />
        </div>
      </div>
    </div>
  );
}
