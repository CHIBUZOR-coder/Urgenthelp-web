import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { fallbackAvatarUrl } from '@/lib/avatar';

// No `capture` attribute on the file input, so the OS chooser offers both
// "Take Photo" and "Choose from Library" — same reasoning as PhotoAddTile.
export function EditableAvatar({
  src,
  size = 'w-14 h-14',
  fallbackSeed,
  onUpload,
}: {
  src: string;
  size?: string;
  // Identifies the user for a deterministic external placeholder if `src`
  // fails to load (e.g. the backend's current /storage 404 bug) — falls back
  // to `src` itself if omitted, so existing callers keep compiling.
  fallbackSeed?: string;
  onUpload?: (file: File) => Promise<void>;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [broken, setBroken] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Clear the optimistic preview and any stale broken-state once a new
  // server-provided URL arrives.
  useEffect(() => {
    setPreview(null);
    setBroken(false);
  }, [src]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    if (!onUpload) return;

    setUploading(true);
    try {
      await onUpload(file);
    } catch {
      setPreview(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => !uploading && inputRef.current?.click()}
      aria-label="Change profile photo"
      className={`relative ${size} shrink-0`}
    >
      <img
        src={preview ?? (broken && fallbackSeed ? fallbackAvatarUrl(fallbackSeed) : src)}
        alt=""
        onError={() => setBroken(true)}
        className="w-full h-full rounded-full object-cover"
      />
      {uploading ? (
        <span className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
          <Spinner className="w-4 h-4 text-white" />
        </span>
      ) : (
        <span className="absolute -right-0.5 -bottom-0.5 w-6 h-6 rounded-full bg-brand border-2 border-panel flex items-center justify-center">
          <Camera className="w-3 h-3 text-white" />
        </span>
      )}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </button>
  );
}
