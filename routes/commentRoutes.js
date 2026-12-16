/**
 * RedditDS Backend - Comment Routes
 */

const express = require("express");
const { addCommentReply } = require("../controllers/commentController");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/:id/replies", authenticateToken, addCommentReply);

module.exports = router;
