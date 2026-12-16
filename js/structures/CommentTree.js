/**
 * RedditDS - Custom N-ary Tree Implementation for Nested Comments
 * Phase 3.4: Academic Data Structures Implementation
 *
 * A manual Tree (N-ary / General Tree) implementation from scratch.
 * Built specifically for RedditDS to manage hierarchical post discussions,
 * comments, and multi-level nested replies.
 *
 * Tree Terminology in RedditDS:
 * - Root: Topmost node representing the Post's discussion thread.
 * - Parent: A comment node that has one or more child replies.
 * - Child: A reply node connected directly below a parent comment.
 * - Leaf: A comment or reply with zero child replies (`children.length === 0`).
 * - Edge: Connection between a parent comment and a child reply.
 *
 * Theoretical Complexity (N = total comments, k = nodes in deleted subtree):
 * - addComment(parentId, comment): O(1) at root, O(N) to locate parent by DFS
 * - findComment(id):               O(N) via recursive Depth-First Search (DFS)
 * - deleteComment(id):             O(N) to find + O(k) to remove subtree
 * - getAllComments():              O(N) full tree traversal
 * - size():                        O(1) maintained counter
 */

/**
 * Represents a single node (comment or post root) inside the Comment Tree.
 */
class CommentNode {
  constructor(data = {}) {
    this.id = data.id ? String(data.id) : `comm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    this.postId = data.postId || null;
    this.parentId = data.parentId !== undefined ? data.parentId : null;
    this.content = data.content !== undefined
      ? String(data.content)
      : (data.text !== undefined ? String(data.text) : "");
    this.author = data.author || "u/student_dev";
    this.authorId = data.authorId || null;
    this.avatar = data.avatar || "🧑‍💻";
    this.timestamp = typeof data.timestamp === "number" ? data.timestamp : Date.now();
    this.timeAgo = data.timeAgo || "Just now";
    this.votes = typeof data.votes === "number" ? data.votes : 1;
    this.isRoot = Boolean(data.isRoot);

    // Array of child CommentNode instances (nested replies)
    this.children = [];
  }

  /**
   * Alias `replies` to `children` so existing UI rendering code works seamlessly
   * with Tree nodes without duplicating arrays in memory.
   */
  get replies() {
    return this.children;
  }

  /**
   * Control JSON serialization for localStorage persistence so comments
   * remain compatible with RedditDS storage structure.
   */
  toJSON() {
    return {
      id: this.id,
      postId: this.postId,
      parentId: this.parentId,
      author: this.author,
      authorId: this.authorId,
      avatar: this.avatar,
      content: this.content,
      timestamp: this.timestamp,
      timeAgo: this.timeAgo,
      votes: this.votes,
      replies: this.children
    };
  }
}

/**
 * N-ary Tree Data Structure representing a post's comment and reply hierarchy.
 */
class CommentTree {
  /**
   * Initialize a Comment Tree with a root node representing the post discussion.
   *
   * @param {string} [postId="root_post"] - ID of the owning post
   * @param {string} [rootTitle="Post Discussion"] - Title/label for the root node
   */
  constructor(postId = "root_post", rootTitle = "Post Discussion") {
    this.postId = postId;
    this.root = new CommentNode({
      id: "ROOT",
      postId: postId,
      parentId: null,
      content: rootTitle,
      author: "Post Root",
      isRoot: true
    });

    // Total number of comment nodes (excluding the virtual post root)
    this.totalCount = 0;
  }

  // ========================================================================
  // 1. Add Comment / Reply
  // ========================================================================

  /**
   * Add a top-level comment or nested reply into the Tree.
   *
   * How it works:
   * - If `parentId` is null, empty, or "ROOT", the comment is attached directly under `this.root`.
   * - Otherwise, traverses the Tree to locate the parent node by ID and attaches the new node
   *   to `parentNode.children`.
   *
   * @param {string|null} parentId - Target parent comment ID, or null/"ROOT" for root comment
   * @param {object|string} commentInput - Comment data object or comment text string
   * @param {object} [options] - Optional behavior flags (e.g., { prepend: true })
   * @returns {CommentNode|null} Newly inserted CommentNode, or null if invalid/parent missing
   */
  addComment(parentId, commentInput, options = {}) {
    if (commentInput === null || commentInput === undefined) {
      return null;
    }

    const rawObj = typeof commentInput === "string"
      ? { content: commentInput }
      : { ...commentInput };

    const cleanText = (rawObj.content !== undefined ? rawObj.content : (rawObj.text || "")).toString().trim();
    if (!cleanText) {
      return null;
    }

    // Prevent duplicate comment IDs if an explicit ID was provided
    if (rawObj.id && rawObj.id !== "ROOT" && this.findComment(rawObj.id)) {
      return null;
    }

    const isRootComment = parentId === null || parentId === undefined || parentId === "" || parentId === "ROOT";

    let parentNode = this.root;
    if (!isRootComment) {
      parentNode = this.findComment(parentId);
      if (!parentNode) {
        // Parent comment ID does not exist in this Tree
        return null;
      }
    }

    const newNode = new CommentNode({
      ...rawObj,
      postId: rawObj.postId || this.postId,
      parentId: isRootComment ? null : parentNode.id,
      content: cleanText,
      isRoot: false
    });

    if (isRootComment && options && options.prepend) {
      parentNode.children.unshift(newNode);
    } else {
      parentNode.children.push(newNode);
    }

    this.totalCount++;
    return newNode;
  }

  // ========================================================================
  // 2. Find Comment by ID (Depth-First Search) - O(N)
  // ========================================================================

  /**
   * Find a comment node anywhere in the Tree by its unique ID.
   * Uses recursive Depth-First Search (DFS).
   *
   * @param {string} id - Comment ID to locate
   * @returns {CommentNode|null} Matching node or null if not found
   */
  findComment(id) {
    if (id === null || id === undefined || id === "") {
      return null;
    }

    const targetId = String(id);

    const dfs = (nodes) => {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (String(node.id) === targetId) {
          return node;
        }
        if (node.children.length > 0) {
          const found = dfs(node.children);
          if (found) return found;
        }
      }
      return null;
    };

    return dfs(this.root.children);
  }

  // ========================================================================
  // 3. Delete Comment & Entire Subtree - O(N + k)
  // ========================================================================

  /**
   * Count total nodes inside a subtree rooted at `node` (inclusive).
   * Used when deleting a parent comment to keep `totalCount` accurate.
   *
   * @param {CommentNode} node
   * @returns {number}
   */
  _countSubtreeNodes(node) {
    if (!node) return 0;
    let count = 1;
    for (let i = 0; i < node.children.length; i++) {
      count += this._countSubtreeNodes(node.children[i]);
    }
    return count;
  }

  /**
   * Safely delete a comment and all of its nested child replies (subtree).
   *
   * @param {string} id - ID of the comment to delete
   * @returns {boolean} True if comment was found and deleted, false otherwise
   */
  deleteComment(id) {
    if (id === null || id === undefined || id === "" || id === "ROOT") {
      return false;
    }

    const targetId = String(id);

    const removeFromChildren = (childrenList) => {
      for (let i = 0; i < childrenList.length; i++) {
        const current = childrenList[i];
        if (String(current.id) === targetId) {
          const removedSubtreeSize = this._countSubtreeNodes(current);
          childrenList.splice(i, 1);
          this.totalCount = Math.max(0, this.totalCount - removedSubtreeSize);
          return true;
        }
        if (current.children.length > 0) {
          if (removeFromChildren(current.children)) {
            return true;
          }
        }
      }
      return false;
    };

    return removeFromChildren(this.root.children);
  }

  // ========================================================================
  // 4. Retrieval & Traversal Methods
  // ========================================================================

  /**
   * Return the direct child replies of a given comment ID.
   * If `id` is null or "ROOT", returns top-level comments under the post root.
   *
   * @param {string|null} id
   * @returns {CommentNode[]}
   */
  getReplies(id) {
    if (id === null || id === undefined || id === "" || id === "ROOT") {
      return [...this.root.children];
    }
    const target = this.findComment(id);
    return target ? [...target.children] : [];
  }

  /**
   * Return the complete hierarchical comment structure (top-level nodes with nested children).
   *
   * @returns {CommentNode[]}
   */
  getAllComments() {
    return this.root.children;
  }

  /**
   * Remove all comments and replies from the Tree while preserving the root node.
   */
  clear() {
    this.root.children = [];
    this.totalCount = 0;
  }

  /**
   * Return total number of comment and reply nodes in the Tree.
   * @returns {number}
   */
  size() {
    return this.totalCount;
  }

  /**
   * Return whether the Tree has zero comments.
   * @returns {boolean}
   */
  isEmpty() {
    return this.totalCount === 0;
  }

  /**
   * Build a CommentTree from an existing nested array of comment objects
   * (such as data loaded from localStorage or INITIAL_COMMENTS).
   *
   * @param {string} postId
   * @param {string} rootTitle
   * @param {Array<object>} commentsArray
   * @returns {CommentTree}
   */
  static fromArray(postId, rootTitle, commentsArray) {
    const tree = new CommentTree(postId, rootTitle);
    if (!Array.isArray(commentsArray)) {
      return tree;
    }

    const insertRecursive = (list, parentId) => {
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item) continue;

        const insertedNode = tree.addComment(parentId, {
          id: item.id,
          postId: item.postId || postId,
          parentId: parentId,
          author: item.author,
          authorId: item.authorId,
          avatar: item.avatar,
          content: item.content !== undefined ? item.content : item.text,
          timestamp: item.timestamp,
          timeAgo: item.timeAgo,
          votes: item.votes
        });

        const nestedChildren = Array.isArray(item.children)
          ? item.children
          : (Array.isArray(item.replies) ? item.replies : []);

        if (insertedNode && nestedChildren.length > 0) {
          insertRecursive(nestedChildren, insertedNode.id);
        }
      }
    };

    insertRecursive(commentsArray, null);
    return tree;
  }
}

// Universal export for browser window, Web Worker globalThis, and Node.js CommonJS
if (typeof window !== "undefined") {
  window.CommentTree = CommentTree;
  window.CommentNode = CommentNode;
} else if (typeof globalThis !== "undefined") {
  globalThis.CommentTree = CommentTree;
  globalThis.CommentNode = CommentNode;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = CommentTree;
  module.exports.CommentNode = CommentNode;
}
