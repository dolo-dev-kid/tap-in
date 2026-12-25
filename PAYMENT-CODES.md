# Payment Codes — Standing Requirement (Wesley, 2026-12-25)

Applies to: tap-in — Tap In

Every payment option in this project MUST be payable by anyone, on Android and Apple:

1. **QR pay code for every payment option.** Each payment method offered at checkout/order time gets its own scannable QR code that opens that method's PUBLIC pay link or handle page. A customer with any phone camera can pay — no app-specific knowledge needed.
2. **Apple Pay and Google Pay** must be enabled wherever the checkout/payment provider supports them (e.g. Stripe Payment Links / checkout), so customers can pay with the wallet already on their phone.
3. **Public links only.** Repos may contain only public pay links, public handles, and generated QR images of those public links. NEVER credentials, API keys, account numbers, or secrets — those live only in provider environment settings.
4. **No invented links.** A payment option is only listed once Wesley has provided/confirmed its real public pay link or handle. Until then it is marked PENDING — never a placeholder URL presented as working.
5. Where a store already shows payment handles (e.g. merch store order flow), generate the QR from the confirmed public link for that handle and show it next to the option.

## Status — Tap In (checked 2026-12-25)

Payment options named today (in `PAYMENTS.md`, for Tap In services, subscriptions, and merchandise offered through Tap In):

| Payment option | What exists today | Public pay link | QR pay code |
|---|---|---|---|
| Venmo | Handle/link listed in `PAYMENTS.md` | ✅ Confirmed: https://venmo.com/u/Wesley-Robinson-110 | ✅ Ready — QR can be generated from this confirmed link wherever the option is offered |
| Chime | Handle `$NHOLIFE` listed in `PAYMENTS.md` | ❌ Handle only — no public pay URL | ⏳ PENDING — Wesley to provide/confirm the public Chime pay link |
| OnePay | Handle `@thetrippebrand` listed in `PAYMENTS.md` | ❌ Handle only — no public pay URL | ⏳ PENDING — Wesley to provide/confirm the public OnePay pay link |
| PayPal | Listed as "link TBD — provided with your quote / at checkout" | ❌ No link yet | ⏳ PENDING — Wesley to provide the PayPal pay link |
| Apple Pay | Listed as "available at checkout where supported" | — | ⏳ PENDING — no payment provider/checkout is integrated in Tap In today (see below) |
| Google Pay | Not offered today | — | ⏳ PENDING — needs a provider checkout Wesley approves |

Checkout state in code: **no payment provider exists in Tap In yet, and there is no fake checkout.** The AI-agent pricing endpoint reports `checkoutConfigured`/`checkoutUrl` from the `AI_AGENT_CHECKOUT_URL` environment variable (unset → no live checkout), and a payment-webhook hook exists in the backend (`PAYMENT_WEBHOOK_SECRET`, Render env only) with no provider connected. Apple Pay / Google Pay become possible once Wesley connects a real provider checkout; until then every provider-based option stays PENDING.
