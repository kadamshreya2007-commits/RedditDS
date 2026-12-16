/**
 * RedditDS Backend - Post, Vote & Post-Comment Routes
 */

const express = require("express");
const {
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost
} = require("../controllers/postController");
const { votePost } = require("../controllers/voteController");
const {
  getPostComments,
  addPostComment
} = require("../controllers/commentController");
const {
  authenticateToken,
  optionalAuth
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public reads (optionally enriched with authenticated viewer's vote)
router.get("/", optionalAuth, getAllPosts);
router.get("/:id", optionalAuth, getPostById);
router.get("/:id/comments", getPostComments);

// Protected writes & user-scoped actions (JWT required)
router.post("/", authenticateToken, createPost);
router.put("/:id", authenticateToken, updatePost);
router.delete("/:id", authenticateToken, deletePost);
router.post("/:id/vote", authenticateToken, votePost);
router.post("/:id/comments", authenticateToken, addPostComment);

module.exports = router;
