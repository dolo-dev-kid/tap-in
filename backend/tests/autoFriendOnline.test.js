// Run: node backend/tests/autoFriendOnline.test.js
// Static regression checks — no DB, no network, no secrets.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const server = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
const panel = fs.readFileSync(
  path.join(__dirname, "..", "..", "frontend", "src", "components", "MemberPanel.jsx"),
  "utf8"
);

// Auto-friend Dolo45 on every signup path: password, Google, Facebook.
assert.strictEqual(
  (server.match(/autoFriendWithOwner\(user, "signup"\)/g) || []).length,
  3,
  "all three signup paths auto-friend Dolo45"
);
// Existing members are backfilled on DB connect.
assert.ok(server.includes("backfillAutoFriendOwner"), "existing-member backfill present");
// Online-users endpoint, logged-in only, includes self + count.
assert.ok(server.includes('"/online-users"'), "online-users route present");
assert.ok(server.includes("isSelf"), "online list marks self");
assert.ok(server.includes("count: online.length"), "online list returns count");
// Presence reaches every online member, not only friends/admins.
assert.ok(server.includes("for (const uid of onlineUserIds) out.add"), "presence broadcast to online members");
// Frontend panel uses the new endpoint and shows the count.
assert.ok(panel.includes('"/online-users"'), "panel loads online-users");
assert.ok(panel.includes("ONLINE NOW ({online.length})"), "panel shows online count");
assert.ok(panel.includes('socket.on("presence", load)'), "panel refreshes on presence");

console.log("auto-friend + online users tests: OK");
