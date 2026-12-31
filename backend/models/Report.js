const mongoose = require("mongoose");

// A member's report of a post, a comment, or another member
// (Amazon Appstore moderation requirement, 30 Dec 2026). Any
// logged-in member can report; admins work the queue in the Admin
// panel (GET /admin/reports) and resolve each report as reviewed,
// dismissed, or actioned (content removed / account banned through
// the existing admin endpoints). The snapshot text is copied at
// report time so the queue still shows what was reported even if
// the author edits or deletes it first. Reports never auto-ban or
// auto-delete anything — a person decides, same as chat flags.
const ReportSchema = new mongoose.Schema({
  reporterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  reporterUsername: {
    type: String,
    default: ""
  },
  // What was reported. targetId is the post id, the comment id, or
  // the reported member's user id, depending on targetType. For a
  // comment report, postId carries the parent post so an admin can
  // open/remove it without hunting.
  targetType: {
    type: String,
    enum: ["post", "comment", "user"],
    required: true
  },
  targetId: {
    type: String,
    required: true
  },
  postId: {
    type: String,
    default: ""
  },
  // The member who wrote the reported content (or the reported
  // member themself) — denormalized so the queue renders without a
  // join and the ban shortcut has its target.
  targetUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  targetUsername: {
    type: String,
    default: ""
  },
  reason: {
    type: String,
    enum: ["spam", "harassment", "hate", "sexual", "violence", "self-harm", "other"],
    default: "other"
  },
  details: {
    type: String,
    default: "",
    maxlength: 500
  },
  snapshotText: {
    type: String,
    default: "",
    maxlength: 1000
  },
  status: {
    type: String,
    enum: ["pending", "reviewed", "dismissed", "actioned"],
    default: "pending"
  },
  reviewedBy: {
    type: String,
    default: ""
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  actionTaken: {
    type: String,
    default: "",
    maxlength: 500
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

ReportSchema.index({ status: 1, createdAt: -1 });
ReportSchema.index({ reporterId: 1, targetType: 1, targetId: 1, status: 1 });

module.exports = mongoose.model("Report", ReportSchema);
