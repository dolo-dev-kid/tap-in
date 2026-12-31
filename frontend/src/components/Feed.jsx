import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import { uploadFile, mediaUrl } from "../api/upload";
import MediaView from "./MediaView";
import VerifiedBadge from "./VerifiedBadge";
import MemberProfileView from "./MemberProfileView";
import { ProfileSongPlayer } from "./Profile";
import { getFeaturedTrack, ROTATION_DAYS } from "../data/featuredTracks";

// MySpace-style feed: your page on the left (picture, bio, theme
// song, Top 8), the timeline on the right — posts with avatars and
// comments under each one. Real data only, from GET /posts (which
// carries each poster's avatar and the post's comments), GET
// /users/:id for your own page, and GET /members for the Top 8.
function avatarSvg(initial) {
  const letter = (initial || "?").toUpperCase();
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00eaff"/><stop offset="1" stop-color="#7b2fff"/></linearGradient></defs><circle cx="60" cy="60" r="60" fill="url(#g)"/><text x="60" y="82" font-family="Arial, sans-serif" font-size="64" font-weight="bold" fill="#0f0f0f" text-anchor="middle">${letter}</text></svg>`
    )
  );
}

function avatarSrc(url, name) {
  return mediaUrl(url || "") || avatarSvg((name || "?").charAt(0));
}

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem("token") || ""}` };
}

// Featured Dolo45 track — a feed FEATURE, not a member post. One track,
// rotating every 2 weeks, linking out to Wesley's YouTube video (never
// re-uploaded). Clearly labelled as Dolo45's music.
function FeaturedTrack() {
  const featured = getFeaturedTrack();
  return (
    <div
      style={{
        background: "#1e1f22",
        border: "1px solid #00eaff",
        padding: 20,
        borderRadius: 12,
        marginBottom: 24
      }}
    >
      <div style={{ color: "#00eaff", fontSize: 13, fontWeight: "bold" }}>
        🔥 FEATURED — DOLO45'S MUSIC
      </div>
      <h3 style={{ marginTop: 8 }}>{featured.title}</h3>
      <p style={{ marginTop: 6, color: "#aaa", fontSize: 13 }}>
        Dolo45's track, featured in everyone's Feed — a new one drops every{" "}
        {ROTATION_DAYS} days. This is Dolo45's music, not a member post.
        Featured track {featured.index + 1} of {featured.total} · changes{" "}
        {featured.rotationEnd.toLocaleDateString()}.
      </p>
      <div style={{ marginTop: 12 }}>
        <iframe
          width="100%"
          height="220"
          src={`https://www.youtube-nocookie.com/embed/${featured.youtubeId}`}
          title={`${featured.title} — Dolo45`}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ borderRadius: 8, maxWidth: 560 }}
        />
      </div>
      <a
        href={featured.youtubeUrl}
        target="_blank"
        rel="noreferrer"
        style={{ color: "#00eaff", fontSize: 14, display: "inline-block", marginTop: 12 }}
      >
        ▶ Watch "{featured.title}" on YouTube
      </a>
    </div>
  );
}

