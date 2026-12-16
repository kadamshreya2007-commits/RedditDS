/**
 * RedditDS Backend - Runtime Data Structures Synchronization Engine
 * Phase 6.2: Permanent storage lives in MySQL. This layer synchronizes all six
 * manually implemented runtime Data Structures from js/structures/ cleanly
 * whenever records are fetched or modified in MySQL.
 *
 * - HashTable:   O(1) runtime cache/indexing for users, usernames, posts, and comment->post mapping
 * - MaxHeap:     O(N log N) Trending feed ranking without Array.prototype.sort()
 * - Trie:        O(L) prefix autocomplete indexing over MySQL posts
 * - CommentTree: N-ary Tree builder for flat MySQL comment rows -> nested reply trees
 * - Queue:       O(1) FIFO notifications pipeline
 * - Stack:       O(1) LIFO action history stack
 */

const HashTable = require("../../js/structures/HashTable");
const MaxHeap = require("../../js/structures/MaxHeap");
const Trie = require("../../js/structures/Trie");
const CommentTree = require("../../js/structures/CommentTree");
const Queue = require("../../js/structures/Queue");
const Stack = require("../../js/structures/Stack");

/**
 * Trending priority formula matching frontend Phase 3.2:
 * Score = Vote Score + (2 * Comment Count) + Freshness Bonus
 */
function calculateTrendingScore(post) {
  if (!post || typeof post !== "object") return 0;
  const voteScore = typeof post.votes === "number" ? post.votes : 0;
  const commentCount = typeof post.commentsCount === "number" ? post.commentsCount : 0;

  const now = Date.now();
  const postTime = typeof post.timestamp === "number" && !isNaN(post.timestamp) ? post.timestamp : now;
  const ageHours = Math.max(0, (now - postTime) / (1000 * 60 * 60));
  const freshnessBonus = Math.max(0, Math.min(20, 20 - Math.floor(ageHours / 6)));

  return Number((voteScore + 2 * commentCount + freshnessBonus).toFixed(2));
}

class RuntimeDataStructures {
  constructor() {
    this.reset();
  }

  reset() {
    this.userTable = new HashTable(32);
    this.usernameTable = new HashTable(32);
    this.postTable = new HashTable(64);
    this.commentPostIndex = new HashTable(128);
    this.commentTrees = {};
    this.searchTrie = new Trie();
    this.trendingHeap = new MaxHeap();
    this.notificationQueue = new Queue();
    this.actionStack = new Stack();
    this._cachedPosts = [];
  }

  upsertUser(user) {
    if (!user || !user.id) return;
    this.userTable.set(String(user.id), user);
    if (user.username) {
      this.usernameTable.set(user.username.toLowerCase(), user);
    }
  }

  indexPostInTrie(post) {
    if (!post) return;
    const text = `${post.title || ""} ${post.communityName || ""} ${post.tag || ""}`.toLowerCase();
    const words = text.split(/[^a-z0-9/]+/);
    words.forEach(w => {
      if (w.length >= 2) this.searchTrie.insert(w);
      if (w.startsWith("r/") && w.length > 2) this.searchTrie.insert(w.slice(2));
    });
  }

  syncPosts(posts = []) {
    this._cachedPosts = Array.isArray(posts) ? [...posts] : [];
    this.postTable = new HashTable(64);
    this.searchTrie = new Trie();

    const heapElements = [];
    this._cachedPosts.forEach(post => {
      this.postTable.set(String(post.id), post);
      this.indexPostInTrie(post);
      heapElements.push({
        id: String(post.id),
        priority: calculateTrendingScore(post),
        data: post
      });
    });

    this.trendingHeap = new MaxHeap();
    this.trendingHeap.buildHeap(heapElements);
  }

  upsertPost(post) {
    if (!post || !post.id) return;
    const strId = String(post.id);
    this.postTable.set(strId, post);

    const existingIdx = this._cachedPosts.findIndex(p => String(p.id) === strId);
    if (existingIdx !== -1) {
      this._cachedPosts[existingIdx] = post;
    } else {
      this._cachedPosts.unshift(post);
    }
    this.syncPosts(this._cachedPosts);
  }

  removePost(postId) {
    const strId = String(postId);
    this.postTable.delete(strId);
    delete this.commentTrees[strId];
    this._cachedPosts = this._cachedPosts.filter(p => String(p.id) !== strId);
    this.syncPosts(this._cachedPosts);
  }

  /**
   * Rank a list of posts using the custom Binary Max Heap (never Array.prototype.sort).
   */
  getTrendingPosts(sourcePosts = this._cachedPosts) {
    const list = Array.isArray(sourcePosts) ? sourcePosts : [];
    const heapElements = list.map(post => ({
      id: String(post.id),
      priority: calculateTrendingScore(post),
      data: post
    }));

    const extractionHeap = new MaxHeap();
    extractionHeap.buildHeap(heapElements);

    const ranked = [];
    while (!extractionHeap.isEmpty()) {
      const item = extractionHeap.extractMax();
      if (item && item.data) {
        item.data.trendingScore = item.priority;
        ranked.push(item.data);
      }
    }
    return ranked;
  }

  /**
   * Build an N-ary CommentTree from flat MySQL comment rows ordered parent-before-child
   * (with multi-pass fallback so arbitrary ordering never orphans valid replies).
   */
  buildCommentTree(postId, postTitle, flatRows = []) {
    const strPostId = String(postId);
    const tree = new CommentTree(strPostId, postTitle || `Post ${strPostId}`);
    const remaining = Array.isArray(flatRows) ? [...flatRows] : [];

    // Multi-pass attachment guarantees parent comments attach before child replies
    let madeProgress = true;
    while (remaining.length > 0 && madeProgress) {
      madeProgress = false;
      for (let i = 0; i < remaining.length; ) {
        const row = remaining[i];
        const parentKey = row.parentId || null;
        const inserted = tree.addComment(parentKey, {
          id: String(row.id),
          postId: strPostId,
          parentId: parentKey,
          author: row.author,
          authorId: String(row.authorId),
          avatar: row.avatar || "🧑‍💻",
          content: row.content,
          timestamp: row.timestamp,
          timeAgo: row.timeAgo,
          votes: row.votes || 1
        });
        if (inserted) {
          this.commentPostIndex.set(String(row.id), strPostId);
          remaining.splice(i, 1);
          madeProgress = true;
        } else {
          i++;
        }
      }
    }

    this.commentTrees[strPostId] = tree;
    return {
      tree,
      totalCount: tree.size(),
      serialized: tree.getAllComments().map(node => node.toJSON())
    };
  }

  syncNotifications(rows = []) {
    this.notificationQueue = new Queue();
    const list = Array.isArray(rows) ? [...rows] : [];
    list.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    list.forEach(item => this.notificationQueue.enqueue(item));
    return this.notificationQueue.getItems();
  }

  recordAction(action) {
    if (action && action.type) {
      this.actionStack.push({
        ...action,
        timestamp: action.timestamp || Date.now()
      });
    }
  }
}

const runtimeDS = new RuntimeDataStructures();

module.exports = runtimeDS;
module.exports.RuntimeDataStructures = RuntimeDataStructures;
module.exports.calculateTrendingScore = calculateTrendingScore;
