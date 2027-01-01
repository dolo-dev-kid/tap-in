import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import { referralLinkFor } from "./ReferralBox";
import {
  OFFICIAL_INSTAGRAM_FALLBACK,
  igUrl,
  shareCaption
} from "../data/officialInstagram";

// OfficialInstagram — Legendary Legacy's Instagram, tied into Tap In.
// Follow cards link OUT to instagram.com (Tap In never logs into IG
// and never posts to it). The live account list comes from
// GET /social/official so an admin can add a newly confirmed handle
// without a rebuild; the bundled fallback renders instantly and if
// the backend is unreachable. Sharing is copy-the-caption: Instagram
// has no web share page, so the member pastes it into their own post.
export default function OfficialInstagram({ compact = false }) {
  const [accounts, setAccounts] = useState(OFFICIAL_INSTAGRAM_FALLBACK);
  const [caption, setCaption] = useState(() =>
    shareCaption({ handle: OFFICIAL_INSTAGRAM_FALLBACK[0]?.handle })
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token =
      typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    axiosInstance
      .get("/social/official", { headers })
      .then((res) => {
        const list = res.data?.accounts;
        if (Array.isArray(list) && list.length) setAccounts(list);
      })
      .catch(() => { /* fallback list already showing */ });
    // Personalise the caption with the member's own invite link.
    axiosInstance
      .get("/social/me", { headers })
      .then((res) => {
        const code = res.data?.referralCode;
        if (code) {
          setCaption(
            shareCaption({
              referralLink: referralLinkFor(code),
              handle: OFFICIAL_INSTAGRAM_FALLBACK[0]?.handle
            })
          );
        }
      })
      .catch(() => { /* plain caption already showing */ });
  }, []);

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      style={{
        marginTop: 24,
        background: "#1e1f22",
        border: "1px solid #00eaff",
        borderRadius: 12,
        padding: 20,
        maxWidth: 920,
        color: "white"
      }}
    >
      <div style={{ fontSize: 22, fontWeight: "bold" }}>
        📸 Legendary Legacy on Instagram
      </div>
      <p style={{ marginTop: 8, color: "#aaa", fontSize: 14 }}>
        Follow the family on IG — merch drops, FSO / RNO fits, and
        everything Legendary Legacy. Tapping Follow opens Instagram;
        Tap In never posts to your account.
      </p>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
        {accounts.map((a) => (
          <div
            key={a.handle}
            style={{
              background: "#111214",
              border: "1px solid #2b2d31",
              borderRadius: 12,
              padding: 16,
              minWidth: 240,
              flex: "1 1 240px"
            }}
          >
            <div style={{ fontSize: 28 }}>👑</div>
            <div style={{ fontWeight: "bold", fontSize: 17, marginTop: 6 }}>
              {a.name || a.handle}
            </div>
            <div style={{ color: "#00eaff", fontSize: 15 }}>@{a.handle}</div>
            {a.blurb ? (
              <p style={{ color: "#aaa", fontSize: 14, marginTop: 8 }}>{a.blurb}</p>
            ) : null}
            <a
              href={a.url || igUrl(a.handle)}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "inline-block",
                marginTop: 12,
                padding: "10px 20px",
                borderRadius: 10,
                background: "#00eaff",
                color: "black",
                fontWeight: "bold",
                textDecoration: "none",
                fontSize: 15
              }}
            >
              📸 Follow on Instagram
            </a>
          </div>
        ))}
      </div>

      {!compact && (
        <div style={{ marginTop: 20 }}>
          <div style={{ fontWeight: "bold", fontSize: 16 }}>
            Share Tap In on your Instagram
          </div>
          <p style={{ color: "#aaa", fontSize: 14, marginTop: 6 }}>
            Instagram doesn't have a web share button, so copy this
            caption and paste it into your own post — your invite link
            is already in it.
          </p>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={5}
            style={{
              width: "100%",
              marginTop: 10,
              background: "#111214",
              color: "white",
              border: "1px solid #2b2d31",
              borderRadius: 10,
              padding: 12,
              fontSize: 14,
              boxSizing: "border-box"
            }}
          />
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
            <button
              onClick={copyCaption}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                background: "#00eaff",
                color: "black",
                fontWeight: "bold",
                border: "none",
                cursor: "pointer",
                fontSize: 15
              }}
            >
              {copied ? "✅ Copied — paste it in Instagram" : "📋 Copy caption"}
            </button>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                background: "#2b2d31",
                color: "white",
                fontWeight: "bold",
                textDecoration: "none",
                fontSize: 15
              }}
            >
              Open Instagram →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
