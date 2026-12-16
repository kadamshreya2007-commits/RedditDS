/**
 * RedditDS Backend - MySQL Notification Model
 * Handles user-scoped notifications in MySQL with parameterized queries.
 */

const { pool } = require("../config/db");
const { formatTimeAgo } = require("./postModel");

function inferNotificationMeta(message = "") {
  const lower = String(message).toLowerCase();
  if (lower.includes("upvoted")) {
    return { type: "upvote", icon: "⬆️" };
  }
  if (lower.includes("replied")) {
    return { type: "reply", icon: "↪️" };
  }
  if (lower.includes("commented")) {
    return { type: "comment", icon: "💬" };
  }
  return { type: "info", icon: "🔔" };
}

function formatNotificationRow(row) {
  if (!row) return null;
  const meta = inferNotificationMeta(row.message);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    type: meta.type,
    icon: meta.icon,
    message: row.message,
    read: Boolean(row.is_read),
    isRead: Boolean(row.is_read),
    timestamp: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    timeAgo: formatTimeAgo(row.created_at)
  };
}

const NotificationModel = {
  formatNotificationRow,

  async findByUserId(userId, { unreadOnly = false } = {}) {
    const whereClause = unreadOnly ? "WHERE user_id = ? AND is_read = 0" : "WHERE user_id = ?";
    const [rows] = await pool.query(
      `SELECT id, user_id, message, is_read, created_at
       FROM notifications
       ${whereClause}
       ORDER BY created_at ASC, id ASC`,
      [Number(userId)]
    );
    return rows.map(formatNotificationRow);
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT id, user_id, message, is_read, created_at
       FROM notifications
       WHERE id = ?
       LIMIT 1`,
      [Number(id)]
    );
    return rows.length > 0 ? formatNotificationRow(rows[0]) : null;
  },

  async create({ userId, message }) {
    const [result] = await pool.query(
      `INSERT INTO notifications (user_id, message, is_read)
       VALUES (?, ?, 0)`,
      [Number(userId), message]
    );
    return this.findById(result.insertId);
  },

  async markReadForUser(notificationId, userId) {
    const [result] = await pool.query(
      `UPDATE notifications
       SET is_read = 1
       WHERE id = ? AND user_id = ?`,
      [Number(notificationId), Number(userId)]
    );
    if (result.affectedRows === 0) {
      return null;
    }
    return this.findById(notificationId);
  },

  async markAllReadForUser(userId) {
    const [result] = await pool.query(
      `UPDATE notifications
       SET is_read = 1
       WHERE user_id = ? AND is_read = 0`,
      [Number(userId)]
    );
    return result.affectedRows;
  }
};

module.exports = NotificationModel;
