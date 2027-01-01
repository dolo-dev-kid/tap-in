import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import MemberProfileView from "./MemberProfileView";
import {
  NAGNIMA_HOUSES,
  NAGNIMA_THEMES,
  themeById,
  isValidTheme,
  streetPresence,
  familyAccount,
  HOUSE_PRICE
} from "../data/nagnimaStreet";

// NagnimaStreet — Stage 1 of Wesley's world inside Tap In.
// A black-and-gold street members walk (scroll) and tap houses to
// enter. Every house opens something real: the live merch store,
// Dolo45 Media theater, Tap In plaza, Destiny's real profile, the
// clips studio, the app store. Houses not built yet (My Brother's
// Keeper memorial room, Kids' Street, family rooms still moving
// in) say so in plain words — never a fake door.
//
// Presence is the real member directory (/members), online first,
// with anyone the viewer blocked removed — blocks hold on the
// street exactly like feed and DMs. No new posting surface here,
// so no new moderation hole: member content still lives behind the
// existing report/block/held systems.
//
// Theme = "change the world you see": member picks a street skin,
// saved per member (backend /nagnima/preferences, localStorage
// fallback so it works logged-out and offline).

function authHeaders() {
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  return token ? { Authorization: `Bearer ${token}` } : null;
}

function HouseSvg({ house, theme, lit }) {
  return (
    <svg viewBox="0 0 120 110" width="104" height="96" aria-hidden="true">
      <polygon points="60,4 116,42 4,42" fill={theme.roof} stroke={theme.accent} strokeWidth="2" />
      <rect x="14" y="42" width="92" height="62" fill={theme.houseBody} stroke={theme.accent} strokeWidth="1.5" />
      <rect x="24" y="54" width="16" height="16" fill={lit ? theme.window : "#333"} opacity={lit ? 0.95 : 0.5} />
      <rect x="80" y="54" width="16" height="16" fill={lit ? theme.window : "#333"} opacity={lit ? 0.95 : 0.5} />
      <rect x="50" y="66" width="20" height="38" fill={theme.roof} stroke={theme.accent} strokeWidth="1.5" />
      <circle cx="65" cy="86" r="2" fill={theme.accent} />
      <text x="60" y="34" textAnchor="middle" fontSize="17">{house.emoji}</text>
    </svg>
  );
}

