// Welcome tutorial DM (Wesley, 24 Dec 2026): every new member gets
// the Tap In tutorial as the first message in their inbox, sent by
// Destiny (the official system account) the moment they sign up —
// password, Google or Facebook. The full tutorial lives in
// /TUTORIAL.md and the in-app ❓ Help tour; this DM is the short
// version that fits one chat message (ChatMessage caps text at
// 1000 characters), so it must stay under that limit.

const WELCOME_TUTORIAL_MARKER = "👑 Welcome to Tap In";

function welcomeTutorialText(username) {
  const name = String(username || "friend").trim() || "friend";
  return [
    `${WELCOME_TUTORIAL_MARKER}, ${name}! I'm Destiny — here's your quick tutorial:`,
    "",
    "1) Profile: add your picture, bio + social links.",
    "2) Friends: search usernames, send requests, see who's ONLINE NOW.",
    "3) Browse: post pictures/songs/media, like + comment.",
    "4) Chat: global chat is everybody together; pick a friend for a private DM.",
    "5) 🔴 Live: tap Live to go live, or Video Rooms to watch. Allow camera + mic when asked.",
    "6) 🔔 Alerts: turn on phone notifications. iPhone: Safari → Share → Add to Home Screen → open Tap In from that icon → Alerts → Turn on phone notifications → Allow.",
    "7) 📣 Share: send your referral link from Profile/Friends to bring your people in.",
    "",
    "Full tour anytime: tap ❓ Help up top. Never share your password or codes with anybody.",
    "Sacrifices from pure hearts bring great rewards. Fly Shit Only 👑 — Destiny"
  ].join("\n");
}

module.exports = { WELCOME_TUTORIAL_MARKER, welcomeTutorialText };
