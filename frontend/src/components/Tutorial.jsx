// Tap In tutorial / onboarding (Dec 24, 2026).
// Self-contained: no backend, no new deps. Shows once on first visit
// (localStorage tapin_tutorial_seen), reopenable any time from the
// ❓ Help button in the top bar. Full text lives in /TUTORIAL.md.
import { useState } from "react";

export const TUTORIAL_STEPS = [
  { icon: "👑", title: "Welcome to Tap In", body: "Tap In is the Legendary Legacy / Dolo45 social + live app. Post, chat, add friends and go live with the family. This quick tour shows you how — tap Next." },
  { icon: "✍️", title: "1. Create your account", body: "Tap Sign up (top right), pick a username, add email + password — or use Google/Facebook. Invited by somebody? Put their referral code in the box. Dolo45's code is DOLO45 (any case works)." },
  { icon: "🪪", title: "2. Set up your profile", body: "Tap Profile and add your picture, bio and social links so people know it's really you. Your own referral code is on Profile + Friends — share it to bring your people in." },
  { icon: "👥", title: "3. Find friends", body: "Tap Friends and search a username. Send a friend request — the red badge on Friends means requests are waiting. ONLINE NOW shows who's on Tap In right now." },
  { icon: "📸", title: "4. Post to the feed", body: "Tap Browse for the feed. Write your post, add a picture/song/media, and post it. Like and comment on the family's posts." },
  { icon: "💬", title: "5. Chat", body: "Tap Chat. Global chat is everybody together (keeps the last 100 messages). Pick a friend for a private DM. Keep global chat respectful — it's public to members." },
  { icon: "🔴", title: "6. Go live / watch live", body: "Tap 🔴 Live to start your live, or open Video Rooms to watch. Allow camera + microphone when your phone asks. If video won't connect on mobile data, try Wi-Fi." },
  { icon: "🔔", title: "7. Turn on notifications", body: "The bell is your Alerts. iPhone: Safari → Share → Add to Home Screen → open Tap In from that icon → log in → Alerts → Turn on phone notifications → Allow." },
  { icon: "📣", title: "8. Share Tap In", body: "Tap 📣 Share up top or send your referral link. Always send the full link so the Tap In picture pops up. Grey box? Delete that message and paste the link fresh." },
  { icon: "🛡️", title: "Stay safe", body: "Never share your password, codes or money info in chat. No illegal, hateful or explicit posts — admins can remove posts and ban accounts. Need this tour again? Tap ❓ Help up top." },
];

const gold = "#f5c542";
const btn = {
  background: gold, color: "#000", border: "none", borderRadius: 10,
  padding: "12px 20px", fontSize: 16, fontWeight: 700, cursor: "pointer",
};
const ghost = {
  background: "transparent", color: "#efeff1", border: "1px solid #444",
  borderRadius: 10, padding: "12px 18px", fontSize: 16, cursor: "pointer",
};

export function TutorialModal({ open, onClose }) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const s = TUTORIAL_STEPS[step];
  const last = step === TUTORIAL_STEPS.length - 1;
  const finish = () => {
    try { localStorage.setItem("tapin_tutorial_seen", "1"); } catch (e) { /* private mode */ }
    setStep(0);
    onClose();
  };
  return (
    <div
      role="dialog" aria-modal="true" aria-label="Tap In tutorial"
      style={{
        position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.78)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div style={{
        background: "#141416", color: "#efeff1", border: `2px solid ${gold}`,
        borderRadius: 18, maxWidth: 480, width: "100%", padding: 24,
        boxShadow: "0 18px 60px rgba(0,0,0,.7)", fontFamily: "inherit",
      }}>
        <div style={{ fontSize: 44, textAlign: "center" }}>{s.icon}</div>
        <h2 style={{ textAlign: "center", margin: "10px 0", color: gold, fontSize: 24 }}>{s.title}</h2>
        <p style={{ fontSize: 17, lineHeight: 1.55, textAlign: "center", margin: "0 0 18px" }}>{s.body}</p>
        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 18 }} aria-hidden="true">
          {TUTORIAL_STEPS.map((_, i) => (
            <span key={i} style={{
              width: 9, height: 9, borderRadius: "50%",
              background: i === step ? gold : "#444",
            }} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap" }}>
          <button style={ghost} onClick={finish}>Skip</button>
          <div style={{ display: "flex", gap: 10 }}>
            {step > 0 && <button style={ghost} onClick={() => setStep(step - 1)}>Back</button>}
            {last
              ? <button style={btn} onClick={finish}>Let's go 👑</button>
              : <button style={btn} onClick={() => setStep(step + 1)}>Next →</button>}
          </div>
        </div>
        <p style={{ textAlign: "center", color: "#9a9aa3", fontSize: 13, margin: "14px 0 0" }}>
          Step {step + 1} of {TUTORIAL_STEPS.length}
        </p>
      </div>
    </div>
  );
}

export default function Tutorial() {
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "8px 4px 40px", color: "#efeff1" }}>
      <h2 style={{ color: gold }}>👑 How to use Tap In</h2>
      <p style={{ fontSize: 16, lineHeight: 1.55 }}>
        New here? Work through these steps in order. You can reopen the quick tour
        any time with the <strong>❓ Help</strong> button up top.
      </p>
      {TUTORIAL_STEPS.slice(1).map((s) => (
        <section key={s.title} style={{
          background: "#1b1b1f", border: "1px solid #333", borderRadius: 14,
          padding: "14px 18px", margin: "12px 0",
        }}>
          <h3 style={{ margin: "0 0 6px", fontSize: 19 }}>{s.icon} {s.title}</h3>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55 }}>{s.body}</p>
        </section>
      ))}
      <section style={{
        background: "#1b1b1f", border: "1px solid #333", borderRadius: 14,
        padding: "14px 18px", margin: "12px 0",
      }}>
        <h3 style={{ margin: "0 0 6px", fontSize: 19 }}>🧪 Testers</h3>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55 }}>
          Sign up through the tester link with code <strong>DOLO45</strong>, then use
          Tap In every day during the test — post, chat, go live, add friends.
        </p>
      </section>
      <section style={{
        background: "#1b1b1f", border: "1px solid #333", borderRadius: 14,
        padding: "14px 18px", margin: "12px 0",
      }}>
        <h3 style={{ margin: "0 0 6px", fontSize: 19 }}>🆘 Trouble?</h3>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55 }}>
          Referral rejected? Type it exactly: <strong>DOLO45</strong>. No notifications?
          Do the Home Screen steps above. Live video black? Allow camera/mic and try
          Wi-Fi. Page looks old? Close and reopen the app.
        </p>
      </section>
      <p style={{ color: "#9a9aa3", fontSize: 14 }}>
        Sacrifices from pure hearts bring great rewards. Fly Shit Only. 👑
      </p>
    </div>
  );
}
