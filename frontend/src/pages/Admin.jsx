import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import AdminPanel from "../components/AdminPanel";

// /admin — Wesley's admin panel route (22 Dec 2026).
// Exclusively for admins: Dolo45 (superadmin) plus anyone Wesley
// promotes with "Make admin" in the panel — including the 12 Google
// Play testers during the 14-day closed test. The gate here is only
// the front door: every /api/admin/* endpoint re-checks the login
// token AND role "admin" on the backend, and private-chat review
// stays owner-only (Dolo45 + Carmela) even for other admins.
export default function Admin() {
  const [state, setState] = useState("checking"); // checking | admin | denied

  useEffect(() => {
    const token =
      typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setState("denied");
      return;
    }
    // Verify the saved login with the backend instead of trusting
    // localStorage role alone — a promoted tester gets in, a demoted
    // one is kept out, immediately.
    axiosInstance
      .get("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        const role = res.data?.user?.role;
        if (role) localStorage.setItem("tapin_role", role);
        setState(role === "admin" ? "admin" : "denied");
      })
      .catch(() => {
        // Backend unreachable / token stale: fall back to the saved
        // role so Wesley is never locked out by a network blip. The
        // API calls inside the panel still enforce admin server-side.
        setState(
          localStorage.getItem("tapin_role") === "admin" ? "admin" : "denied"
        );
      });
  }, []);

  if (state === "checking") {
    return (
      <div style={shell}>
        <h1 style={title}>👑 Tap In Admin</h1>
        <p style={{ color: "#d4af37" }}>Checking your admin access…</p>
      </div>
    );
  }

  if (state === "denied") {
    return (
      <div style={shell}>
        <h1 style={title}>👑 Tap In Admin</h1>
        <p style={{ color: "#f5f5f5", maxWidth: 520, lineHeight: 1.6 }}>
          This panel is exclusively for Tap In admins. Log in with an admin
          account — Dolo45, or an account Wesley promoted to admin (the 12
          Google Play testers get admin status during the 14-day test).
        </p>
        <a href="#/login" style={goldBtn}>
          Log in
        </a>
        <a href="#/" style={{ ...goldBtn, background: "#111", color: "#d4af37" }}>
          Back to Tap In
        </a>
      </div>
    );
  }

  return (
    <div style={{ background: "#000", minHeight: "100vh" }}>
      <AdminPanel />
    </div>
  );
}

const shell = {
  background: "#000",
  color: "#fff",
  minHeight: "100vh",
  padding: 40,
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 16,
  fontFamily: "system-ui, sans-serif"
};
const title = { color: "#d4af37", margin: 0 };
const goldBtn = {
  background: "#d4af37",
  color: "#000",
  fontWeight: "bold",
  padding: "10px 18px",
  borderRadius: 8,
  border: "1px solid #d4af37",
  textDecoration: "none"
};
