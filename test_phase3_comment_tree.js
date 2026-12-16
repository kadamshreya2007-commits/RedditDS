/**
 * Test Suite: Phase 3.4 CommentTree (N-ary Tree) & Nested Comments Verification
 * Covers all 10 test requirements from Section 6.
 */
const assert = require("assert");

// Load Data Structures
const CommentTree = require("../js/structures/CommentTree.js");
const HashTable = require("../js/structures/HashTable.js");
const MaxHeap = require("../js/structures/MaxHeap.js");
const Trie = require("../js/structures/Trie.js");

console.log("=== RUNNING PHASE 3.4 COMMENT TREE TESTS ===");

// --------------------------------------------------------------------------
// Tests 1 - 5: Root comment, nested replies, parent-child links, findComment
// --------------------------------------------------------------------------
console.log("\nTests 1-5: Root comment, Reply, Reply-to-Reply, Parent-Child links, Find by ID");
const tree = new CommentTree("post_demo", "Favourite Programming Language?");

// 1. Add root comment
const rootComment = tree.addComment(null, {
  id: "c1",
  content: "Python",
  author: "u/student_1"
});
assert.ok(rootComment, "Root comment must be created");
assert.strictEqual(rootComment.parentId, null, "Root comment parentId must be null");
assert.strictEqual(tree.size(), 1, "Tree size must be 1");

// 2. Add reply to root comment
const reply1 = tree.addComment("c1", {
  id: "r1",
  content: "Why Python?",
  author: "u/student_2"
});
assert.ok(reply1, "Reply 1 must be created");
assert.strictEqual(reply1.parentId, "c1", "Reply 1 parentId must point to 'c1'");
assert.strictEqual(tree.size(), 2, "Tree size must be 2");

// 3. Add reply to the reply
const reply2 = tree.addComment("r1", {
  id: "r2",
  content: "It is beginner-friendly.",
  author: "u/student_1"
});
assert.ok(reply2, "Nested reply 2 must be created");
assert.strictEqual(reply2.parentId, "r1", "Reply 2 parentId must point to 'r1'");
assert.strictEqual(tree.size(), 3, "Tree size must be 3");

// 4. Verify parent-child structure & getReplies()
const rootReplies = tree.getReplies(null);
assert.strictEqual(rootReplies.length, 1);
assert.strictEqual(rootReplies[0].id, "c1");
assert.strictEqual(tree.getReplies("c1").length, 1);
assert.strictEqual(tree.getReplies("c1")[0].id, "r1");
assert.strictEqual(tree.getReplies("r1").length, 1);
assert.strictEqual(tree.getReplies("r1")[0].id, "r2");
assert.strictEqual(rootComment.children[0].children[0].content, "It is beginner-friendly.");

// 5. Search for a comment by ID
const foundR2 = tree.findComment("r2");
assert.ok(foundR2, "findComment('r2') must locate deeply nested reply");
assert.strictEqual(foundR2.content, "It is beginner-friendly.");
assert.strictEqual(tree.findComment("missing_id"), null, "Missing ID returns null");
console.log("  ✔ Tests 1-5 passed: Parent-child hierarchy and findComment() verified");

// --------------------------------------------------------------------------
// Tests 6 - 7: Delete comment with replies & verify entire subtree removed
// --------------------------------------------------------------------------
console.log("\nTests 6-7: Delete parent comment with nested replies -> entire subtree removed");
// Add another root comment so tree doesn't become completely empty
tree.addComment(null, { id: "c2", content: "Java", author: "u/student_3" });
tree.addComment("c2", { id: "r4", content: "Java is good for OOP.", author: "u/student_4" });
assert.strictEqual(tree.size(), 5, "Tree size should be 5 before subtree deletion");

// Delete 'c1' (which has child 'r1' and grandchild 'r2' -> 3 nodes total)
const deleted = tree.deleteComment("c1");
assert.strictEqual(deleted, true, "deleteComment('c1') must return true");
assert.strictEqual(tree.size(), 2, "Tree size must drop from 5 to 2 after removing 3-node subtree");
assert.strictEqual(tree.findComment("c1"), null, "c1 must no longer exist");
assert.strictEqual(tree.findComment("r1"), null, "Child r1 must be removed with c1");
assert.strictEqual(tree.findComment("r2"), null, "Grandchild r2 must be removed with c1");
assert.ok(tree.findComment("c2"), "Sibling branch c2 must remain untouched");
assert.ok(tree.findComment("r4"), "Sibling child r4 must remain untouched");
assert.strictEqual(tree.deleteComment("ROOT"), false, "Root cannot be deleted via deleteComment");
console.log("  ✔ Subtree deletion removed c1 + r1 + r2 cleanly without affecting c2 branch");

// --------------------------------------------------------------------------
// Test 9 (Unit check): Verify DS Lab sample structure & clear()
// --------------------------------------------------------------------------
console.log("\nTest 9: DS Lab Sample Tree structure ('Favourite Programming Language?') & clear()");
const dsLabTree = new CommentTree("demo_post", "Post: Favourite Programming Language?");
dsLabTree.addComment(null, { id: "c1", content: "Python" });
dsLabTree.addComment("c1", { id: "r1", content: "Why Python?" });
dsLabTree.addComment("r1", { id: "r2", content: "It is beginner-friendly." });
dsLabTree.addComment("c1", { id: "r3", content: "Python has many libraries." });
dsLabTree.addComment(null, { id: "c2", content: "Java" });
dsLabTree.addComment("c2", { id: "r4", content: "Java is good for OOP." });

