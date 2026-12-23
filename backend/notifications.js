// Tap In external notification delivery (Wesley, 22 Dec 2026):
// calls, video calls, messages, friend posts and friend updates
// must reach the member's phone, email, or the app itself.
//
// In-app + live Socket.IO delivery already happens in
// createNotification() in server.js (stored in MongoDB, bell badge).
// This module adds the two external legs on top of that same row:
//   1. Web Push (PWA / installed web app) — needs the `web-push`
//      package plus VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY /
//      VAPID_SUBJECT in Render env. Without them push is OFF and
//      reported as such; nothing is faked.
//   2. Email — reuses the existing SMTP sendEmail() (sender
//      robinsonwesley206@gmail.com). Without SMTP env email is OFF.
// Native FCM/APNs device tokens are registered and stored, but
// sending needs Firebase/APNs credentials (see NOTIFICATIONS.md);
// until then those rows are reported not_configured, never faked.
// No secret values live in this repo — env only.

let webpush = null;
try { webpush = require("web-push"); } catch (err) { webpush = null; }

const PushSubscription = require("./models/PushSubscription");
const AppSetting = require("./models/AppSetting");

// VAPID keys (Wesley, 23 Dec 2026): web notifications must just work
// — nobody should have to paste keys into Render. Env keys win if
// set; otherwise a pair is generated ONCE and stored in MongoDB
// (AppSetting "vapidKeys") so every restart/redeploy reuses the
// same pair and existing phone subscriptions keep working. The
// private key is never exposed by any API and never logged.
let vapidCache = null;
let vapidInitPromise = null;
function vapidSubject() {
  return process.env.VAPID_SUBJECT || "mailto:legendarylegacy465@gmail.com";
}
async function initVapid() {
  if (vapidCache) return vapidCache;
  if (vapidInitPromise) return vapidInitPromise;
  vapidInitPromise = (async () => {
    if (!webpush) return null;
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      vapidCache = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
      return vapidCache;
    }
    try {
      const existing = await AppSetting.findOne({ key: "vapidKeys" }).lean();
      if (existing && existing.value && existing.value.publicKey && existing.value.privateKey) {
        vapidCache = { publicKey: existing.value.publicKey, privateKey: existing.value.privateKey };
        return vapidCache;
      }
      const generated = webpush.generateVAPIDKeys();
      // upsert with $setOnInsert so two instances racing at boot
      // converge on ONE stored pair instead of overwriting.
      const doc = await AppSetting.findOneAndUpdate(
        { key: "vapidKeys" },
        { $setOnInsert: { key: "vapidKeys", value: generated, updatedAt: new Date() } },
        { upsert: true, new: true }
      ).lean();
      vapidCache = { publicKey: doc.value.publicKey, privateKey: doc.value.privateKey };
      console.log("Web Push VAPID keys ready (stored in MongoDB)");
      return vapidCache;
    } catch (err) {
      vapidInitPromise = null;
      return null;
    }
  })();
  return vapidInitPromise;
}
const NotificationPreference = require("./models/NotificationPreference");

const CALL_TYPES = new Set(["call", "video_call", "missed_call"]);
const MESSAGE_TYPES = new Set(["message"]);
const POST_TYPES = new Set(["friend_post", "post_comment"]);
const FRIEND_TYPES = new Set([
  "friend_request", "friend_accepted", "friend_online",
  "friend_update", "live", "referral", "new_member", "member_joined"
]);

function categoryForType(type) {
  if (CALL_TYPES.has(type)) return "calls";
  if (MESSAGE_TYPES.has(type)) return "messages";
  if (POST_TYPES.has(type)) return "posts";
  if (FRIEND_TYPES.has(type)) return "friendUpdates";
  return "friendUpdates";
}

function defaultPreferences() {
  return { push: true, email: true, calls: true, messages: true, posts: true, friendUpdates: true };
}

function webPushConfigured() {
  return Boolean(webpush && vapidCache && vapidCache.publicKey && vapidCache.privateKey);
}

function notificationStatus(emailConfigured) {
  return {
    inApp: true,
    liveSocket: true,
    webPush: webPushConfigured(),
    webPushPackageInstalled: Boolean(webpush),
    vapidPublicKey: (vapidCache && vapidCache.publicKey) || "",
    email: Boolean(emailConfigured),
    fcm: Boolean(process.env.FCM_PROJECT_ID && process.env.FCM_SERVICE_ACCOUNT_JSON),
    apns: Boolean(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_PRIVATE_KEY)
  };
}

