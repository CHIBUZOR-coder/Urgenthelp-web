import { useRef } from 'react';
import { Camera, X } from 'lucide-react';

// Deliberately omits the `capture` attribute on the file input — that's what
// lets the OS show its native chooser with both "Take Photo" and "Choose
// from Library" options, instead of forcing the camera straight open.
export function PhotoAddTile({
  photos,
  onAdd,
  onRemove,
  size = 'w-20 h-20',
}: {
  photos: string[];
  onAdd: (url: string, file?: File) => void;
  onRemove?: (index: number) => void;
  size?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onAdd(URL.createObjectURL(file), file);
    e.target.value = '';
  }

  return (
    <>
      {photos.map((src, i) => (
        <div key={i} className={`${size} relative rounded-2xl overflow-hidden bg-panel-2 shrink-0`}>
          <img src={src} alt="" className="w-full h-full object-cover" />
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(i)}
              aria-label="Remove photo"
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center text-white"
            >
              <X className="w-3 h-3" />
            </button>
          )}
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
