// Content moderation (Amazon Appstore requirement, 30 Dec 2026):
// member reports, user blocking, and the held-content queue for
// the post/comment word filter (contentFilter.js). Registered from
// server.js like the other feature modules (trifecta, aiSync, …).
//
// Rules that hold everywhere here:
// - A report never auto-deletes content or auto-bans anyone. An
//   admin works the queue and decides, same as chat flags.
// - Blocking is member-to-member: the blocked member's posts and
//   comments disappear from the blocker's feed, and DMs between
//   the pair are refused both ways. It is not a ban — the blocked
//   member keeps their account and sees everyone else normally.
// - Held posts/comments are invisible to everyone except their
//   author (marked pending review) and admins, until an admin
//   approves (publishes) or removes them.

const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const Report = require("./models/Report");

const REPORT_REASONS = ["spam", "harassment", "hate", "sexual", "violence", "self-harm", "other"];
const REPORT_STATUSES = ["pending", "reviewed", "dismissed", "actioned"];

function publicReport(r) {
  return {
    id: r._id,
    reporterId: r.reporterId ? String(r.reporterId) : null,
    reporterUsername: r.reporterUsername || "",
    targetType: r.targetType,
    targetId: r.targetId,
    postId: r.postId || "",
    targetUserId: r.targetUserId ? String(r.targetUserId) : null,
    targetUsername: r.targetUsername || "",
    reason: r.reason,
    details: r.details || "",
    snapshotText: r.snapshotText || "",
    status: r.status,
    reviewedBy: r.reviewedBy || "",
    reviewedAt: r.reviewedAt || null,
    actionTaken: r.actionTaken || "",
    createdAt: r.createdAt
  };
}

// Optional-auth viewer for public routes (GET /posts): returns the
// logged-in user when a valid full-login token is present, else
// null. Never rejects — the feed stays public; a viewer only
// changes what is hidden from THEM (their blocks, their own held
// posts shown back to them, admins seeing held content).
async function viewerFromRequest(req, { User, jwtSecret }) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, jwtSecret);
    if (decoded.purpose && decoded.purpose !== "full") return null;
    const user = await User.findById(decoded.id);
    if (!user || user.banned) return null;
    return user;
  } catch (err) {
    return null;
  }
}

// Filter a post list for one viewer (or the public when viewer is
// null): held posts/comments only for their author or an admin;
// blocked authors' posts/comments hidden from the blocker.
function postsVisibleTo(posts, viewer) {
  const blocked = new Set(
    viewer ? (viewer.blockedUsers || []).map(String) : []
  );
  const isAdmin = Boolean(viewer && viewer.role === "admin");
  const viewerId = viewer ? String(viewer._id) : null;
  const visible = [];
  for (const p of posts) {
    const authorId = String(p.userId);
    if (blocked.has(authorId)) continue;
    if (p.status === "held" && !isAdmin && authorId !== viewerId) continue;
    const comments = (p.comments || []).filter((c) => {
      if (blocked.has(String(c.userId))) return false;
      if (c.status === "held" && !isAdmin && String(c.userId) !== viewerId) return false;
      return true;
    });
    visible.push({ post: p, comments });
  }
  return visible;
}

// True when either member has blocked the other — DMs between the
// pair are refused both ways, so a block cannot be routed around
// by the blocked member messaging first.
async function blockBetween(User, aUser, bId) {
  if (!aUser || !bId) return false;
  if ((aUser.blockedUsers || []).some((id) => String(id) === String(bId))) {
    return true;
  }
  const other = await User.findById(bId).select("blockedUsers");
  return Boolean(
    other && (other.blockedUsers || []).some((id) => String(id) === String(aUser._id))
  );
}

