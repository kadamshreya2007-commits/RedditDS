/**
 * RedditDS Backend - Vote Controller (MySQL Transaction + MaxHeap + Notifications)
 * Phase 6.2: Derives voter strictly from verified JWT (cannot spoof userId).
 */

const VoteModel = require("../models/voteModel");
const PostModel = require("../models/postModel");
const NotificationModel = require("../models/notificationModel");
const dataStore = require("../models/dataStore");
const { calculateTrendingScore } = require("../models/dataStore");
const { isPlainObject, parsePositiveIntId } = require("../utils/validation");

function normalizeVoteDirection(rawDirection) {
  if (rawDirection === 1 || rawDirection === "1") return 1;
  if (rawDirection === -1 || rawDirection === "-1") return -1;

  if (typeof rawDirection === "string") {
    const clean = rawDirection.trim().toLowerCase();
    if (clean === "up" || clean === "upvote") return 1;
    if (clean === "down" || clean === "downvote") return -1;
  }
  return null;
}

/**
 * POST /api/posts/:id/vote (Protected: JWT required)
 */
async function votePost(req, res, next) {
  try {
    const postId = parsePositiveIntId(req.params.id);
    if (!postId) {
      return res.status(400).json({
        success: false,
        message: "Invalid post ID format. Expected a positive integer."
      });
    }

    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid JSON object."
      });
    }

    const rawDir = req.body.direction !== undefined ? req.body.direction : req.body.vote;
    const requestedDir = normalizeVoteDirection(rawDir);
    if (requestedDir === null) {
      return res.status(400).json({
        success: false,
        message: 'Vote direction must be 1, -1, "up", "down", "upvote", or "downvote".'
      });
    }

    const voteResult = await VoteModel.toggleVote({
      userId: req.user.numericId,
      postId,
      requestedDir
    });

    if (voteResult.notFound) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    // Persist upvote notification in MySQL for the post owner
    if (voteResult.userVote === 1) {
      const shortTitle =
        voteResult.postTitle.length > 42
          ? `${voteResult.postTitle.slice(0, 42)}...`
          : voteResult.postTitle;
      await NotificationModel.create({
        userId: Number(voteResult.postOwnerId),
        message: `${req.user.username} upvoted post: "${shortTitle}"`
      });
    }

    // Synchronize runtime HashTable & MaxHeap
    const updatedPost = await PostModel.findById(postId, req.user.numericId);
    if (updatedPost) {
      dataStore.upsertPost(updatedPost);
    }

    return res.status(200).json({
      success: true,
      message: voteResult.userVote === 0 ? "Vote removed." : "Vote recorded.",
      data: {
        postId: voteResult.postId,
        upvotes: voteResult.upvotes,
        downvotes: voteResult.downvotes,
        votes: voteResult.votes,
        userVote: voteResult.userVote,
        delta: voteResult.delta,
        trendingScore: updatedPost ? calculateTrendingScore(updatedPost) : 0
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  votePost
};
