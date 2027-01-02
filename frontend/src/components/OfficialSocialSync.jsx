import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import {
  OFFICIAL_SOCIAL_SYNC_FALLBACK,
  OFFICIAL_SOCIAL_SYNC_FIELDS
} from "../data/officialSocialSync";

// OfficialSocialSync — Dolo45's official Discord / Twitch / Kick /
// Streamlabs / Facebook / YouTube / Instagram / Restream, tied into
// Tap In. Members see cards ONLY for confirmed, filled platforms
// (today: Instagram @devkiddolo) linking OUT — Tap In never logs
// into these platforms and never posts to them.
//
// Admin (Wesley) additionally sees, on the same page:
// - one blank field per unfilled platform to paste his own handle /
//   link (saved via PUT /admin/social/official-sync), and
// - masked stream-key status per platform: env var name to set in
//   Render himself (RESTREAM_STREAM_KEY etc.), or a password field
//   to enter the key here (stored encrypted server-side). A key is
//   NEVER shown back — status reads "•••••••• set (env/admin)" or
//   "not set". Discord has no stream key; that is stated, not faked.
export default function OfficialSocialSync() {
  const [cards, setCards] = useState(OFFICIAL_SOCIAL_SYNC_FALLBACK);
  const [admin, setAdmin] = useState(null); // {fields, streamKeys, adminKeyEntry}
  const [draft, setDraft] = useState({});
  const [keyDraft, setKeyDraft] = useState({});
  const [note, setNote] = useState("");

  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const loadAdmin = () =>
    axiosInstance
      .get("/admin/social/official-sync", { headers })
      .then((res) => {
        setAdmin(res.data);
        const d = {};
        for (const f of res.data.fields || []) d[f.platform] = f.value || "";
        setDraft(d);
      })
      .catch(() => setAdmin(null)); // not admin — panel stays hidden

  useEffect(() => {
    if (!token) return;
    axiosInstance
      .get("/social/official-sync", { headers })
      .then((res) => {
        if (Array.isArray(res.data?.cards) && res.data.cards.length) {
          setCards(res.data.cards);
        }
      })
      .catch(() => { /* fallback cards already showing */ });
    loadAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveLinks = async () => {
    setNote("");
    try {
      const res = await axiosInstance.put(
        "/admin/social/official-sync",
        { links: draft },
        { headers }
      );
      setCards(res.data.cards || cards);
      await loadAdmin();
      setNote("✅ Official links saved.");
    } catch (err) {
      setNote(err.response?.data?.error || "Could not save — try again.");
    }
  };

  const saveKey = async (platform) => {
    setNote("");
    try {
      await axiosInstance.put(
        `/admin/social/stream-keys/${platform}`,
        { streamKey: keyDraft[platform] || "" },
        { headers }
      );
      setKeyDraft((prev) => ({ ...prev, [platform]: "" })); // clear at once
      await loadAdmin();
      setNote("✅ Stream key saved (encrypted, never shown back).");
    } catch (err) {
      setNote(err.response?.data?.error || "Could not save that key — try again.");
    }
  };

  const clearKey = async (platform) => {
    setNote("");
    try {
      await axiosInstance.delete(`/admin/social/stream-keys/${platform}`, { headers });
      await loadAdmin();
      setNote("Admin-entered key cleared. Env keys are removed in Render.");
    } catch (err) {
      setNote(err.response?.data?.error || "Could not clear that key.");
    }
  };

  const fields = admin?.fields || OFFICIAL_SOCIAL_SYNC_FIELDS;

  return (
    <div style={box}>
      <h2 style={{ margin: "0 0 6px", color: "#ffd700" }}>👑 Dolo45 Everywhere</h2>
      <p style={{ color: "#aaa", fontSize: 14, marginTop: 0 }}>
        Follow / watch Dolo45 on his official platforms. Links open that
        platform — Tap In never posts for you.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {cards.map((c) => {
          const inner = (
            <>
              <span style={{ fontSize: 20 }}>{c.icon}</span>{" "}
              <b>{c.label}</b>
              {c.handle ? <span style={{ color: "#aaa" }}> @{c.handle}</span> : null}
            </>
          );
          return c.url ? (
            <a key={c.platform} href={c.url} target="_blank" rel="noreferrer" style={card}>
              {inner}
            </a>
          ) : (
            <span key={c.platform} style={card}>{inner}</span>
          );
        })}
      </div>

      {admin && (
        <div style={{ marginTop: 22, borderTop: "1px solid #333", paddingTop: 16 }}>
          <h3 style={{ color: "#00eaff", margin: "0 0 6px" }}>
            🛡️ Admin — Dolo45 official links (Wesley fills these himself)
          </h3>
          <p style={{ color: "#aaa", fontSize: 13, marginTop: 0 }}>
            Blank = not shown to members. Paste your own handle or that
            platform's https link. Only Instagram @devkiddolo is confirmed
            so far — nothing else is pre-filled or guessed.
          </p>
          {fields.map((f) => (
            <label key={f.platform} style={row}>
              <span style={{ width: 130, flexShrink: 0 }}>
                {f.icon} {f.label}
              </span>
              <input
                value={draft[f.platform] ?? f.value ?? ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [f.platform]: e.target.value }))
                }
                placeholder={
                  f.platform === "discord"
                    ? "Discord username or discord.gg/… invite"
                    : f.platform === "restream"
                      ? "restream.io/… link"
                      : `${f.label} handle or link — blank until you confirm it`
                }
                style={input}
              />
            </label>
          ))}
          <button onClick={saveLinks} style={btn}>Save official links</button>

          <h3 style={{ color: "#00eaff", margin: "22px 0 6px" }}>
            🔑 Stream keys (masked — entered by Wesley himself)
          </h3>
          <p style={{ color: "#aaa", fontSize: 13, marginTop: 0 }}>
            Preferred: set the env var in Render yourself — the app only
            reports set / not set. Or paste a key here; it is stored
            encrypted and never shown back. Tap In can't push RTMP itself:
            keys feed OBS / Restream / Streamlabs multistream.
          </p>
          {(admin.streamKeys || []).map((k) => (
            <div key={k.platform} style={row}>
              <span style={{ width: 130, flexShrink: 0 }}>
                {k.icon} {k.label}
              </span>
              {!k.envVar ? (
                <span style={{ color: "#aaa", fontSize: 13 }}>{k.note}</span>
              ) : (
                <>
                  <span style={{ fontSize: 13, minWidth: 210 }}>
                    <code>{k.envVar}</code>{" "}
                    {k.configured ? (
                      <span style={{ color: "#7CFC98" }}>
                        {k.masked} set ({k.source})
                      </span>
                    ) : (
                      <span style={{ color: "#ffce54" }}>not set</span>
                    )}
                    {k.rtmpUrl ? (
                      <span style={{ color: "#aaa" }}> · {k.rtmpUrl}</span>
                    ) : (
                      <span style={{ color: "#aaa" }}>
                        {" "}· paste ingest URL from {k.label} into OBS
                      </span>
                    )}
                  </span>
                  {admin.adminKeyEntry && k.source !== "env" && (
                    <>
                      <input
                        type="password"
                        autoComplete="off"
                        value={keyDraft[k.platform] || ""}
                        onChange={(e) =>
                          setKeyDraft((prev) => ({
                            ...prev,
                            [k.platform]: e.target.value
                          }))
                        }
                        placeholder={`Paste ${k.label} stream key`}
                        style={{ ...input, flex: "1 1 160px" }}
                      />
                      <button onClick={() => saveKey(k.platform)} style={btn}>
                        Save key
                      </button>
                      {k.source === "admin" && (
                        <button onClick={() => clearKey(k.platform)} style={btnGhost}>
                          Clear
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          ))}
          {note && <p style={{ color: "#ffce54", fontSize: 13 }}>{note}</p>}
        </div>
      )}
    </div>
  );
}

const box = {
  marginTop: 24, background: "#1e1f22", border: "1px solid #ffd700",
  borderRadius: 12, padding: 20
};
const card = {
  background: "#2b2d31", color: "white", textDecoration: "none",
  borderRadius: 10, padding: "10px 14px", fontSize: 15
};
const row = {
  display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap",
  marginBottom: 10, color: "white", fontSize: 14
};
const input = {
  flex: "1 1 220px", padding: "9px 12px", borderRadius: 8,
  border: "1px solid #444", background: "#111", color: "white"
};
const btn = {
  padding: "9px 16px", borderRadius: 8, background: "#00eaff",
  border: "none", cursor: "pointer", color: "black", fontWeight: "bold"
};
const btnGhost = { ...btn, background: "#2b2d31", color: "white" };
