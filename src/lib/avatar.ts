// Deterministic, externally-hosted placeholder avatar — used when a real
// profile photo is missing, or its URL fails to load (e.g. the backend's
// current /storage 404 bug). No local asset or storage needed; the same seed
// always renders the same photo, so a given user's placeholder stays stable
// across sessions until a real photo loads successfully.
export function fallbackAvatarUrl(seed: string) {
  return `https://i.pravatar.cc/150?u=${encodeURIComponent(seed)}`;
}