export default function NagnimaStreet({ authUser, onNavigate }) {
  const [themeId, setThemeId] = useState(() => {
    try {
      const saved = localStorage.getItem("nagnima_theme");
      return isValidTheme(saved) ? saved : "legendary-night";
    } catch { return "legendary-night"; }
  });
  const [openHouse, setOpenHouse] = useState(null);
  const [members, setMembers] = useState([]);
  const [blockedIds, setBlockedIds] = useState([]);
  const [presenceState, setPresenceState] = useState("loading");
  const [viewingProfileId, setViewingProfileId] = useState(null);
  const [unlocked, setUnlocked] = useState([]);
  const [isOwner, setIsOwner] = useState(false);
  const [payStep, setPayStep] = useState(null);
  const theme = themeById(themeId);
  const loggedIn = Boolean(authUser?.username);

  useEffect(() => {
    const headers = authHeaders();
    if (!headers) { setPresenceState("logged-out"); return; }
    axiosInstance.get("/nagnima/preferences", { headers })
      .then((res) => {
        if (isValidTheme(res.data?.theme)) setThemeId(res.data.theme);
      })
      .catch(() => { /* localStorage theme stands */ });
    axiosInstance.get("/nagnima/unlocks", { headers })
      .then((res) => {
        setUnlocked(Array.isArray(res.data?.unlocked) ? res.data.unlocked : []);
        setIsOwner(Boolean(res.data?.owner));
      })
      .catch(() => { /* doors show locked; street still walks */ });
    Promise.all([
      axiosInstance.get("/members", { headers }),
      axiosInstance.get("/blocks", { headers }).catch(() => ({ data: { blocked: [] } }))
    ])
      .then(([m, b]) => {
        setMembers(Array.isArray(m.data?.members) ? m.data.members : []);
        setBlockedIds((b.data?.blocked || []).map((x) => x.id));
        setPresenceState("ready");
      })
      .catch(() => setPresenceState("error"));
  }, []);

  const pickTheme = (id) => {
    if (!isValidTheme(id)) return;
    setThemeId(id);
    try { localStorage.setItem("nagnima_theme", id); } catch { /* private mode */ }
    const headers = authHeaders();
    if (headers) {
      axiosInstance.put("/nagnima/preferences", { theme: id }, { headers })
        .catch(() => { /* saved locally; server catches up next pick */ });
    }
  };

  const isOpen = (house) => isOwner || unlocked.includes(house.id);
  const startUnlock = (house) => {
    const headers = authHeaders();
    if (!headers) { setPayStep({ house, error: "Log in first, then open your crib." }); return; }
    axiosInstance.post(`/nagnima/houses/${house.id}/unlock`, {}, { headers })
      .then((res) => {
        if (res.data?.unlocked) setUnlocked((u) => [...new Set([...u, house.id])]);
        setPayStep(null);
      })
      .catch((err) => setPayStep({ house, ...(err.response?.data || { error: "Couldn't start checkout — try again." }) }));
  };

  const presence = streetPresence(members, blockedIds, authUser?.id);
  const onlineCount = presence.filter((m) => m.online).length;

  const houseAction = (house) => {
    if (house.kind === "page") return onNavigate && onNavigate(house.page);
    if (house.kind === "family") {
      const account = familyAccount(members, house.member);
      if (account) return setViewingProfileId(account.id);
      if (house.url) return window.open(house.url, "_blank", "noopener");
      return null;
    }
    if (house.url) return window.open(house.url, "_blank", "noopener");
    return null;
  };

  return (
    <div style={{ padding: "0 16px 40px", color: theme.text }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", margin: "4px 0 12px" }}>
        <strong style={{ color: theme.accent }}>👑 NAGNIMA — your world, your street.</strong>
        <span style={{ opacity: 0.85 }}>Tap a house to go inside. Change the world you see:</span>
        {NAGNIMA_THEMES.map((t) => (
          <button
            key={t.id}
            onClick={() => pickTheme(t.id)}
            aria-pressed={themeId === t.id}
            style={{
              border: `1px solid ${theme.accent}`,
              background: themeId === t.id ? theme.accent : "transparent",
              color: themeId === t.id ? "#111" : theme.text,
              borderRadius: 999, padding: "4px 12px", cursor: "pointer"
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        style={{
          background: theme.sky, border: `2px solid ${theme.accent}`,
          borderRadius: 16, overflow: "hidden"
        }}
      >
        <div style={{ textAlign: "center", padding: "14px 8px 0", letterSpacing: 3, color: theme.accent, fontWeight: 800 }}>
          RNO&nbsp;FSO&nbsp;/&nbsp;LEGENDARY&nbsp;LEGACY
        </div>
        <div
          style={{
            display: "flex", gap: 18, overflowX: "auto", padding: "18px 18px 0",
            scrollSnapType: "x proximity"
          }}
        >
          {NAGNIMA_HOUSES.map((house) => (
            <button
              key={house.id}
              onClick={() => setOpenHouse(house)}
              aria-label={`Enter ${house.name}`}
              style={{
                background: "transparent", border: "none", cursor: "pointer",
                color: theme.text, flex: "0 0 auto", scrollSnapAlign: "start",
                textAlign: "center", padding: 0
              }}
            >
              <HouseSvg house={house} theme={theme} lit={isOpen(house)} />
              <div style={{ fontWeight: 700, fontSize: 13, marginTop: 2 }}>{house.name}</div>
              <div style={{ fontSize: 10, letterSpacing: 1, color: theme.accent }}>{house.sign}</div>
              {!isOpen(house) && (
                <div style={{ fontSize: 10, opacity: 0.85 }}>🔒 ${HOUSE_PRICE} to open this crib</div>
              )}
            </button>
          ))}
        </div>

        <div style={{ background: theme.ground, padding: "10px 18px 4px", minHeight: 64 }}>
          {!loggedIn && (
            <div style={{ opacity: 0.9 }}>
              Log in to see who's on the street and step inside the houses with the family.
            </div>
          )}
          {loggedIn && presenceState === "loading" && <div>Walking the block…</div>}
          {loggedIn && presenceState === "error" && (
            <div>The street lights flickered — presence couldn't load. The houses still open.</div>
          )}
          {loggedIn && presenceState === "ready" && presence.length === 0 && (
            <div>Quiet block right now — you're the first one out. The houses are open.</div>
          )}
          {loggedIn && presenceState === "ready" && presence.length > 0 && (
            <>
              <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 6 }}>
                On the street: {onlineCount} online now · {presence.length} neighbors
              </div>
              <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 6 }}>
                {presence.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setViewingProfileId(m.id)}
                    title={`${m.username}${m.online ? " — online now" : ""}`}
                    style={{
                      background: "transparent", border: "none", cursor: "pointer",
                      color: theme.text, flex: "0 0 auto", textAlign: "center", padding: 0
                    }}
                  >
                    <span style={{ position: "relative", display: "inline-block" }}>
                      {m.avatar ? (
                        <img src={m.avatar} alt="" width="40" height="40"
                          style={{ borderRadius: "50%", objectFit: "cover", border: `2px solid ${theme.accent}` }} />
                      ) : (
                        <span style={{
                          display: "inline-flex", width: 40, height: 40, borderRadius: "50%",
                          alignItems: "center", justifyContent: "center",
                          border: `2px solid ${theme.accent}`, fontWeight: 800
                        }}>
                          {String(m.username).slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span style={{
                        position: "absolute", right: 0, bottom: 0, width: 11, height: 11,
                        borderRadius: "50%", border: "2px solid #111",
                        background: m.online ? "#3ddc5a" : "#666"
                      }} />
                    </span>
                    <div style={{ fontSize: 11, maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {m.username}{m.isAiAssistant ? " 🤖" : ""}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div style={{
          background: theme.road, height: 26,
          backgroundImage: `repeating-linear-gradient(90deg, ${theme.accent} 0 34px, transparent 34px 68px)`,
          backgroundSize: "100% 4px", backgroundRepeat: "no-repeat", backgroundPosition: "center"
        }} />
      </div>

      {openHouse && (
        <div style={{
          marginTop: 14, border: `1px solid ${theme.accent}`, borderRadius: 14,
          padding: 16, background: "rgba(0,0,0,0.35)"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12 }}>
            <h2 style={{ margin: 0 }}>{openHouse.emoji} {openHouse.name}</h2>
            <button onClick={() => setOpenHouse(null)} aria-label="Close house"
              style={{ background: "transparent", border: "none", color: theme.text, fontSize: 18, cursor: "pointer" }}>
              ✕
            </button>
          </div>
          <p style={{ margin: "8px 0 12px", lineHeight: 1.5 }}>{openHouse.blurb}</p>
          {!isOpen(openHouse) && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ marginBottom: 8 }}>🔒 <strong>${HOUSE_PRICE} to open this crib.</strong> Tap In itself is free — post, call your friends, add people. The houses on this street are ${HOUSE_PRICE} a door.</div>
              <button onClick={() => startUnlock(openHouse)} style={{
                background: theme.accent, color: "#111", border: "none",
                borderRadius: 999, padding: "9px 20px", fontWeight: 800, cursor: "pointer"
              }}>Unlock for ${HOUSE_PRICE} →</button>
              {payStep && payStep.house.id === openHouse.id && (
                <div style={{ marginTop: 10, opacity: 0.95 }}>
                  <div>{payStep.error}</div>
                  {payStep.payLink && (
                    <div style={{ marginTop: 6 }}>
                      <a href={payStep.payLink} target="_blank" rel="noopener noreferrer" style={{ color: theme.accent, fontWeight: 800 }}>
                        Pay ${HOUSE_PRICE} on Venmo →
                      </a>
                      <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>{payStep.next} Put your Tap In username + "{openHouse.name}" in the note.</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {isOpen(openHouse) && openHouse.kind === "family" && (
            <div style={{ opacity: 0.9, marginBottom: 10 }}>
              🤖 {openHouse.member} is an AI member of the Legendary Legacy family.
              {openHouse.role ? ` ${openHouse.role}` : ""}
            </div>
          )}
          {isOpen(openHouse) && openHouse.kind === "memorial" && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 6 }}>
              {(openHouse.memorial || []).map((m) => (
                <div key={m.name} style={{
                  border: `1px solid ${theme.accent}`, borderRadius: 12,
                  padding: "14px 18px", textAlign: "center", minWidth: 160, flex: "1 1 160px"
                }}>
                  <div style={{ fontSize: 26 }}>👑</div>
                  <div style={{ fontWeight: 800, letterSpacing: 1 }}>{m.line}</div>
                  <div style={{ opacity: 0.85, fontSize: 13, marginTop: 4 }}>{m.note}</div>
                </div>
              ))}
            </div>
          )}
          {isOpen(openHouse) && openHouse.kind === "kids" && (
            <div style={{ opacity: 0.9, marginBottom: 10 }}>
              🐱 Legendary Kitty Heroes — heroes for the little ones, by LEGENDARY LEGACY.
            </div>
          )}
          {isOpen(openHouse) && openHouse.cta && (openHouse.url || openHouse.kind === "page" ||
            (openHouse.kind === "family" && familyAccount(members, openHouse.member))) && (
            <button
              onClick={() => houseAction(openHouse)}
              style={{
                background: theme.accent, color: "#111", border: "none",
                borderRadius: 999, padding: "9px 20px", fontWeight: 800, cursor: "pointer"
              }}
            >
              {openHouse.cta} →
            </button>
          )}
          {!loggedIn && openHouse.kind === "family" && (
            <div style={{ opacity: 0.85 }}>Log in to meet the family inside.</div>
          )}
        </div>
      )}

      {viewingProfileId && (
        <MemberProfileView userId={viewingProfileId} onClose={() => setViewingProfileId(null)} />
      )}
    </div>
  );
}
