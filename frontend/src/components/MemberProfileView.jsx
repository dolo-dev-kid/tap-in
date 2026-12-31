import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import { mediaUrl } from "../api/upload";
import MediaView from "./MediaView";
import VerifiedBadge from "./VerifiedBadge";
import SocialLinksRow from "./SocialLinks";
import { ProfileSongPlayer } from "./Profile";

// A member's customized page, openable by ANY logged-in member —
// not just admins. This is the MySpace part: their profile picture,
// their theme song (plays when you open their page, with a stop
// button), their bio, their other-platform links, and their posts.
// Data comes from GET /users/:id (public shape) and
// GET /posts?username= (their posts). Nothing here is editable —
// the member edits their own page on the Profile tab.
function avatarSvg(initial) {
  const letter = (initial || "?").toUpperCase();
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00eaff"/><stop offset="1" stop-color="#7b2fff"/></linearGradient></defs><circle cx="60" cy="60" r="60" fill="url(#g)"/><text x="60" y="82" font-family="Arial, sans-serif" font-size="64" font-weight="bold" fill="#0f0f0f" text-anchor="middle">${letter}</text></svg>`
    )
  );
}

export default function MemberProfileView({ userId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Moderation (Amazon, 30 Dec 2026): block/unblock + report this
  // member. Only shown when viewing someone else, logged in.
  const [isBlocked, setIsBlocked] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("harassment");
  const [modNote, setModNote] = useState("");
  const myUserId =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("tapin_user_id")
      : null;
  const loggedIn = Boolean(
    typeof localStorage !== "undefined" && localStorage.getItem("token")
  );
  const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`
  });

  useEffect(() => {
    if (!userId || !loggedIn) return;
    axiosInstance
      .get("/blocks", { headers: authHeaders() })
      .then((res) =>
        setIsBlocked((res.data?.blocked || []).some((b) => String(b.id) === String(userId)))
      )
      .catch(() => { /* backend still enforces blocks */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const toggleBlock = async () => {
    try {
      if (isBlocked) {
        await axiosInstance.delete(`/blocks/${userId}`, { headers: authHeaders() });
        setIsBlocked(false);
        setModNote(`Unblocked ${name}.`);
      } else {
        if (!window.confirm(`Block ${name}? Their posts will disappear from your feed and they won't be able to message you.`)) return;
        await axiosInstance.post(`/blocks/${userId}`, {}, { headers: authHeaders() });
        setIsBlocked(true);
        setModNote(`Blocked ${name}. You can unblock them anytime in Settings.`);
      }
    } catch (err) {
      setModNote(err.response?.data?.error || "Could not update that block.");
    }
  };

  const submitReport = async () => {
    try {
      await axiosInstance.post(
        "/reports",
        { targetType: "user", targetId: String(userId), reason: reportReason },
        { headers: authHeaders() }
      );
      setReportOpen(false);
      setModNote("Thanks — your report was sent to the admins for review.");
    } catch (err) {
      setModNote(err.response?.data?.error || "Could not send that report — please try again.");
    }
  };

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    axiosInstance
      .get(`/users/${userId}`)
      .then((res) => {
        setProfile(res.data);
        return axiosInstance.get(`/posts?username=${encodeURIComponent(res.data?.username || "")}`);
      })
      .then((res) => setPosts(res.data?.posts || []))
      .catch(() => setError("Could not load that profile — please try again."))
      .finally(() => setLoading(false));
  }, [userId]);

  if (!userId) return null;
  const name = profile?.username || "Member";
  const avatarSrc =
    mediaUrl(profile?.avatar || "") || avatarSvg((name || "?").charAt(0));

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
        zIndex: 60, display: "flex", alignItems: "flex-start",
        justifyContent: "center", overflowY: "auto", padding: 20
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#1e1f22", border: "1px solid #00eaff", borderRadius: 12,
          padding: 24, width: "100%", maxWidth: 560, marginTop: 40, color: "white"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <h2 style={{ margin: 0 }}>{name}'s Page</h2>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 20 }}
          >
            ✕
          </button>
        </div>
        {loading ? (
          <p style={{ marginTop: 16, color: "#aaa" }}>Loading their page…</p>
        ) : error ? (
          <p style={{ marginTop: 16, color: "#ffce54" }}>{error}</p>
        ) : (
          <>
            <img
              src={avatarSrc}
              alt={`${name}'s profile picture`}
              style={{ width: 120, height: 120, borderRadius: "50%", objectFit: "cover", marginTop: 16 }}
            />
            <h3 style={{ marginTop: 12 }}>{name}<VerifiedBadge verified={profile?.verified} size={18} />{profile?.isAiAssistant ? <span style={{ fontSize: 13, color: "#00eaff" }}> 🤖 AI assistant</span> : null}</h3>
            {profile?.bio ? (
              <p style={{ marginTop: 8 }}>{profile.bio}</p>
            ) : (
              <p style={{ marginTop: 8, color: "#aaa", fontStyle: "italic" }}>No bio yet.</p>
            )}
            <ProfileSongPlayer song={profile?.profileSong || null} />
            {loggedIn && myUserId && String(myUserId) !== String(userId) && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    onClick={toggleBlock}
                    style={{
                      padding: "9px 16px", borderRadius: 8, background: "#2b2d31",
                      border: "1px solid #ff6b6b", color: "#ff6b6b", cursor: "pointer",
                      fontSize: 14, fontWeight: "bold"
                    }}
                  >
                    {isBlocked ? `Unblock ${name}` : `Block ${name}`}
                  </button>
                  <button
                    onClick={() => setReportOpen(!reportOpen)}
                    style={{
                      padding: "9px 16px", borderRadius: 8, background: "#2b2d31",
                      border: "1px solid #aaa", color: "#ddd", cursor: "pointer",
                      fontSize: 14, fontWeight: "bold"
                    }}
                  >
                    Report {name}
                  </button>
                </div>
                {reportOpen && (
                  <div style={{ marginTop: 12 }}>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      style={{
                        display: "block", width: "100%", padding: 10, borderRadius: 8,
                        border: "none", background: "#2b2d31", color: "white"
                      }}
                    >
                      <option value="harassment">Harassment or bullying</option>
                      <option value="hate">Hate speech</option>
                      <option value="sexual">Sexual content</option>
                      <option value="violence">Violence or threats</option>
                      <option value="spam">Spam or scam</option>
                      <option value="self-harm">Self-harm concern</option>
                      <option value="other">Something else</option>
                    </select>
                    <button
                      onClick={submitReport}
                      style={{
                        marginTop: 10, padding: "9px 16px", borderRadius: 8,
                        background: "#00eaff", border: "none", cursor: "pointer",
                        fontWeight: "bold"
                      }}
                    >
                      Send report
                    </button>
                  </div>
                )}
                {modNote && (
                  <p style={{ marginTop: 10, color: "#ffce54", fontSize: 14 }}>{modNote}</p>
                )}
              </div>
            )}
            {profile?.socialLinks && Object.values(profile.socialLinks).some(Boolean) && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 13, color: "#aaa" }}>🌐 Their other platforms</div>
                <SocialLinksRow links={profile.socialLinks} username={name} />
              </div>
            )}
            <h3 style={{ marginTop: 24, color: "#00eaff" }}>Their posts</h3>
            {posts.length === 0 ? (
              <p style={{ color: "#aaa" }}>No posts yet.</p>
            ) : (
              posts.map((p) => (
                <div key={p.id || p.createdAt} style={{ background: "#2b2d31", borderRadius: 10, padding: 14, marginTop: 12 }}>
                  {p.createdAt && (
                    <div style={{ color: "#aaa", fontSize: 12 }}>{new Date(p.createdAt).toLocaleString()}</div>
                  )}
                  {p.text && <p style={{ marginTop: 6 }}>{p.text}</p>}
                  <MediaView media={p.media} />
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
