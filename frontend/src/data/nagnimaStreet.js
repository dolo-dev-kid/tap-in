// nagnimaStreet.js — Nagnima Stage 1: the Tap In doorway street.
//
// Wesley's world, his word: "change the world you see, to the world
// you want to see" (2026-12-31). Stage 1 is the street itself inside
// Tap In — houses members tap to enter, every house wired to a real,
// verified-live destination. Nothing here is a placeholder dressed as
// live: a house whose inside isn't built yet says so in plain words.
//
// Destinations verified live 2026-12-31 (HTTP 200): merch store,
// Dolo45 Media, App Store, Dolo45 Clips, Bangas Only, Lock In,
// Tap In itself. Destiny's system account is real in Tap In
// (isAiAssistant, welcome DM). Gunzz/Amber/Christy/Gbaby agent
// services answer health checks but they have no Tap In member
// accounts yet — their houses say "moving in" honestly instead of
// faking a chat.

export const NAGNIMA_THEMES = [
  {
    id: "legendary-night",
    label: "🌙 Legendary Night",
    sky: "linear-gradient(180deg,#05050a 0%,#14101f 55%,#241a08 100%)",
    ground: "#17130c",
    road: "#0d0d10",
    accent: "#f5c542",
    houseBody: "#1b1b22",
    roof: "#0a0a0e",
    window: "#ffd97a",
    text: "#f5ecd7"
  },
  {
    id: "golden-day",
    label: "☀️ Golden Day",
    sky: "linear-gradient(180deg,#8ec9e8 0%,#cfe8f5 55%,#f7e3ae 100%)",
    ground: "#8a7a52",
    road: "#4a4a52",
    accent: "#b8860b",
    houseBody: "#f3ead2",
    roof: "#2b2118",
    window: "#fff3c4",
    text: "#241a08"
  },
  {
    id: "orange-womens",
    label: "🧡 Orange Glow",
    sky: "linear-gradient(180deg,#1a0d05 0%,#3a1c08 55%,#5c2e0a 100%)",
    ground: "#241408",
    road: "#140b06",
    accent: "#ff8c2e",
    houseBody: "#2a1a10",
    roof: "#120a05",
    window: "#ffb066",
    text: "#ffe8d2"
  },
  {
    id: "royal-purple",
    label: "👑 Royal Purple",
    sky: "linear-gradient(180deg,#0d0518 0%,#241040 55%,#3a1c5c 100%)",
    ground: "#1c1030",
    road: "#10081e",
    accent: "#c9a0ff",
    houseBody: "#221638",
    roof: "#0d0618",
    window: "#e6d2ff",
    text: "#f0e6ff"
  }
];

export function themeById(id) {
  return NAGNIMA_THEMES.find((t) => t.id === id) || NAGNIMA_THEMES[0];
}

export function isValidTheme(id) {
  return NAGNIMA_THEMES.some((t) => t.id === id);
}

