// Deterministic, locally-generated placeholder avatar (an inline SVG data
// URI) — used when a real profile photo is missing, or its URL fails to
// load (e.g. the backend's current /storage 404 bug — see UserAvatar.tsx's
// onError handling). Previously fetched from a third-party image service
// (i.pravatar.cc); replaced after confirming it can be blocked by common
// ad/privacy browser extensions, which left candidate avatars broken with
// no further fallback. A local SVG never makes a network request at all,
// so it can't fail to load for that reason. The same seed always produces
// the same color/initial, so a given person's placeholder stays stable.
const COLORS = ['#1E4BB8', '#06B6D4', '#16A34A', '#DC2626', '#F59E0B', '#7C3AED', '#DB2777'];

function hashSeed(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function initialFor(seed: string, name?: string | null) {
  const trimmed = name?.trim();
  if (trimmed) return trimmed.charAt(0).toUpperCase();
  // No name to work with (seed is often a UUID/phone at this call site) —
  // still deterministic and stable, just less meaningful than a real
  // initial would be.
  const alnum = seed.match(/[a-zA-Z0-9]/);
  return (alnum?.[0] ?? '?').toUpperCase();
}

export function fallbackAvatarUrl(seed: string, name?: string | null) {
  const color = COLORS[hashSeed(seed) % COLORS.length];
  const initial = initialFor(seed, name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
    <circle cx="48" cy="48" r="48" fill="${color}"/>
    <text x="48" y="48" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="40" font-weight="600" fill="white">${initial}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
