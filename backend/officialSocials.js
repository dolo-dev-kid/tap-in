// officialSocials.js — Legendary Legacy's official Instagram accounts,
// tied into Tap In (Wesley, 2026-12-30: "all ig tied into tap in").
//
// What this adds, honestly:
// - GET /social/official: the official IG accounts members can follow,
//   served from here so the list has ONE home. Only CONFIRMED handles
//   are served — a handle Wesley hasn't confirmed never renders.
// - PUT /admin/social/official: admin-only. Wesley (or an admin) can
//   add/replace accounts from inside Tap In; the list is stored in
//   AppSetting (key "officialInstagram") so adding a handle never
//   needs a code push. Until he saves one, the built-in confirmed
//   list below is what members see.
// - Tap In never logs into Instagram, never posts to it, and holds no
//   IG password or token. Follow buttons link OUT to instagram.com.
//   Real API posting would need a Meta app + app review + tokens —
//   a later step, not faked here.
//
// Confirmed handles (documented in Wesley's records):
// - @devkiddolo — the Legendary Legacy / Dolo45 Instagram. Bio and
//   profile updated 2026-12-21; merch week-of-posts and price-drop
//   carousels publish there.
// PENDING WESLEY (not served, do not invent): Legendary Legacy brand
// IG, FSO IG, RNO IG, Dolo45 Media IG, Dolo45 Clips IG, character IGs
// (Destiny/Amber/Gunzz/Christy/Terri/Gbaby). @RealestNeverOdd was a
// MyCo storefront claim, never confirmed as Wesley's. Add each one
// here (or via the admin endpoint) only when Wesley confirms it.

const SETTING_KEY = "officialInstagram";

const BUILT_IN_ACCOUNTS = [
  {
    handle: "devkiddolo",
    name: "Legendary Legacy · Dolo45",
    blurb: "Merch drops, FSO / RNO fits, and the Legendary Legacy family.",
    confirmed: true
  }
];

// Same forgiving normalise as socialTabs: strip scheme, domain, @, /.
function normaliseIgHandle(raw) {
  let v = String(raw || "").trim().toLowerCase();
  if (!v) return "";
  v = v.replace(/^https?:\/\//, "").replace(/^www\./, "");
  if (v.startsWith("instagram.com/")) v = v.slice("instagram.com/".length);
  v = v.replace(/^@/, "").replace(/[/?#].*$/, "");
  // Instagram handles: letters, numbers, periods, underscores, ≤30.
  if (!/^[a-z0-9._]{1,30}$/.test(v)) return "";
  return v;
}

function igUrl(handle) {
  const h = normaliseIgHandle(handle);
  return h ? `https://instagram.com/${h}` : "";
}

// Keep only well-formed, confirmed entries; dedupe by handle.
function sanitiseAccounts(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || item.confirmed === false) continue;
    const handle = normaliseIgHandle(item.handle);
    if (!handle || seen.has(handle)) continue;
    seen.add(handle);
    out.push({
      handle,
      name: String(item.name || handle).slice(0, 80),
      blurb: String(item.blurb || "").slice(0, 200),
      url: igUrl(handle)
    });
  }
  return out;
}

// Copy-ready caption for sharing Tap In on Instagram. IG has no web
// share page, so members copy this and paste it into their own post —
// Tap In never posts for them.
function shareCaption({ referralLink = "", handle = "" } = {}) {
  const lines = [
    "Tap in with me on Tap In 👑 Dolo45's members-only app — video chat, live streams, the whole Legendary Legacy family.",
    referralLink ? `Join here: ${referralLink}` : "Join here: https://tap-in-frontend.onrender.com"
  ];
  if (handle) lines.push(`Follow @${normaliseIgHandle(handle)}`);
  lines.push("#LegendaryLegacy #RNO #FSO #Dolo45 #TapIn");
  return lines.join("\n");
}

function registerOfficialSocials(app, { requireAuth, requireDb, AppSetting }) {
  const Setting = AppSetting || require("./models/AppSetting");

  async function loadAccounts() {
    try {
      const row = await Setting.findOne({ key: SETTING_KEY }).lean();
      const saved = sanitiseAccounts(row?.value?.accounts);
      if (saved.length) return { accounts: saved, source: "admin" };
    } catch {
      // Fall through to the built-in confirmed list — the section
      // must never render empty or invented because a read failed.
    }
    return { accounts: sanitiseAccounts(BUILT_IN_ACCOUNTS), source: "built-in" };
  }

  app.get("/social/official", requireDb, requireAuth, async (req, res) => {
    try {
      const { accounts, source } = await loadAccounts();
      res.json({ success: true, platform: "instagram", accounts, source });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin-only: replace the official list. Role check inline (the
  // socialTabs registration only hands this module requireAuth).
  app.put("/admin/social/official", requireDb, requireAuth, async (req, res) => {
    try {
      if (req.user?.role !== "admin") {
        return res.status(403).json({ error: "Admin access only" });
      }
      const accounts = sanitiseAccounts(req.body?.accounts);
      if (!accounts.length) {
        return res.status(400).json({
          error: "Send at least one valid Instagram handle — the list is never emptied by accident"
        });
      }
      await Setting.findOneAndUpdate(
        { key: SETTING_KEY },
        { key: SETTING_KEY, value: { accounts }, updatedAt: new Date() },
        { upsert: true, new: true }
      );
      res.json({ success: true, platform: "instagram", accounts, source: "admin" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}

module.exports = {
  registerOfficialSocials,
  normaliseIgHandle,
  igUrl,
  sanitiseAccounts,
  shareCaption,
  BUILT_IN_ACCOUNTS,
  SETTING_KEY
};
