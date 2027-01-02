// officialSocialSync — Dolo45's official platforms, tied into Tap In.
// Bundled FALLBACK only: the live list comes from
// GET /social/official-sync (backend/socialSync.js), which Wesley
// (admin) fills in himself — so a newly confirmed handle shows up
// without a frontend rebuild.
//
// Only ONE handle is confirmed today: Instagram @devkiddolo.
// Discord / Twitch / Kick / Streamlabs / Facebook / YouTube /
// Restream ship BLANK. Never invent a handle here; a blank renders
// nothing to members and an empty field to Wesley in the admin panel.

export const OFFICIAL_SOCIAL_SYNC_FALLBACK = [
  {
    platform: "instagram",
    label: "Instagram",
    icon: "📸",
    handle: "devkiddolo",
    url: "https://instagram.com/devkiddolo"
  }
];

// Every platform Wesley can fill, in display order. `value` starts
// blank except the confirmed IG handle — mirrors DOLO45_OFFICIAL in
// backend/socialSync.js.
export const OFFICIAL_SOCIAL_SYNC_FIELDS = [
  { platform: "discord", label: "Discord", icon: "💬", value: "" },
  { platform: "twitch", label: "Twitch", icon: "🟣", value: "" },
  { platform: "kick", label: "Kick", icon: "🟢", value: "" },
  { platform: "streamlabs", label: "Streamlabs", icon: "🎛️", value: "" },
  { platform: "facebook", label: "Facebook", icon: "👍", value: "" },
  { platform: "youtube", label: "YouTube", icon: "▶️", value: "" },
  { platform: "instagram", label: "Instagram", icon: "📸", value: "devkiddolo" },
  { platform: "restream", label: "Restream", icon: "📡", value: "" }
];

// Stream-key env vars Wesley sets HIMSELF in Render (preferred lane).
// Names only — values never live in code, chat, or this app.
export const STREAM_KEY_ENV_VARS = [
  "RESTREAM_STREAM_KEY",
  "TWITCH_STREAM_KEY",
  "KICK_STREAM_KEY",
  "STREAMLABS_STREAM_KEY",
  "FACEBOOK_STREAM_KEY",
  "YOUTUBE_STREAM_KEY",
  "INSTAGRAM_STREAM_KEY"
];
