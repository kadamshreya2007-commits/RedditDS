/**
 * Test Suite: Phase 3.7 Final Integration, Consistency, localStorage Resilience & DS Lab DOM Verification
 * Covers Sections 2, 3, 4, 5, and 6.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const HashTable = require("../js/structures/HashTable.js");
const MaxHeap = require("../js/structures/MaxHeap.js");
const Trie = require("../js/structures/Trie.js");
const CommentTree = require("../js/structures/CommentTree.js");
const Queue = require("../js/structures/Queue.js");
const Stack = require("../js/structures/Stack.js");

global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.Trie = Trie;
global.CommentTree = CommentTree;
global.Queue = Queue;
global.Stack = Stack;
global.localStorage = {
  _store: {},
  getItem: function(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; },
  clear: function() { this._store = {}; }
};

const dataModule = require("../js/data.js");
const state = dataModule.RedditDSState;
const calculateTrendingScore = dataModule.calculateTrendingScore;

console.log("=== RUNNING PHASE 3.7 FINAL INTEGRATION & VERIFICATION SUITE ===");

// --------------------------------------------------------------------------
// 1. Cross-Data-Structure Integration Scenario (Section 3, Steps 1-8)
// --------------------------------------------------------------------------
console.log("\n[1/4] Cross-Data-Structure Integration (HashTable + MaxHeap + Trie + Tree + Queue + Stack)");
state.resetToDefault();

// Step 1: Create new post -> Hash Table
const newPost = state.addPost({
  id: "post_int_777",
  communityId: "comm_6",
  communityName: "r/coding",
  communityIcon: "🧩",
  communityColor: "#a445ff",
  author: "u/student_dev",
  timeAgo: "Just now",
  timestamp: Date.now(),
  title: "Xylophone Compression with Huffman Coding",
  content: "Exploring greedy Huffman trees and xylophone acoustics.",
  votes: 10000, // High votes so it reaches Max Heap root for testing
  userVote: 1,
  commentsCount: 0,
  saved: false,
  tag: "Algorithms"
});
assert.strictEqual(state.getPostById("post_int_777"), newPost, "1. New post accessible via Hash Table O(1)");
assert.strictEqual(state.addPost({ ...newPost }), null, "Duplicate post ID safely rejected");

// Step 2: Appears in Trie autocomplete
assert.strictEqual(state.searchTrie.search("xylophone"), true, "2a. Title word indexed in Trie");
assert.ok(state.getSearchSuggestions("xylo", 5).includes("xylophone"), "2b. Trie suggests 'xylophone'");
assert.ok(state.getSearchSuggestions("huff", 5).includes("huffman"), "2c. Trie suggests 'huffman'");

// Step 3: Gets trending score and handled by Max Heap (including live trendingHeap root)
const expectedScore = calculateTrendingScore(newPost);
assert.strictEqual(expectedScore, 10000 + 0 + 20, "3a. Trending score = 10020 (votes + 2*comments + 20 freshness)");
assert.strictEqual(state.trendingHeap.peek().id, "post_int_777", "3b. Live trendingHeap root updated immediately");
const trendingRanked = state.getTrendingPosts();
assert.strictEqual(trendingRanked[0].id, "post_int_777", "3c. Max Heap trending extraction places post #1");

// Step 4: Add comment & reply -> CommentTree updated + Max Heap score updated
const notifBeforeComment = state.notificationQueue.size();
const c1 = state.addComment("post_int_777", "Great Huffman breakdown!");
const c2 = state.addComment("post_int_777", "Especially the prefix-free property.", c1.id);
assert.strictEqual(state.getCommentTree("post_int_777").size(), 2, "4a. CommentTree holds 2 nested nodes");
assert.strictEqual(state.findCommentById("post_int_777", c2.id).parentId, c1.id, "4b. Parent-child relationship intact");
assert.strictEqual(state.trendingHeap.peek().priority, 10024, "4c. Max Heap priority updated (+4 for 2 comments)");

// Step 5: Comment & reply notifications added to Queue in FIFO order
assert.strictEqual(state.notificationQueue.size(), notifBeforeComment + 2, "5a. Queue size increased by 2");
const allNotifs = state.getNotifications();
assert.strictEqual(allNotifs[allNotifs.length - 2].type, "comment", "5b. Comment notification arrived before reply");
assert.strictEqual(allNotifs[allNotifs.length - 1].type, "reply", "5c. Reply notification placed at Rear");

// Step 6: Undo comment & Undo post -> all Data Structures updated consistently
const undoReply = state.undoLastAction();
assert.strictEqual(undoReply.success, true);
assert.strictEqual(state.getCommentTree("post_int_777").size(), 1, "6a. Undo removed reply from Tree");
assert.strictEqual(state.trendingHeap.peek().priority, 10022, "6b. Max Heap score dropped from 10024 to 10022");

const undoComment = state.undoLastAction();
assert.strictEqual(undoComment.success, true);
assert.strictEqual(state.getCommentTree("post_int_777").size(), 0, "6c. Undo removed root comment from Tree");

const undoPost = state.undoLastAction();
assert.strictEqual(undoPost.success, true);
assert.strictEqual(state.getPostById("post_int_777"), null, "6d. Undo removed post from Hash Table");
assert.strictEqual(state.searchTrie.search("xylophone"), false, "6e. Undo purged stale word 'xylophone' from Trie");
assert.notStrictEqual(state.trendingHeap.peek().id, "post_int_777", "6f. Undo removed post from Max Heap");

// Step 7: Delete post + verify stale references removed, then Undo delete
const delTarget = "post_2";
assert.ok(state.getPostById(delTarget));
state.deletePost(delTarget);
assert.strictEqual(state.getPostById(delTarget), null, "7a. Deleted post gone from Hash Table");
assert.strictEqual(state.searchTrie.search("qubit"), false, "7b. Deleted post unique word 'qubit' purged from Trie");
assert.strictEqual(state.getTrendingPosts().some(p => p.id === delTarget), false, "7c. Deleted post gone from Max Heap");
assert.strictEqual(state.commentTrees[delTarget], undefined, "7d. Deleted post CommentTree removed");

// Restore via Undo and check refresh
assert.strictEqual(state.undoLastAction().success, true, "7e. Undo DELETE_POST restored post_2");
state.init(); // Step 8: Refresh
assert.ok(state.getPostById(delTarget), "8a. Restored post persists in localStorage after refresh");
assert.strictEqual(state.searchTrie.search("qubit"), true, "8b. Trie re-indexed restored post after refresh");
assert.ok(state.getCommentTree(delTarget).size() > 0, "8c. CommentTree restored after refresh");
console.log("  ✔ Cross-structure integration & refresh persistence verified");

// --------------------------------------------------------------------------
// 2. Corrupted & Duplicate localStorage Resilience (Section 4)
// --------------------------------------------------------------------------
console.log("\n[2/4] Corrupted & Duplicate localStorage Resilience");
// 2a: Completely invalid JSON
global.localStorage.setItem("redditds_app_state_v2", "{corrupted_json: [1, 2");
state.init();
assert.strictEqual(state.posts.length, 9, "Corrupted JSON falls back cleanly to 9 sample posts");
assert.strictEqual(state.postTable.size(), 9, "Hash Table matches sanitized posts count");

// 2b: Valid JSON containing duplicate posts, null entries, invalid types, duplicate saved IDs/notifications
global.localStorage.setItem("redditds_app_state_v2", JSON.stringify({
  posts: [
    null,
    { id: "", title: "Broken" },
    { id: "dup_1", title: "Valid First", content: "A", votes: 5, timestamp: Date.now() },
    { id: "dup_1", title: "Duplicate Should Drop", content: "B", votes: 99, timestamp: Date.now() }
  ],
  communities: [],
  comments: "not_an_object",
  savedPostIds: ["dup_1", "dup_1", "", null],
  userVotes: ["not_an_object"],
  notifications: [
    { id: "n1", message: "Alert 1" },
    { id: "n1", message: "Duplicate Alert 1" },
    { bad: true }
  ]
}));
state.init();
assert.strictEqual(state.posts.length, 1, "Duplicate/invalid posts stripped to 1 valid post");
assert.strictEqual(state.postTable.size(), 1, "Hash Table has exactly 1 post matching array");
assert.strictEqual(state.savedPostIds.length, 1, "Saved post IDs deduplicated");
assert.strictEqual(state.notificationQueue.size(), 1, "Notification Queue deduplicated");
assert.strictEqual(state.communities.length, 6, "Empty/invalid communities safely restored to defaults");
console.log("  ✔ Corrupted JSON and duplicate records handled safely");

// --------------------------------------------------------------------------
// 3. No built-in Map / Set replacement verification (Section 7)
// --------------------------------------------------------------------------
console.log("\n[3/4] Verify Zero Map / Set Usage Across Project JS");
const jsFiles = [
  "js/data.js",
  "js/ui.js",
  "js/app.js",
  "js/structures/HashTable.js",
  "js/structures/MaxHeap.js",
  "js/structures/Trie.js",
  "js/structures/CommentTree.js",
  "js/structures/Queue.js",
  "js/structures/Stack.js"
];
jsFiles.forEach(relPath => {
  const fullPath = path.join(__dirname, "..", relPath);
  const src = fs.readFileSync(fullPath, "utf8");
  assert.strictEqual(/\bnew\s+(Map|Set)\b/.test(src), false, `${relPath} must not use built-in new Map or new Set`);
});
console.log("  ✔ Confirmed zero new Map / new Set usage in all 9 JS files");

// --------------------------------------------------------------------------
// 4. HTML & DS Lab Element ID Integrity Check (Sections 5 & 6)
// --------------------------------------------------------------------------
console.log("\n[4/4] Verify HTML Duplicate IDs, Script Paths & DS Lab Required Controls");
const htmlFiles = ["index.html", "pages/communities.html", "pages/trending.html", "pages/ds-lab.html"];
htmlFiles.forEach(relHtml => {
  const html = fs.readFileSync(path.join(__dirname, "..", relHtml), "utf8");
  const idMatches = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const seen = {};
  idMatches.forEach(id => {
    assert.strictEqual(Boolean(seen[id]), false, `Duplicate id="${id}" found in ${relHtml}`);
    seen[id] = true;
  });

  // Verify shared navbar IDs exist on every page
  ["global-search-input", "search-clear-btn", "search-autocomplete-dropdown", "btn-global-undo", "undo-count-pill", "btn-notifications", "notification-badge", "notifications-dropdown-panel"].forEach(reqId => {
    assert.ok(seen[reqId], `Missing required navbar id="${reqId}" in ${relHtml}`);
  });
});

// Verify all 6 DS Lab sections & all controls exist in pages/ds-lab.html
const dsLabHtml = fs.readFileSync(path.join(__dirname, "..", "pages/ds-lab.html"), "utf8");
const requiredDSLabIds = [
  // 1. Hash Table
  "hash-table-interactive-lab", "ht-input-key", "ht-input-value", "ht-btn-set", "ht-btn-get", "ht-btn-has", "ht-btn-delete", "ht-btn-demo-collision", "ht-btn-load-posts", "ht-btn-reset", "ht-btn-clear", "ht-buckets-grid", "ht-terminal-body",
  // 2. Max Heap
  "max-heap-interactive-lab", "heap-input-title", "heap-input-score", "heap-btn-insert", "heap-btn-extract", "heap-btn-peek", "heap-btn-build", "heap-btn-load-live", "heap-btn-reset", "heap-btn-clear", "heap-tree-view", "heap-array-view", "heap-terminal-body",
  // 3. Trie
  "trie-interactive-lab", "trie-input-word", "trie-btn-insert", "trie-btn-search", "trie-btn-prefix", "trie-btn-suggestions", "trie-btn-delete", "trie-btn-reset", "trie-btn-clear", "trie-tree-canvas", "trie-word-chips", "trie-suggestions-output", "trie-terminal-body",
  // 4. Comment Tree
  "comment-tree-interactive-lab", "ctree-input-id", "ctree-input-text", "ctree-btn-add-root", "ctree-btn-add-reply", "ctree-btn-find", "ctree-btn-delete", "ctree-btn-reset", "ctree-btn-clear", "ctree-tree-canvas", "ctree-terminal-body",
  // 5. Queue
  "queue-interactive-lab", "queue-input-msg", "queue-btn-enqueue", "queue-btn-dequeue", "queue-btn-peek", "queue-btn-isempty", "queue-btn-reset", "queue-btn-clear", "queue-lane-view", "queue-terminal-body",
  // 6. Stack
  "stack-interactive-lab", "stack-input-val", "stack-btn-push", "stack-btn-pop", "stack-btn-peek", "stack-btn-isempty", "stack-btn-reset", "stack-btn-clear", "stack-vertical-view", "stack-terminal-body"
];
requiredDSLabIds.forEach(id => {
  assert.ok(dsLabHtml.includes(`id="${id}"`), `DS Lab missing element id="${id}"`);
});
assert.strictEqual(/\$(O\([^)]+\))/.test(dsLabHtml), false, "DS Lab HTML must not contain raw unrendered $O(...) LaTeX syntax");
console.log(`  ✔ All 4 HTML pages & all ${requiredDSLabIds.length} DS Lab interactive element IDs verified`);

console.log("\n🎉 PHASE 3.7 FINAL INTEGRATION & VERIFICATION PASSED 100%! 🏆\n");
