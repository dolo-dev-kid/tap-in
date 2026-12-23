# Tap In Notifications — calls, video calls, messages, friend posts & updates

Wesley's rule (22 Dec 2026): Tap In must send notifications for
calls, video calls, received messages, and when friends make an
update or post anything — to the member's **phone**, their
**email**, or **the app itself**.

## How it works

Every event creates ONE stored in-app notification (MongoDB, bell +
badge, survives Render restarts) and pushes it live over Socket.IO
to open apps. That same row then delivers externally
(`backend/notifications.js` → `deliverExternal`), fire-and-forget so
a message/post/call never breaks because push/email is unconfigured:

| Event | Type | In-app + live | Phone push | Email |
|---|---|---|---|---|
| Incoming audio call | `call` | ✅ + `incoming-call` socket event | ✅ urgent, stays on screen | ✅ always |
| Incoming video call | `video_call` | ✅ + `incoming-call` | ✅ urgent | ✅ always |
| Missed call | `missed_call` | ✅ | ✅ | ✅ always |
| Private/group message | `message` | ✅ | ✅ | only if offline |
| Global chat (online members) | `message` | ✅ | ✅ | only if offline |
| Friend posts | `friend_post` | ✅ all friends | ✅ | only if offline |
| Comment on your post | `post_comment` | ✅ post owner | ✅ | only if offline |
| Friend profile update | `friend_update` | ✅ all friends | ✅ | only if offline |
| Friend request / accepted / online / live | existing types | ✅ | ✅ | only if offline |
| Safety/admin alerts | `safety_flag` | ✅ owners only | ❌ by design | ❌ by design |

Per-member preferences (`GET/PUT /notifications/preferences`):
`push`, `email`, `calls`, `messages`, `posts`, `friendUpdates` —
all default on.

## API

- `GET /notifications` — my notifications + unread count (existing)
- `POST /notifications/:id/read`, `POST /notifications/read-all` (existing)
- `GET /notifications/config` — which legs are actually on
  (booleans + public VAPID key only, never secrets)
- `POST /notifications/subscribe` — register browser Web Push
  subscription `{ endpoint, keys: { p256dh, auth } }`
- `POST /notifications/unsubscribe` — `{ endpoint }` or `{ deviceToken }`
- `POST /notifications/device-token` — native `{ kind: "fcm"|"apns", deviceToken }`
- `GET/PUT /notifications/preferences`
- `GET /health` now includes `notifications: { inApp, liveSocket,
  webPush, email, fcm, apns, ... }` booleans.

Socket events (client → server): `call-user` and `call-missed`
with `{ toUserId | toUsername, kind: "audio"|"video", room, callId }`.
An `offer` carrying `toUserId`/`toUsername` also rings the callee
(deduped by `callId`). Server → callee: `incoming-call`
`{ fromUsername, fromUserId, kind, room, callId }`.

Frontend: `frontend/public/sw.js` (push display, urgent calls use
`requireInteraction` + vibration, click focuses/opens Tap In),
`frontend/src/notifications.js` (opt-in helper), and
`frontend/src/components/PushNotifications.jsx` (toggle UI — mount
it in the bell/profile area; it reports honestly when push is not
configured on the server yet).

## Turning each leg on (env only — never commit secrets)

### In-app + live socket — ON now
No env needed. Works as soon as this code deploys.

### Email — needs SMTP env on the Render backend
Reuses the existing mail path (sender `robinsonwesley206@gmail.com`,
reply-to `legendarylegacy465@gmail.com`): set `SMTP_HOST`,
`SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (Gmail App Password created on
robinsonwesley206 after 2-Step on that account), `SMTP_FROM`,
`SMTP_REPLY_TO`. Until then email is OFF and `/health` says so —
no email is ever faked.

### Web Push (phone, PWA/home-screen app) — ON automatically
`web-push` is a backend dependency. VAPID keys: env
(`VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT`) wins if
set; otherwise the backend generates a pair ONCE and stores it in
MongoDB (`AppSetting` key `vapidKeys`, private key never exposed
or logged), so restarts reuse it and subscriptions keep working.
Member opens Notifications, taps "Turn on phone notifications",
allows permission. iPhone: add Tap In to Home Screen first
(Share → Add to Home Screen, iOS 16.4+), open from there, then
turn on + Allow. Events: signup/join (admins/owner), DM, friend
post picture/song/media, global chat (every member), calls.
Global chat messages are saved to MongoDB before broadcast;
history at `GET /chat/global/messages` (logged-in).
Dead subscriptions (404/410) are pruned automatically.

### Native push (Google Play / App Store builds) — later
Device tokens already register via `/notifications/device-token`.
Sending still needs: FCM — Firebase project, `google-services.json`
in the Android app, `firebase-admin` + `FCM_PROJECT_ID` +
`FCM_SERVICE_ACCOUNT_JSON` (secret) on Render; APNs — Apple
developer key `.p8`, `APNS_KEY_ID`/`APNS_TEAM_ID`/`APNS_PRIVATE_KEY`
(secret) plus the iOS push capability/entitlement. Until then
native rows report `native_push_not_configured` — never faked.
VoIP-grade ringing (CallKit/ConnectionService) is a native-build
step on top of FCM/APNs VoIP pushes.
