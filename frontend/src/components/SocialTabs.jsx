import { useMemo, useState } from "react";
import { referralLinkFor } from "./ReferralBox";
import { socialLinkUrl } from "./SocialLinks";
import { recordWelcomeShare } from "../api/welcomeShare";

// SocialTabs — one tab per platform on the member's Profile.
// A tab is "synced" when the member saved their own handle/link for
// that platform (Profile → Edit Profile). Synced tabs show the link
// (Open / Copy), an Invite button for that platform, and a
// Find-friends entry that jumps to the Friends tab's social search.
// Tap In never logs into these platforms, imports followers, or posts
// for the member: Facebook/X open their own share page, and
// Instagram/Snapchat/TikTok are copy-link (they have no web share page).
export const SOCIAL_TAB_PLATFORMS = [
  { key: "instagram", label: "Instagram", icon: "📸" },
  { key: "facebook", label: "Facebook", icon: "👍" },
  { key: "snapchat", label: "Snapchat", icon: "👻" },
  { key: "x", label: "X", icon: "𝕏" },
  { key: "tiktok", label: "TikTok", icon: "🎵" },
  { key: "youtube", label: "YouTube", icon: "▶️" },
  { key: "soundcloud", label: "SoundCloud", icon: "☁️" },
  { key: "bandlab", label: "BandLab", icon: "🎧" },
  { key: "discord", label: "Discord", icon: "💬" },
  // Social sync extension — synced when the member pastes their own.
  { key: "twitch", label: "Twitch", icon: "🟣" },
  { key: "kick", label: "Kick", icon: "🟢" },
  { key: "streamlabs", label: "Streamlabs", icon: "🎛️" },
  { key: "restream", label: "Restream", icon: "📡" }
];

const SHARE_TEXT = "Join me on Tap In — Dolo45's members-only app";

export function inviteActionFor(platform, link) {
  const enc = encodeURIComponent;
  switch (platform) {
    case "facebook":
      return { kind: "open", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}` };
    case "x":
      return { kind: "open", href: `https://twitter.com/intent/tweet?text=${enc(SHARE_TEXT)}&url=${enc(link)}` };
    default:
      // instagram / snapchat / tiktok / youtube / soundcloud /
      // bandlab / discord: no web share page — copy the link.
      return { kind: "copy" };
  }
}

export default function SocialTabs({ links, referralCode, onFindFriends }) {
  const firstSynced = SOCIAL_TAB_PLATFORMS.find((p) => (links?.[p.key] || "").trim());
  const [tab, setTab] = useState(firstSynced?.key || "instagram");
  const [copied, setCopied] = useState("");
  const inviteLink = useMemo(() => referralLinkFor(referralCode), [referralCode]);

  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
      recordWelcomeShare(inviteLink);
    } catch {
      setCopied("copy-failed");
    }
  };

  const active = SOCIAL_TAB_PLATFORMS.find((p) => p.key === tab);
  const value = (links?.[tab] || "").trim();
  const profileUrl = value ? socialLinkUrl(tab, value) : "";
  const invite = inviteActionFor(tab, inviteLink);

  return (
    <div style={{ marginTop: 20, background: "#1e1f22", border: "1px solid #2b2d31", borderRadius: 12, padding: 16 }}>
      <div style={{ fontWeight: "bold", fontSize: 16 }}>🔗 Social tabs — synced to your Tap In profile</div>
      <p style={{ color: "#aaa", fontSize: 13, marginTop: 6 }}>
        Link a platform once in Edit Profile and it shows here, in Find Members, and on
        your member page — one link, everywhere. Tap In never logs into these apps for you.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }} role="tablist" aria-label="Your social platforms">
        {SOCIAL_TAB_PLATFORMS.map((p) => {
          const synced = Boolean((links?.[p.key] || "").trim());
          return (
            <button
              key={p.key}
              role="tab"
              aria-selected={tab === p.key}
              onClick={() => setTab(p.key)}
              style={{
                padding: "8px 14px", borderRadius: 999, cursor: "pointer",
                border: tab === p.key ? "2px solid #00eaff" : "1px solid #555",
                background: tab === p.key ? "#12333a" : "#2b2d31", color: "white", fontSize: 14
              }}
            >
              {p.icon} {p.label} {synced ? "🟢" : "⚫"}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 14 }}>
        {value ? (
          <>
            <div style={{ fontSize: 14 }}>
              {active.icon} <b>{active.label}</b> — synced: <span style={{ color: "#00eaff" }}>{value}</span>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {profileUrl && (
                <a href={profileUrl} target="_blank" rel="noreferrer" style={{ ...btn, background: "#2b2d31", color: "white", textDecoration: "none" }}>
                  Open my {active.label}
                </a>
              )}
              <button onClick={() => copy("handle", value)} style={{ ...btn, background: "#2b2d31", color: "white" }}>
                {copied === "handle" ? "✅ Copied!" : "Copy handle"}
              </button>
              {invite.kind === "open" ? (
                <a href={invite.href} target="_blank" rel="noopener noreferrer" onClick={() => recordWelcomeShare(inviteLink)} style={{ ...btn, textDecoration: "none" }}>
                  Invite friends on {active.label}
                </a>
              ) : (
                <button onClick={() => copy("invite", `${SHARE_TEXT} ${inviteLink}`)} style={btn}>
                  {copied === "invite" ? `✅ Copied — paste it in ${active.label}` : `Invite friends on ${active.label} — copy invite`}
                </button>
              )}
              <button
                onClick={() => onFindFriends && onFindFriends(tab)}
                style={{ ...btn, background: "#2b2d31", color: "white" }}
              >
                Find friends from {active.label}
              </button>
            </div>
          </>
        ) : (
          <p style={{ color: "#aaa", fontSize: 14, margin: 0 }}>
            {active.icon} {active.label} isn't linked yet — tap <b>Edit Profile</b> and paste your
            {" "}{active.label} handle or link to sync this tab.
          </p>
        )}
        {copied === "copy-failed" && (
          <p style={{ marginTop: 10, color: "#ffce54", fontSize: 13 }}>
            Copy didn't work in this browser — long-press the text to copy it.
          </p>
        )}
      </div>
    </div>
  );
}

const btn = {
  padding: "10px 18px", borderRadius: 8, background: "#00eaff",
  border: "none", cursor: "pointer", color: "black", fontWeight: "bold"
};
