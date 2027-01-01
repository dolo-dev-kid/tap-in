// officialInstagram — Legendary Legacy's official Instagram accounts,
// tied into Tap In (Wesley, 2026-12-30: "all ig tied into tap in").
//
// This bundled list is the FALLBACK. The live list comes from
// GET /social/official (backend/officialSocials.js), which an admin
// can update from inside Tap In — so a newly confirmed handle shows
// up without a frontend rebuild. Only CONFIRMED handles live here;
// never invent one. Pending Wesley's confirmation: Legendary Legacy
// brand IG, FSO IG, RNO IG, Dolo45 Media/Clips IG, character IGs.
//
// Tap In never logs into Instagram and never posts to it. Follow
// buttons link out; sharing is copy-the-caption, paste it yourself
// (Instagram has no web share page).

export const OFFICIAL_INSTAGRAM_FALLBACK = [
  {
    handle: "devkiddolo",
    name: "Legendary Legacy · Dolo45",
    blurb: "Merch drops, FSO / RNO fits, and the Legendary Legacy family.",
    url: "https://instagram.com/devkiddolo"
  }
];

export function igUrl(handle) {
  const h = String(handle || "").trim().replace(/^@/, "").toLowerCase();
  return h ? `https://instagram.com/${h}` : "";
}

// Copy-ready caption for a member sharing Tap In on their own IG.
export function shareCaption({ referralLink = "", handle = "" } = {}) {
  const lines = [
    "Tap in with me on Tap In 👑 Dolo45's members-only app — video chat, live streams, the whole Legendary Legacy family.",
    referralLink
      ? `Join here: ${referralLink}`
      : "Join here: https://tap-in-frontend.onrender.com"
  ];
  const h = String(handle || "").trim().replace(/^@/, "");
  if (h) lines.push(`Follow @${h}`);
  lines.push("#LegendaryLegacy #RNO #FSO #Dolo45 #TapIn");
  return lines.join("\n");
}
