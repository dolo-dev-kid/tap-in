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
            <h3 style={{ marginTop: 12 }}>{name}<VerifiedBadge verified={profile?.verified} size={18} /></h3>
            {profile?.bio ? (
              <p style={{ marginTop: 8 }}>{profile.bio}</p>
            ) : (
              <p style={{ marginTop: 8, color: "#aaa", fontStyle: "italic" }}>No bio yet.</p>
            )}
            <ProfileSongPlayer song={profile?.profileSong || null} />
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
