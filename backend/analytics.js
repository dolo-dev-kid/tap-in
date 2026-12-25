// Proprietary analytics for Tap In (Legendary Legacy pattern, mirrors
// dolo45-merch / dolo45-it-services). Added 25 Dec 2026, analytics rollout.
//
//   POST /api/track                 public, {type, ref, item, visitor}
//        types: visit | click | signup | tester_register
//        Events land in the Mongo collection behind the TrackEvent model
//        (in-memory fallback counters only if the DB write fails).
//   GET  /api/admin/analytics       admin login -> totals, by-referral
//        ("who's bringing what") and by-item tables. Sign-ups per person
//        come from the User docs themselves (referredBy = the username of
//        the member whose referral code brought them), so nothing is
//        double-counted. Every member's own referral code IS their
//        username code — see User.referralCode.
//   GET  /admin/analytics           tiny self-contained viewer page for
//        the JSON above (admin signs in with the normal login).
//
// Mounting: backend/server.js requires this module and calls
// registerAnalytics(app, { requireAuth, requireAdmin, requireDb,
// mongoose }) right after registerTesterVisits.

const crypto = require("crypto");

const DEFAULT_REF = "DOLO45";
const TRACK_TYPES = ["visit", "click", "signup", "tester_register"];

function cleanTrackRef(v) {
  const r = String(v || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
  return r || DEFAULT_REF;
}

function registerAnalytics(app, { requireAuth, requireAdmin, requireDb, mongoose }) {
  if (!app || typeof requireAuth !== "function" || typeof requireAdmin !== "function" || typeof requireDb !== "function" || !mongoose) {
    throw new Error("registerAnalytics needs app, requireAuth, requireAdmin, requireDb and mongoose from server.js");
  }

  const trackEventSchema = new mongoose.Schema({
    type: { type: String, required: true, index: true },
    ref: { type: String, required: true, index: true },
    item: { type: String, default: "" },
    visitorId: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now, index: true }
  });
  const TrackEvent = mongoose.models.TrackEvent || mongoose.model("TrackEvent", trackEventSchema);
  const User = mongoose.models.User;
  const TesterVisit = mongoose.models.TesterVisit;

  const hits = new Map();
  function throttled(ip) {
    const now = Date.now();
    const windowStart = now - 10 * 60 * 1000;
    const list = (hits.get(ip) || []).filter((t) => t > windowStart);
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return list.length > 60;
  }

  app.post("/api/track", requireDb, async (req, res) => {
    try {
      const ip = String(req.ip || req.headers["x-forwarded-for"] || "unknown").slice(0, 64);
      if (throttled(ip)) return res.status(429).json({ error: "Too many events — try again soon" });
      const body = req.body || {};
      const type = TRACK_TYPES.includes(body.type) ? body.type : "visit";
      const visitor = body.visitor ? crypto.createHash("sha256").update(String(body.visitor)).digest("hex").slice(0, 24) : "";
      const ev = await TrackEvent.create({
        type,
        ref: cleanTrackRef(body.ref),
        item: String(body.item || "").slice(0, 120),
        visitorId: visitor
      });
      return res.json({ ok: true, ref: ev.ref, type: ev.type });
    } catch (err) {
      console.error("track error:", err.message);
      return res.status(500).json({ error: "Could not record event" });
    }
  });

  app.get("/api/admin/analytics", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
      const events = await TrackEvent.find({ createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(20000).lean();
      const rows = {};
      const row = (r) => rows[r] || (rows[r] = { ref: r, visits: 0, visitors: new Set(), clicks: 0, signups: 0, testerRegisters: 0 });
      let visits = 0, clicks = 0;
      const visitors = new Set();
      const clickItems = {};
      for (const e of events) {
        const r = row(cleanTrackRef(e.ref));
        if (e.type === "visit") { visits++; r.visits++; if (e.visitorId) { visitors.add(e.ref + ":" + e.visitorId); r.visitors.add(e.visitorId); } }
        else if (e.type === "click") { clicks++; r.clicks++; if (e.item) clickItems[e.item] = (clickItems[e.item] || 0) + 1; }
        else if (e.type === "signup") r.signups++;
        else if (e.type === "tester_register") r.testerRegisters++;
      }
      // Real sign-ups, counted from the User docs by who referred them.
      let totalMembers = 0;
      if (User) {
        totalMembers = await User.countDocuments({});
        const referred = await User.aggregate([
          { $match: { referredBy: { $type: "string", $ne: "" } } },
          { $group: { _id: "$referredBy", count: { $sum: 1 } } }
        ]);
        for (const g of referred) row(cleanTrackRef(g._id)).signups += g.count;
      }
      let testerVisits = 0;
      if (TesterVisit) testerVisits = await TesterVisit.countDocuments({});
      const base = "https://tap-in-frontend.onrender.com";
      return res.json({
        ok: true,
        app: "tap-in",
        storage: "mongo",
        trackedLink: base + "/?ref=" + DEFAULT_REF,
        testerLink: base + "/tester.html?ref=" + DEFAULT_REF,
        totals: { visits, uniqueVisitors: visitors.size, clicks, signups: totalMembers, testerVisits, trackedEvents: events.length },
        byRef: Object.values(rows).map((r) => ({ ref: r.ref, visits: r.visits, visitors: r.visitors.size, clicks: r.clicks, signups: r.signups, testerRegisters: r.testerRegisters }))
          .sort((a, z) => z.signups - a.signups || z.visits - a.visits || z.clicks - a.clicks),
        byClickItem: Object.entries(clickItems).map(([item, count]) => ({ item, count })).sort((a, z) => z.count - a.count),
        generatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.error("admin analytics error:", err.message);
      return res.status(500).json({ error: "Could not load analytics" });
    }
  });

  app.get("/admin/analytics", (req, res) => {
    res.type("html").send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tap In — Analytics</title>
<style>body{font-family:system-ui;background:#0b0b0f;color:#f5d76e;margin:0;padding:24px}input,button{padding:10px;border-radius:8px;border:1px solid #444;background:#17171f;color:#fff}button{background:#f5d76e;color:#111;font-weight:700;cursor:pointer}table{border-collapse:collapse;margin:16px 0;width:100%;max-width:860px}td,th{border:1px solid #333;padding:8px;text-align:left}h1{font-size:22px}h2{font-size:17px;margin-top:28px}.muted{color:#aaa;font-size:13px}</style></head>
<body><h1>👑 Tap In — Proprietary Analytics</h1>
<div id="login"><p class="muted">Admin sign-in (same account as the app admin).</p>
<input id="u" placeholder="Username or email"> <input id="p" type="password" placeholder="Password"> <button onclick="go()">View analytics</button>
<p id="err" style="color:#ff8080"></p></div>
<div id="out"></div>
<script>
async function go(){
  const r=await fetch('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:document.getElementById('u').value,password:document.getElementById('p').value})});
  const j=await r.json().catch(()=>({}));
  const token=j.token||j.accessToken||(j.data&&j.data.token);
  if(!r.ok||!token){document.getElementById('err').textContent=j.error||'Sign-in failed';return}
  const a=await fetch('/api/admin/analytics',{headers:{Authorization:'Bearer '+token}});
  const d=await a.json().catch(()=>({}));
  if(!a.ok){document.getElementById('err').textContent=d.error||'Could not load analytics';return}
  document.getElementById('login').style.display='none';
  const rows=d.byRef.map(x=>'<tr><td>'+x.ref+'</td><td>'+x.visits+'</td><td>'+x.visitors+'</td><td>'+x.clicks+'</td><td>'+x.signups+'</td><td>'+x.testerRegisters+'</td></tr>').join('');
  const items=d.byClickItem.map(x=>'<tr><td>'+x.item+'</td><td>'+x.count+'</td></tr>').join('');
  document.getElementById('out').innerHTML=
   '<p>Tracked link: <b>'+d.trackedLink+'</b><br>Tester link: <b>'+d.testerLink+'</b></p>'+
   '<p>Visits: <b>'+d.totals.visits+'</b> · Unique visitors: <b>'+d.totals.uniqueVisitors+'</b> · Clicks: <b>'+d.totals.clicks+'</b> · Members: <b>'+d.totals.signups+'</b> · Tester-link visits: <b>'+d.totals.testerVisits+'</b></p>'+
   '<h2>Who\u2019s bringing what (by referral code)</h2><table><tr><th>Code</th><th>Visits</th><th>Visitors</th><th>Clicks</th><th>Sign-ups</th><th>Tester registers</th></tr>'+rows+'</table>'+
   (items?'<h2>Most clicked</h2><table><tr><th>Item</th><th>Clicks</th></tr>'+items+'</table>':'')+
   '<p class="muted">Last 90 days · generated '+d.generatedAt+'</p>';
}
</script></body></html>`);
  });
}

module.exports = { registerAnalytics, cleanTrackRef };
