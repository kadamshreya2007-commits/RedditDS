/**
 * RedditDS Backend - Idempotent MySQL Starter Seeder (Phase 6.2)
 * Populates initial demo users, posts, nested comments, and notifications
 * ONLY when `users` table is empty. All passwords are hashed with bcryptjs.
 */

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { pool, dbMetadata } = require("../config/db");
const { hashPassword } = require("../utils/password");

/**
 * Ensure the `redditds` database and all 5 tables exist on the active MySQL server
 * by executing backend/database.sql (idempotent CREATE IF NOT EXISTS statements).
 */
async function ensureDatabaseAndTables() {
  const sqlPath = path.join(__dirname, "..", "database.sql");
  const sqlScript = fs.readFileSync(sqlPath, "utf8");
  const adminConn = await mysql.createConnection({
    host: dbMetadata.host,
    port: dbMetadata.port,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "",
    multipleStatements: true
  });
  try {
    await adminConn.query(sqlScript);
  } finally {
    await adminConn.end();
  }
}

async function seedDatabaseIfEmpty() {
  const connection = await pool.getConnection();
  try {
    const [countRows] = await connection.query("SELECT COUNT(*) AS cnt FROM users");
    if (countRows[0].cnt > 0) {
      return { seeded: false, reason: "Database already contains users." };
    }

    await connection.beginTransaction();

    // 1. Seed users with hashed passwords
    const demoUsers = [
      {
        username: "u/student_dev",
        email: "student_dev@redditds.edu",
        passwordHash: await hashPassword("demo123")
      },
      {
        username: "u/algodev_99",
        email: "algodev_99@redditds.edu",
        passwordHash: await hashPassword("password123")
      },
      {
        username: "u/prof_turing",
        email: "prof_turing@redditds.edu",
        passwordHash: await hashPassword("faculty123")
      }
    ];

    const userIds = [];
    for (let i = 0; i < demoUsers.length; i++) {
      const u = demoUsers[i];
      const [res] = await connection.query(
        `INSERT INTO users (username, email, password) VALUES (?, ?, ?)`,
        [u.username, u.email, u.passwordHash]
      );
      userIds.push(res.insertId);
    }

    const [studentId, algoId, profId] = userIds;

    // 2. Seed sample posts
    const [post1Res] = await connection.query(
      `INSERT INTO posts (user_id, title, content, community, upvotes, downvotes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        algoId,
        "Why choosing the right Data Structure matters significantly more than micro-optimizing code",
        "By introducing a custom Hash Table and prefix Trie, query latency dropped from 420ms to 1.8ms.",
        "r/programming",
        1420,
        0
      ]
    );

    const [post2Res] = await connection.query(
      `INSERT INTO posts (user_id, title, content, community, upvotes, downvotes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        profId,
        "Quantum silicon qubit coherence achieves new milestone with 99.9% 2-qubit gate fidelity",
        "Researchers have demonstrated silicon spin qubits operating at fault-tolerant thresholds.",
        "r/technology",
        3890,
        0
      ]
    );

    const [post3Res] = await connection.query(
      `INSERT INTO posts (user_id, title, content, community, upvotes, downvotes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        studentId,
        "How our team built RedditDS for our Data Structures semester capstone project",
        "Trending feeds powered by Max Heap, autocomplete by Trie, and nested comments by N-ary Tree.",
        "r/coding",
        2150,
        0
      ]
    );

    // 3. Seed nested comments
    const [c1] = await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, NULL, ?)`,
      [post1Res.insertId, studentId, "Completely agree on Trie vs brute force scanning!"]
    );
    await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, ?, ?)`,
      [post1Res.insertId, algoId, c1.insertId, "Thanks! Separate chaining kept our Hash Table buckets compact too."]
    );
    await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, NULL, ?)`,
      [post1Res.insertId, profId, "Great empirical demonstration of O(1) and O(L) complexities."]
    );

    await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, NULL, ?)`,
      [post2Res.insertId, studentId, "99.9% gate fidelity is huge for quantum error correction!"]
    );

    const [c3] = await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, NULL, ?)`,
      [post3Res.insertId, profId, "Fantastic capstone architecture!"]
    );
    await connection.query(
      `INSERT INTO comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, ?, ?)`,
      [post3Res.insertId, studentId, c3.insertId, "Thank you Professor!"]
    );

    // 4. Seed initial notifications for demo user
    const demoNotifications = [
      [studentId, 'u/prof_turing commented on your post: "How our team built RedditDS..."'],
      [studentId, 'u/algodev_99 replied to your comment on "Why choosing the right Data Structure matters..."'],
      [studentId, 'u/algodev_99 upvoted your post: "How our team built RedditDS..."']
    ];
    for (let i = 0; i < demoNotifications.length; i++) {
      await connection.query(
        `INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, 0)`,
        demoNotifications[i]
      );
    }

    await connection.commit();
    return { seeded: true, usersCount: demoUsers.length };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  ensureDatabaseAndTables,
  seedDatabaseIfEmpty
};
