// Generic app settings stored in MongoDB (key -> value).
// Holds the auto-generated VAPID key pair for Web Push so phone
// notifications work without anyone pasting keys into Render env.
// The private key value is never returned by any API or logged.
const mongoose = require("mongoose");
const appSettingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  value: { type: mongoose.Schema.Types.Mixed, default: null },
  updatedAt: { type: Date, default: Date.now }
});
module.exports = mongoose.models.AppSetting ||
  mongoose.model("AppSetting", appSettingSchema);
