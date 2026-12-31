// Objectionable-content filter for Feed posts and comments
// (Amazon Appstore moderation requirement, 30 Dec 2026).
//
// Unlike the chat safety scan (chatFlags.js — alert-only, never
// blocks a private message), this filter HOLDS a post or comment
// for admin review before anyone else can see it. The author sees
// their own held content marked "pending review"; admins approve
// (publish) or remove it from the Admin panel held queue. Nothing
// is auto-deleted and nobody is auto-banned — a person decides.
//
// Matching is word-boundary based on normalized text (lowercase,
// common leet substitutions folded back to letters, separators
// between letters ignored, so "f.u.c.k" and "f u c k" still match)
// to keep false holds low: ordinary words that merely contain a
// listed string ("class", "assistant", "Scunthorpe") do not match.
//
// EDIT THE LISTS BELOW to change what gets held — this file is the
// one place. Keep entries lowercase, letters only.

const { scanChatMessage } = require("./chatFlags");

// Strong profanity. Mild words (damn, hell, crap) are deliberately
// NOT listed — Tap In members talk like themselves; this holds the
// words Amazon's testers would flag.
const PROFANITY = [
  "fuck", "fucker", "fucking", "fucked", "motherfucker",
  "shit", "bullshit", "shitty",
  "bitch", "bitches",
  "asshole", "bastard",
  "dick", "pussy", "cunt",
  "whore", "slut",
  "cock", "prick",
  "piss", "pissed",
  "wanker", "bollocks"
];

// Slurs and hate terms — held on sight, no exceptions.
const SLURS = [
  "nigger", "nigga", "niggas",
  "faggot", "fag",
  "retard", "retarded",
  "kike", "spic", "chink", "wetback", "gook",
  "tranny", "shemale",
  "coon", "darkie", "beaner", "raghead", "towelhead"
];

const WORD_GROUPS = [
  { category: "profanity", label: "Profanity", words: PROFANITY },
  { category: "slur", label: "Slur / hate term", words: SLURS }
];

// Fold common evasions back to plain letters: leet digits/symbols,
// accents stripped, everything else left for the boundary check.
function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/@/g, "a")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/3/g, "e")
    .replace(/\$/g, "s")
    .replace(/5/g, "s")
    .replace(/7/g, "t");
}

// One regex per word: letters may be separated by punctuation or
// spaces ("f.u.c.k"), and the match must not be glued to other
// letters on either side (so "class" never matches, "fucking"
// only matches its own entry).
function wordRegex(word) {
  const body = word.split("").join("[^a-z]*");
  return new RegExp(`(?<![a-z])${body}(?![a-z])`, "i");
}

const COMPILED = WORD_GROUPS.map((group) => ({
  category: group.category,
  label: group.label,
  regexes: group.words.map(wordRegex)
}));

// Scan post/comment text. Returns { held, reasons } where reasons
// is an array of human labels for the admin queue. The chat safety
// categories (grooming, threats, drug dealing, murder planning)
// also hold public posts/comments — what alerts the owner in
// private chat should never publish to the Feed untouched.
function scanContent(text) {
  if (!text || typeof text !== "string") return { held: false, reasons: [] };
  const normalized = normalize(text);
  const reasons = [];
  for (const group of COMPILED) {
    if (group.regexes.some((re) => re.test(normalized))) {
      reasons.push(group.label);
    }
  }
  for (const flag of scanChatMessage(text)) {
    if (!reasons.includes(flag.label)) reasons.push(flag.label);
  }
  return { held: reasons.length > 0, reasons };
}

module.exports = { scanContent, PROFANITY, SLURS };
