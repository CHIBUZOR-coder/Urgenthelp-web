import { useEffect, useState } from 'react';
import { fallbackAvatarUrl } from '@/lib/avatar';

// Read-only avatar with graceful degradation: falls back to a deterministic
// external placeholder if `src` is missing or fails to load, instead of
// showing a broken-image icon. For the editable (upload-on-tap) version, see
// EditableAvatar.
export function UserAvatar({
  src,
  seed,
  name,
  className,
}: {
  src: string | null;
  seed: string;
  // The person's real name, so the placeholder's initial is theirs (like
  // Gmail's avatar) instead of derived from `seed` (often a UUID, used only
  // if this is omitted).
  name?: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  return (
    <img
      src={!broken && src ? src : fallbackAvatarUrl(seed, name)}
      alt=""
      onError={() => setBroken(true)}
      className={className}
    />
  );
}
