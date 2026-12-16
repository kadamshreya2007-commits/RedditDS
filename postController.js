/**
 * RedditDS Backend - Post Controller (MySQL + Runtime Data Structures)
 * Phase 6.2: Permanent storage via PostModel, JWT ownership checks on update/delete,
 * and synchronization with HashTable, MaxHeap, Trie, CommentTree, and Stack.
 */

const PostModel = require("../models/postModel");
const CommentModel = require("../models/commentModel");
const dataStore = require("../models/dataStore");
const { calculateTrendingScore } = require("../models/dataStore");
const {
  isPlainObject,
  parseNonEmptyString,
  parsePositiveIntId
} = require("../utils/validation");

/**
 * GET /api/posts
 * Supports ?community=, ?search= (or ?q=), and ?sort=latest|popular|trending
 */
async function getAllPosts(req, res, next) {
  try {
    const communityFilter = parseNonEmptyString(req.query.community);
    const searchQuery = parseNonEmptyString(req.query.search || req.query.q);
    const sortMode = (parseNonEmptyString(req.query.sort) || "latest").toLowerCase();

    if (!["latest", "new", "popular", "top", "trending"].includes(sortMode)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported sort mode "${req.query.sort}". Use "latest", "popular", or "trending".`
      });
    }

    const viewerUserId = req.user ? req.user.numericId : null;
    const posts = await PostModel.findAll({
      viewerUserId,
      community: communityFilter,
      search: searchQuery
    });

    // Synchronize runtime HashTable, Trie, and MaxHeap with latest MySQL result
    dataStore.syncPosts(posts);

    let ordered;
    if (sortMode === "trending") {
      ordered = dataStore.getTrendingPosts(posts);
    } else if (sortMode === "popular" || sortMode === "top") {
      ordered = [...posts].sort((a, b) => (b.votes || 0) - (a.votes || 0));
    } else {
      ordered = posts; // Already ordered DESC by created_at, id in SQL
    }

    const payload = {
      success: true,
      count: ordered.length,
      sort: sortMode,
      data: ordered
    };

    if (searchQuery) {
      payload.suggestions = dataStore.searchTrie.getSuggestions(searchQuery.toLowerCase(), 5);
    }

    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/posts/:id
 * Fetch single post from MySQL along with nested CommentTree hierarchy.
 */
async function getPostById(req, res, next) {
  try {
    const postId = parsePositiveIntId(req.params.id);
    if (!postId) {
      return res.status(400).json({
        success: false,
        message: "Invalid post ID format. Expected a positive integer."
      });
    }

    const viewerUserId = req.user ? req.user.numericId : null;
    const post = await PostModel.findById(postId, viewerIdSafe(viewerUserId));
    if (!post) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    const commentRows = await CommentModel.findRowsByPostId(postId);
    const treeResult = dataStore.buildCommentTree(post.id, post.title, commentRows);
    post.commentsCount = treeResult.totalCount;
    dataStore.upsertPost(post);

    return res.status(200).json({
      success: true,
      data: {
        ...post,
        trendingScore: calculateTrendingScore(post),
        comments: treeResult.serialized
      }
    });
  } catch (err) {
    return next(err);
  }
}

function viewerIdSafe(v) {
  return Number.isInteger(v) && v > 0 ? v : null;
}

/**
 * POST /api/posts (Protected: JWT required; author derived strictly from req.user)
 */
async function createPost(req, res, next) {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid JSON object."
      });
    }

    const title = parseNonEmptyString(req.body.title);
    const content = parseNonEmptyString(req.body.content);

    if (!title || title.length < 3 || title.length > 300) {
      return res.status(400).json({
        success: false,
        message: "Post title is required and must be between 3 and 300 characters."
      });
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: "Post content is required and cannot be empty."
      });
    }

    const rawCommunity =
      parseNonEmptyString(req.body.communityName || req.body.community) || "r/programming";
    const normalizedCommunity = rawCommunity.toLowerCase().startsWith("r/")
      ? rawCommunity
      : `r/${rawCommunity}`;

    const createdPost = await PostModel.create({
      userId: req.user.numericId,
      title,
      content,
      community: normalizedCommunity
    });

    dataStore.upsertPost(createdPost);
    dataStore.recordAction({
      type: "CREATE_POST",
      postId: createdPost.id
    });

    return res.status(201).json({
      success: true,
      message: "Post created successfully.",
      data: createdPost
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/posts/:id (Protected: JWT + Author Ownership required)
 */
async function updatePost(req, res, next) {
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

    const existing = await PostModel.findById(postId, req.user.numericId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    if (String(existing.authorId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only edit your own posts."
      });
    }

    const hasTitle = Object.prototype.hasOwnProperty.call(req.body, "title");
    const hasContent = Object.prototype.hasOwnProperty.call(req.body, "content");
    const hasCommunity =
      Object.prototype.hasOwnProperty.call(req.body, "communityName") ||
      Object.prototype.hasOwnProperty.call(req.body, "community");

    if (!hasTitle && !hasContent && !hasCommunity) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one updatable field (title, content, community)."
      });
    }

    const updates = {};
    if (hasTitle) {
      const cleanTitle = parseNonEmptyString(req.body.title);
      if (!cleanTitle || cleanTitle.length < 3 || cleanTitle.length > 300) {
        return res.status(400).json({
          success: false,
          message: "Post title must be between 3 and 300 non-empty characters."
        });
      }
      updates.title = cleanTitle;
    }

    if (hasContent) {
      const cleanContent = parseNonEmptyString(req.body.content);
      if (!cleanContent) {
        return res.status(400).json({
          success: false,
          message: "Post content cannot be empty."
        });
      }
      updates.content = cleanContent;
    }

    if (hasCommunity) {
      const cleanComm = parseNonEmptyString(req.body.communityName || req.body.community);
      if (cleanComm) {
        updates.community = cleanComm.toLowerCase().startsWith("r/")
          ? cleanComm
          : `r/${cleanComm}`;
      }
    }

    await PostModel.update(postId, updates);
    const updatedPost = await PostModel.findById(postId, req.user.numericId);

    dataStore.upsertPost(updatedPost);
    dataStore.recordAction({
      type: "EDIT_POST",
      postId: updatedPost.id
    });

    return res.status(200).json({
      success: true,
      message: "Post updated successfully.",
      data: updatedPost
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/posts/:id (Protected: JWT + Author Ownership required)
 */
async function deletePost(req, res, next) {
  try {
    const postId = parsePositiveIntId(req.params.id);
    if (!postId) {
      return res.status(400).json({
        success: false,
        message: "Invalid post ID format. Expected a positive integer."
      });
    }

    const existing = await PostModel.findById(postId, req.user.numericId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: `Post with ID "${req.params.id}" not found.`
      });
    }

    if (String(existing.authorId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only delete your own posts."
      });
    }

    await PostModel.remove(postId);
    dataStore.removePost(postId);
    dataStore.recordAction({
      type: "DELETE_POST",
      postId: String(postId)
    });

    return res.status(200).json({
      success: true,
      message: "Post deleted successfully.",
      data: { id: String(postId) }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost
};
