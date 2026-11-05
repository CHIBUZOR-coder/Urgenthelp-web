import { useRef } from 'react';
import { Camera } from 'lucide-react';

// Deliberately omits the `capture` attribute on the file input — that's what
// lets the OS show its native chooser with both "Take Photo" and "Choose
// from Library" options, instead of forcing the camera straight open.
export function PhotoAddTile({
  photos,
  onAdd,
  size = 'w-20 h-20',
}: {
  photos: string[];
  onAdd: (url: string) => void;
  size?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onAdd(URL.createObjectURL(file));
    e.target.value = '';
  }

  return (
    <>
      {photos.map((src, i) => (
        <div key={i} className={`${size} rounded-2xl overflow-hidden bg-panel-2 shrink-0`}>
          <img src={src} alt="" className="w-full h-full object-cover" />
        </div>
      ))}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`${size} rounded-2xl border border-dashed border-line bg-panel flex flex-col items-center justify-center gap-1 text-brand shrink-0`}
      >
        <Camera className="w-[22px] h-[22px]" />
        <span className="text-xs font-semibold">Add</span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </>
  );
}
