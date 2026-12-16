/**
 * RedditDS Backend - Application Configuration
 * Loads environment variables from .env (if present) and provides safe defaults.
 */

const path = require("path");
const dotenv = require("dotenv");

// Load .env from backend directory if it exists
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const nodeEnv = process.env.NODE_ENV || "development";
const rawJwtSecret = process.env.JWT_SECRET;

if (nodeEnv === "production" && !rawJwtSecret) {
  throw new Error("FATAL: JWT_SECRET environment variable must be set in production.");
}

const appConfig = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  corsOrigin: process.env.CORS_ORIGIN || "*",
  jwtSecret: rawJwtSecret || "redditds_dev_secret_env_missing",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d"
};

module.exports = appConfig;
