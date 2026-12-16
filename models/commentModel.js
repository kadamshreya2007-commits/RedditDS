/**
 * RedditDS Backend - MySQL Comment Model
 * Uses parameterized queries against `comments` and builds hierarchical trees via CommentTree.
 */

const { pool } = require("../config/db");
const { formatTimeAgo } = require("./postModel");

function formatCommentRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    postId: String(row.post_id),
    parentId: row.parent_comment_id !== null && row.parent_comment_id !== undefined
      ? String(row.parent_comment_id)
      : null,
    author: row.author_username || "u/unknown",
    authorId: String(row.user_id),
    avatar: "🧑‍💻",
    content: row.content,
    timestamp: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    timeAgo: formatTimeAgo(row.created_at),
    votes: 1
  };
}

const CommentModel = {
  formatCommentRow,

  async findRowsByPostId(postId) {
    const [rows] = await pool.query(
      `SELECT c.id, c.post_id, c.user_id, c.parent_comment_id, c.content, c.created_at,
              u.username AS author_username
       FROM comments c
       INNER JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [Number(postId)]
    );
    return rows.map(formatCommentRow);
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT c.id, c.post_id, c.user_id, c.parent_comment_id, c.content, c.created_at,
              u.username AS author_username
       FROM comments c
       INNER JOIN users u ON c.user_id = u.id
       WHERE c.id = ?
       LIMIT 1`,
      [Number(id)]
    );
    return rows.length > 0 ? formatCommentRow(rows[0]) : null;
  },

  async create({ postId, userId, parentCommentId = null, content }) {
    const [result] = await pool.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content)
       VALUES (?, ?, ?, ?)`,
      [Number(postId), Number(userId), parentCommentId ? Number(parentCommentId) : null, content]
    );
    return this.findById(result.insertId);
  }
};

module.exports = CommentModel;
