// Tap In phone notifications (Web Push) — opt-in helper.
// Usage (mount PushNotifications.jsx in the bell/profile area):
//   import { enablePushNotifications } from "./notifications";
// The backend must have VAPID keys set (NOTIFICATIONS.md); if it
// does not, this returns { ok:false, reason:"webpush_not_configured" }
// and the UI says so plainly instead of pretending push is on.

function apiBase() {
  return (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_URL) || "";
}

function authHeaders() {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function notificationConfig() {
  const res = await fetch(`${apiBase()}/notifications/config`, { headers: authHeaders() });
  if (!res.ok) throw new Error("Could not load notification settings");
  return res.json();
}

export async function enablePushNotifications() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return { ok: false, reason: "push_not_supported_on_this_device" };
  }
  const config = await notificationConfig();
  if (!config.webPush || !config.vapidPublicKey) {
    return { ok: false, reason: "webpush_not_configured" };
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "permission_denied" };
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey)
    });
  }
  const res = await fetch(`${apiBase()}/notifications/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(subscription.toJSON())
  });
  if (!res.ok) return { ok: false, reason: "subscribe_failed" };
  return { ok: true };
}

export async function disablePushNotifications() {
  if (!("serviceWorker" in navigator)) return { ok: true };
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  const subscription = registration ? await registration.pushManager.getSubscription() : null;
  if (subscription) {
    await fetch(`${apiBase()}/notifications/unsubscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ endpoint: subscription.endpoint })
    }).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  }
  return { ok: true };
}
