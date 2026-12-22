// Per-member notification choices. Defaults: push on, email on for
// calls and for message/post alerts that arrive while offline.
const mongoose = require("mongoose");

const notificationPreferenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  push: { type: Boolean, default: true },
  email: { type: Boolean, default: true },
  calls: { type: Boolean, default: true },
  messages: { type: Boolean, default: true },
  posts: { type: Boolean, default: true },
  friendUpdates: { type: Boolean, default: true },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.NotificationPreference ||
  mongoose.model("NotificationPreference", notificationPreferenceSchema);
