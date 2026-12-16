/**
 * RedditDS Backend - MySQL User Model
 * All SQL statements use parameterized mysql2 queries (zero raw interpolation).
 */

const { pool } = require("../config/db");

/**
 * Format a MySQL users row into a safe API DTO without password hash.
 */
function formatUserRow(row, options = {}) {
  if (!row) return null;
  const dto = {
    id: String(row.id),
    username: row.username,
    displayName: row.username.startsWith("u/") ? row.username.slice(2) : row.username,
    role: "RedditDS Member",
    avatar: "🧑‍💻",
    karma: Number(row.karma !== undefined && row.karma !== null ? row.karma : 0),
    bio: "RedditDS MySQL Member",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
  };
  if (options.includeEmail && row.email) {
    dto.email = row.email;
  }
  return dto;
}

const UserModel = {
  formatUserRow,

  async findById(id, options = {}) {
    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.email, u.created_at,
              COALESCE((SELECT SUM(CAST(p.upvotes AS SIGNED) - CAST(p.downvotes AS SIGNED)) FROM posts p WHERE p.user_id = u.id), 0) AS karma
       FROM users u
       WHERE u.id = ?
       LIMIT 1`,
      [id]
    );
    return rows.length > 0 ? formatUserRow(rows[0], options) : null;
  },

  async findByUsernameOrEmail(identifier) {
    const clean = String(identifier || "").trim();
    const altWithPrefix = !clean.toLowerCase().startsWith("u/") ? `u/${clean}` : clean.slice(2);

    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.email, u.password, u.created_at,
              COALESCE((SELECT SUM(CAST(p.upvotes AS SIGNED) - CAST(p.downvotes AS SIGNED)) FROM posts p WHERE p.user_id = u.id), 0) AS karma
       FROM users u
       WHERE LOWER(u.username) = LOWER(?)
          OR LOWER(u.username) = LOWER(?)
          OR LOWER(u.email) = LOWER(?)
       LIMIT 1`,
      [clean, altWithPrefix, clean]
    );
    return rows.length > 0 ? rows[0] : null;
  },

  async existsByUsernameOrEmail(username, email) {
    const cleanUser = String(username || "").trim();
    const cleanEmail = String(email || "").trim();
    const [rows] = await pool.query(
      `SELECT id, username, email
       FROM users
       WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)
       LIMIT 1`,
      [cleanUser, cleanEmail]
    );
    return rows.length > 0 ? rows[0] : null;
  },

  async create({ username, email, passwordHash }) {
    const [result] = await pool.query(
      `INSERT INTO users (username, email, password) VALUES (?, ?, ?)`,
      [username, email, passwordHash]
    );
    return this.findById(result.insertId, { includeEmail: true });
  },

  async listAllSafe() {
    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.created_at,
              COALESCE((SELECT SUM(CAST(p.upvotes AS SIGNED) - CAST(p.downvotes AS SIGNED)) FROM posts p WHERE p.user_id = u.id), 0) AS karma
       FROM users u
       ORDER BY u.id ASC`
    );
    return rows.map(r => formatUserRow(r));
  }
};

module.exports = UserModel;
