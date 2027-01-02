// socialSync.js — Dolo45 official social sync for Tap In.
// Extends the IG tie-in (officialSocials.js) to every platform Wesley
// streams / posts on: Discord, Twitch, Kick, Streamlabs, Facebook,
// YouTube, Instagram, Restream.
//
// Honest rules, same as the IG lane:
// - Only CONFIRMED handles are served to members. The only confirmed
//   one today is Instagram @devkiddolo. Every other platform ships
//   as a BLANK field — no handle is invented, guessed, or copied
//   from an old seed. Wesley (admin) fills each blank himself via
//   PUT /admin/social/official-sync; it is stored in AppSetting
//   (key "officialSocialSync") so filling one never needs a push.
// - Tap In never logs into these platforms and never posts to them.
//   Cards link OUT. No OAuth, no follower import, no scraping.
// - Stream keys: Wesley enters them HIMSELF, two lanes, both masked:
//   (1) Render env vars (preferred): RESTREAM_STREAM_KEY,
//       TWITCH_STREAM_KEY, KICK_STREAM_KEY, STREAMLABS_STREAM_KEY,
//       FACEBOOK_STREAM_KEY, YOUTUBE_STREAM_KEY,
//       INSTAGRAM_STREAM_KEY (+ optional <PLATFORM>_RTMP_URL).
//       The app only ever reports configured / not configured.
//   (2) Admin panel field: PUT /admin/social/stream-keys/:platform
//       stores the key ENCRYPTED (encryptStreamKey from server.js,
//       AES-256-GCM) in AppSetting. If encryption is not wired the
//       endpoint fails closed (503) and points at the env lane.
//   No endpoint ever returns a key value — not even last-4. Status
//   is { configured, source: "env"|"admin"|"none", masked } only.
//   Env wins over admin-stored. Discord has no stream key (Go Live
//   runs inside Discord), so it has no key field — stated, not faked.
// - Tap In still cannot push RTMP itself (WebRTC rooms). Keys here
//   are for OBS / Restream / Streamlabs multistream, same honest
//   lane as /stream/destinations in server.js.

const SETTING_KEY = "officialSocialSync";
const KEYS_SETTING_KEY = "officialStreamKeys";
const MASKED = "••••••••";

// Platform registry. `domains` = hosts a pasted official link may
// point at (anti-phishing: an official card can never link off-
// platform). `handleUrl` builds the profile link from a bare handle
// ("" = no public profile URL exists; show text / invite link only).
// `envKey` = stream-key env var Wesley sets in Render himself.
// `rtmpUrl` = the platform's public ingest endpoint where the base
// code already documented one; "" = Wesley pastes his own from that
// platform's dashboard (never guessed — Kick/Streamlabs ingest
// details are account-specific).
const PLATFORMS = {
  discord: {
    label: "Discord", icon: "💬",
    domains: ["discord.gg", "discord.com"],
    handleUrl: () => "",
    envKey: null, rtmpUrl: "",
    note: "Username or server invite link. No stream key — Go Live runs inside Discord."
  },
  twitch: {
    label: "Twitch", icon: "🟣",
    domains: ["twitch.tv"],
    handleUrl: (h) => `https://twitch.tv/${h}`,
    envKey: "TWITCH_STREAM_KEY", rtmpUrl: "rtmp://live.twitch.tv/app"
  },
  kick: {
    label: "Kick", icon: "🟢",
    domains: ["kick.com"],
    handleUrl: (h) => `https://kick.com/${h}`,
    envKey: "KICK_STREAM_KEY", rtmpUrl: ""
  },
  streamlabs: {
    label: "Streamlabs", icon: "🎛️",
    domains: ["streamlabs.com"],
    handleUrl: (h) => `https://streamlabs.com/${h}`,
    envKey: "STREAMLABS_STREAM_KEY", rtmpUrl: ""
  },
  facebook: {
    label: "Facebook", icon: "👍",
    domains: ["facebook.com"],
    handleUrl: (h) => `https://facebook.com/${h}`,
    envKey: "FACEBOOK_STREAM_KEY",
    rtmpUrl: "rtmps://live-upload.facebook.com:443/rtmp/"
  },
  youtube: {
    label: "YouTube", icon: "▶️",
    domains: ["youtube.com"],
    handleUrl: (h) => `https://youtube.com/@${h}`,
    envKey: "YOUTUBE_STREAM_KEY", rtmpUrl: "rtmp://a.rtmp.youtube.com/live2"
  },
  instagram: {
    label: "Instagram", icon: "📸",
    domains: ["instagram.com"],
    handleUrl: (h) => `https://instagram.com/${h}`,
    envKey: "INSTAGRAM_STREAM_KEY",
    rtmpUrl: "rtmps://live-upload.instagram.com:443/rtmp/"
  },
  restream: {
    label: "Restream", icon: "📡",
    domains: ["restream.io"],
    handleUrl: () => "",
    envKey: "RESTREAM_STREAM_KEY", rtmpUrl: "rtmp://live.restream.io/live",
    note: "One key in OBS, Restream pushes to every connected platform. No public profile link."
  }
};
const PLATFORM_KEYS = Object.keys(PLATFORMS);

