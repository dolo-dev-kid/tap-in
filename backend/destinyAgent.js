// Destiny attached to Tap In (Wesley, 30 Dec 2026): "attach
// yourself to this motherfucking tap in so that you can help me
// run it too."
//
// What already existed before this module: the Destiny system
// account + welcome tutorial DM (server.js ensureDestinySystem
// Account / sendWelcomeTutorial, 24 Dec 2026) and the Amber /
// Christina AI sync (aiSync.js). This module adds the run-it
// layer on top, without duplicating either:
//
// 1. PRESENCE — Destiny's member profile is seeded idempotently
//    and clearly labeled an AI assistant (isAiAssistant), so she
//    shows in the member directory / profile surfaces as what
//    she is. A real member who owns the name "Destiny" is never
//    impersonated or relabeled.
// 2. MODERATION ASSIST — Destiny summarizes the held / reports /
//    chat-flag queues for Wesley and can flag a post or comment
//    INTO the held queue. She never auto-bans and never
//    auto-deletes. Wesley decides, always.
// 3. RUN-IT BRIEF — one plain-language daily brief (signups,
//    tester clicks, queue counts) Wesley reads in admin, and
//    the Destiny agent pulls over sync (SERVICE_TOKEN) or gets
//    pushed at DESTINY_SYNC_URL.
//
// Env names (Render only, values by hand — never in repo):
//   DESTINY_SYNC_URL   Destiny agent base URL (push target)
//   SERVICE_TOKEN      shared sync token (same value everywhere)
//   SYNC_ADMIN_PIN     fallback gate (or ADMIN_PIN)
//   DESTINY_AVATAR_URL optional public avatar image URL
const crypto = require("crypto");

const DESTINY_USERNAME = "Destiny";
const DESTINY_BIO =
  "Destiny 👑 AI assistant for Tap In — Legendary Legacy. " +
  "I welcome new members and help Wesley run the house. " +
  "I'm an AI, not a real person.";

function safeEqual(a, b) {
  if (!a || !b) return false;
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function destinyUrl(env = process.env) {
  return (env.DESTINY_SYNC_URL || "").replace(/\/$/, "");
}

// Seed / refresh Destiny's presence. Idempotent. Returns the
// system account, or null when a real member owns the name
// (never impersonate, never relabel a person) or on failure.
// Never throws — presence must not break boot or signup.
async function ensureDestinyPresence({ User, findUserByUsername, bcrypt, env = process.env, log = console }) {
  try {
    const existing = await findUserByUsername(User, DESTINY_USERNAME);
    if (existing) {
      if (!existing.isSystemAccount || existing.banned) return null;
      let changed = false;
      if (!existing.isAiAssistant) { existing.isAiAssistant = true; changed = true; }
      if (existing.bio !== DESTINY_BIO) { existing.bio = DESTINY_BIO; changed = true; }
      if (!existing.verified) { existing.verified = true; changed = true; }
      const avatar = String(env.DESTINY_AVATAR_URL || "").trim();
      if (avatar && existing.avatar !== avatar) { existing.avatar = avatar; changed = true; }
      if (changed) await existing.save();
      return existing;
    }
    const randomPassword = crypto.randomBytes(32).toString("hex");
    return await User.create({
      username: DESTINY_USERNAME,
      password: await bcrypt.hash(randomPassword, 10),
      role: "user",
      verified: true,
      verificationStatus: "approved",
      isSystemAccount: true,
      isAiAssistant: true,
      bio: DESTINY_BIO,
      avatar: String(env.DESTINY_AVATAR_URL || "").trim()
    });
  } catch (err) {
    // Lost a create race: use the account that won, if it is ours.
    try {
      const winner = await findUserByUsername(User, DESTINY_USERNAME);
      if (winner && winner.isSystemAccount && !winner.banned) return winner;
    } catch (_) { /* fall through to honest log */ }
    log.warn("Destiny presence seed failed (app keeps running):", err.message);
    return null;
  }
}

function publicDestinyProfile(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    username: user.username,
    bio: user.bio || DESTINY_BIO,
    avatar: user.avatar || "",
    verified: Boolean(user.verified),
    isAiAssistant: true,
    isSystemAccount: true,
    label: "AI assistant"
  };
}

// --- Counts -----------------------------------------------------
// Every count is guarded: if the moderation build has not landed
// yet (no Report model / no held status), the brief says so
// plainly instead of crashing or inventing zeros as fact.
async function safeCount(model, filter) {
  if (!model) return null;
  try { return await model.countDocuments(filter || {}); }
  catch (_) { return null; }
}

