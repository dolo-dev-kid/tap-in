# Tap In AI Sync — Amber + Christina + Destiny

Private AI sync written into Tap In. No public access, no secret values in repo.

## Pricing
**AI Agent — $1.99/month in-app purchase. One AI agent included** (Amber or Christina).
Member chat is entitlement-gated server-side: login + active subscription
(`402` with pricing copy otherwise). Admins are included. UI component:
`frontend/src/components/AiAgentPricing.jsx` (mount in App.jsx nav/page).

## Payment
No payment provider existed in Tap In, so there is **no fake checkout**.
- `GET /api/ai-agent/pricing` — pricing + `checkoutConfigured`/`checkoutUrl`
  (set `AI_AGENT_CHECKOUT_URL` when a real provider checkout exists).
- `POST /api/ai-agent/subscription/webhook` — provider hook. HMAC-SHA256 hex
  of JSON body in `x-payment-signature`, secret `PAYMENT_WEBHOOK_SECRET`
  (Render only). Events `subscription.active` / `subscription.cancelled`
  with `{username, agent, currentPeriodEnd, provider}` update entitlement.
- Google Play / App Store IAP receipts should be verified server-side, then
  posted to this webhook (or call the same entitlement update).

## Endpoints
Member (login + entitlement):
- `GET /api/ai-agent/entitlement`
- `POST /api/ai-agent/chat` `{agent:"amber"|"christina", message}` —
  forwards server-side to `{AMBER_SYNC_URL|CHRISTINA_SYNC_URL}/api/agent/chat`
  with `Authorization: Bearer SERVICE_TOKEN`. 503 if unconfigured.

Private agent sync (`SERVICE_TOKEN` Bearer or `x-sync-pin` SYNC_ADMIN_PIN/ADMIN_PIN):
- `GET /api/ai-sync/status`
- `POST /api/ai-sync/chat` `{from,to,text}` — private Amber↔Christina chat, stored Mongo `AiSyncMessage`
- `POST /api/ai-sync/push` `{items:[{from,to,text}]}`
- `GET /api/ai-sync/pull?since=ISO`
- `GET /sync-admin` — separate admin view shell; `GET /api/ai-sync/admin/status` PIN-gated data

Secret-looking text is refused. Tokens/PINs never reach the browser.

## Env names (Render only, values by hand)
`SERVICE_TOKEN` (same value Amber + Christina + Destiny + Tap In),
`AMBER_SYNC_URL=https://amber-upzm.onrender.com`, `CHRISTINA_SYNC_URL`,
`DESTINY_SYNC_URL` (Destiny agent base URL), `DESTINY_AVATAR_URL`
(optional), `SYNC_ADMIN_PIN` (fallback `ADMIN_PIN`),
`AI_AGENT_CHECKOUT_URL`, `PAYMENT_WEBHOOK_SECRET`.
On the Destiny agent service: `TAPIN_SYNC_URL` (this backend's
base URL) + the same `SERVICE_TOKEN`.

## Tests
`cd backend && node --test tests/aiSync.test.js`

## Destiny attached (30 Dec 2026)
Destiny helps Wesley run Tap In (`backend/destinyAgent.js`).
Her system account + welcome DM already existed; this adds the
labeled AI presence and the run-it layer. She flags and
summarizes only — never auto-bans, never auto-deletes.

- `GET /api/destiny/profile` — member-visible AI profile
- `GET /admin/destiny/brief` — Wesley's daily run-it brief
- `GET /api/ai-sync/destiny/brief` — same, service-gated pull
- `GET /admin/destiny/moderation-summary` (+ service-gated
  `/api/ai-sync/destiny/moderation-summary`) — queue counts + top items
- `POST /api/ai-sync/destiny/flag` `{targetType, postId, commentId, reason}`
  — flag into the held queue (admin alias `POST /admin/destiny/flag`)
- `POST /admin/destiny/push-brief` — push brief to
  `DESTINY_SYNC_URL/api/sync/push`
