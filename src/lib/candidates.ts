import type { MatchCandidateSchema, PriceRange } from '@/lib/api';
import type { MatchCandidate } from '@/types';
import { fallbackAvatarUrl } from '@/lib/avatar';

// Maps the real backend's match candidate shape onto the app's existing local
// MatchCandidate type so the current UI (OfferCard, HelperProfile) needs no
// structural changes. Fields with no backend equivalent get an honest,
// clearly-derived placeholder rather than fabricated data:
// - price_quote: the backend has no per-candidate price — every candidate
//   shows the same booking-level recommended price.
// - eta_minutes: not returned by the API — roughly derived from distance_km.
// - years_experience: not returned, and not actually rendered anywhere in the
//   current UI — set to 0.
export function toMatchCandidate(c: MatchCandidateSchema, priceRange: PriceRange | null): MatchCandidate {
  return {
    helper_id: c.helper_id,
    display_name: c.full_name,
    avatar_url: c.profile_photo_url ?? fallbackAvatarUrl(c.helper_id),
    match_score: c.match_score,
    distance_km: c.distance_km,
    eta_minutes: Math.max(5, Math.round(c.distance_km * 3)),
    rating: c.avg_rating,
    years_experience: 0,
    jobs_completed: c.completed_jobs_count,
    price_quote: priceRange?.recommended ?? 0,
    verified: c.is_id_verified,
  };
}