// Real feed: posts come from GET /posts in the database. No sample posts.
export default function Feed() {
  const [posts, setPosts] = useState([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [attachFile, setAttachFile] = useState(null);
  const [attachPreview, setAttachPreview] = useState("");
  const [posting, setPosting] = useState(false);
  // MySpace sidebar: your own page + Top 8.
  const [myProfile, setMyProfile] = useState(null);
  const [top8, setTop8] = useState([]);
  const [viewingUserId, setViewingUserId] = useState(null);
  // Comments: one small composer under each post.
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentBusy, setCommentBusy] = useState(null);
  const [commentErrors, setCommentErrors] = useState({});
  // Moderation (Amazon, 30 Dec 2026): report picker + my block list.
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("harassment");
  const [reportBusy, setReportBusy] = useState(false);
  const [blockedIds, setBlockedIds] = useState([]);
  const loggedIn = Boolean(
    typeof localStorage !== "undefined" && localStorage.getItem("token")
  );
  const myUsername =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("tapin_username")
      : null;
  const myUserId =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("tapin_user_id")
      : null;
  const isAdmin =
    typeof localStorage !== "undefined" &&
    localStorage.getItem("tapin_role") === "admin";

  const loadPosts = async () => {
    try {
      const res = await axiosInstance.get("/posts", { headers: authHeaders() });
      setPosts(res.data?.posts || []);
    } catch (err) {
      setNote(
        err.response?.data?.error || "Could not load posts — please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Your page box: picture, bio and theme song, from your own account.
  const loadMyProfile = async () => {
    if (!myUserId) return;
    try {
      const res = await axiosInstance.get(`/users/${myUserId}`);
      setMyProfile(res.data || null);
    } catch (err) { /* sidebar is a bonus — the timeline still loads */ }
  };

  // Top 8: your friends first, then other members to fill the grid.
  // Real members only — never invented names or pictures.
  const loadTop8 = async () => {
    try {
      const res = await axiosInstance.get("/members", { headers: authHeaders() });
      const members = res.data?.members || [];
      const friends = members.filter((m) => m.isFriend);
      const others = members.filter((m) => !m.isFriend);
      setTop8([...friends, ...others].slice(0, 8));
    } catch (err) { /* sidebar is a bonus — the timeline still loads */ }
  };

  const loadBlocks = async () => {
    try {
      const res = await axiosInstance.get("/blocks", { headers: authHeaders() });
      setBlockedIds((res.data?.blocked || []).map((b) => String(b.id)));
    } catch (err) { /* block list is a bonus — backend still enforces */ }
  };

  // Report a post/comment to the admins (Amazon moderation). The
  // backend snapshots the content into the admin queue; nothing is
  // auto-deleted.
  const submitReport = async () => {
    if (!reportTarget) return;
    setReportBusy(true);
    try {
      await axiosInstance.post(
        "/reports",
        {
          targetType: reportTarget.type,
          targetId: reportTarget.id,
          postId: reportTarget.postId || undefined,
          reason: reportReason
        },
        { headers: authHeaders() }
      );
      setNote("Thanks — your report was sent to the admins for review.");
      setReportTarget(null);
    } catch (err) {
      setNote(err.response?.data?.error || "Could not send that report — please try again.");
    } finally {
      setReportBusy(false);
    }
  };

  // Block a member: their posts/comments leave my feed and DMs
  // between us are refused both ways (backend-enforced).
  const blockUser = async (userId, username) => {
    if (!window.confirm(`Block ${username}? Their posts will disappear from your feed and they won't be able to message you.`)) return;
    try {
      await axiosInstance.post(`/blocks/${userId}`, {}, { headers: authHeaders() });
      setBlockedIds([...blockedIds, String(userId)]);
      setPosts(posts.filter((p) => String(p.userId) !== String(userId)));
      setNote(`Blocked ${username}. You can unblock them anytime in Settings.`);
    } catch (err) {
      setNote(err.response?.data?.error || "Could not block that member.");
    }
  };

  useEffect(() => {
    loadPosts();
    if (loggedIn) {
      loadMyProfile();
      loadTop8();
      loadBlocks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const post = async () => {
    const text = draft.trim();
    if (!text && !attachFile) return;
    if (!loggedIn) {
      setNote("Log in to post.");
      return;
    }
    setPosting(true);
    try {
      let mediaUploadId = null;
      if (attachFile) {
        const uploaded = await uploadFile(attachFile);
        mediaUploadId = uploaded.id;
      }
      const res = await axiosInstance.post(
        "/posts",
        { text, mediaUploadId },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") || ""}`
          }
        }
      );
      if (res.data?.post) {
        setPosts([res.data.post, ...posts]);
      }
      setDraft("");
      setAttachFile(null);
      setAttachPreview("");
      setNote(res.data?.held ? "Your post is pending review before it appears in the feed." : "");
    } catch (err) {
      setNote(
        err.response?.data?.error || err.message || "Could not post — please try again."
      );
    } finally {
      setPosting(false);
    }
  };

  const removePost = async (postId) => {
    if (!window.confirm("Delete this post?")) return;
    try {
      await axiosInstance.delete(`/posts/${postId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`
        }
      });
      setPosts(posts.filter((p) => p.id !== postId));
    } catch (err) {
      setNote(err.response?.data?.error || "Could not delete that post.");
    }
  };

  // Comments live on the post: POST /posts/:id/comments (300 chars
  // max), DELETE /posts/:id/comments/:commentId for the comment's
  // author, the post's author, or an admin. The backend enforces all
  // of it — the buttons below only decide what to show.
  const addComment = async (postId) => {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    setCommentBusy(postId);
    try {
      const res = await axiosInstance.post(
        `/posts/${postId}/comments`,
        { text },
        { headers: authHeaders() }
      );
      if (res.data?.comment) {
        setPosts(
          posts.map((p) =>
            p.id === postId
              ? { ...p, comments: [...(p.comments || []), res.data.comment] }
              : p
          )
        );
        setCommentDrafts({ ...commentDrafts, [postId]: "" });
        setCommentErrors({
          ...commentErrors,
          [postId]: res.data?.held
            ? "Your comment is pending review before it appears."
            : ""
        });
      }
    } catch (err) {
      setCommentErrors({
        ...commentErrors,
        [postId]:
          err.response?.data?.error || "Could not post that comment — please try again."
      });
    } finally {
      setCommentBusy(null);
    }
  };

  const removeComment = async (postId, commentId) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await axiosInstance.delete(`/posts/${postId}/comments/${commentId}`, {
        headers: authHeaders()
      });
      setPosts(
        posts.map((p) =>
          p.id === postId
            ? { ...p, comments: (p.comments || []).filter((c) => c.id !== commentId) }
            : p
        )
      );
    } catch (err) {
      setCommentErrors({
        ...commentErrors,
        [postId]: err.response?.data?.error || "Could not delete that comment."
      });
    }
  };

  const canDeleteComment = (post, comment) =>
    isAdmin ||
    (myUserId && String(comment.userId) === String(myUserId)) ||
    (myUserId && String(post.userId) === String(myUserId));

  return (
    <div style={{ padding: 30, color: "white" }}>
      <h2 style={{ marginBottom: 16 }}>Your Feed</h2>

      <div
        style={{
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
          alignItems: "flex-start"
        }}
      >
        {/* ── Left: your page + Top 8 (MySpace sidebar) ─────────── */}
        {loggedIn && (
          <aside style={{ width: 280, flexShrink: 0 }}>
            <div
              style={{
                background: "#1e1f22",
                border: "1px solid #00eaff",
                borderRadius: 12,
                padding: 20,
                marginBottom: 24
              }}
            >
              <div style={{ color: "#00eaff", fontSize: 13, fontWeight: "bold" }}>
                👤 YOUR PAGE
              </div>
              {myProfile ? (
                <>
                  <img
                    src={avatarSrc(myProfile.avatar, myProfile.username)}
                    alt={`${myProfile.username}'s profile picture`}
                    style={{ width: 96, height: 96, borderRadius: "50%", objectFit: "cover", marginTop: 12 }}
                  />
                  <div style={{ marginTop: 10, fontWeight: "bold", fontSize: 18 }}>
                    {myProfile.username}
                    <VerifiedBadge verified={myProfile.verified} />
                  </div>
                  {myProfile.bio ? (
                    <p style={{ marginTop: 8, color: "#d3d3d8", fontSize: 14 }}>{myProfile.bio}</p>
                  ) : (
                    <p style={{ marginTop: 8, color: "#aaa", fontSize: 14, fontStyle: "italic" }}>
                      No bio yet — add one on your Profile page.
                    </p>
                  )}
                  <ProfileSongPlayer song={myProfile.profileSong || null} autoplay={false} />
                </>
              ) : (
                <p style={{ marginTop: 12, color: "#aaa", fontSize: 14 }}>
                  {myUsername || "Your page"} — loading…
                </p>
              )}
            </div>

            <div
              style={{
                background: "#1e1f22",
                borderRadius: 12,
                padding: 20
              }}
            >
              <div style={{ color: "#00eaff", fontSize: 13, fontWeight: "bold" }}>
                ⭐ TOP 8
              </div>
              {top8.length === 0 ? (
                <p style={{ marginTop: 10, color: "#aaa", fontSize: 14 }}>
                  No members to show yet.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 10,
                    marginTop: 12
                  }}
                >
                  {top8.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setViewingUserId(m.id)}
                      title={`${m.username}'s page`}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        cursor: "pointer",
                        color: "white",
                        textAlign: "center"
                      }}
                    >
                      <img
                        src={avatarSrc(m.avatar, m.username)}
                        alt={m.username}
                        style={{ width: "100%", aspectRatio: "1", borderRadius: 8, objectFit: "cover", display: "block" }}
                      />
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          marginTop: 4,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {m.username}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <p style={{ marginTop: 12, color: "#aaa", fontSize: 12 }}>
                Tap a picture to open their page.
              </p>
            </div>
          </aside>
        )}

        {/* ── Right: featured track, bulletin composer, timeline ── */}
        <div style={{ flex: 1, minWidth: 280 }}>
          <FeaturedTrack />

          <div style={{ marginBottom: 24 }}>
            <div style={{ color: "#00eaff", fontSize: 13, fontWeight: "bold", marginBottom: 8 }}>
              📣 POST A BULLETIN
            </div>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") post();
              }}
              placeholder={loggedIn ? "What's happening?" : "Log in to post"}
              disabled={!loggedIn}
              style={{
                width: "100%",
                padding: 12,
                borderRadius: 8,
                border: "none",
                background: "#2b2d31",
                color: "white",
                marginRight: 10,
                opacity: loggedIn ? 1 : 0.6
              }}
            />
            <button
              onClick={post}
              disabled={!loggedIn || posting}
              style={{
                padding: "12px 20px",
                borderRadius: 8,
                background: "#00eaff",
                border: "none",
                cursor: loggedIn ? "pointer" : "not-allowed",
                opacity: loggedIn ? 1 : 0.6,
                marginTop: 10
              }}
            >
              {posting ? "Posting…" : "Post"}
            </button>
            <div style={{ marginTop: 12 }}>
              <label style={{ color: "#aaa", fontSize: 13, display: "block", marginBottom: 6 }}>
                Attach a photo, video, song (MP3/WAV) or file — almost anything (photos up to 10 MB, video/audio up to 50 MB):
              </label>
              <input
                type="file"
                accept="image/*,video/*,audio/*,.pdf,.txt,.zip"
                disabled={!loggedIn}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setAttachFile(file || null);
                  setAttachPreview(
                    file && file.type.startsWith("image/")
                      ? URL.createObjectURL(file)
                      : ""
                  );
                }}
                style={{
                  padding: 8,
                  borderRadius: 8,
                  border: "none",
                  background: "#2b2d31",
                  color: "white",
                  width: "100%"
                }}
              />
              {attachFile && (
                <div style={{ marginTop: 10, color: "#aaa", fontSize: 13 }}>
                  Attached: {attachFile.name} ({(attachFile.size / 1024 / 1024).toFixed(2)} MB){" "}
                  <button
                    onClick={() => {
                      setAttachFile(null);
                      setAttachPreview("");
                    }}
                    style={{ background: "none", border: "none", color: "#ff6b6b", cursor: "pointer" }}
                  >
                    Remove
                  </button>
                  {attachPreview && (
                    <img
                      src={attachPreview}
                      alt="Attached preview"
                      style={{ maxWidth: "100%", maxHeight: 200, borderRadius: 8, marginTop: 8, display: "block" }}
                    />
                  )}
                </div>
              )}
            </div>
            {note && (
              <p style={{ marginTop: 10, color: "#ffce54", fontSize: 14 }}>{note}</p>
            )}
          </div>

          {loading ? (
            <p style={{ color: "#aaa" }}>Loading posts…</p>
          ) : posts.length === 0 ? (
            <p style={{ color: "#aaa" }}>No posts yet — be the first to post.</p>
          ) : (
            posts.map((p) => (
              <div
                key={p.id || p.createdAt}
                style={{
                  background: "#1e1f22",
                  padding: 20,
                  borderRadius: 12,
                  marginBottom: 20
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <img
                    src={avatarSrc(p.avatar, p.username)}
                    alt=""
                    style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <strong>{p.username}<VerifiedBadge verified={p.verified} /></strong>
                    {p.createdAt && (
                      <span style={{ color: "#aaa", fontSize: 12, marginLeft: 10 }}>
                        {new Date(p.createdAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {loggedIn && myUsername && p.username !== myUsername && (
                    <span style={{ marginLeft: "auto", display: "flex", gap: 12 }}>
                      <button
                        onClick={() => setReportTarget({ type: "post", id: p.id, username: p.username })}
                        style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 13 }}
                      >
                        Report
                      </button>
                      {!blockedIds.includes(String(p.userId)) && (
                        <button
                          onClick={() => blockUser(p.userId, p.username)}
                          style={{ background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 13 }}
                        >
                          Block
                        </button>
                      )}
                    </span>
                  )}
                  {(isAdmin || (myUsername && p.username === myUsername)) && (
                    <button
                      onClick={() => removePost(p.id)}
                      style={{
                        marginLeft: "auto",
                        background: "none",
                        border: "none",
                        color: "#ff6b6b",
                        cursor: "pointer",
                        fontSize: 13
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
                {p.status === "held" && (
                  <p style={{ marginTop: 8, color: "#ffce54", fontSize: 13 }}>
                    ⏳ Pending review — only you and the admins can see this post right now.
                  </p>
                )}
                {p.text && <p style={{ marginTop: 10 }}>{p.text}</p>}
                <MediaView media={p.media} />

                {/* Comments — oldest first, newest at the bottom, like MySpace. */}
                {(p.comments || []).length > 0 && (
                  <div style={{ marginTop: 14, borderTop: "1px solid #3a3d42", paddingTop: 6 }}>
                    {p.comments.map((c) => (
                      <div key={c.id} style={{ marginTop: 10, fontSize: 14 }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                          <strong>{c.username}</strong>
                          {c.createdAt && (
                            <span style={{ color: "#aaa", fontSize: 12 }}>
                              {new Date(c.createdAt).toLocaleString()}
                            </span>
                          )}
                          {loggedIn && myUsername && c.username !== myUsername && (
                            <button
                              onClick={() => setReportTarget({ type: "comment", id: c.id, postId: p.id, username: c.username })}
                              style={{
                                marginLeft: "auto",
                                background: "none",
                                border: "none",
                                color: "#aaa",
                                cursor: "pointer",
                                fontSize: 12
                              }}
                            >
                              Report
                            </button>
                          )}
                          {loggedIn && canDeleteComment(p, c) && (
                            <button
                              onClick={() => removeComment(p.id, c.id)}
                              style={{
                                marginLeft: "auto",
                                background: "none",
                                border: "none",
                                color: "#ff6b6b",
                                cursor: "pointer",
                                fontSize: 12
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <div style={{ marginTop: 2, color: "#e8e8ea", wordBreak: "break-word" }}>
                          {c.text}
                          {c.status === "held" && (
                            <span style={{ color: "#ffce54", fontSize: 12 }}> ⏳ pending review</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {loggedIn && (
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <input
                      value={commentDrafts[p.id] || ""}
                      maxLength={300}
                      onChange={(e) =>
                        setCommentDrafts({ ...commentDrafts, [p.id]: e.target.value })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") addComment(p.id);
                      }}
                      placeholder="Write a comment…"
                      disabled={commentBusy === p.id}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: 9,
                        borderRadius: 8,
                        border: "none",
                        background: "#2b2d31",
                        color: "white",
                        fontSize: 14
                      }}
                    />
                    <button
                      onClick={() => addComment(p.id)}
                      disabled={commentBusy === p.id || !(commentDrafts[p.id] || "").trim()}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 8,
                        background: "#00eaff",
                        border: "none",
                        cursor: "pointer",
                        fontSize: 14,
                        flexShrink: 0
                      }}
                    >
                      {commentBusy === p.id ? "…" : "Comment"}
                    </button>
                  </div>
                )}
                {commentErrors[p.id] && (
                  <p style={{ marginTop: 8, color: "#ffce54", fontSize: 13 }}>{commentErrors[p.id]}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {reportTarget && (
        <div
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
            zIndex: 70, display: "flex", alignItems: "flex-start",
            justifyContent: "center", padding: 20
          }}
          onClick={() => setReportTarget(null)}
        >
          <div
            style={{
              background: "#1e1f22", border: "1px solid #00eaff", borderRadius: 12,
              padding: 24, width: "100%", maxWidth: 420, marginTop: 60, color: "white"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>
              Report {reportTarget.type} by {reportTarget.username}
            </h3>
            <p style={{ color: "#aaa", fontSize: 14 }}>
              The admins will review it. Reporting doesn't delete anything by itself.
            </p>
            <label style={{ display: "block", marginTop: 14, fontSize: 14 }}>
              Reason
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                style={{
                  display: "block", width: "100%", marginTop: 6, padding: 10,
                  borderRadius: 8, border: "none", background: "#2b2d31", color: "white"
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
            </label>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button
                onClick={submitReport}
                disabled={reportBusy}
                style={{
                  padding: "10px 18px", borderRadius: 8, background: "#00eaff",
                  border: "none", cursor: "pointer", fontWeight: "bold"
                }}
              >
                {reportBusy ? "Sending…" : "Send report"}
              </button>
              <button
                onClick={() => setReportTarget(null)}
                style={{
                  padding: "10px 18px", borderRadius: 8, background: "#2b2d31",
                  border: "none", color: "white", cursor: "pointer"
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingUserId && (
        <MemberProfileView userId={viewingUserId} onClose={() => setViewingUserId(null)} />
      )}
    </div>
  );
}
