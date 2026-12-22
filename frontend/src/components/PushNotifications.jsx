import { useEffect, useState } from "react";
import { enablePushNotifications, disablePushNotifications, notificationConfig } from "../notifications";

// "Turn on phone notifications" toggle. Mount inside the bell /
// profile area. Honest states: if the backend has no VAPID keys
// yet, it says push is not set up instead of faking success.
export default function PushNotifications() {
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    notificationConfig()
      .then((c) => setStatus(c.webPush ? (c.subscriptions > 0 ? "on" : "off") : "not_configured"))
      .catch(() => setStatus("off"));
  }, []);

  async function toggle() {
    setMessage("");
    if (status === "on") {
      await disablePushNotifications();
      setStatus("off");
      setMessage("Phone notifications off for this device.");
      return;
    }
    const result = await enablePushNotifications();
    if (result.ok) {
      setStatus("on");
      setMessage("Phone notifications on — calls, messages and friend posts will reach this device. 👑");
    } else if (result.reason === "webpush_not_configured") {
      setStatus("not_configured");
      setMessage("Push is not set up on the server yet — in-app and email alerts still work.");
    } else if (result.reason === "permission_denied") {
      setMessage("Notifications are blocked in this browser's settings — allow them for Tap In, then try again.");
    } else {
      setMessage("This device/browser does not support web push. Add Tap In to your home screen and try again.");
    }
  }

  return (
    <div>
      <button type="button" onClick={toggle} disabled={status === "loading"}>
        {status === "on" ? "🔔 Phone notifications: ON" : "🔔 Turn on phone notifications"}
      </button>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
