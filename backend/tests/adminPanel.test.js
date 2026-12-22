// Tap In admin panel regression tests (Wesley, 22 Dec 2026).
// Run: node backend/tests/adminPanel.test.js
// Static checks that the admin routes, guards, and /admin UI wiring
// stay in place — no database or server needed.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const server = read("backend/server.js");
const testerVisits = read("backend/testerVisits.js");
const router = read("frontend/src/router/AppRouter.jsx");
const adminPage = read("frontend/src/pages/Admin.jsx");
const panel = read("frontend/src/components/AdminPanel.jsx");

// Superadmin: exact Dolo45 default, ADMIN_USERNAME env overrides,
// never case-insensitive (banned lowercase "dolo45" stays out).
assert(server.includes('process.env.ADMIN_USERNAME || "Dolo45"'), "superadmin default");
assert(server.includes("username === ADMIN_USERNAME"), "exact owner match");
assert(server.includes('role: isOwnerUsername(username) ? "admin" : "user"'), "register role");

// Admin endpoints, both /admin/* and /api/admin/*, admin-gated.
for (const route of [
  'app.get(["/admin/users", "/api/admin/users"], requireDb, requireAuth, requireAdmin',
  'app.post(["/admin/users/:id/role", "/api/admin/users/:id/role"], requireDb, requireAuth, requireAdmin',
  'app.get(["/admin/stats", "/api/admin/stats"], requireDb, requireAuth, requireAdmin'
]) {
  assert(server.includes(route), `route missing: ${route}`);
}
assert(
  testerVisits.includes('app.get(["/api/admin/tester-visits", "/admin/tester-visits"], requireDb, requireAuth, requireAdmin'),
  "tester-visits admin route"
);

// Role guards: no self-change, superadmin protected, co-owner
// only changeable by the superadmin.
assert(server.includes("You cannot change your own role"), "self role guard");
assert(server.includes("Dolo45's role cannot be changed"), "superadmin protected");
assert(server.includes("Only Dolo45 can change Carmela's role"), "co-owner guard");
assert(server.includes('!["user", "admin"].includes(role)'), "role whitelist");

// Stats payload.
for (const key of ["totalUsers", "admins", "banned", "verified", "online", "testerVisits", "uniqueTesters"]) {
  assert(server.includes(key), `stats key ${key}`);
}

// /admin frontend route: hash + plain path, gated page.
assert(router.includes('path="/admin"'), "hash /admin route");
assert(router.includes('plainPath === "/admin"'), "plain /admin route");
assert(adminPage.includes('role === "admin"'), "admin gate");
assert(adminPage.includes("/auth/me"), "gate verifies with backend");

// Panel UI: stats, tester table, make/remove admin, black-and-gold.
assert(panel.includes("/api/admin/stats"), "panel stats");
assert(panel.includes("/api/admin/tester-visits"), "panel tester visits");
assert(panel.includes("Make admin") && panel.includes("Remove admin"), "role buttons");
assert(panel.includes("#d4af37"), "gold styling");

console.log("adminPanel.test.js: all assertions passed");