// Email policy: calls/video always email (a ringing call must not
// depend on the app being open); messages/posts/friend updates
// email only when the member is offline, so an active member is
// not spammed. Safety/admin alerts stay in-app only.
function shouldEmail(type, online, prefs) {
  if (!prefs.email) return false;
  if (!prefs[categoryForType(type)]) return false;
  if (type === "safety_flag" || type === "admin") return false;
  if (CALL_TYPES.has(type)) return true;
  return !online;
}

function shouldPush(type, prefs) {
  if (!prefs.push) return false;
  if (!prefs[categoryForType(type)]) return false;
  if (type === "safety_flag" || type === "admin") return false;
  return true;
}

async function getPreferences(userId) {
  try {
    const doc = await NotificationPreference.findOne({ userId }).lean();
    return { ...defaultPreferences(), ...(doc || {}) };
  } catch (err) {
    return defaultPreferences();
  }
}

async function sendWebPush(sub, payload) {
  if (!webPushConfigured()) return { sent: false, reason: "webpush_not_configured" };
  webpush.setVapidDetails(vapidSubject(), vapidCache.publicKey, vapidCache.privateKey);
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: sub.keys },
      JSON.stringify(payload),
      { TTL: payload.urgent ? 60 : 86400, urgency: payload.urgent ? "high" : "normal" }
    );
    return { sent: true };
  } catch (err) {
    // 404/410 = subscription dead (browser unsubscribed): prune it.
    if (err && (err.statusCode === 404 || err.statusCode === 410)) {
      try { await PushSubscription.deleteOne({ _id: sub._id }); } catch (e) { /* ignore */ }
      return { sent: false, reason: "subscription_expired" };
    }
    return { sent: false, reason: "webpush_send_failed" };
  }
}

// Deliver one stored notification externally. Never throws: the
// in-app row is the source of truth and the triggering action
// (message, post, call) must never break because push/email is off.
async function deliverExternal({ notification, user, online, sendEmail }) {
  const result = { push: { sent: 0, reason: "" }, email: { sent: false, reason: "" }, native: { sent: 0, reason: "" } };
  try {
    if (!notification || !user) return result;
    const prefs = await getPreferences(user._id);
    const payload = {
      title: notification.title || "Tap In",
      body: notification.body || "",
      type: notification.type,
      refId: notification.refId || "",
      fromUsername: notification.fromUsername || "",
      url: process.env.FRONTEND_URL || "https://tap-in-frontend.onrender.com",
      urgent: CALL_TYPES.has(notification.type),
      tag: `${notification.type}:${notification.refId || notification._id}`
    };

    if (shouldPush(notification.type, prefs)) {
      await initVapid();
      const subs = await PushSubscription.find({ userId: user._id }).lean();
      if (!subs.length) result.push.reason = "no_subscription";
      for (const sub of subs) {
        if (sub.kind === "webpush") {
          const r = await sendWebPush(sub, payload);
          if (r.sent) result.push.sent += 1; else result.push.reason = r.reason;
        } else {
          // FCM/APNs tokens are stored; sending needs provider
          // credentials + SDK wiring documented in NOTIFICATIONS.md.
          result.native.reason = "native_push_not_configured";
        }
      }
    } else {
      result.push.reason = "disabled_by_preference";
    }

    if (shouldEmail(notification.type, online, prefs)) {
      if (user.email && typeof sendEmail === "function") {
        const subject = payload.urgent
          ? `📞 ${payload.title} — Tap In`
          : `${payload.title} — Tap In`;
        const text = `${payload.body}\n\nOpen Tap In: ${payload.url}\n\n— Legendary Legacy · RNO · FSO`;
        const r = await sendEmail(user.email, subject, text);
        result.email = { sent: Boolean(r && r.sent), reason: (r && r.reason) || "" };
      } else {
        result.email.reason = "no_email_on_account";
      }
    } else {
      result.email.reason = online && !CALL_TYPES.has(notification.type)
        ? "online_in_app_only" : "disabled_by_preference";
    }
  } catch (err) {
    result.push.reason = result.push.reason || "delivery_error";
  }
  return result;
}

module.exports = {
  CALL_TYPES, categoryForType, defaultPreferences, webPushConfigured, initVapid,
  notificationStatus, shouldEmail, shouldPush, getPreferences, deliverExternal
};
