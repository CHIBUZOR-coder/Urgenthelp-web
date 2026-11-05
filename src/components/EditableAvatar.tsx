import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';

// No `capture` attribute on the file input, so the OS chooser offers both
// "Take Photo" and "Choose from Library" — same reasoning as PhotoAddTile.
export function EditableAvatar({ src, size = 'w-14 h-14' }: { src: string; size?: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setPreview(URL.createObjectURL(file));
    e.target.value = '';
  }

  return (
    <button type="button" onClick={() => inputRef.current?.click()} aria-label="Change profile photo" className={`relative ${size} shrink-0`}>
      <img src={preview ?? src} alt="" className="w-full h-full rounded-full object-cover" />
      <span className="absolute -right-0.5 -bottom-0.5 w-6 h-6 rounded-full bg-brand border-2 border-panel flex items-center justify-center">
        <Camera className="w-3 h-3 text-white" />
      </span>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </button>
  );
}
