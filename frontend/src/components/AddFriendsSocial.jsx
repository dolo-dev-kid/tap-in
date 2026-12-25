import { useState } from "react";
import axiosInstance from "../api/axios";
import { referralLinkFor } from "./ReferralBox";
import { inviteActionFor } from "./SocialTabs";
import { recordWelcomeShare } from "../api/welcomeShare";

// AddFriendsSocial — the Friends-page section for bringing people in
// from other socials and adding people you already know there.
// Two flows, both honest:
// 1) INVITE — per platform tab: Facebook/X open their share page with
//    your referral link; Instagram/Snapchat/TikTok copy the invite
//    text (no web share page exists). Whoever signs up with your code
//    is auto-friended with you by the existing referral flow.
// 2) SEND REQUEST — paste a friend's handle on a platform; Tap In
//    searches ITS OWN members for someone who linked that exact
//    handle (GET /friends/social-matches) and the Add Friend button
//    sends a real request through POST /friends/request — the same
//    Accept/Decline flow as every other request. No follower import,
//    no scraping, no guessed matches.
const PLATFORMS = [
  { key: "instagram", label: "Instagram", icon: "📸" },
  { key: "facebook", label: "Facebook", icon: "👍" },
  { key: "snapchat", label: "Snapchat", icon: "👻" },
  { key: "x", label: "X", icon: "𝕏" },
  { key: "tiktok", label: "TikTok", icon: "🎵" }
];

const SHARE_TEXT = "Join me on Tap In — Dolo45's members-only app";

export default function AddFriendsSocial({ referralCode, onRequestSent }) {
  const [tab, setTab] = useState("instagram");
  const [handle, setHandle] = useState("");
  const [matches, setMatches] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const inviteLink = referralLinkFor(referralCode);
  const active = PLATFORMS.find((p) => p.key === tab);
  const invite = inviteActionFor(tab, inviteLink);
  const headers = () => ({ Authorization: `Bearer ${localStorage.getItem("token") || ""}` });

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${inviteLink}`);
      setCopied("invite");
      setTimeout(() => setCopied(""), 2000);
      recordWelcomeShare(inviteLink);
    } catch {
      setCopied("copy-failed");
    }
  };

  const searchHandle = async () => {
    const h = handle.trim();
    if (!h) return;
    setBusy(true);
    setMessage("");
    setMatches(null);
    try {
      const res = await axiosInstance.get("/friends/social-matches", {
        headers: headers(),
        params: { platform: tab, handle: h }
      });
      const found = res.data?.matches || [];
      setMatches(found);
      if (!found.length) {
        setMessage(
          `Nobody on Tap In has linked that ${active.label} handle yet — invite them with your link above and you'll be friends the moment they join.`
        );
      }
    } catch (err) {
      setMessage(err.response?.data?.error || "Could not search — please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendRequest = async (username) => {
    setBusy(true);
    setMessage("");
    try {
      const res = await axiosInstance.post("/friends/request", { friendName: username }, { headers: headers() });
      if (res.data.success) {
        setMessage(
          res.data.accepted
            ? `${username} had already sent you a request — you're friends now.`
            : `Friend request sent to ${username} — they'll see it in their Friend Requests.`
        );
        setMatches((prev) =>
          (prev || []).map((m) =>
            m.username === username
              ? { ...m, isFriend: Boolean(res.data.accepted), requestSent: !res.data.accepted }
              : m
          )
        );
        if (onRequestSent) onRequestSent();
      }
    } catch (err) {
      setMessage(err.response?.data?.error || "Could not send friend request — please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ marginTop: 20, background: "#1e1f22", border: "1px solid #00eaff", borderRadius: 12, padding: 16 }}>
      <div style={{ fontWeight: "bold", fontSize: 16 }}>➕ Add Friends — from your other socials</div>
      <p style={{ color: "#aaa", fontSize: 13, marginTop: 6 }}>
        Invite your people from Instagram, Facebook, Snapchat, X or TikTok — or, if they're
        already on Tap In and linked that account, find them by their handle and send a request.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }} role="tablist" aria-label="Invite from a platform">
        {PLATFORMS.map((p) => (
          <button
            key={p.key}
            role="tab"
            aria-selected={tab === p.key}
            onClick={() => { setTab(p.key); setMatches(null); setMessage(""); }}
            style={{
              padding: "8px 14px", borderRadius: 999, cursor: "pointer",
              border: tab === p.key ? "2px solid #00eaff" : "1px solid #555",
              background: tab === p.key ? "#12333a" : "#2b2d31", color: "white", fontSize: 14
            }}
          >
            {p.icon} {p.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 14, fontSize: 13, color: "#00eaff", wordBreak: "break-all" }}>{inviteLink}</div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        {invite.kind === "open" ? (
          <a href={invite.href} target="_blank" rel="noopener noreferrer" onClick={() => recordWelcomeShare(inviteLink)} style={{ ...btn, textDecoration: "none" }}>
            Invite on {active.label}
          </a>
        ) : (
          <button onClick={copyInvite} style={btn}>
            {copied === "invite" ? `✅ Copied — paste it in ${active.label}` : `Invite on ${active.label} — copy invite`}
          </button>
        )}
      </div>
      {copied === "copy-failed" && (
        <p style={{ marginTop: 8, color: "#ffce54", fontSize: 13 }}>Copy didn't work here — long-press the link to copy it.</p>
      )}

      <div style={{ marginTop: 18, fontWeight: "bold", fontSize: 14 }}>
        Already on Tap In? Find them by their {active.label} handle
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") searchHandle(); }}
          placeholder={`${active.label} handle — @name or the full profile link`}
          style={{ flex: "1 1 260px", padding: 12, borderRadius: 8, border: "none", background: "#2b2d31", color: "white" }}
        />
        <button onClick={searchHandle} disabled={busy} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>
          {busy ? "Searching…" : "Find"}
        </button>
      </div>

      {matches && matches.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {matches.map((m) => (
            <div key={m.username} style={{ background: "#2b2d31", padding: 12, borderRadius: 8, marginTop: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span><b>{m.username}</b> <span style={{ color: "#aaa", fontSize: 13 }}>· {active.label}: {m.handle}</span></span>
              {m.isFriend ? (
                <span style={{ color: "#22c55e", fontWeight: "bold", fontSize: 14 }}>✓ Friends</span>
              ) : m.requestIncoming ? (
                <span style={{ color: "#ffce54", fontSize: 14 }}>Sent you a request — see Friend Requests above</span>
              ) : m.requestSent ? (
                <span style={{ color: "#aaa", fontSize: 14 }}>Request sent</span>
              ) : (
                <button onClick={() => sendRequest(m.username)} disabled={busy} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>
                  Add Friend
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {message && <p style={{ marginTop: 12, color: "#ffce54", fontSize: 14 }}>{message}</p>}
    </div>
  );
}

const btn = {
  padding: "10px 18px", borderRadius: 8, background: "#00eaff",
  border: "none", cursor: "pointer", color: "black", fontWeight: "bold"
};
