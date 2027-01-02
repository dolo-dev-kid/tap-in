// socialTabs.js — Social Tabs sync + find-friends-by-handle for Tap In.
//
// What this adds, honestly:
// - GET /social/me: the caller's own linked platforms (which tabs are
//   "synced") + their referral code, for building invite links.
// - GET /friends/social-matches?platform=<key>&handle=<handle>:
//   Tap In members who THEMSELVES linked that exact handle on that
//   platform. Members-only, banned accounts excluded, caller excluded.
//   No external lookup, no scraping, no follower import — a handle
//   only matches because the member pasted it on their own profile.
// Sending a friend request reuses the existing POST /friends/request
// in server.js — this module never duplicates that logic.
//
// Mount in server.js:
//   const { registerSocialTabs } = require("./socialTabs");
//   registerSocialTabs(app, { requireAuth, requireDb, User });

const PLATFORMS = [
  "instagram", "facebook", "snapchat", "x", "tiktok",
  "youtube", "soundcloud", "bandlab", "discord",
  // Social sync extension: Twitch / Kick / Streamlabs / Restream
  // member link fields (blank until the member pastes their own).
  "twitch", "kick", "streamlabs", "restream"
];

// Normalise a pasted handle/link the same forgiving way the frontend
// SocialLinks helper does: strip scheme, domain, leading @, trailing /.
function normaliseHandle(platform, raw) {
  let v = String(raw || "").trim().toLowerCase();
  if (!v) return "";
  v = v.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const domains = {
    instagram: "instagram.com/",
    facebook: "facebook.com/",
    snapchat: "snapchat.com/add/",
    x: "x.com/",
    tiktok: "tiktok.com/@",
    youtube: "youtube.com/@",
    soundcloud: "soundcloud.com/",
    bandlab: "bandlab.com/",
    twitch: "twitch.tv/",
    kick: "kick.com/",
    streamlabs: "streamlabs.com/"
    // discord / restream: no profile-URL handle to normalise.
  };
  if (platform === "snapchat" && v.startsWith("snapchat.com/")) {
    v = v.slice("snapchat.com/".length).replace(/^add\//, "");
  } else if (domains[platform] && v.startsWith(domains[platform])) {
    v = v.slice(domains[platform].length);
  }
  return v.replace(/^@/, "").replace(/\/$/, "");
}

function registerSocialTabs(app, { requireAuth, requireDb, User, encryptStreamKey }) {
  // Official Instagram accounts tied into Tap In (Wesley, 2026-12-30):
  // GET /social/official + admin PUT, registered here so server.js
  // needs no change. See officialSocials.js for the confirmed list.
  require("./officialSocials").registerOfficialSocials(app, { requireAuth, requireDb });
  // Dolo45 official social sync (Discord/Twitch/Kick/Streamlabs/
  // Facebook/YouTube/Instagram/Restream) + masked stream-key admin
  // fields. Only IG @devkiddolo is confirmed; the rest ship blank
  // for Wesley to fill himself. See socialSync.js.
  require("./socialSync").registerSocialSync(app, { requireAuth, requireDb, encryptStreamKey });

  app.get("/social/me", requireDb, requireAuth, async (req, res) => {
    try {
      const links = req.user.socialLinks || {};
      const synced = {};
      for (const key of PLATFORMS) synced[key] = typeof links[key] === "string" ? links[key] : "";
      res.json({
        success: true,
        socialLinks: synced,
        syncedCount: PLATFORMS.filter((k) => synced[k]).length,
        referralCode: req.user.referralCode || null
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/friends/social-matches", requireDb, requireAuth, async (req, res) => {
    try {
      const platform = String(req.query.platform || "").trim().toLowerCase();
      const handle = normaliseHandle(platform, req.query.handle || "");
      if (!PLATFORMS.includes(platform)) {
        return res.status(400).json({ error: "Pick a platform first" });
      }
      if (!handle) {
        return res.status(400).json({ error: "Paste a handle to search for" });
      }
      const candidates = await User.find({
        banned: { $ne: true },
        _id: { $ne: req.user._id },
        [`socialLinks.${platform}`]: { $exists: true, $ne: "" }
      }).select("username friends friendRequests socialLinks banned");
      const me = req.user;
      const myPendingOut = new Set(); // requests I sent live on the recipient
      const matches = [];
      for (const u of candidates) {
        if (normaliseHandle(platform, u.socialLinks?.[platform]) !== handle) continue;
        const eq = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
        const requestIncoming = (me.friendRequests || []).some((r) => eq(r.username, u.username));
        const requestSent = (u.friendRequests || []).some((r) => eq(r.username, me.username));
        if (requestSent) myPendingOut.add(u.username);
        matches.push({
          username: u.username,
          platform,
          handle: u.socialLinks[platform],
          isFriend: (me.friends || []).some((f) => eq(f, u.username)),
          requestSent,
          requestIncoming
        });
      }
      res.json({ success: true, platform, handle, matches });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}

module.exports = { registerSocialTabs, normaliseHandle, PLATFORMS };
