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
const DEFAULT_THEME = "legendary-night";

function isValidTheme(id) {
  return THEME_IDS.includes(id);
}

function settingKey(userId) {
  return `nagnimaTheme:${String(userId)}`;
}

function registerNagnima(app, { requireAuth, requireDb, AppSetting }) {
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
}

module.exports = { registerNagnima, isValidTheme, settingKey, THEME_IDS, DEFAULT_THEME };
