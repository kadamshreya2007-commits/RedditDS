/**
 * RedditDS Backend - MySQL Post Model
 * Handles parameterized CRUD queries joining author details, vote totals, and comment counts.
 */

const { pool } = require("../config/db");

const COMMUNITY_PRESETS = {
  "r/technology": { id: "comm_1", icon: "⚡", color: "#0079d3" },
  "r/programming": { id: "comm_2", icon: "💻", color: "#ff4500" },
  "r/datastructures": { id: "comm_3", icon: "🌳", color: "#46d160" },
  "r/algorithms": { id: "comm_4", icon: "⚙️", color: "#ffb000" },
  "r/webdev": { id: "comm_5", icon: "🌐", color: "#00a8ff" },
  "r/coding": { id: "comm_6", icon: "🧩", color: "#a445ff" }
};

function formatTimeAgo(dateInput) {
  const ts = dateInput ? new Date(dateInput).getTime() : Date.now();
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? "" : "s"} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

function formatPostRow(row) {
  if (!row) return null;
  const communityName = row.community || "r/general";
  const preset = COMMUNITY_PRESETS[communityName.toLowerCase()] || {
    id: "comm_custom",
    icon: "💬",
    color: "#ff4500"
  };

  const upvotes = Number(row.upvotes || 0);
  const downvotes = Number(row.downvotes || 0);
  const userVote = row.user_vote === "upvote" ? 1 : (row.user_vote === "downvote" ? -1 : 0);

  return {
    id: String(row.id),
    communityId: preset.id,
    communityName,
    communityIcon: preset.icon,
    communityColor: preset.color,
    author: row.author_username || "u/unknown",
    authorId: String(row.user_id),
    timeAgo: formatTimeAgo(row.created_at),
    timestamp: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : undefined,
    title: row.title,
    content: row.content,
    upvotes,
    downvotes,
    votes: upvotes - downvotes,
    userVote,
    commentsCount: Number(row.comments_count || 0),
    tag: "Discussion",
    imageUrl: ""
  };
}

const PostModel = {
  formatPostRow,
  formatTimeAgo,

  async findAll({ viewerUserId = null, community = null, search = null } = {}) {
    const params = [viewerUserId ? Number(viewerUserId) : 0];
    const whereClauses = [];

    if (community) {
      const cleanComm = community.trim().toLowerCase();
      const withPrefix = cleanComm.startsWith("r/") ? cleanComm : `r/${cleanComm}`;
      whereClauses.push("(LOWER(p.community) = ? OR LOWER(p.community) = ?)");
      params.push(cleanComm, withPrefix);
    }

    if (search) {
      const likeTerm = `%${search.trim().toLowerCase()}%`;
      whereClauses.push(
        "(LOWER(p.title) LIKE ? OR LOWER(p.content) LIKE ? OR LOWER(p.community) LIKE ? OR LOWER(u.username) LIKE ?)"
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const [rows] = await pool.query(
      `SELECT p.id, p.user_id, p.title, p.content, p.community, p.upvotes, p.downvotes,
              p.created_at, p.updated_at,
              u.username AS author_username,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments_count,
              (SELECT v.vote_type FROM votes v WHERE v.post_id = p.id AND v.user_id = ? LIMIT 1) AS user_vote
       FROM posts p
       INNER JOIN users u ON p.user_id = u.id
       ${whereSQL}
       ORDER BY p.created_at DESC, p.id DESC`,
      params
    );

    return rows.map(formatPostRow);
  },

  async findById(id, viewerUserId = null) {
    const [rows] = await pool.query(
      `SELECT p.id, p.user_id, p.title, p.content, p.community, p.upvotes, p.downvotes,
              p.created_at, p.updated_at,
              u.username AS author_username,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments_count,
              (SELECT v.vote_type FROM votes v WHERE v.post_id = p.id AND v.user_id = ? LIMIT 1) AS user_vote
       FROM posts p
       INNER JOIN users u ON p.user_id = u.id
       WHERE p.id = ?
       LIMIT 1`,
      [viewerUserId ? Number(viewerUserId) : 0, Number(id)]
    );
    return rows.length > 0 ? formatPostRow(rows[0]) : null;
  },

  async findByUserId(userId, viewerUserId = null) {
    const [rows] = await pool.query(
      `SELECT p.id, p.user_id, p.title, p.content, p.community, p.upvotes, p.downvotes,
              p.created_at, p.updated_at,
              u.username AS author_username,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments_count,
              (SELECT v.vote_type FROM votes v WHERE v.post_id = p.id AND v.user_id = ? LIMIT 1) AS user_vote
       FROM posts p
       INNER JOIN users u ON p.user_id = u.id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC, p.id DESC`,
      [viewerUserId ? Number(viewerUserId) : 0, Number(userId)]
    );
    return rows.map(formatPostRow);
  },

  async create({ userId, title, content, community }) {
    const [result] = await pool.query(
      `INSERT INTO posts (user_id, title, content, community, upvotes, downvotes)
       VALUES (?, ?, ?, ?, 0, 0)`,
      [Number(userId), title, content, community]
    );
    return this.findById(result.insertId, Number(userId));
  },

  async update(id, { title, content, community }) {
    const sets = [];
    const params = [];

    if (title !== undefined) {
      sets.push("title = ?");
      params.push(title);
    }
    if (content !== undefined) {
      sets.push("content = ?");
      params.push(content);
    }
    if (community !== undefined) {
      sets.push("community = ?");
      params.push(community);
    }

    if (sets.length === 0) {
      return this.findById(id);
    }

    params.push(Number(id));
    await pool.query(
      `UPDATE posts SET ${sets.join(", ")} WHERE id = ?`,
      params
    );
    return this.findById(id);
  },

  async remove(id) {
    const [result] = await pool.query(
      `DELETE FROM posts WHERE id = ?`,
      [Number(id)]
    );
    return result.affectedRows > 0;
  }
};

module.exports = PostModel;
