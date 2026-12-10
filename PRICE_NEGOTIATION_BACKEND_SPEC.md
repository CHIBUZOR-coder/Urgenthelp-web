# Backend requirement: price negotiation (customer price pick + helper counter-offer)

## Context

Checked the full booking lifecycle against the live OpenAPI spec — `CreateBookingRequest`, `SelectHelperRequest`, `accept` (takes no body at all), `reschedule` — and **none of them accept a price**. `min_price` / `recommended_price` / `max_price` is a one-time computed range returned when a booking is created; there is no field anywhere for a customer to pick a price within it, and no mechanism for a helper to propose a different one. `agreed_price` on `BookingResponse` has no API path to ever become anything other than whatever the backend sets automatically (currently appears to always end up as `recommended_price`, though we can't fully confirm that without backend visibility).

This means: today, "fair price" is purely informational on both sides. A helper can only accept or decline at a price they have no input into, and a customer has no way to offer less (or more, for urgent jobs) than the system-recommended number. This spec adds both.

---

## 1. Customer picks a price at booking creation

**`POST /api/v1/bookings`** — add one new optional field to `CreateBookingRequest`:

```json
{
  "category_id": "...",
  "address": "...",
  "latitude": 6.52,
  "longitude": 3.38,
  "urgency": "standard",
  "offered_price": 7500
}
```

- `offered_price` (number, optional): must fall within `[min_price, max_price]` for this category/location — reject with `422` if outside that range, same validation style already used elsewhere (e.g. the existing `nearest_landmark` length validation).
- If omitted, behave exactly as today — default to `recommended_price`.
- Store this as the booking's *initial* proposed price. It becomes `agreed_price` once a helper accepts it as-is (see below) — it is **not** `agreed_price` immediately, since a helper might still counter it.

---

## 2. Helper counters the price instead of just accept/decline

Today a helper calls `POST /bookings/{id}/accept` (no body) or `POST /bookings/{id}/decline`. Add a third option:

**`POST /api/v1/bookings/{booking_id}/counter-offer`** — auth required, caller must be one of the booking's currently pending-offer candidates (same population that's allowed to call `/accept` or `/decline` today).

```json
{ "price": 9000 }
```

- `price` (number, required): the helper's proposed price. Reasonable to cap it at some sane multiple of `max_price` (e.g. 150%) to prevent abuse — your call on the exact ceiling.
- Sets this helper's offer (`BookingOfferSummary`) to a new status, e.g. `"countered"`, and stores the proposed price on it (`countered_price` — add this field to `BookingOfferSummary`).
- Does **not** change the booking's own status yet — the customer still needs to respond. Multiple helpers could each have their own pending/countered offers simultaneously (consistent with the existing multi-candidate offer model).

---

## 3. Customer responds to a counter-offer

**`POST /api/v1/bookings/{booking_id}/offers/{offer_id}/accept-counter`** — auth required, caller must be the booking's customer.

- Sets `agreed_price` to that offer's `countered_price`.
- Transitions the booking the same way `select-helper` does today (assigns `helper_id`, moves to `matched`/`accepted` per however that already works) — this endpoint is effectively "select this helper, at their price" in one step.
- Expires/declines every other pending offer on this booking, same cleanup `select-helper` already does.

Declining a counter-offer needs no new endpoint — the existing flow already lets a customer just pick a *different* candidate via `select-helper`, which should implicitly supersede/expire the countered one.

---

## 4. Expose it to the frontend

Add `countered_price: number | null` to `BookingOfferSummary` (returned on `GET /bookings/{id}` and in the `match` response's `offers` array), and widen the `status` enum on that schema to include `"countered"` alongside the existing `pending | accepted | declined | superseded | expired`.

---

## End-to-end test scenario

1. Customer creates a booking with `offered_price: 7000` (within a `6800–9600` range).
2. A matched helper calls `POST /bookings/{id}/counter-offer` with `{"price": 8500}`.
3. Customer calls `GET /bookings/{id}` → sees that helper's offer with `status: "countered"`, `countered_price: 8500`.
4. Customer calls `POST /bookings/{id}/offers/{offer_id}/accept-counter`.
5. **Pass**: `GET /bookings/{id}` now shows `status: "accepted"` (or whatever the existing select-helper flow transitions to), `helper_id` set to that helper, and `agreed_price: 8500` — not the original `7000` and not `recommended_price`, proving the negotiated number is what actually stuck.

This mirrors the existing offer/select-helper model as closely as possible rather than inventing a parallel system, so it should drop into the current booking state machine with minimal disruption.
