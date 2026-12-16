/**
 * RedditDS Backend - Comment Controller (MySQL + CommentTree Data Structure)
 * Phase 6.2: Stores flat comments & parent_comment_id in MySQL and uses our
 * manual CommentTree class to assemble and return nested comment hierarchies.
 */

const PostModel = require("../models/postModel");
const CommentModel = require("../models/commentModel");
const NotificationModel = require("../models/notificationModel");
const dataStore = require("../models/dataStore");
const {
  isPlainObject,
  parseNonEmptyString,
  parsePositiveIntId
} = require("../utils/validation");

/**
 * GET /api/posts/:id/comments
 */
async function getPostComments(req, res, next) {
  try {
    const postId = parsePositiveIntId(req.params.id);
    if (!postId) {
      return res.status(400).json({
        success: false,
        message: "Invalid post ID format. Expected a positive integer."
      });
    }

    const post = await PostModel.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    const rows = await CommentModel.findRowsByPostId(postId);
    const treeResult = dataStore.buildCommentTree(post.id, post.title, rows);

    return res.status(200).json({
      success: true,
      postId: post.id,
      totalComments: treeResult.totalCount,
      data: treeResult.serialized
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/posts/:id/comments (Protected: JWT required)
 */
async function addPostComment(req, res, next) {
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

    const post = await PostModel.findById(postId, req.user.numericId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    const rawText = req.body.content !== undefined ? req.body.content : req.body.text;
    const cleanContent = parseNonEmptyString(rawText);
    if (!cleanContent) {
      return res.status(400).json({
        success: false,
        message: "Comment content is required and cannot be empty."
      });
    }

    const created = await CommentModel.create({
      postId,
      userId: req.user.numericId,
      parentCommentId: null,
      content: cleanContent
    });

    // Rebuild CommentTree & sync runtime post metadata
    const rows = await CommentModel.findRowsByPostId(postId);
    const treeResult = dataStore.buildCommentTree(post.id, post.title, rows);
    post.commentsCount = treeResult.totalCount;
    dataStore.upsertPost(post);
    dataStore.recordAction({
      type: "ADD_COMMENT",
      postId: post.id,
      commentId: created.id
    });

    const shortTitle = post.title.length > 42 ? `${post.title.slice(0, 42)}...` : post.title;
    await NotificationModel.create({
      userId: Number(post.authorId),
      message: `${req.user.username} commented on post: "${shortTitle}"`
    });

    return res.status(201).json({
      success: true,
      message: "Comment added successfully.",
      data: {
        ...created,
        replies: []
      }
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/comments/:id/replies (Protected: JWT required)
 */
async function addCommentReply(req, res, next) {
  try {
    const parentCommentId = parsePositiveIntId(req.params.id);
    if (!parentCommentId) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID format. Expected a positive integer."
      });
    }

    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid JSON object."
      });
    }

    const parentComment = await CommentModel.findById(parentCommentId);
    if (!parentComment) {
      return res.status(404).json({
        success: false,
        message: `Parent comment with ID "${req.params.id}" not found.`
      });
    }

    const rawText = req.body.content !== undefined ? req.body.content : req.body.text;
    const cleanContent = parseNonEmptyString(rawText);
    if (!cleanContent) {
      return res.status(400).json({
        success: false,
        message: "Reply content is required and cannot be empty."
      });
    }

    const postId = Number(parentComment.postId);
    const createdReply = await CommentModel.create({
      postId,
      userId: req.user.numericId,
      parentCommentId,
      content: cleanContent
    });

    const post = await PostModel.findById(postId, req.user.numericId);
    const rows = await CommentModel.findRowsByPostId(postId);
    const treeResult = dataStore.buildCommentTree(String(postId), post ? post.title : "", rows);
    if (post) {
      post.commentsCount = treeResult.totalCount;
      dataStore.upsertPost(post);
    }
    dataStore.recordAction({
      type: "ADD_REPLY",
      postId: String(postId),
      commentId: createdReply.id
    });

    await NotificationModel.create({
      userId: Number(parentComment.authorId),
      message: `${req.user.username} replied to ${parentComment.author}'s comment.`
    });

    return res.status(201).json({
      success: true,
      message: "Reply added successfully.",
      data: {
        ...createdReply,
        replies: []
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPostComments,
  addPostComment,
  addCommentReply
};
