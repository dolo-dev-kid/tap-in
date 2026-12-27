import { HashRouter, Routes, Route } from "react-router-dom";

import Login from "../pages/Login";
import Register from "../pages/Register";
import Dashboard from "../pages/Dashboard";
import Connect from "../pages/Connect";
import Admin from "../pages/Admin";

export default function AppRouter() {
  // Plain-path /connect (https://tap-in-frontend.onrender.com/connect?app=...):
  // the Render rewrite serves index.html for it, but there is no hash
  // for the HashRouter to read — so render the authorize page directly
  // instead of the dashboard. The hash form (#/connect?...) goes
  // through the route below.
  const plainPath =
    typeof window !== "undefined"
      ? window.location.pathname.replace(/\/+$/, "")
      : "";
  if (plainPath === "/connect") {
    return <Connect />;
  }
  // Plain-path /admin (Wesley's admin panel, 22 Dec 2026): same
  // Render-rewrite situation as /connect — render the admin page
  // directly. The hash form (#/admin) goes through the route below.
  // The Admin page itself gates to role "admin"; the backend
  // re-checks every /api/admin/* call.
  if (plainPath === "/admin") {
    return <Admin />;
  }
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/admin" element={<Admin />} />
        {/* Unknown paths land on the app instead of a blank page. */}
        <Route path="*" element={<Dashboard />} />
      </Routes>
    </HashRouter>
  );
}