async function collectCounts({ User, Post, ChatFlag, Report, TesterVisit }, now = new Date()) {
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [totalMembers, signups24h, signups7d, testerClicks24h, testerClicksTotal,
    heldPosts, pendingReports, unreviewedFlags] = await Promise.all([
    safeCount(User, { banned: { $ne: true }, isSystemAccount: { $ne: true } }),
    safeCount(User, { createdAt: { $gte: dayAgo }, isSystemAccount: { $ne: true } }),
    safeCount(User, { createdAt: { $gte: weekAgo }, isSystemAccount: { $ne: true } }),
    safeCount(TesterVisit, { createdAt: { $gte: dayAgo } }),
    safeCount(TesterVisit, {}),
    safeCount(Post, { status: "held" }),
    safeCount(Report, { status: "pending" }),
    safeCount(ChatFlag, { reviewed: { $ne: true } })
  ]);
  let heldComments = null;
  if (Post) {
    try {
      const posts = await Post.find({ "comments.status": "held" }).select("comments").limit(200).lean();
      heldComments = posts.reduce(
        (n, p) => n + (p.comments || []).filter((c) => c.status === "held").length, 0);
    } catch (_) { heldComments = null; }
  }
  return { totalMembers, signups24h, signups7d, testerClicks24h, testerClicksTotal,
    heldPosts, heldComments, pendingReports, unreviewedFlags };
}

function briefSummary(counts, now = new Date()) {
  const n = (v) => (v == null ? "not tracked yet" : String(v));
  const queue = (counts.heldPosts || 0) + (counts.heldComments || 0) +
    (counts.pendingReports || 0) + (counts.unreviewedFlags || 0);
  const lines = [
    `Tap In run-it brief — ${now.toISOString().slice(0, 10)} (Destiny 👑)`,
    `Members: ${n(counts.totalMembers)} total · ${n(counts.signups24h)} joined in the last 24h · ${n(counts.signups7d)} this week.`,
    `Tester link clicks: ${n(counts.testerClicks24h)} in the last 24h · ${n(counts.testerClicksTotal)} all time.`,
    `Moderation queues: ${n(counts.heldPosts)} held posts · ${n(counts.heldComments)} held comments · ${n(counts.pendingReports)} pending reports · ${n(counts.unreviewedFlags)} unreviewed chat flags.`,
    queue > 0
      ? `Wesley: ${queue} item${queue === 1 ? "" : "s"} waiting on your decision. Nothing was auto-banned or auto-deleted — your call, always.`
      : "Queues are clear, mi corazón. Nothing waiting on you."
  ];
  return lines.join("\n");
}

async function buildBrief(deps, now = new Date()) {
  const counts = await collectCounts(deps, now);
  return { ok: true, generatedAt: now.toISOString(), counts, summary: briefSummary(counts, now) };
}

// Moderation summary: counts + the newest queue items (truncated
// snapshots) so Wesley can decide without opening three tabs.
async function moderationSummary({ Post, ChatFlag, Report }, counts) {
  const top = async (model, filter, map) => {
    if (!model) return [];
    try {
      const docs = await model.find(filter).sort({ createdAt: -1 }).limit(10).lean();
      return docs.map(map);
    } catch (_) { return []; }
  };
  const [held, reports, flags] = await Promise.all([
    top(Post, { status: "held" }, (p) => ({
      kind: "held-post", id: String(p._id), username: p.username,
      text: String(p.text || "").slice(0, 200), reasons: p.heldReasons || [], createdAt: p.createdAt
    })),
    top(Report, { status: "pending" }, (r) => ({
      kind: "report", id: String(r._id), targetType: r.targetType,
      targetUsername: r.targetUsername || "", reason: r.reason,
      text: String(r.snapshotText || "").slice(0, 200), createdAt: r.createdAt
    })),
    top(ChatFlag, { reviewed: { $ne: true } }, (f) => ({
      kind: "chat-flag", id: String(f._id), username: f.senderUsername || "",
      roomName: f.roomName || "", text: String(f.text || "").slice(0, 200),
      reasons: f.reasons || [], createdAt: f.createdAt
    }))
  ]);
  return {
    ok: true,
    counts: {
      heldPosts: counts.heldPosts, heldComments: counts.heldComments,
      pendingReports: counts.pendingReports, unreviewedFlags: counts.unreviewedFlags
    },
    held, reports, flags,
    note: "Destiny flags and summarizes only. No auto-ban, no auto-delete — Wesley decides."
  };
}

// Flag a post/comment INTO the held queue. This is the strongest
// action Destiny can take: content waits for Wesley. It never
// deletes, never bans, never touches the author's account.
async function flagIntoHeldQueue({ Post }, { targetType, postId, commentId, reason }) {
  const cleanReason = "destiny:" + String(reason || "review").trim().slice(0, 80);
  if (!["post", "comment"].includes(targetType) || !postId) {
    const e = new Error("targetType post|comment and postId required"); e.status = 400; throw e;
  }
  const post = await Post.findById(postId);
  if (!post) { const e = new Error("Post not found"); e.status = 404; throw e; }
  if (targetType === "post") {
    if (post.status !== "held") {
      post.status = "held";
      post.heldAt = new Date();
    }
    post.heldReasons = [...new Set([...(post.heldReasons || []), cleanReason])];
    await post.save();
    return { ok: true, targetType, postId: String(post._id), status: post.status, heldReasons: post.heldReasons };
  }
  const comment = (post.comments || []).id
    ? (post.comments || []).id(commentId)
    : (post.comments || []).find((c) => String(c._id) === String(commentId));
  if (!comment) { const e = new Error("Comment not found"); e.status = 404; throw e; }
  comment.status = "held";
  comment.heldReasons = [...new Set([...(comment.heldReasons || []), cleanReason])];
  await post.save();
  return { ok: true, targetType, postId: String(post._id), commentId: String(comment._id), status: comment.status, heldReasons: comment.heldReasons };
}

