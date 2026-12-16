/**
 * RedditDS Backend - JWT Authentication Middleware
 * Phase 6.3 Hardened: Pins HS256 algorithm and verifies active MySQL user existence.
 */

const jwt = require("jsonwebtoken");
const appConfig = require("../config/appConfig");
const UserModel = require("../models/userModel");

/**
 * Sign a JWT access token containing verified user identity.
 * Never embeds sensitive fields like password hashes.
 *
 * @param {{ id: string|number, username: string }} user
 * @returns {string} Signed JWT token
 */
function signAuthToken(user) {
  return jwt.sign(
    {
      id: String(user.id),
      username: user.username
    },
    appConfig.jwtSecret,
    {
      algorithm: "HS256",
      expiresIn: appConfig.jwtExpiresIn
    }
  );
}

/**
 * Extract Bearer token from Authorization header.
 * @param {import("express").Request} req
 * @returns {string|null}
 */
function extractBearerToken(req) {
  const authHeader = req.headers && req.headers.authorization;
  if (typeof authHeader !== "string") return null;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return null;
  }
  return parts[1] || null;
}

/**
 * Strict JWT authentication middleware for protected routes.
 * Rejects missing, invalid, expired, or orphaned user tokens with 401.
 */
async function authenticateToken(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Missing Bearer token."
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, appConfig.jwtSecret, { algorithms: ["HS256"] });
  } catch (err) {
    const isExpired = err && err.name === "TokenExpiredError";
    return res.status(401).json({
      success: false,
      code: isExpired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
      message: isExpired
        ? "Your session has expired. Please log in again."
        : "Invalid authentication token. Please log in again."
    });
  }

  const numericId = decoded && decoded.id ? parseInt(decoded.id, 10) : NaN;
  if (!decoded || !Number.isInteger(numericId) || numericId <= 0 || !decoded.username) {
    return res.status(401).json({
      success: false,
      code: "INVALID_TOKEN",
      message: "Invalid authentication token payload."
    });
  }

  try {
    const activeUser = await UserModel.findById(numericId);
    if (!activeUser) {
      return res.status(401).json({
        success: false,
        code: "INVALID_TOKEN",
        message: "User account associated with this token no longer exists."
      });
    }

    req.user = {
      id: String(activeUser.id),
      numericId: Number(activeUser.id),
      username: activeUser.username
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Optional JWT middleware for public endpoints (e.g. GET /api/posts).
 */
function optionalAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, appConfig.jwtSecret, { algorithms: ["HS256"] });
    const numericId = decoded && decoded.id ? parseInt(decoded.id, 10) : NaN;
    if (decoded && Number.isInteger(numericId) && numericId > 0 && decoded.username) {
      req.user = {
        id: String(numericId),
        numericId,
        username: decoded.username
      };
    } else {
      req.user = null;
    }
  } catch (_) {
    req.user = null;
  }
  return next();
}

module.exports = {
  signAuthToken,
  authenticateToken,
  optionalAuth
};