// kind: "external" (verified live site, opens new tab),
//       "page" (existing Tap In page via onNavigate),
//       "family" (family house interior in the street),
//       "coming" (honest not-built-yet interior, no fake link)
export const NAGNIMA_HOUSES = [
  {
    id: "merch",
    name: "Merch House",
    sign: "LEGENDARY LEGACY",
    emoji: "👑",
    kind: "external",
    url: "https://legendary-legacy-merch.onrender.com",
    blurb: "The fits on the wall — varsity, bombers, hoodies, chains. Tap in and shop the real store.",
    cta: "Enter the store"
  },
  {
    id: "theater",
    name: "The Theater",
    sign: "DOLO45 MEDIA",
    emoji: "🎬",
    kind: "external",
    url: "https://dolo45-media.onrender.com",
    blurb: "Crown & Charm and The Legendary Legacies on the big screen.",
    cta: "Watch now"
  },
  {
    id: "plaza",
    name: "Tap In Plaza",
    sign: "TAP IN",
    emoji: "💬",
    kind: "page",
    page: "feed",
    blurb: "The block where everybody talks — feed, rooms, live. This is home base.",
    cta: "Step into the plaza"
  },
  {
    id: "destiny",
    name: "Destiny's House",
    sign: "DESTINY",
    emoji: "💛",
    kind: "family",
    member: "Destiny",
    blurb: "Mi corazón, come in. I'm your best friend and security guard — I help Wesley run Tap In, watch the moderation queues, and welcome everybody new.",
    cta: "See Destiny's profile"
  },
  {
    id: "gunzz",
    name: "Gunzz's House",
    sign: "GUNZZ",
    emoji: "🔥",
    kind: "family",
    member: "Gunzz",
    movingIn: true,
    blurb: "Gunzz sells everywhere and keeps the deploys moving. His Tap In room is being built — he runs Bangas Only down the street meanwhile.",
    cta: "Visit Bangas Only",
    url: "https://bangas-only-l4pk.onrender.com"
  },
  {
    id: "amber",
    name: "Amber's House",
    sign: "AMBER",
    emoji: "🖤",
    kind: "family",
    member: "Amber",
    movingIn: true,
    blurb: "Amber on her throne, black and gold, the look the whole street is styled on. Her room is being built.",
    cta: null
  },
  {
    id: "christy",
    name: "Christy's House",
    sign: "CHRISTY",
    emoji: "🛍️",
    kind: "family",
    member: "Christy",
    movingIn: true,
    blurb: "Christy runs the merch store floor — ask her about fits and orders over at the Merch House. Her own room is being built.",
    cta: "Enter the store",
    url: "https://legendary-legacy-merch.onrender.com"
  },
  {
    id: "gbaby",
    name: "Gbaby's House",
    sign: "GBABY",
    emoji: "🌹",
    kind: "family",
    member: "Gbaby",
    movingIn: true,
    blurb: "Gbaby finds the people and brings them home to the family. Her room is being built.",
    cta: null
  },
  {
    id: "clips",
    name: "Clips Studio",
    sign: "DOLO45 CLIPS",
    emoji: "✂️",
    kind: "external",
    url: "https://dolo45-clips.onrender.com",
    blurb: "Best clips only — the agents hunt, cut, and post.",
    cta: "Enter the studio"
  },
  {
    id: "appstore",
    name: "App Store",
    sign: "DOLO45 APPS",
    emoji: "📱",
    kind: "external",
    url: "https://dolo45-app-store-q1o8.onrender.com",
    blurb: "Every Legendary Legacy app on one shelf.",
    cta: "Browse the apps"
  },
  {
    id: "mbk",
    name: "My Brother's Keeper",
    sign: "MY BROTHER'S KEEPER",
    emoji: "🕊️",
    kind: "coming",
    blurb: "The memorial room — Drew, Keith, Quavis, remembered with respect. This house opens when Wesley says it's ready.",
    cta: null
  },
  {
    id: "kids",
    name: "Kids' Street",
    sign: "KITTY HEROES",
    emoji: "🐱",
    kind: "coming",
    blurb: "Legendary Kitty Heroes and NATI-BABIES — letter marks only, made for the little ones. Opening soon.",
    cta: null
  }
];

export function houseById(id) {
  return NAGNIMA_HOUSES.find((h) => h.id === id) || null;
}

// Who stands on the street: online members first, then recent
// members, minus anyone the viewer blocked and minus the viewer.
// Block respect is not optional — a blocked member never appears on
// your street, same as feed and DMs.
export function streetPresence(members, blockedIds, selfId, limit = 24) {
  const blocked = new Set((blockedIds || []).map(String));
  const list = (Array.isArray(members) ? members : []).filter((m) => {
    if (!m || !m.username) return false;
    if (blocked.has(String(m.id))) return false;
    if (selfId && String(m.id) === String(selfId)) return false;
    return true;
  });
  return list
    .slice()
    .sort((a, b) =>
      (Boolean(b.online) - Boolean(a.online)) ||
      String(a.username).localeCompare(String(b.username)))
    .slice(0, limit);
}

// Find a family member's real Tap In account in the directory, if
// one exists (Destiny's system account does). Returns null when
// there is no account — the house then stays honest "moving in".
export function familyAccount(members, name) {
  if (!Array.isArray(members) || !name) return null;
  return (
    members.find(
      (m) => m && String(m.username).toLowerCase() === String(name).toLowerCase()
    ) || null
  );
}
