// One row per browser/device that opted in to Tap In push.
// Web Push rows carry endpoint+keys; native rows carry an FCM/APNs
// device token. Tokens are delivery addresses, not credentials for
// the account, and are never returned by any API.
const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  kind: { type: String, enum: ["webpush", "fcm", "apns"], required: true },
  endpoint: { type: String, default: "" },
  keys: {
    p256dh: { type: String, default: "" },
    auth: { type: String, default: "" }
  },
  deviceToken: { type: String, default: "" },
  userAgent: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now }
});
pushSubscriptionSchema.index({ endpoint: 1 }, { sparse: true });
pushSubscriptionSchema.index({ deviceToken: 1 }, { sparse: true });

module.exports = mongoose.models.PushSubscription ||
  mongoose.model("PushSubscription", pushSubscriptionSchema);