function registerModeration(app, { requireAuth, requireAdmin, requireDb, User, Post, Upload, deleteUploadAndFile }) {
  // --- Reports ------------------------------------------------------
  // POST /reports — report a post, comment, or member.
  // Body: { targetType: "post"|"comment"|"user", targetId,
  //         postId (comment reports), reason, details }
  app.post("/reports", requireDb, requireAuth, async (req, res) => {
    try {
      const targetType = typeof req.body?.targetType === "string" ? req.body.targetType : "";
      const targetId = typeof req.body?.targetId === "string" ? req.body.targetId.trim() : "";
      const reason = REPORT_REASONS.includes(req.body?.reason) ? req.body.reason : "other";
      const details = typeof req.body?.details === "string" ? req.body.details.trim().slice(0, 500) : "";
      if (!["post", "comment", "user"].includes(targetType) || !targetId) {
        return res.status(400).json({ error: "Say what you are reporting" });
      }

      let postId = "";
      let targetUserId = null;
      let targetUsername = "";
      let snapshotText = "";

      if (targetType === "post") {
        if (!ObjectId.isValid(targetId)) return res.status(404).json({ error: "Post not found" });
        const post = await Post.findById(targetId);
        if (!post) return res.status(404).json({ error: "Post not found" });
        postId = String(post._id);
        targetUserId = post.userId;
        targetUsername = post.username;
        snapshotText = (post.text || "").slice(0, 1000);
      } else if (targetType === "comment") {
        const parentId = typeof req.body?.postId === "string" ? req.body.postId.trim() : "";
        if (!ObjectId.isValid(parentId)) return res.status(404).json({ error: "Post not found" });
        const post = await Post.findById(parentId);
        if (!post) return res.status(404).json({ error: "Post not found" });
        const comment = (post.comments || []).id(targetId);
        if (!comment) return res.status(404).json({ error: "Comment not found" });
        postId = String(post._id);
        targetUserId = comment.userId;
        targetUsername = comment.username;
        snapshotText = (comment.text || "").slice(0, 1000);
      } else {
        if (!ObjectId.isValid(targetId)) return res.status(404).json({ error: "Member not found" });
        const target = await User.findById(targetId).select("username bio");
        if (!target) return res.status(404).json({ error: "Member not found" });
        targetUserId = target._id;
        targetUsername = target.username;
        snapshotText = (target.bio || "").slice(0, 1000);
      }

      if (targetUserId && String(targetUserId) === String(req.user._id)) {
        return res.status(400).json({ error: "You can't report your own content" });
      }

      // One pending report per member per target — repeat taps
      // return the existing report instead of flooding the queue.
      const existing = await Report.findOne({
        reporterId: req.user._id,
        targetType,
        targetId,
        status: "pending"
      });
      if (existing) {
        return res.json({ success: true, alreadyReported: true, report: publicReport(existing) });
      }

      const report = await Report.create({
        reporterId: req.user._id,
        reporterUsername: req.user.username,
        targetType,
        targetId,
        postId,
        targetUserId,
        targetUsername,
        reason,
        details,
        snapshotText
      });
      res.status(201).json({ success: true, report: publicReport(report) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /admin/reports — the reports queue (admins; reports are
  // about public posts/members, not private chats, so this is not
  // owner-only). ?status=pending|reviewed|dismissed|actioned
  app.get("/admin/reports", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      const filter = {};
      if (REPORT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
      const reports = await Report.find(filter).sort({ createdAt: -1 }).limit(100);
      const pendingCount = await Report.countDocuments({ status: "pending" });
      res.json({ success: true, pendingCount, reports: reports.map(publicReport) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // PATCH /admin/reports/:id — resolve a report.
  // Body: { status: "reviewed"|"dismissed"|"actioned", actionTaken }
  // Removing content / banning uses the existing admin endpoints;
  // this records the decision on the report itself.
  app.patch("/admin/reports/:id", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Report not found" });
      const report = await Report.findById(req.params.id);
      if (!report) return res.status(404).json({ error: "Report not found" });
      if (REPORT_STATUSES.includes(req.body?.status)) report.status = req.body.status;
      if (typeof req.body?.actionTaken === "string") {
        report.actionTaken = req.body.actionTaken.trim().slice(0, 500);
      }
      report.reviewedBy = req.user.username;
      report.reviewedAt = new Date();
      await report.save();
      res.json({ success: true, report: publicReport(report) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Blocking -----------------------------------------------------
  // GET /blocks — members I have blocked.
  app.get("/blocks", requireDb, requireAuth, async (req, res) => {
    try {
      const ids = req.user.blockedUsers || [];
      const users = await User.find({ _id: { $in: ids } }).select("username avatar verified");
      res.json({
        success: true,
        blocked: users.map((u) => ({
          id: String(u._id),
          username: u.username,
          avatar: u.avatar || "",
          verified: Boolean(u.verified)
        }))
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /blocks/:userId — block a member. Their posts/comments
  // leave my feed and DMs between us are refused both ways.
  app.post("/blocks/:userId", requireDb, requireAuth, async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.userId)) return res.status(404).json({ error: "Member not found" });
      if (String(req.params.userId) === String(req.user._id)) {
        return res.status(400).json({ error: "You can't block yourself" });
      }
      const target = await User.findById(req.params.userId).select("username");
      if (!target) return res.status(404).json({ error: "Member not found" });
      const already = (req.user.blockedUsers || []).some(
        (id) => String(id) === String(target._id)
      );
      if (!already) {
        req.user.blockedUsers = [...(req.user.blockedUsers || []), target._id];
        await req.user.save();
      }
      res.json({ success: true, blocked: { id: String(target._id), username: target.username } });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE /blocks/:userId — unblock.
  app.delete("/blocks/:userId", requireDb, requireAuth, async (req, res) => {
    try {
      req.user.blockedUsers = (req.user.blockedUsers || []).filter(
        (id) => String(id) !== String(req.params.userId)
      );
      await req.user.save();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Held content queue (word filter) -----------------------------
  // GET /admin/held — posts and comments the filter held, newest
  // first, for approve/remove.
  app.get("/admin/held", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      const heldPosts = await Post.find({ status: "held" }).sort({ createdAt: -1 }).limit(100);
      const withHeldComments = await Post.find({ "comments.status": "held" })
        .sort({ createdAt: -1 })
        .limit(100);
      const heldComments = [];
      for (const post of withHeldComments) {
        for (const c of post.comments || []) {
          if (c.status !== "held") continue;
          heldComments.push({
            id: String(c._id),
            postId: String(post._id),
            userId: c.userId ? String(c.userId) : null,
            username: c.username,
            text: c.text,
            heldReasons: c.heldReasons || [],
            createdAt: c.createdAt
          });
        }
      }
      res.json({
        success: true,
        heldPosts: heldPosts.map((p) => ({
          id: String(p._id),
          userId: String(p.userId),
          username: p.username,
          text: p.text || "",
          hasMedia: Boolean(p.media && p.media.url),
          heldReasons: p.heldReasons || [],
          createdAt: p.createdAt
        })),
        heldComments
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /admin/held/posts/:id/approve — publish a held post.
  app.post("/admin/held/posts/:id/approve", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Post not found" });
      const post = await Post.findById(req.params.id);
      if (!post) return res.status(404).json({ error: "Post not found" });
      post.status = "published";
      post.heldReasons = [];
      post.heldAt = null;
      await post.save();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /admin/held/posts/:id/remove — delete a held post and its
  // attached upload, same as DELETE /posts/:id.
  app.post("/admin/held/posts/:id/remove", requireDb, requireAuth, requireAdmin, async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Post not found" });
      const post = await Post.findById(req.params.id);
      if (!post) return res.status(404).json({ error: "Post not found" });
      if (post.media?.uploadId && Upload && deleteUploadAndFile) {
        const upload = await Upload.findById(post.media.uploadId);
        if (upload) await deleteUploadAndFile(upload);
      }
      await Post.deleteOne({ _id: post._id });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /admin/held/posts/:id/comments/:commentId/approve
  app.post(
    "/admin/held/posts/:id/comments/:commentId/approve",
    requireDb, requireAuth, requireAdmin,
    async (req, res) => {
      try {
        if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Post not found" });
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: "Post not found" });
        const comment = (post.comments || []).id(req.params.commentId);
        if (!comment) return res.status(404).json({ error: "Comment not found" });
        comment.status = "published";
        comment.heldReasons = [];
        await post.save();
        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    }
  );

  // POST /admin/held/posts/:id/comments/:commentId/remove
  app.post(
    "/admin/held/posts/:id/comments/:commentId/remove",
    requireDb, requireAuth, requireAdmin,
    async (req, res) => {
      try {
        if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Post not found" });
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: "Post not found" });
        const comment = (post.comments || []).id(req.params.commentId);
        if (!comment) return res.status(404).json({ error: "Comment not found" });
        comment.deleteOne();
        await post.save();
        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    }
  );
}

module.exports = { registerModeration, viewerFromRequest, postsVisibleTo, blockBetween };
