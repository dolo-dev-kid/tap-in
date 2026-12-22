// Run: node backend/tests/notifications.test.js
// Policy tests only — no DB, no network, no secrets. The model
// requires in notifications.js need mongoose resolvable; stub the
// two model modules before loading it.
const assert = require("assert");
const Module = require("module");
const origLoad = Module._load;
Module._load = function (request, ...args) {
  if (request.endsWith("models/PushSubscription") ||
      request.endsWith("models/NotificationPreference")) {
    return { find: async () => [], findOne: () => ({ lean: async () => null }), deleteOne: async () => {} };
  }
  return origLoad.call(this, request, ...args);
};
const n = require("../notifications");
const prefs = n.defaultPreferences();

assert.strictEqual(n.categoryForType("video_call"), "calls");
assert.strictEqual(n.categoryForType("message"), "messages");
assert.strictEqual(n.categoryForType("friend_post"), "posts");
assert.strictEqual(n.categoryForType("friend_update"), "friendUpdates");

// Calls always email, even online; messages/posts only offline.
assert.strictEqual(n.shouldEmail("call", true, prefs), true);
assert.strictEqual(n.shouldEmail("video_call", true, prefs), true);
assert.strictEqual(n.shouldEmail("missed_call", false, prefs), true);
assert.strictEqual(n.shouldEmail("message", true, prefs), false);
assert.strictEqual(n.shouldEmail("message", false, prefs), true);
assert.strictEqual(n.shouldEmail("friend_post", false, prefs), true);
assert.strictEqual(n.shouldEmail("friend_post", true, prefs), false);
// Safety alerts never leave the app; preferences win.
assert.strictEqual(n.shouldEmail("safety_flag", false, prefs), false);
assert.strictEqual(n.shouldPush("safety_flag", prefs), false);
assert.strictEqual(n.shouldEmail("call", false, { ...prefs, email: false }), false);
assert.strictEqual(n.shouldPush("call", { ...prefs, calls: false }), false);
assert.strictEqual(n.shouldPush("message", prefs), true);
// No VAPID env in test => web push honestly off.
assert.strictEqual(n.webPushConfigured(), false);
assert.strictEqual(n.notificationStatus(false).email, false);
assert.strictEqual(n.notificationStatus(true).inApp, true);

console.log("notifications policy tests: OK");
