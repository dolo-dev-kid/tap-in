// nagnima.js — Nagnima Stage 1 backend: per-member street theme.
//
// Wesley's world, member's choice: "change the world you see, to
// the world you want to see." The street scene itself is frontend
// (houses link to verified-live destinations; presence reuses the
// existing /members directory + /blocks). The only new server state
// is each member's chosen street theme, persisted in AppSetting so
// their world follows them across devices. No new UGC surface, no
// new moderation burden: nothing a member types is stored here —
// theme is validated against the known list, anything else 400s.
//
// Mount in server.js:
//   const { registerNagnima } = require("./nagnima");
//   registerNagnima(app, { requireAuth, requireDb });

const THEME_IDS = ["legendary-night", "golden-day", "orange-womens", "royal-purple"];

// Wesley pricing ruling 2026-12-31: Tap In core free (post, call,
// friends); every Nagnima house door is $2.99 per crib to open.
const HOUSE_IDS = ["merch","theater","plaza","destiny","gunzz","amber","christy","gbaby","clips","appstore","mbk","kids"];
const HOUSE_PRICE_CENTS = 299;
const HOUSE_PRICE = "2.99";
// Only confirmed public pay link. No card provider is wired in
// Tap In yet — unlock NEVER fakes a completed payment: member pays,
// Wesley/admin grants the unlock (POST /admin/nagnima/grant).
const PAY_LINK = "https://venmo.com/u/Wesley-Robinson-110";
const DEFAULT_THEME = "legendary-night";

function isValidTheme(id) {
  return THEME_IDS.includes(id);
}

function settingKey(userId) {
  return `nagnimaTheme:${String(userId)}`;
}

function registerNagnima(app, { requireAuth, requireDb, requireAdmin, isOwnerUsername, AppSetting }) {
  const Setting = AppSetting || require("./models/AppSetting");

  // GET /nagnima/preferences — my street theme (default when unset).
  app.get("/nagnima/preferences", requireDb, requireAuth, async (req, res) => {
    try {
      const row = await Setting.findOne({ key: settingKey(req.user._id) }).lean();
      const theme = isValidTheme(row?.value?.theme) ? row.value.theme : DEFAULT_THEME;
      res.json({ success: true, theme, themes: THEME_IDS });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // PUT /nagnima/preferences { theme } — change my world.
  app.put("/nagnima/preferences", requireDb, requireAuth, async (req, res) => {
    try {
      const theme = req.body?.theme;
      if (!isValidTheme(theme)) {
        return res.status(400).json({
          error: `Pick a street theme: ${THEME_IDS.join(", ")}`
        });
      }
      await Setting.findOneAndUpdate(
        { key: settingKey(req.user._id) },
        { key: settingKey(req.user._id), value: { theme }, updatedAt: new Date() },
        { upsert: true, new: true }
      );
      res.json({ success: true, theme });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const unlockKey = (userId) => `nagnimaUnlocks:${String(userId)}`;
  const isOwner = (req) =>
    req.user?.role === "admin" ||
    (typeof isOwnerUsername === "function" && isOwnerUsername(req.user?.username));
  async function readUnlocks(userId) {
    const row = await Setting.findOne({ key: unlockKey(userId) }).lean();
    return row?.value?.houses && typeof row.value.houses === "object" ? row.value.houses : {};
  }
  async function grantUnlock(userId, houseId, source) {
    const houses = await readUnlocks(userId);
    houses[houseId] = { source, at: new Date().toISOString() };
    await Setting.findOneAndUpdate(
      { key: unlockKey(userId) },
      { key: unlockKey(userId), value: { houses }, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    return houses;
  }

  // GET /nagnima/unlocks — my open cribs + the door price.
  app.get("/nagnima/unlocks", requireDb, requireAuth, async (req, res) => {
    try {
      const owner = isOwner(req);
      const houses = owner ? Object.fromEntries(HOUSE_IDS.map((id) => [id, { source: "owner" }])) : await readUnlocks(req.user._id);
      res.json({ success: true, price: HOUSE_PRICE, priceCents: HOUSE_PRICE_CENTS, owner, unlocked: Object.keys(houses) });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // POST /nagnima/houses/:id/unlock — start opening a crib.
  // Owner/admin: opens immediately. Member: honest 402 payment step
  // (no provider wired; Wesley grants after payment confirms).
  app.post("/nagnima/houses/:id/unlock", requireDb, requireAuth, async (req, res) => {
    try {
      const houseId = req.params.id;
      if (!HOUSE_IDS.includes(houseId)) return res.status(400).json({ error: "Unknown house" });
      if (isOwner(req)) {
        await grantUnlock(req.user._id, houseId, "owner");
        return res.json({ success: true, unlocked: houseId, price: HOUSE_PRICE });
      }
      const houses = await readUnlocks(req.user._id);
      if (houses[houseId]) return res.json({ success: true, unlocked: houseId, already: true });
      return res.status(402).json({
        error: `$${HOUSE_PRICE} to open this crib`,
        price: HOUSE_PRICE, priceCents: HOUSE_PRICE_CENTS, houseId,
        checkout: "provider_pending", payLink: PAY_LINK,
        next: "Pay, then Wesley confirms and your door opens. No charge is taken in-app yet."
      });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // POST /admin/nagnima/grant { userId, houseId|"all" } — Wesley/
  // admin grants an unlock after payment confirms.
  if (typeof requireAdmin === "function") {
    app.post("/admin/nagnima/grant", requireDb, requireAuth, requireAdmin, async (req, res) => {
      try {
        const { userId, houseId } = req.body || {};
        if (!userId || (houseId !== "all" && !HOUSE_IDS.includes(houseId))) {
          return res.status(400).json({ error: "userId and a valid houseId (or all) required" });
        }
        const ids = houseId === "all" ? HOUSE_IDS : [houseId];
        let houses = {};
        for (const id of ids) houses = await grantUnlock(userId, id, "admin-grant");
        res.json({ success: true, userId: String(userId), unlocked: Object.keys(houses) });
      } catch (err) { res.status(500).json({ error: err.message }); }
    });
  }
}

module.exports = { registerNagnima, isValidTheme, settingKey, THEME_IDS, DEFAULT_THEME, HOUSE_IDS, HOUSE_PRICE, HOUSE_PRICE_CENTS, PAY_LINK };
