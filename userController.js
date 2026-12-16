/**
 * RedditDS Backend - User Controller (MySQL + bcryptjs + JWT)
 * Phase 6.2: Registers users with hashed passwords, authenticates via bcryptjs,
 * issues JWT tokens, and fetches public user profiles without password hashes.
 */

const UserModel = require("../models/userModel");
const PostModel = require("../models/postModel");
const NotificationModel = require("../models/notificationModel");
const dataStore = require("../models/dataStore");
const { hashPassword, comparePassword } = require("../utils/password");
const { signAuthToken } = require("../middleware/authMiddleware");
const {
  isPlainObject,
  parseNonEmptyString,
  parsePositiveIntId,
  isValidEmail
} = require("../utils/validation");

/**
 * POST /api/users/register
 * Body: { username, email, password }
 */
async function registerUser(req, res, next) {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid JSON object."
      });
    }

    const username = parseNonEmptyString(req.body.username);
    if (!username || username.length < 3 || username.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Username is required and must be between 3 and 50 characters."
      });
    }

    if (!/^[a-zA-Z0-9_./-]+$/.test(username)) {
      return res.status(400).json({
        success: false,
        message: "Username contains disallowed characters. Use letters, numbers, '_', '-', '.', or '/'."
      });
    }

    const email = parseNonEmptyString(req.body.email);
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "A valid email address is required."
      });
    }

    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (password.trim().length < 4 || password.length > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 4 and 72 characters."
      });
    }

    const existing = await UserModel.existsByUsernameOrEmail(username, email);
    if (existing) {
      const conflictField =
        existing.username.toLowerCase() === username.toLowerCase() ? "Username" : "Email";
      return res.status(409).json({
        success: false,
        message: `${conflictField} is already registered.`
      });
    }

    const passwordHash = await hashPassword(password);
    const createdUser = await UserModel.create({
      username,
      email: email.toLowerCase(),
      passwordHash
    });

    // Save welcome notification in MySQL for the newly registered user
    await NotificationModel.create({
      userId: Number(createdUser.id),
      message: `Welcome to RedditDS, ${createdUser.username}! Your account is stored in MySQL.`
    });

    dataStore.upsertUser(createdUser);
    const token = signAuthToken(createdUser);

    return res.status(201).json({
      success: true,
      message: "User registered successfully.",
      token,
      data: createdUser
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/users/login
 * Body: { username (or email), password }
 */
async function loginUser(req, res, next) {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid JSON object."
      });
    }

    const identifier = parseNonEmptyString(req.body.username || req.body.email);
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!identifier || !password.trim()) {
      return res.status(400).json({
        success: false,
        message: "Both username (or email) and password are required."
      });
    }

    const userRow = await UserModel.findByUsernameOrEmail(identifier);
    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password."
      });
    }

    const isPasswordValid = await comparePassword(password, userRow.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password."
      });
    }

    const safeUser = UserModel.formatUserRow(userRow, { includeEmail: true });
    dataStore.upsertUser(safeUser);
    const token = signAuthToken(safeUser);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      data: safeUser
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/users/:id
 * Returns public profile and authored posts without exposing password hash.
 */
async function getUserById(req, res, next) {
  try {
    const userId = parsePositiveIntId(req.params.id);
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID format. Expected a positive integer."
      });
    }

    const isSelf = Boolean(req.user && String(req.user.id) === String(userId));
    const user = await UserModel.findById(userId, { includeEmail: isSelf });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `User with ID "${req.params.id}" not found.`
      });
    }

    const viewerId = req.user ? req.user.numericId : null;
    const userPosts = await PostModel.findByUserId(userId, viewerId);

    dataStore.upsertUser(user);

    return res.status(200).json({
      success: true,
      data: {
        ...user,
        postsCount: userPosts.length,
        posts: userPosts
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerUser,
  loginUser,
  getUserById
};
