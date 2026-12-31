// AI Sync — Amber + Christina member agents + Destiny run-it
// sync inside Tap In (private, gated). Destiny's own endpoints
// live in destinyAgent.js; this file only names her URL.
// Member AI agent: $1.99/month in-app purchase, ONE agent included.
// No public access: member chat needs login + active entitlement;
// agent-to-agent sync needs SERVICE_TOKEN or SYNC_ADMIN_PIN/ADMIN_PIN.
const crypto = require("crypto");
const AiSyncMessage = require("./models/AiSyncMessage");

const PRICE_CENTS = 199;
const PRICING = { priceCents: PRICE_CENTS, price: "$1.99", interval: "month", agentsIncluded: 1, copy: "AI Agent — $1.99/month. One AI agent included (Amber or Christina)." };

function agentUrls(env = process.env) {
  return {
    amber: (env.AMBER_SYNC_URL || "https://amber-upzm.onrender.com").replace(/\/$/, ""),
    christina: (env.CHRISTINA_SYNC_URL || "").replace(/\/$/, ""),
    destiny: (env.DESTINY_SYNC_URL || "").replace(/\/$/, "")
  };
}
function isEntitled(user, now = new Date()) {
  if (!user) return false;
  if (user.role === "admin") return true;
  const s = user.aiAgentSubscription || {};
  if (!["active", "trialing"].includes(s.status)) return false;
  if (s.currentPeriodEnd && new Date(s.currentPeriodEnd) <= now) return false;
  return true;
}
function safeEqual(a, b) {
  if (!a || !b) return false;
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function looksSecret(t) { return /(api[_-]?key|secret|password|token)\s*[:=]\s*\S+/i.test(t || ""); }

function registerAiSync(app, { requireAuth, requireAdmin, requireDb }) {
  const serviceGate = (req, res, next) => {
    const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const pin = req.headers["x-sync-pin"] || req.body?.pin || "";
    const okToken = safeEqual(bearer, process.env.SERVICE_TOKEN);
    const okPin = safeEqual(pin, process.env.SYNC_ADMIN_PIN || process.env.ADMIN_PIN);
    if (!okToken && !okPin) return res.status(401).json({ error: "SERVICE_TOKEN or admin PIN required" });
    next();
  };
  const entitled = (req, res, next) => isEntitled(req.user)
    ? next()
    : res.status(402).json({ error: "AI agent subscription required", pricing: PRICING, checkoutConfigured: Boolean(process.env.AI_AGENT_CHECKOUT_URL), checkoutUrl: process.env.AI_AGENT_CHECKOUT_URL || null });

  app.get("/api/ai-agent/pricing", (req, res) => res.json({ ...PRICING, checkoutConfigured: Boolean(process.env.AI_AGENT_CHECKOUT_URL), checkoutUrl: process.env.AI_AGENT_CHECKOUT_URL || null }));
  app.get("/api/ai-agent/entitlement", requireDb, requireAuth, (req, res) =>
    res.json({ entitled: isEntitled(req.user), pricing: PRICING, subscription: req.user.aiAgentSubscription || { status: "none" } }));

  // Member chat with their ONE included agent. Forwards server-side only;
  // SERVICE_TOKEN never reaches the browser. 503 (not fake) if unconfigured.
  app.post("/api/ai-agent/chat", requireDb, requireAuth, entitled, async (req, res) => {
    const agent = req.body?.agent === "christina" ? "christina" : "amber";
    const message = String(req.body?.message || "").trim().slice(0, 4000);
    if (!message) return res.status(400).json({ error: "message required" });
    if (looksSecret(message)) return res.status(400).json({ error: "Do not send secrets to the AI agent" });
    const url = agentUrls()[agent];
    if (!url || !process.env.SERVICE_TOKEN) return res.status(503).json({ error: `${agent} sync not configured yet` });
    try {
      const r = await fetch(`${url}/api/agent/chat`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.SERVICE_TOKEN}` }, body: JSON.stringify({ from: "tap-in", user: req.user.username, message }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(502).json({ error: `${agent} unavailable`, status: r.status });
      await AiSyncMessage.create({ from: req.user.username, to: agent, text: message, kind: "member" }).catch(() => {});
      res.json({ agent, reply: data.reply || data.text || data.message || "" });
    } catch { res.status(502).json({ error: `${agent} unavailable` }); }
  });

  // Payment provider hook (no provider existed in Tap In; no fake checkout).
  // Provider posts signed events; HMAC-SHA256 hex of raw JSON body in
  // x-payment-signature, secret PAYMENT_WEBHOOK_SECRET (Render only).
  // Event: {type:"subscription.active"|"subscription.cancelled", username, agent, currentPeriodEnd, provider}
  app.post("/api/ai-agent/subscription/webhook", requireDb, async (req, res) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) return res.status(503).json({ error: "Payment webhook not configured" });
    const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(req.body || {})).digest("hex");
    if (!safeEqual(req.headers["x-payment-signature"], expected)) return res.status(401).json({ error: "Bad signature" });
    const User = require("./models/User");
    const active = req.body.type === "subscription.active";
    const user = await User.findOneAndUpdate({ username: req.body.username },
      { aiAgentSubscription: { status: active ? "active" : "cancelled", agent: req.body.agent || "amber", currentPeriodEnd: req.body.currentPeriodEnd || null, provider: req.body.provider || "", updatedAt: new Date() } }, { new: true });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ ok: true, entitled: isEntitled(user) });
  });

  // Private Amber <-> Christina sync (agent-to-agent, never public).
  app.get("/api/ai-sync/status", serviceGate, (req, res) => {
    const u = agentUrls();
    res.json({ ok: true, amberConfigured: Boolean(u.amber), christinaConfigured: Boolean(u.christina), destinyConfigured: Boolean(u.destiny), tokenConfigured: Boolean(process.env.SERVICE_TOKEN), pricing: PRICING });
  });
  app.post("/api/ai-sync/chat", requireDb, serviceGate, async (req, res) => {
    const from = String(req.body?.from || "").slice(0, 40), to = String(req.body?.to || "").slice(0, 40);
    const text = String(req.body?.text || req.body?.message || "").trim().slice(0, 4000);
    if (!from || !to || !text) return res.status(400).json({ error: "from, to, text required" });
    if (looksSecret(text)) return res.status(400).json({ error: "Secrets refused" });
    const doc = await AiSyncMessage.create({ from, to, text, kind: "agent" });
    res.json({ ok: true, id: doc._id, createdAt: doc.createdAt });
  });
  app.post("/api/ai-sync/push", requireDb, serviceGate, async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 50) : [];
    let saved = 0;
    for (const i of items) {
      const text = String(i.text || "").trim().slice(0, 4000);
      if (!text || looksSecret(text)) continue;
      await AiSyncMessage.create({ from: String(i.from || "agent").slice(0, 40), to: String(i.to || "tap-in").slice(0, 40), text, kind: "sync" }); saved++;
    }
    res.json({ ok: true, saved });
  });
  app.get("/api/ai-sync/pull", requireDb, serviceGate, async (req, res) => {
    const since = req.query.since ? new Date(req.query.since) : new Date(0);
    const items = await AiSyncMessage.find({ createdAt: { $gt: since } }).sort({ createdAt: 1 }).limit(100).lean();
    res.json({ items });
  });

  // Separate AI Sync admin view (shell only; data PIN/admin gated).
  app.get("/sync-admin", (req, res) => res.type("html").send(`<!doctype html><title>Tap In AI Sync Admin</title><body style="background:#0e0e10;color:#fff;font-family:sans-serif;padding:24px"><h1>Tap In — AI Sync Admin</h1><p>Private Amber / Christina sync. ${PRICING.copy}</p><input id=p type=password placeholder="Sync admin PIN"><button onclick="load()">View</button><pre id=o></pre><script>async function load(){const r=await fetch('/api/ai-sync/admin/status',{headers:{'x-sync-pin':document.getElementById('p').value}});document.getElementById('o').textContent=JSON.stringify(await r.json(),null,2)}</script></body>`));
  app.get("/api/ai-sync/admin/status", requireDb, serviceGate, async (req, res) => {
    const recent = await AiSyncMessage.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ ok: true, urls: agentUrls(), pricing: PRICING, recent });
  });
}
module.exports = { registerAiSync, isEntitled, PRICING, agentUrls, looksSecret };
