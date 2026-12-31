import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";

// Real Settings page — the ⚙️ gear used to open the Stream Dashboard.
// Shows account state, backend + database status, and log out.
export default function Settings() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  // Blocked members (Amazon moderation, 30 Dec 2026): my block
  // list with unblock, backed by GET/DELETE /blocks.
  const [blocked, setBlocked] = useState([]);
  const [blockNote, setBlockNote] = useState("");

  const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`
  });

  const loadBlocked = async () => {
    try {
      const res = await axiosInstance.get("/blocks", { headers: authHeaders() });
      setBlocked(res.data?.blocked || []);
    } catch (err) { /* block list is secondary */ }
  };

  const unblock = async (member) => {
    try {
      await axiosInstance.delete(`/blocks/${member.id}`, { headers: authHeaders() });
      setBlocked(blocked.filter((b) => String(b.id) !== String(member.id)));
      setBlockNote(`Unblocked ${member.username}.`);
    } catch (err) {
      setBlockNote(err.response?.data?.error || "Could not unblock that member.");
    }
  };

  const username =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("tapin_username")
      : null;

  useEffect(() => {
    if (username) loadBlocked();
    axiosInstance
      .get("/health")
      .then((res) => setHealth(res.data))
      .catch((err) => setHealthError(err.message || "Could not reach backend"));
  }, []);

  const logOut = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("tapin_username");
    localStorage.removeItem("tapin_user_id");
    localStorage.removeItem("tapin_role");
    // Reload on the login page: a hash change alone does nothing
    // when the app is already on "#/", which left the old username
    // and Log out button on screen after logging out.
    window.location.href = "#/login";
    window.location.reload();
  };

  return (
    <div style={{ padding: 40, color: "white", width: "100%" }}>
      <h1>Settings</h1>

      <div style={{ marginTop: 20, background: "#1e1f22", padding: 20, borderRadius: 12 }}>
        <h2>Account</h2>
        {username ? (
          <>
            <p style={{ marginTop: 10 }}>Logged in as <strong>{username}</strong></p>
            <button onClick={logOut} style={btn}>
              Log out
            </button>
          </>
        ) : (
          <>
            <p style={{ marginTop: 10 }}>You are not logged in.</p>
            <p style={{ marginTop: 6, color: "#aaa", fontSize: 14 }}>
              Log in to save friends, servers, and your profile to your account.
            </p>
            <a href="#/login" style={{ ...btn, display: "inline-block", textDecoration: "none", marginRight: 10 }}>
              Log in
            </a>
            <a href="#/register" style={{ ...btn, display: "inline-block", textDecoration: "none" }}>
              Sign up
            </a>
          </>
        )}
      </div>

      {username && (
        <div style={{ marginTop: 20, background: "#1e1f22", padding: 20, borderRadius: 12 }}>
          <h2>Blocked members</h2>
          <p style={{ marginTop: 10, color: "#aaa", fontSize: 14 }}>
            Blocked members' posts don't show in your feed, and they
            can't message you. Unblock anyone here anytime.
          </p>
          {blocked.length === 0 ? (
            <p style={{ marginTop: 12, color: "#aaa" }}>You haven't blocked anyone.</p>
          ) : (
            blocked.map((member) => (
              <div
                key={member.id}
                style={{
                  marginTop: 12, display: "flex", alignItems: "center",
                  justifyContent: "space-between", gap: 12, flexWrap: "wrap"
                }}
              >
                <strong>{member.username}</strong>
                <button
                  onClick={() => unblock(member)}
                  style={{ ...btn, marginTop: 0, padding: "8px 16px" }}
                >
                  Unblock
                </button>
              </div>
            ))
          )}
          {blockNote && (
            <p style={{ marginTop: 12, color: "#ffce54", fontSize: 14 }}>{blockNote}</p>
          )}
        </div>
      )}

      <div style={{ marginTop: 20, background: "#1e1f22", padding: 20, borderRadius: 12 }}>
        <h2>Connection</h2>
        {health ? (
          <>
            <p style={{ marginTop: 10 }}>
              Backend: {health.ok ? "✅ Online" : "❌ Down"}
            </p>
            <p style={{ marginTop: 6 }}>
              Database:{" "}
              {health.db === "connected"
                ? "✅ Connected — logins and sign-ups work"
                : "⚠️ Not connected yet — logins and sign-ups are paused until the database is connected"}
            </p>
          </>
        ) : (
          <p style={{ marginTop: 10 }}>
            {healthError ? `❌ ${healthError}` : "Checking backend…"}
          </p>
        )}
      </div>

      <div style={{ marginTop: 20, background: "#1e1f22", padding: 20, borderRadius: 12 }}>
        <h2>About Tap-In</h2>
        <p style={{ marginTop: 10, color: "#aaa", fontSize: 14 }}>
          Peer-to-peer video calling, group chat, live streaming, and servers —
          built by Dolo45.
        </p>
        <p style={{ marginTop: 10, color: "#00eaff", fontSize: 14, fontWeight: "bold" }}>
          RSO • RNO • Double G Global Gangsters — 🕊️ RIP Booju
        </p>
      </div>
    </div>
  );
}

const btn = {
  marginTop: 16,
  padding: "12px 20px",
  borderRadius: 8,
  background: "#00eaff",
  border: "none",
  cursor: "pointer",
  color: "black",
  fontWeight: "bold"
};
