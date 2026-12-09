import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import VerifiedBadge from "./VerifiedBadge";

// Suggested friends (Wesley, 9 Dec 2026): members you aren't friends
// with yet, from GET /friends/suggestions — Dolo45 first, then
// newest first, max 8. Real members only, from the database; never
// sample people. "Add Friend" sends a real friend request through
// the same POST /friends/request flow the Friends tab uses, so the
// other person sees it in their Friend Requests.
// Prominent when the member has 0 friends or joined in the last 7
// days — that's when suggestions matter most. Renders nothing when
// logged out (suggestions are members-only).
export default function FriendSuggestions() {
  const [suggestions, setSuggestions] = useState([]);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sent, setSent] = useState({}); // username -> "sent" | "friends" | "already"
  const [busyName, setBusyName] = useState("");
  const [note, setNote] = useState("");
  const loggedIn = Boolean(
    typeof localStorage !== "undefined" && localStorage.getItem("token")
  );

  useEffect(() => {
    if (!loggedIn) {
      setLoading(false);
      return;
    }
    axiosInstance
      .get("/friends/suggestions", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` }
      })
      .then((res) => {
        setSuggestions(res.data?.suggestions || []);
        setMe(res.data?.me || null);
      })
      .catch(() => { /* suggestions are a bonus if the call fails */ })
      .finally(() => setLoading(false));
  }, [loggedIn]);

  if (!loggedIn) return null;

  const joinedRecently =
    me?.joinedAt && Date.now() - new Date(me.joinedAt).getTime() < 7 * 24 * 60 * 60 * 1000;
  const prominent = (me?.friendCount || 0) === 0 || joinedRecently;

  const addFriend = async (username) => {
    setBusyName(username);
    setNote("");
    try {
      const res = await axiosInstance.post(
        "/friends/request",
        { friendName: username },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` } }
      );
      if (res.data?.accepted) {
        setSent((prev) => ({ ...prev, [username]: "friends" }));
        setSuggestions((prev) => prev.filter((s) => s.username !== username));
        setNote(`You and ${username} are friends now.`);
      } else {
        setSent((prev) => ({ ...prev, [username]: res.data?.alreadySent ? "already" : "sent" }));
        setNote(
          res.data?.alreadySent
            ? `You already sent ${username} a friend request.`
            : `Friend request sent to ${username} — they'll see it in their Friend Requests.`
        );
      }
    } catch (err) {
      setNote(err.response?.data?.error || "Could not send friend request — please try again.");
    } finally {
      setBusyName("");
    }
  };

  return (
    <div
      style={{
        marginTop: 24,
        background: "#1e1f22",
        border: prominent ? "2px solid #00eaff" : "1px solid #2b2d31",
        borderRadius: 12,
        padding: 20,
        maxWidth: 920
      }}
    >
      <div style={{ fontSize: 22, fontWeight: "bold" }}>👥 Suggested friends</div>
      <p style={{ marginTop: 8, color: "#aaa", fontSize: 14 }}>
        {prominent
          ? "People on Tap In you haven't added yet — tap Add Friend and say what's up."
          : "More people on Tap In you might know."}
      </p>

      {loading ? (
        <p style={{ marginTop: 12, color: "#aaa" }}>Finding people for you…</p>
      ) : suggestions.length === 0 ? (
        <p style={{ marginTop: 12, color: "#aaa" }}>
          No suggestions right now — you're friends with everyone new, or nobody new has joined yet.
        </p>
      ) : (
        suggestions.map((s) => (
          <div
            key={s.id}
            style={{
              background: "#2b2d31",
              padding: 14,
              borderRadius: 10,
              marginTop: 12,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10
            }}
          >
            <span>
              <b>{s.username}</b>
              <VerifiedBadge verified={s.verified} />
              {s.joinedAt && (
                <span style={{ color: "#777", fontSize: 12, display: "block", marginTop: 2 }}>
                  joined {new Date(s.joinedAt).toLocaleDateString()}
                </span>
              )}
            </span>
            {sent[s.username] === "friends" ? (
              <span style={{ color: "#22c55e", fontWeight: "bold", fontSize: 14 }}>✓ Friends</span>
            ) : sent[s.username] ? (
              <span style={{ color: "#aaa", fontSize: 14 }}>
                {sent[s.username] === "already" ? "Request already sent" : "Request sent"}
              </span>
            ) : (
              <button
                onClick={() => addFriend(s.username)}
                disabled={busyName === s.username}
                style={{
                  padding: "8px 16px",
                  borderRadius: 6,
                  background: "#00eaff",
                  border: "none",
                  cursor: busyName === s.username ? "not-allowed" : "pointer",
                  color: "black",
                  fontWeight: "bold",
                  flexShrink: 0,
                  opacity: busyName === s.username ? 0.6 : 1
                }}
              >
                {busyName === s.username ? "Sending…" : "Add Friend"}
              </button>
            )}
          </div>
        ))
      )}
      {note && <p style={{ marginTop: 12, color: "#ffce54", fontSize: 14 }}>{note}</p>}
    </div>
  );
}
