import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import VerifiedBadge from "./VerifiedBadge";

// New members (Wesley, 9 Dec 2026): the 5 most recently joined
// members, from GET /members/recent — real members from the database,
// newest first. Renders nothing when logged out (the member list is
// members-only).
export default function NewMembers() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const loggedIn = Boolean(
    typeof localStorage !== "undefined" && localStorage.getItem("token")
  );

  useEffect(() => {
    if (!loggedIn) {
      setLoading(false);
      return;
    }
    axiosInstance
      .get("/members/recent", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` }
      })
      .then((res) => setMembers(res.data?.members || []))
      .catch(() => { /* new members are a bonus if the call fails */ })
      .finally(() => setLoading(false));
  }, [loggedIn]);

  if (!loggedIn) return null;

  return (
    <div
      style={{
        marginTop: 24,
        background: "#1e1f22",
        border: "1px solid #00eaff",
        borderRadius: 12,
        padding: 20,
        maxWidth: 920
      }}
    >
      <div style={{ fontSize: 22, fontWeight: "bold" }}>🆕 New members</div>
      <p style={{ marginTop: 8, color: "#aaa", fontSize: 14 }}>
        The newest people to join Tap In — say what&apos;s up.
      </p>

      {loading ? (
        <p style={{ marginTop: 12, color: "#aaa" }}>Checking who&apos;s new…</p>
      ) : members.length === 0 ? (
        <p style={{ marginTop: 12, color: "#aaa" }}>No new members yet.</p>
      ) : (
        members.map((m) => (
          <div
            key={m.id}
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
              <b>{m.username}</b>
              <VerifiedBadge verified={m.verified} />
            </span>
            {m.joinedAt && (
              <span style={{ color: "#777", fontSize: 12 }}>
                joined {new Date(m.joinedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        ))
      )}
    </div>
  );
}