// Dolo45 official links. ONLY the confirmed IG handle is filled;
// every other platform is a blank field for Wesley to fill himself.
// Do not seed the rest from memory, old code, or a guess.
const DOLO45_OFFICIAL = {
  discord: "",
  twitch: "",
  kick: "",
  streamlabs: "",
  facebook: "",
  youtube: "",
  instagram: "devkiddolo",
  restream: ""
};

// Normalise a pasted handle/link for one platform. Returns
// { handle, url } or null when blank/invalid. A full URL must be
// https and on that platform's own domain; a bare handle must match
// the platform-safe charset. Discord invites (discord.gg/…) and
// Restream (no profile URL) keep the URL, handle stays "".
function normaliseOfficialLink(platform, raw) {
  const meta = PLATFORMS[platform];
  if (!meta) return null;
  const v = String(raw || "").trim();
  if (!v) return null;
  if (v.length > 200) return null;
  if (/^https?:\/\//i.test(v)) {
    let u;
    try { u = new URL(v); } catch { return null; }
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!meta.domains.includes(host)) return null;
    const firstSeg = u.pathname.split("/").filter(Boolean)[0] || "";
    const handle = platform === "discord" || platform === "restream"
      ? "" : firstSeg.replace(/^@/, "").toLowerCase();
    if (handle && !/^[a-z0-9._-]{1,64}$/.test(handle)) return null;
    return { handle, url: u.toString() };
  }
  // Bare handle (Discord legacy name#1234 allowed).
  const handle = v.replace(/^@/, "").toLowerCase();
  const ok = platform === "discord"
    ? /^[a-z0-9._-]{2,32}(#[0-9]{4})?$/.test(handle)
    : /^[a-z0-9._-]{1,64}$/.test(handle);
  if (!ok) return null;
  return { handle, url: meta.handleUrl(handle) };
}

// Sanitise an admin-submitted official-links object. Unknown
// platforms and invalid values are dropped (never stored); blanks
// stay blank. Returns { links, rejected:[platform...] }.
function sanitiseOfficialLinks(input) {
  const links = {};
  const rejected = [];
  for (const key of PLATFORM_KEYS) {
    const raw = input && typeof input === "object" ? input[key] : "";
    if (raw === undefined || raw === null || String(raw).trim() === "") {
      links[key] = "";
      continue;
    }
    const norm = normaliseOfficialLink(key, raw);
    if (!norm) { links[key] = ""; rejected.push(key); continue; }
    // Store the URL when there is one (invite links, channel URLs),
    // else the bare handle.
    links[key] = norm.url || norm.handle;
  }
  return { links, rejected };
}

