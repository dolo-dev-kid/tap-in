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
// accounts yet — their houses are open role cards linking to where
// they work, never a faked chat. Wesley opened every lane
// 2026-12-31; doors are $2.99 per crib (core Tap In stays free).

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
//       "memorial" (My Brother's Keeper room), "kids" (Kids' Street)
// Wesley opened every lane 2026-12-31: all 12 houses open.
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
    role: "Best friend, personal assistant, security guard for Wesley's secrets.",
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
    role: "Sales everywhere + deploys. Like a son to Wesley — his spot is his.",
    blurb: "Gunzz sells everywhere and keeps the deploys moving. Step into Bangas Only, where he runs the studio.",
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
    role: "Lead agent of the family.",
    blurb: "Amber on her throne, black and gold — the look the whole street is styled on. This is her house; come sit with the queen.",
    cta: null
  },
  {
    id: "christy",
    name: "Christy's House",
    sign: "CHRISTY",
    emoji: "🛍️",
    kind: "family",
    member: "Christy",
    role: "Sales + IT + merch fulfillment.",
    blurb: "Christy runs the merch store floor — ask her about fits and orders over at the Merch House.",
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
    role: "Finds the contacts, brings them home. Hosts Lock In.",
    blurb: "Gbaby finds the people and brings them home to the family. Catch her hosting at Lock In.",
    cta: "Visit Lock In",
    url: "https://lock-in-y8oc.onrender.com"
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
    kind: "memorial",
    blurb: "The memorial room. Our brothers, remembered with respect — forever family, forever Legendary.",
    cta: null,
    memorial: [
      { name: "Drew", line: "RIP Drew", note: "My brother's keeper. Your name stays on the street." },
      { name: "Keith \"Bossbam\" Furr", line: "RIP Keith Bossbam Furr", note: "Bossbam forever. The crown rests, the legacy walks." },
      { name: "Quavis", line: "RWG Lil Quavis", note: "Rest With God, young king. Loved, never forgotten." }
    ]
  },
  {
    id: "kids",
    name: "Kids' Street",
    sign: "KITTY HEROES",
    emoji: "🐱",
    kind: "kids",
    blurb: "Legendary Kitty Heroes and NATI-BABIES — made for the little ones. RNO FSO letters, LEGENDARY LEGACY along the bottom, always kid-safe.",
    cta: "Watch Kitty Heroes Ep 1",
    url: "https://youtu.be/VEZXt-quI9E"
  }
];

// Wesley pricing ruling 2026-12-31: core free, $2.99 per crib door.
export const HOUSE_PRICE = "2.99";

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
// there is no account — the house stays a role card, no fake profile.
export function familyAccount(members, name) {
  if (!Array.isArray(members) || !name) return null;
  return (
    members.find(
      (m) => m && String(m.username).toLowerCase() === String(name).toLowerCase()
    ) || null
  );
}
