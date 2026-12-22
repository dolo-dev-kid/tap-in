// Tracked Tap In tester invites (Wesley, 22 Dec 2026).
//
// Wesley sends each tester a personal link:
//   https://tap-in-frontend.onrender.com/tester.html?ref=NAME
// The landing page POSTs here so Wesley/Destiny can see exactly who
// clicked, when, and from what device. NOTE: this tracks the click /
// landing visit only. It cannot track a Google Play download until
// the closed-test opt-in link exists in Play Console.
//
// Endpoints:
//   POST /api/tester-visit          public, {ref} -> {ok:true}
//   GET  /api/admin/tester-visits   admin login -> {visits, summary}
//        (alias /admin/tester-visits; shown in the /admin panel)
//
// Mounting: backend/server.js requires this module and calls
// registerTesterVisits(app, { requireAuth, requireAdmin, requireDb,
// mongoose }). CORS is already handled by server.js's global
// ALLOWED_ORIGINS (the live frontend origin is listed there).

function cleanRef(raw) {
  const ref = typeof raw === "string" ? raw.trim().slice(0, 64) : "";
  // Keep names readable (letters, numbers, space, dash, underscore,
  // dot, apostrophe); drop anything else instead of rejecting.
  return ref.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "unknown";
}

function registerTesterVisits(app, { requireAuth, requireAdmin, requireDb, mongoose }) {
  if (!app || typeof requireAuth !== "function" || typeof requireAdmin !== "function" || typeof requireDb !== "function" || !mongoose) {
    throw new Error("registerTesterVisits needs app, requireAuth, requireAdmin, requireDb and mongoose from server.js");
  }

  const testerVisitSchema = new mongoose.Schema({
    ref: { type: String, required: true, index: true },
    userAgent: { type: String, default: "" },
    referrer: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now, index: true }
  });
  const TesterVisit = mongoose.models.TesterVisit || mongoose.model("TesterVisit", testerVisitSchema);

  // Simple in-memory throttle so the public endpoint cannot be used
  // to flood the collection: max 30 visits per IP per 10 minutes.
  const hits = new Map();
  function throttled(ip) {
    const now = Date.now();
    const windowStart = now - 10 * 60 * 1000;
    const list = (hits.get(ip) || []).filter((t) => t > windowStart);
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return list.length > 30;
  }

  app.post("/api/tester-visit", requireDb, async (req, res) => {
    try {
      const ip = String(req.ip || req.headers["x-forwarded-for"] || "unknown").slice(0, 64);
      if (throttled(ip)) return res.status(429).json({ error: "Too many visits — try again soon" });
      const visit = await TesterVisit.create({
        ref: cleanRef(req.body && (req.body.ref || req.body.name)),
        userAgent: String(req.headers["user-agent"] || "").slice(0, 300),
        referrer: String(req.headers.referer || req.headers.referrer || "").slice(0, 300)
      });
      return res.json({ ok: true, ref: visit.ref, at: visit.createdAt });
    } catch (err) {
      console.error("tester-visit error:", err.message);
      return res.status(500).json({ error: "Could not record visit" });
    }
  });

  app.get(["/api/admin/tester-visits", "/admin/tester-visits"], requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      const visits = await TesterVisit.find({}).sort({ createdAt: -1 }).limit(500).lean();
      const byRef = {};
      for (const v of visits) {
        if (!byRef[v.ref]) byRef[v.ref] = { ref: v.ref, clicks: 0, firstClick: v.createdAt, lastClick: v.createdAt };
        byRef[v.ref].clicks += 1;
        if (v.createdAt < byRef[v.ref].firstClick) byRef[v.ref].firstClick = v.createdAt;
        if (v.createdAt > byRef[v.ref].lastClick) byRef[v.ref].lastClick = v.createdAt;
      }
      const summary = Object.values(byRef).sort((a, b) => b.clicks - a.clicks);
      return res.json({
        ok: true,
        totalVisits: visits.length,
        uniqueTesters: summary.length,
        summary,
        visits: visits.map((v) => ({ ref: v.ref, at: v.createdAt, userAgent: v.userAgent, referrer: v.referrer }))
      });
    } catch (err) {
      console.error("admin tester-visits error:", err.message);
      return res.status(500).json({ error: "Could not load tester visits" });
    }
  });
}

module.exports = { registerTesterVisits, cleanRef };
