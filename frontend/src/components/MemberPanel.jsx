import { useEffect, useState } from "react";
import io from "socket.io-client";
import axiosInstance from "../api/axios";
import { mediaUrl } from "../api/upload";
import VerifiedBadge from "./VerifiedBadge";
import AdminProfileView from "./AdminProfileView";
import MemberProfileView from "./MemberProfileView";

// Member / activity panel — real data only.
// LIVE NOW: GET /live. ONLINE NOW: GET /online-users — everyone
// active online right now, including you (Wesley, 23 Dec 2026),
// Dolo45 first, with a live count. Refreshes every 15s and on
// presence / live-started / live-ended / notification socket
// events. Empty states say so plainly — never fake members.

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem("token") || ""}` };
}

function avatarThumb(url, size) {
  if (!url) return null;
  return (
    <img
      src={mediaUrl(url)}
      alt=""
      style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
      onError={(e) => { e.currentTarget.style.display = "none"; }}
    />
  );
}

export default function MemberPanel({ onNavigate }) {
  const [live, setLive] = useState([]);
  const [online, setOnline] = useState([]);
  const [error, setError] = useState("");
  const isAdmin =
    typeof localStorage !== "undefined" && localStorage.getItem("tapin_role") === "admin";
  const [viewingProfileId, setViewingProfileId] = useState(null);

  const load = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const [liveRes, onlineRes] = await Promise.all([
        axiosInstance.get("/live", { headers: authHeaders() }),
        axiosInstance.get("/online-users", { headers: authHeaders() })
      ]);
      setLive(liveRes.data?.live || []);
      setOnline(onlineRes.data?.online || []);
      setError("");
    } catch {
      setError("Could not load who's live / online right now.");
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    const token = localStorage.getItem("token");
    let socket = null;
    if (token) {
      socket = io(import.meta.env.VITE_API_URL || "http://localhost:3001", { auth: { token } });
      socket.on("presence", load);
      socket.on("live-started", load);
      socket.on("live-ended", load);
      socket.on("notification", load);
    }
    return () => {
      clearInterval(timer);
      socket?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const since = (startedAt) => {
    if (!startedAt) return "";
    const mins = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000));
    return mins < 1 ? "just now" : mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  return (
    <div style={{ width: "100%", height: "100%", flex: 1, minHeight: 0, background: "#18181b", padding: 16, overflowY: "auto", color: "#efeff1" }}>
      <h3 style={{ fontSize: 15, color: "#00eaff", letterSpacing: 1 }}>🔴 LIVE NOW</h3>
      {live.length === 0 ? (
        <p style={{ marginTop: 8, color: "#d3d3d8", fontSize: 15 }}>Nobody is live right now.</p>
      ) : (
        live.map((b, i) => (
          <div key={`${b.username}-${b.room}-${i}`} style={{ marginTop: 10, background: "#0e0e10", padding: 12, borderRadius: 8 }}>
            <div style={{ fontWeight: "bold", display: "flex", alignItems: "center", gap: 8 }}>
              {avatarThumb(online.find((m) => m.username === b.username)?.avatar, 28)}
              <span>🔴 {b.username}<VerifiedBadge verified={online.find((m) => m.username === b.username)?.verified} /></span>
            </div>
            <div style={{ color: "#d3d3d8", fontSize: 14, marginTop: 4 }}>
              Room “{b.room}” · live {since(b.startedAt)}
            </div>
            <button
              onClick={() => onNavigate && onNavigate("video", b.room)}
              style={{ marginTop: 8, padding: "6px 12px", borderRadius: 6, background: "#00eaff", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: 12 }}
            >
              Watch live
            </button>
          </div>
        ))
      )}

      <h3 style={{ fontSize: 15, color: "#00eaff", letterSpacing: 1, marginTop: 24 }}>
        🟢 ONLINE NOW ({online.length})
      </h3>
      {online.length === 0 ? (
        <p style={{ marginTop: 8, color: "#d3d3d8", fontSize: 15 }}>Nobody is online right now.</p>
      ) : (
        online.map((m) => (
          <div key={m.id} style={{ marginTop: 8, fontSize: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {avatarThumb(m.avatar, 28)}
              <span>
                🟢 {m.username}<VerifiedBadge verified={m.verified} />
                {m.isAiAssistant ? " 🤖 AI assistant" : ""}
                {m.role === "admin" ? " 🛡️" : ""}
                {m.isSelf ? " (you)" : ""}
                {m.isFriend && !m.isSelf ? " · friend" : ""}
              </span>
            </span>
            {!m.isSelf && (
              <button onClick={() => setViewingProfileId(m.id)} title="Open their page — picture, theme song, bio and posts" style={{ padding: "3px 8px", borderRadius: 6, background: "transparent", color: "#00eaff", border: "1px solid #00eaff", cursor: "pointer", fontSize: 11 }}>👤 View</button>
            )}
          </div>
        ))
      )}

      {viewingProfileId && isAdmin && (
        <AdminProfileView userId={viewingProfileId} onClose={() => setViewingProfileId(null)} />
      )}
      {viewingProfileId && !isAdmin && (
        <MemberProfileView userId={viewingProfileId} onClose={() => setViewingProfileId(null)} />
      )}
      {error && <p style={{ marginTop: 16, color: "#ffce54", fontSize: 14 }}>{error}</p>}
    </div>
  );
}
