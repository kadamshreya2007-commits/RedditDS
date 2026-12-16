/**
 * RedditDS Backend - Health Check Controller
 * Handles incoming requests to verify the Express server is alive and responding.
 */

const appConfig = require("../config/appConfig");
const { testConnection } = require("../config/db");

/**
 * GET /api/health
 * Returns server status, port, uptime, timestamp, and live MySQL connection check.
 */
async function getHealthStatus(req, res) {
  let dbStatus = { connected: false, database: "redditds" };
  try {
    dbStatus = await testConnection();
  } catch (err) {
    dbStatus = {
      connected: false,
      database: "redditds",
      error: err && (err.code || err.message) ? (err.code || err.message) : "Connection failed"
    };
  }

  res.status(200).json({
    success: true,
    status: "ok",
    message: "RedditDS backend server is running",
    port: appConfig.port,
    environment: appConfig.nodeEnv,
    database: dbStatus,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
}

module.exports = {
  getHealthStatus
};