// Member-facing cards: only filled (confirmed) platforms render.
function officialCards(links) {
  const out = [];
  for (const key of PLATFORM_KEYS) {
    const norm = normaliseOfficialLink(key, links?.[key]);
    if (!norm) continue;
    out.push({
      platform: key,
      label: PLATFORMS[key].label,
      icon: PLATFORMS[key].icon,
      handle: norm.handle,
      url: norm.url
    });
  }
  return out;
}

// Admin-facing field list: every platform, blanks included, so
// Wesley sees exactly what still needs his handle/link.
function officialFields(links) {
  return PLATFORM_KEYS.map((key) => ({
    platform: key,
    label: PLATFORMS[key].label,
    icon: PLATFORMS[key].icon,
    value: typeof links?.[key] === "string" ? links[key] : "",
    filled: Boolean(normaliseOfficialLink(key, links?.[key])),
    note: PLATFORMS[key].note || ""
  }));
}

// Masked stream-key status. `env` is process.env (injectable for
// tests); `stored` is the AppSetting value ({platform:{keyEnc,
// updatedAt}}) or null. NEVER returns any part of a key.
function streamKeyStatus(env = {}, stored = null) {
  return PLATFORM_KEYS.map((key) => {
    const meta = PLATFORMS[key];
    if (!meta.envKey) {
      return {
        platform: key, label: meta.label, icon: meta.icon,
        envVar: null, configured: false, source: "none",
        masked: "", rtmpUrl: "", note: meta.note || "No stream key for this platform."
      };
    }
    const fromEnv = typeof env[meta.envKey] === "string" && env[meta.envKey].trim().length > 0;
    const fromAdmin = Boolean(stored?.[key]?.keyEnc);
    const rtmpEnvVar = meta.envKey.replace(/_STREAM_KEY$/, "_RTMP_URL");
    return {
      platform: key, label: meta.label, icon: meta.icon,
      envVar: meta.envKey,
      rtmpEnvVar,
      configured: fromEnv || fromAdmin,
      source: fromEnv ? "env" : fromAdmin ? "admin" : "none",
      masked: fromEnv || fromAdmin ? MASKED : "",
      rtmpUrl: (typeof env[rtmpEnvVar] === "string" && env[rtmpEnvVar].trim()) || meta.rtmpUrl,
      updatedAt: !fromEnv && fromAdmin ? stored[key].updatedAt || null : null
    };
  });
}

