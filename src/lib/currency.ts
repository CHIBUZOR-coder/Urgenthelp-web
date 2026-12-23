// The ₦ (Naira) glyph isn't in the Outfit/Plus Jakarta Sans web font subsets
// this app uses, so the browser silently substitutes a fallback font for
// just that one character. That fallback glyph's metrics crash into the
// digit right after it, rendering like a strikethrough through the amount
// (confirmed live, consistently, across a UX survey of the whole app). A
// thin space after the symbol gives it room without a visible gap.
export function formatNgn(amount: number): string {
  return `₦ ${amount.toLocaleString()}`;
}
