// Merch Store — the ONE official Legendary Legacy merch store.
// This replaced the old in-app "My Merch" showcase (MyMerch.jsx),
// which pointed at the retired dolo45-merch shop. The only store
// now is the standalone Legendary Legacy Merch Store:
//   https://legendary-legacy-merch.onrender.com/?ref=DOLO45
// The ?ref=DOLO45 code is Wesley's tracked referral code — the store
// counts visits and orders that come from Tap In under it, so keep
// it on the link exactly.
// The store has real products and a real order flow (71 products:
// the Gunzz Look, the Destiny FSO set, Kari's chains and more), and
// a Tap In member can sign in at the store with their Tap In login
// (trifecta connect — see frontend/src/pages/Connect.jsx), so the
// copy can say shopping and signing in are real. Never link the old
// dolo45-merch address here again.
const STORE_URL = "https://legendary-legacy-merch.onrender.com/?ref=DOLO45";
const STORE_THUMBNAIL = "https://legendary-legacy-merch.onrender.com/images/og-thumbnail.jpg";

export default function MerchStore() {
  return (
    <div
      style={{
        marginTop: 32,
        background: "linear-gradient(135deg, #141414 0%, #241a05 60%, #3a2a08 100%)",
        border: "2px solid #e8c547",
        borderRadius: 16,
        padding: 24,
        maxWidth: 860
      }}
    >
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
        <img
          src={STORE_THUMBNAIL}
          alt="Legendary Legacy Merch Store"
          style={{
            width: 120,
            height: 120,
            borderRadius: 16,
            objectFit: "cover",
            border: "3px solid #e8c547",
            flexShrink: 0
          }}
        />
        <div style={{ flex: "1 1 280px" }}>
          <div style={{ color: "#e8c547", fontSize: 13, fontWeight: "bold", letterSpacing: 2 }}>
            👑 OFFICIAL — LEGENDARY LEGACY
          </div>
          <h2 style={{ margin: "8px 0 0", fontSize: 34, lineHeight: 1.1 }}>MERCH STORE</h2>
          <p style={{ marginTop: 10, fontSize: 16, color: "#eee" }}>
            The one official Legendary Legacy store — RNO, FSO, the Gunzz
            Look, the Destiny FSO set, Kari&apos;s chains and the full
            collection, all in one place.
          </p>
          <p style={{ marginTop: 8, fontSize: 15, color: "#e8c547", fontWeight: "bold" }}>
            🔥 Your Tap In login works at the store too — sign in with
            Tap In, no separate account needed.
          </p>
          <a
            href={STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-block",
              marginTop: 14,
              padding: "12px 28px",
              borderRadius: 10,
              background: "#e8c547",
              color: "black",
              fontWeight: "bold",
              textDecoration: "none"
            }}
          >
            🛍️ Shop the merch store
          </a>
        </div>
      </div>
    </div>
  );
}