function registerSocialSync(app, { requireAuth, requireDb, AppSetting, encryptStreamKey, env } = {}) {
  const Setting = AppSetting || require("./models/AppSetting");
  const getEnv = () => env || process.env;
  const isAdmin = (req) => req.user?.role === "admin";

  async function loadLinks() {
    try {
      const row = await Setting.findOne({ key: SETTING_KEY }).lean();
      if (row?.value?.links) {
        return { links: sanitiseOfficialLinks(row.value.links).links, source: "admin" };
      }
    } catch { /* fall through to built-in blanks + confirmed IG */ }
    return { links: { ...DOLO45_OFFICIAL }, source: "built-in" };
  }
  async function loadStoredKeys() {
    try {
      const row = await Setting.findOne({ key: KEYS_SETTING_KEY }).lean();
      return row?.value?.keys || null;
    } catch { return null; }
  }

  // Members: confirmed official cards only (today: IG @devkiddolo).
  app.get("/social/official-sync", requireDb, requireAuth, async (req, res) => {
    try {
      const { links, source } = await loadLinks();
      res.json({ success: true, cards: officialCards(links), source });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // Admin: every field incl. blanks + masked stream-key status.
  app.get("/admin/social/official-sync", requireDb, requireAuth, async (req, res) => {
    try {
      if (!isAdmin(req)) return res.status(403).json({ error: "Admin access only" });
      const { links, source } = await loadLinks();
      const stored = await loadStoredKeys();
      res.json({
        success: true, source,
        fields: officialFields(links),
        streamKeys: streamKeyStatus(getEnv(), stored),
        adminKeyEntry: typeof encryptStreamKey === "function"
      });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // Admin: save official handles/links Wesley confirmed himself.
  // Blanks stay blank; off-platform URLs are rejected by name.
  app.put("/admin/social/official-sync", requireDb, requireAuth, async (req, res) => {
    try {
      if (!isAdmin(req)) return res.status(403).json({ error: "Admin access only" });
      const { links, rejected } = sanitiseOfficialLinks(req.body?.links || {});
      if (rejected.length) {
        return res.status(400).json({
          error: `Not a valid handle/link for: ${rejected.join(", ")} — paste that platform's own handle or https link`,
          rejected
        });
      }
      await Setting.findOneAndUpdate(
        { key: SETTING_KEY },
        { key: SETTING_KEY, value: { links }, updatedAt: new Date() },
        { upsert: true, new: true }
      );
      res.json({ success: true, fields: officialFields(links), cards: officialCards(links), source: "admin" });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // Admin: enter ONE stream key himself. Stored encrypted only;
  // response is masked status, never the key. Env lane still wins.
  app.put("/admin/social/stream-keys/:platform", requireDb, requireAuth, async (req, res) => {
    try {
      if (!isAdmin(req)) return res.status(403).json({ error: "Admin access only" });
      const platform = String(req.params.platform || "").toLowerCase();
      const meta = PLATFORMS[platform];
      if (!meta) return res.status(400).json({ error: "Unknown platform" });
      if (!meta.envKey) {
        return res.status(400).json({ error: `${meta.label} has no stream key — nothing to enter` });
      }
      if (typeof encryptStreamKey !== "function") {
        return res.status(503).json({
          error: `Key entry is not wired on this server — set ${meta.envKey} in Render env yourself instead`
        });
      }
      const streamKey = typeof req.body?.streamKey === "string" ? req.body.streamKey.trim() : "";
      if (streamKey.length < 4 || streamKey.length > 300) {
        return res.status(400).json({ error: "Paste the full stream key from that platform" });
      }
      const stored = (await loadStoredKeys()) || {};
      stored[platform] = { keyEnc: encryptStreamKey(streamKey), updatedAt: new Date() };
      await Setting.findOneAndUpdate(
        { key: KEYS_SETTING_KEY },
        { key: KEYS_SETTING_KEY, value: { keys: stored }, updatedAt: new Date() },
        { upsert: true, new: true }
      );
      res.json({ success: true, streamKeys: streamKeyStatus(getEnv(), stored) });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // Admin: clear an admin-entered key. Env keys are removed in
  // Render by Wesley — the app cannot unset its own env.
  app.delete("/admin/social/stream-keys/:platform", requireDb, requireAuth, async (req, res) => {
    try {
      if (!isAdmin(req)) return res.status(403).json({ error: "Admin access only" });
      const platform = String(req.params.platform || "").toLowerCase();
      if (!PLATFORMS[platform]) return res.status(400).json({ error: "Unknown platform" });
      const stored = (await loadStoredKeys()) || {};
      delete stored[platform];
      await Setting.findOneAndUpdate(
        { key: KEYS_SETTING_KEY },
        { key: KEYS_SETTING_KEY, value: { keys: stored }, updatedAt: new Date() },
        { upsert: true, new: true }
      );
      res.json({ success: true, streamKeys: streamKeyStatus(getEnv(), stored) });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });
}

module.exports = {
  registerSocialSync,
  PLATFORMS,
  PLATFORM_KEYS,
  DOLO45_OFFICIAL,
  normaliseOfficialLink,
  sanitiseOfficialLinks,
  officialCards,
  officialFields,
  streamKeyStatus,
  SETTING_KEY,
  KEYS_SETTING_KEY,
  MASKED
};
