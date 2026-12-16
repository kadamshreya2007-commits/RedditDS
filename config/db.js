/**
 * RedditDS Backend - MySQL Connection Pool Configuration
 * Phase 6.1: Uses mysql2/promise with environment variables from .env.
 */

const path = require("path");
const dotenv = require("dotenv");
const mysql = require("mysql2/promise");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "",
  database: process.env.DB_NAME || "redditds",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  charset: "utf8mb4"
};

// Create reusable MySQL connection pool
const pool = mysql.createPool(dbConfig);

/**
 * Verify MySQL pool connectivity with a lightweight SELECT 1 query.
 * Does not expose sensitive credentials.
 *
 * @returns {Promise<{ connected: boolean, host: string, port: number, database: string }>}
 */
async function testConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.query("SELECT 1 AS ok");
    return {
      connected: true,
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database
    };
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

module.exports = {
  pool,
  testConnection,
  dbMetadata: {
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    connectionLimit: dbConfig.connectionLimit
  }
};
