// Single source of truth for category-specific booking-request content.
// JobDetails.tsx, WhenAndWhere.tsx, and FairPrice.tsx all read from this
// instead of each hardcoding their own copy of "what questions does this
// service ask" — add a category here and every screen picks it up.
//
// `slug` must match the real backend category slug (GET /api/v1/categories)
// so WhenAndWhere.tsx can resolve a real category_id when creating a booking.

export interface IssueOption {
  id: string;
  name: string;
  desc: string;
  durationHours: number;
}

export interface ServiceCategoryConfig {
  key: string;
  slug: string;
  headerTitle: string;
  issueOptions: IssueOption[];
  hasRoomCounts: boolean;
  extrasOptions: string[];
}

export const SERVICE_CATEGORIES: Record<string, ServiceCategoryConfig> = {
  Cleaning: {
    key: 'Cleaning',
    slug: 'cleaning',
    headerTitle: 'Home cleaning',
    hasRoomCounts: true,
    issueOptions: [
      { id: 'standard', name: 'Standard clean', desc: 'Tidy up, dust, floors, kitchen and bathroom surfaces', durationHours: 2 },
      { id: 'deep', name: 'Deep clean', desc: 'Everything in standard, plus inside cabinets, appliances and scrubbing', durationHours: 4 },
      { id: 'move', name: 'Move-in or move-out', desc: 'An empty home, cleaned top to bottom', durationHours: 6 },
    ],
    extrasOptions: ['Inside fridge', 'Inside oven', 'Balcony', 'Windows'],
  },
  Laundry: {
    key: 'Laundry',
    slug: 'laundry',
    headerTitle: 'Laundry',
    hasRoomCounts: false,
    issueOptions: [
      { id: 'wash-fold', name: 'Wash & fold', desc: 'Everyday laundry, washed, dried and neatly folded', durationHours: 2 },
      { id: 'dry-clean', name: 'Dry cleaning', desc: 'Delicate or structured garments, professionally cleaned', durationHours: 1 },
      { id: 'iron-only', name: 'Iron only', desc: 'Already-clean clothes, pressed and ready to wear', durationHours: 1 },
    ],
    extrasOptions: ['Same-day service', 'Stain treatment', 'Delicate fabrics'],
  },
  Plumbing: {
    key: 'Plumbing',
    slug: 'plumbing',
    headerTitle: 'Plumbing',
    hasRoomCounts: false,
    issueOptions: [
      { id: 'leak', name: 'Leak repair', desc: 'A dripping tap, pipe, or visible water leak', durationHours: 1 },
      { id: 'clog', name: 'Clogged drain', desc: 'A blocked sink, toilet, or drain', durationHours: 1 },
      { id: 'installation', name: 'Installation', desc: 'Fitting a new tap, sink, toilet, or appliance', durationHours: 3 },
      { id: 'other', name: 'Something else', desc: "Describe it and we'll match the right helper", durationHours: 2 },
    ],
    extrasOptions: ['Emergency visit', 'Parts may be needed'],
  },
  Electrical: {
    key: 'Electrical',
    slug: 'electrical_work',
    headerTitle: 'Electrical',
    hasRoomCounts: false,
    issueOptions: [
      { id: 'outage', name: 'Power outage', desc: 'No power to part or all of the property', durationHours: 2 },
      { id: 'wiring', name: 'Wiring issue', desc: 'Faulty switches, sockets, or exposed wiring', durationHours: 2 },
      { id: 'fixture', name: 'Fixture installation', desc: 'Fitting lights, fans, or fixed appliances', durationHours: 2 },
      { id: 'other', name: 'Something else', desc: "Describe it and we'll match the right helper", durationHours: 2 },
    ],
    extrasOptions: ['Emergency visit', 'Parts may be needed'],
  },
  Generator: {
    key: 'Generator',
    slug: 'generator_repair',
    headerTitle: 'Generator',
    hasRoomCounts: false,
    issueOptions: [
      { id: 'wont-start', name: "Won't start", desc: 'The generator fails to power on', durationHours: 1 },
      { id: 'maintenance', name: 'Routine maintenance', desc: 'Servicing, oil change, general upkeep', durationHours: 2 },
      { id: 'installation', name: 'Installation', desc: 'Setting up a new generator', durationHours: 3 },
      { id: 'other', name: 'Something else', desc: "Describe it and we'll match the right helper", durationHours: 2 },
    ],
    extrasOptions: ['Emergency visit', 'Fuel top-up needed'],
  },
};

export const DEFAULT_CATEGORY = 'Cleaning';

function humanizeSlug(slug: string) {
  return slug.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Picked from the "All services" screen (src/screens/request/AllServices.tsx),
// which lists every real backend category (19 as of 2026-12-14), not just
// the 5 with hand-authored issue options/extras below. For one of those
// other 14, `key` arrives as the real backend slug (not a display label) —
// build an honest generic config from it instead of silently falling back
// to Cleaning's irrelevant issue options for, say, a babysitting job. The
// slug is what WhenAndWhere.tsx actually needs to resolve a real
// category_id; everything else here is just reasonable generic copy.
export function getServiceCategory(key: string | null | undefined): ServiceCategoryConfig {
  if (key && SERVICE_CATEGORIES[key]) return SERVICE_CATEGORIES[key];
  if (key) {
    return {
      key,
      slug: key,
      headerTitle: humanizeSlug(key),
      hasRoomCounts: false,
      issueOptions: [
        { id: 'general', name: 'Tell us what you need', desc: "Describe the job and we'll match the right helper", durationHours: 2 },
      ],
      extrasOptions: [],
    };
  }
  return SERVICE_CATEGORIES[DEFAULT_CATEGORY];
}

// Home.tsx's "Book again" card only has a real booking's backend slug
// (BookingResponse.category_slug) to go on, not one of the 5 hand-authored
// labels above. Resolving straight to the slug would still work (the
// generic-fallback branch above handles any slug), but a past Cleaning or
// Laundry booking deserves its own tailored issue options back, not the
// generic "Tell us what you need" — so look up the hand-authored label
// whose own `slug` matches first, and only fall back to the raw slug for
// the 14 categories with no hand-authored entry.
export function categoryKeyForSlug(slug: string): string {
  const entry = Object.values(SERVICE_CATEGORIES).find((c) => c.slug === slug);
  return entry?.key ?? slug;
}