assert.strictEqual(dsLabTree.size(), 6, "DS Lab sample tree must have 6 nodes");
assert.strictEqual(dsLabTree.getReplies("c1").length, 2, "Python has 2 direct replies (Why Python?, Python has many libraries.)");
assert.strictEqual(dsLabTree.getReplies("r1").length, 1, "Why Python? has 1 nested reply");
assert.strictEqual(dsLabTree.getReplies("c2").length, 1, "Java has 1 direct reply");

dsLabTree.clear();
assert.strictEqual(dsLabTree.size(), 0);
assert.strictEqual(dsLabTree.getAllComments().length, 0);
console.log("  ✔ DS Lab sample tree structure and clear() verified");

// --------------------------------------------------------------------------
// Setup RedditDS State Environment for Integration Tests (8 & 10)
// --------------------------------------------------------------------------
global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.Trie = Trie;
global.CommentTree = CommentTree;
global.localStorage = {
  _store: {},
  getItem: function(k) { return this._store[k] || null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; },
  clear: function() { this._store = {}; }
};

const dataModule = require("../js/data.js");
const state = dataModule.RedditDSState;
state.init();

// --------------------------------------------------------------------------
// Test 8: Website integration, adding/deleting comments, and refresh persistence
// --------------------------------------------------------------------------
console.log("\nTest 8: RedditDS CommentTree integration & localStorage persistence after refresh");
const post1Tree = state.getCommentTree("post_1");
assert.ok(post1Tree instanceof CommentTree, "post_1 must have a CommentTree instance");
const initialPost1Count = post1Tree.size();
assert.strictEqual(state.getPostById("post_1").commentsCount, initialPost1Count, "Post comment count matches CommentTree size");

// Add a root comment via RedditDSState
const addedRoot = state.addComment("post_1", "Phase 3.4 CommentTree top-level comment");
assert.ok(addedRoot && addedRoot.id, "addComment must create root comment node");
assert.strictEqual(state.countTotalComments("post_1"), initialPost1Count + 1);

// Add a nested reply to that comment
const addedReply = state.addComment("post_1", "Nested reply under Tree comment", addedRoot.id);
assert.ok(addedReply && addedReply.parentId === addedRoot.id, "Nested reply must link to parentId");
assert.strictEqual(state.countTotalComments("post_1"), initialPost1Count + 2);

// Add a reply to the reply
const addedNestedReply = state.addComment("post_1", "Level-3 reply to reply", addedReply.id);
assert.ok(addedNestedReply && addedNestedReply.parentId === addedReply.id, "Level-3 reply must link to reply parentId");
assert.strictEqual(state.countTotalComments("post_1"), initialPost1Count + 3);

// Simulate full website refresh (wipe in-memory commentTrees and re-init from localStorage)
state.commentTrees = {};
state.comments = {};
state.init();

const restoredTree = state.getCommentTree("post_1");
assert.ok(restoredTree instanceof CommentTree, "CommentTree must be rebuilt on website refresh");
assert.strictEqual(restoredTree.size(), initialPost1Count + 3, "All 3 newly added nested comments must persist after refresh");

const restoredLevel3 = state.findCommentById("post_1", addedNestedReply.id);
assert.ok(restoredLevel3, "Level-3 reply must be searchable inside rebuilt CommentTree after refresh");
assert.strictEqual(restoredLevel3.content, "Level-3 reply to reply");

// Delete the parent comment addedRoot and verify all 3 nodes in that subtree are removed
const deletedFromState = state.deleteComment("post_1", addedRoot.id);
assert.strictEqual(deletedFromState, true);
assert.strictEqual(state.countTotalComments("post_1"), initialPost1Count, "Deleting parent removes all 3 nested comments");
assert.strictEqual(state.findCommentById("post_1", addedNestedReply.id), null, "Nested reply removed along with parent");
console.log("  ✔ Comments, nested replies, localStorage refresh persistence, and subtree deletion verified");

// --------------------------------------------------------------------------
// Test 10: Regression check on Hash Table, Max Heap, Trie, voting, communities, saved, profile
// --------------------------------------------------------------------------
console.log("\nTest 10: Verify all previously implemented Data Structures & features still work");
// Hash Table
assert.ok(state.postTable instanceof HashTable);
assert.strictEqual(state.getPostById("post_1").id, "post_1");
// Max Heap
const trending = state.getTrendingPosts();
assert.ok(state.trendingHeap instanceof MaxHeap && trending.length > 0);
// Trie
assert.ok(state.searchTrie instanceof Trie && state.getSearchSuggestions("co", 10).includes("coding"));
// Voting
const votesBefore = state.getPostById("post_1").votes;
state.toggleVote("post_1", 1);
assert.strictEqual(state.getPostById("post_1").votes, votesBefore + 1);
// Saved posts
const savedBefore = state.getSavedPosts().length;
state.toggleSavePost("post_1");
assert.notStrictEqual(state.getSavedPosts().length, savedBefore);
// Communities
const joinedBefore = state.getJoinedCommunities().length;
state.toggleJoinCommunity("comm_3");
assert.notStrictEqual(state.getJoinedCommunities().length, joinedBefore);
// Profile stats
assert.ok(Array.isArray(state.getUserPosts()) && Array.isArray(state.getUserComments()));

console.log("  ✔ Hash Table, Max Heap, Trie, and all Phase 2 features remain intact");
console.log("\n🎉 ALL 10 PHASE 3.4 COMMENT TREE TESTS PASSED SUCCESSFULLY! 🌿\n");
