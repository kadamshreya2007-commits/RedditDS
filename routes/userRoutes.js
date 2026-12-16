/**
 * RedditDS Backend - User Routes
 */

const express = require("express");
const {
  registerUser,
  loginUser,
  getUserById
} = require("../controllers/userController");
const { optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/:id", optionalAuth, getUserById);

module.exports = router;
