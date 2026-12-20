# Tap In AI Sync — Amber + Christina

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
`SERVICE_TOKEN` (same value Amber + Christina + Tap In),
`AMBER_SYNC_URL=https://amber-upzm.onrender.com`, `CHRISTINA_SYNC_URL`,
`SYNC_ADMIN_PIN` (fallback `ADMIN_PIN`), `AI_AGENT_CHECKOUT_URL`,
`PAYMENT_WEBHOOK_SECRET`.

## Tests
`cd backend && node --test tests/aiSync.test.js`
