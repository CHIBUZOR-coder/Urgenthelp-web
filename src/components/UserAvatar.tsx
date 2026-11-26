import { useEffect, useState } from 'react';
import { fallbackAvatarUrl } from '@/lib/avatar';

// Read-only avatar with graceful degradation: falls back to a deterministic
// external placeholder if `src` is missing or fails to load, instead of
// showing a broken-image icon. For the editable (upload-on-tap) version, see
// EditableAvatar.
export function UserAvatar({
  src,
  seed,
  className,
}: {
  src: string | null;
  seed: string;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  return (
    <img
      src={!broken && src ? src : fallbackAvatarUrl(seed)}
      alt=""
      onError={() => setBroken(true)}
      className={className}
    />
  );
}