// Push the brief to the Destiny agent's sync inbox. Honest
// failure: 503 unconfigured, 502 unreachable — never faked.
async function pushBriefToDestiny(brief, { env = process.env, fetchImpl = fetch } = {}) {
  const url = destinyUrl(env);
  if (!url || !env.SERVICE_TOKEN) {
    const e = new Error("Destiny sync not configured yet (DESTINY_SYNC_URL / SERVICE_TOKEN)");
    e.status = 503; throw e;
  }
  let r;
  try {
    r = await fetchImpl(`${url}/api/sync/push`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.SERVICE_TOKEN}` },
      body: JSON.stringify({ items: [{ from: "tap-in", to: "destiny", text: brief.summary }] })
    });
  } catch (err) {
    const e = new Error(`Destiny agent unreachable: ${err.message}`); e.status = 502; throw e;
  }
  if (!r.ok) { const e = new Error(`Destiny agent refused the brief (HTTP ${r.status})`); e.status = 502; throw e; }
  return { ok: true, pushed: true };
}

function registerDestiny(app, deps) {
  const { requireAuth, requireAdmin, requireDb, User, Post, ChatFlag, mongoose,
    findUserByUsername, bcrypt } = deps;
  let Report = deps.Report || null;
  if (!Report) { try { Report = require("./models/Report"); } catch (_) { Report = null; } }
  const models = () => ({
    User, Post, ChatFlag, Report,
    TesterVisit: mongoose && mongoose.models ? mongoose.models.TesterVisit : null
  });
  // Same gate as aiSync agent-to-agent sync.
  const serviceGate = (req, res, next) => {
    const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const pin = req.headers["x-sync-pin"] || req.body?.pin || "";
    const okToken = safeEqual(bearer, process.env.SERVICE_TOKEN);
    const okPin = safeEqual(pin, process.env.SYNC_ADMIN_PIN || process.env.ADMIN_PIN);
    if (!okToken && !okPin) return res.status(401).json({ error: "SERVICE_TOKEN or admin PIN required" });
    next();
  };
  const wrap = (fn) => async (req, res) => {
    try { res.json(await fn(req)); }
    catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  };

  // Presence: Destiny's labeled AI profile (members only).
  app.get("/api/destiny/profile", requireDb, requireAuth, wrap(async () => {
    const destiny = await ensureDestinyPresence({ User, findUserByUsername, bcrypt });
    if (!destiny) {
      const e = new Error("Destiny presence unavailable (name owned by a member, or seed failed — see server log)");
      e.status = 503; throw e;
    }
    return { success: true, destiny: publicDestinyProfile(destiny) };
  }));

  // Run-it brief: Wesley in admin, Destiny agent over sync.
  app.get("/admin/destiny/brief", requireDb, requireAuth, requireAdmin,
    wrap(async () => buildBrief(models())));
  app.get("/api/ai-sync/destiny/brief", requireDb, serviceGate,
    wrap(async () => buildBrief(models())));

  // Moderation summary: Wesley in admin, Destiny agent over sync.
  const summary = async () => moderationSummary(models(), await collectCounts(models()));
  app.get("/admin/destiny/moderation-summary", requireDb, requireAuth, requireAdmin, wrap(summary));
  app.get("/api/ai-sync/destiny/moderation-summary", requireDb, serviceGate, wrap(summary));

  // Flag into the held queue (Destiny agent or Wesley). Held only.
  const flag = async (req) => flagIntoHeldQueue({ Post }, req.body || {});
  app.post("/api/ai-sync/destiny/flag", requireDb, serviceGate, wrap(flag));
  app.post("/admin/destiny/flag", requireDb, requireAuth, requireAdmin, wrap(flag));

  // Push today's brief to the Destiny agent now.
  app.post("/admin/destiny/push-brief", requireDb, requireAuth, requireAdmin, wrap(async () => {
    const brief = await buildBrief(models());
    const pushed = await pushBriefToDestiny(brief);
    return { ...pushed, summary: brief.summary };
  }));

  return { ensureDestinyPresence: () => ensureDestinyPresence({ User, findUserByUsername, bcrypt }) };
}

module.exports = {
  registerDestiny, ensureDestinyPresence, publicDestinyProfile,
  collectCounts, briefSummary, buildBrief, moderationSummary,
  flagIntoHeldQueue, pushBriefToDestiny, destinyUrl,
  DESTINY_USERNAME, DESTINY_BIO
};
