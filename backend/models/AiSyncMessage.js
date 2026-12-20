const mongoose = require("mongoose");
const AiSyncMessageSchema = new mongoose.Schema({
  from: { type: String, required: true },
  to: { type: String, required: true },
  text: { type: String, required: true },
  kind: { type: String, enum: ["agent", "member", "sync"], default: "agent" }
}, { timestamps: true });
module.exports = mongoose.models.AiSyncMessage || mongoose.model("AiSyncMessage", AiSyncMessageSchema);
