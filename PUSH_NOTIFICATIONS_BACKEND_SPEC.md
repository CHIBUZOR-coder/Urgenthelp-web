# Backend requirement: Web Push notifications

## Context

The frontend (UrgentHelp web app) is now an installable PWA. It already has a working **notification preferences** system via two endpoints that already exist and work:

- `GET /api/v1/notifications/preferences`
- `PUT /api/v1/notifications/preferences`

These return/accept a list of `{ channel, event_type, enabled }` objects — e.g. `{ "channel": "push", "event_type": "booking.matched", "enabled": true }`. This tells the backend *whether* a user wants push for a given event. **What's missing is *where to send it*.** There is currently no endpoint for the frontend to register a device/browser so the backend can actually deliver a push to it. Without that, "push" preference toggles don't do anything today.

This document specifies the three things needed to close that gap: (1) a keypair the backend owns, (2) two new endpoints so the frontend can register/unregister a device, (3) backend logic to actually send a push when something happens.

Web Push is a W3C standard. Every subscription is tied to a specific browser install on a specific device — a user with the PWA installed on 2 phones will have 2 separate subscriptions, both should receive the push.

---

## 1. Generate a VAPID keypair

VAPID (Voluntary Application Server Identification) is how a push server proves to browsers (Chrome/FCM, Firefox, Safari/APNs-via-webkit) that it's allowed to send to a subscription. You generate **one keypair for the whole app** (not per-user), store the private key as a server secret, and expose the public key.

If the backend is Python/FastAPI, the `py-vapid` or `pywebpush` package can generate this:

```bash
pip install py-vapid
vapid --gen
# produces private_key.pem / public_key.pem
```

Expose the public key to the frontend either via:
- A new `GET /api/v1/notifications/push/public-key` endpoint returning `{ "public_key": "<base64url string>" }`, **or**
- Just hand the public key string to the frontend team directly to hardcode as a build-time env var.

Either is fine — a dedicated endpoint is slightly more flexible if the key ever rotates.

---

## 2. New endpoint: register a push subscription

**`POST /api/v1/notifications/push-subscriptions`**
Auth: required (Bearer token, same as every other authenticated endpoint in this API).

### Request body

This is **exactly** what a browser produces when it subscribes — the frontend will send this unmodified:

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/eXaMpLe...",
  "keys": {
    "p256dh": "BN4GvZtEZiZuqFxSKVZ5f...",
    "auth": "k8JV2k73v4b..."
  }
}
```

- `endpoint` (string, required): a unique URL identifying this specific browser/device subscription. Treat it as the natural primary key for a subscription row.
- `keys.p256dh` (string, required): the subscription's public key.
- `keys.auth` (string, required): the subscription's auth secret.

### Behavior

- Associate this subscription with `current_user.id` (from the auth token).
- **Upsert by `endpoint`**: if a row with this exact `endpoint` already exists, update its `keys` and `user_id` (don't error, don't create a duplicate). This matters because browsers can resubscribe silently (e.g. after the user re-grants permission) and will resend the same `endpoint`.
- One user can have **multiple** subscription rows (multiple devices/browsers logged into the same account) — don't assume one-per-user.

### Response

`201 Created` (or `200 OK` on upsert) with no body needed, or echo back the stored row — frontend doesn't need anything specific back.

### Suggested table shape

```
push_subscriptions
  id            uuid, pk
  user_id       uuid, fk -> users.id, indexed
  endpoint      text, unique
  p256dh        text
  auth          text
  created_at    timestamp
  updated_at    timestamp
```

---

## 3. New endpoint: unregister a push subscription

**`DELETE /api/v1/notifications/push-subscriptions`**
Auth: required.

### Request body

```json
{ "endpoint": "https://fcm.googleapis.com/fcm/send/eXaMpLe..." }
```

### Behavior

- Delete the row matching this `endpoint` (and ideally scoped to `current_user.id` — don't let one user delete another's subscription even if they somehow knew the endpoint string).
- If no matching row exists, return `204 No Content` anyway (idempotent — the frontend calls this defensively on logout / permission-revoked, it shouldn't need to check first).

---

## 4. Actually sending the push

This is the part that makes it real. Whenever the backend already fires one of its existing notification events (the same ones that currently trigger SMS/email — e.g. `booking.matched`, `booking.en_route`, `booking.completed`, new message, etc.), it should **also**:

1. Look up that user's `NotificationPreference` row for `(event_type, channel="push")`. If `enabled` is false (or no row / default is off), skip — same rule that already governs SMS/email today.
2. If enabled, look up **all** `push_subscriptions` rows for that user (there may be more than one device).
3. For each subscription, send a Web Push message using the VAPID private key.

### Sending a push (Python example, using `pywebpush`)

```python
from pywebpush import webpush, WebPushException
import json

def send_push(subscription_row, title: str, body: str, url: str = "/"):
    try:
        webpush(
            subscription_info={
                "endpoint": subscription_row.endpoint,
                "keys": {
                    "p256dh": subscription_row.p256dh,
                    "auth": subscription_row.auth,
                },
            },
            data=json.dumps({"title": title, "body": body, "url": url}),
            vapid_private_key=VAPID_PRIVATE_KEY,
            vapid_claims={"sub": "mailto:support@urgenthelp.example"},
        )
    except WebPushException as e:
        # A 404/410 response means the subscription is dead (user uninstalled,
        # cleared site data, etc.) — delete that push_subscriptions row so we
        # stop retrying it forever.
        if e.response is not None and e.response.status_code in (404, 410):
            delete_subscription(subscription_row.endpoint)
```

Suggested payload fields: `title`, `body`, and an optional `url` (deep link so tapping the notification opens the right booking/screen — the frontend's service worker will read `event.notification.data.url` and focus/open that path).

### Example event → push mapping (match whatever event names already exist in the backend's notification system)

| Event | Example title | Example body |
|---|---|---|
| `booking.matched` (helper offered a new job) | "New job nearby" | "Plumbing · Sangotedo" |
| `booking.en_route` | "Your helper is on the way" | "Bidemi is heading to you now" |
| `booking.completed` | "Job complete" | "Your Plumbing job is done" |
| new message | "New message from {name}" | message preview text |

---

## End-to-end test scenario (how to verify this works)

1. Customer opens the installed PWA on their phone, grants notification permission (frontend already does this and calls `POST /push-subscriptions` automatically once granted).
2. Customer **closes the app/browser completely** (not just backgrounds it — fully closed, no tabs open).
3. From a separate device/account, a helper accepts that customer's booking (`booking.matched` → `booking.accepted`, whichever event this backend fires on acceptance).
4. The backend sends a Web Push to every subscription registered for that customer's `user_id`.
5. **Expected result**: the customer's phone shows a real OS-level notification (lock screen / notification shade), even though no browser tab or app process was running — this is the proof it's real push, not just an in-app alert.

If step 5 doesn't happen but `webpush()` didn't raise an exception, check: is the subscription's `endpoint` actually from a supported push service (FCM for Chrome/Edge/Android, autopush for Firefox, web.push.apple.com for Safari)? Is the VAPID `sub` claim a valid `mailto:` or `https:` URL? Some push services reject requests without one.
