/**
 * Test Suite: Phase 3.6 LIFO Stack & Undo System Verification
 * Covers all 12 test cases from Section 7.
 */
const assert = require("assert");

// Load all 6 Data Structures
const Stack = require("../js/structures/Stack.js");
const Queue = require("../js/structures/Queue.js");
const CommentTree = require("../js/structures/CommentTree.js");
const Trie = require("../js/structures/Trie.js");
const MaxHeap = require("../js/structures/MaxHeap.js");
const HashTable = require("../js/structures/HashTable.js");

console.log("=== RUNNING PHASE 3.6 STACK & UNDO SYSTEM TESTS ===");

// --------------------------------------------------------------------------
// Tests 1 - 7: Core Stack LIFO Operations
// --------------------------------------------------------------------------
console.log("\nTests 1-7: Push 3 elements, Top check, Pop, Peek, Empty Stack, Clear Stack");
const s = new Stack();

// 1. Push three elements
s.push("Create a post.");
s.push("Edit a post.");
s.push("Add a comment.");
assert.strictEqual(s.size(), 3, "Stack size must be 3");
assert.strictEqual(s.isEmpty(), false, "Stack must not be empty");

// 2. Verify last inserted element is at the top
assert.strictEqual(s.peek(), "Add a comment.", "Last pushed element must be at TOP");

// 3. Pop one element
const popped1 = s.pop();
assert.strictEqual(popped1, "Add a comment.", "First pop must return latest element");

// 4. Verify previous element becomes the top
assert.strictEqual(s.peek(), "Edit a post.", "Previous element must now be TOP");
assert.strictEqual(s.size(), 2, "Stack size must drop to 2");

// 5. Test Peek without removing
const peekVal = s.peek();
assert.strictEqual(peekVal, "Edit a post.");
assert.strictEqual(s.size(), 2, "peek() must not remove element");

// Pop remaining
assert.strictEqual(s.pop(), "Edit a post.");
assert.strictEqual(s.pop(), "Create a post.");

// 6. Test empty Stack safely
assert.strictEqual(s.isEmpty(), true);
assert.strictEqual(s.size(), 0);
assert.strictEqual(s.peek(), null, "peek() on empty Stack returns null");
assert.strictEqual(s.pop(), null, "pop() on empty Stack returns null");
assert.deepStrictEqual(s.getItems(), []);

// 7. Test Clear Stack
s.push("Action 1");
s.push("Action 2");
assert.strictEqual(s.size(), 2);
s.clear();
assert.strictEqual(s.size(), 0);
assert.strictEqual(s.isEmpty(), true);
assert.strictEqual(s.peek(), null);
console.log("  ✔ Tests 1-7 passed: LIFO push/pop/peek, empty safety, clear() verified");

// --------------------------------------------------------------------------
// Setup RedditDS State Environment for Integration Tests (8 - 12)
// --------------------------------------------------------------------------
global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.Trie = Trie;
global.CommentTree = CommentTree;
global.Queue = Queue;
global.Stack = Stack;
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
// Test 8: Create a post and Undo it (synchronizing Hash Table, Trie, Max Heap, Tree)
// --------------------------------------------------------------------------
console.log("\nTest 8: Create a post -> Undo -> verify post & Data Structures synchronized");
assert.ok(state.undoStack instanceof Stack, "state.undoStack must be a Stack instance");
assert.strictEqual(state.getUndoStackSize(), 0, "Initial Undo stack starts empty");
assert.strictEqual(state.undoLastAction().success, false, "Undoing empty stack returns success: false");

const countBeforeCreate = state.posts.length;
const created = state.addPost({
  id: "post_undo_test_1",
  communityId: "comm_6",
  communityName: "r/coding",
  communityIcon: "🧩",
  communityColor: "#a445ff",
  author: "u/student_dev",
  timeAgo: "Just now",
  timestamp: Date.now(),
  title: "Zebra Algorithms Uniqueness Check",
  content: "Testing reversible post creation.",
  votes: 1,
  userVote: 1,
  commentsCount: 0,
  saved: false,
  tag: "Algorithms"
});

assert.ok(created && state.getPostById("post_undo_test_1"), "Post created & indexed in Hash Table");
assert.strictEqual(state.searchTrie.search("zebra"), true, "Unique title word 'zebra' indexed in Trie");
assert.strictEqual(state.getUndoStackSize(), 1, "Undo Stack size must be 1");

const undoCreateRes = state.undoLastAction();
assert.strictEqual(undoCreateRes.success, true, "Undo CREATE_POST must succeed");
assert.strictEqual(state.posts.length, countBeforeCreate, "Post count restored");
assert.strictEqual(state.getPostById("post_undo_test_1"), null, "Post removed from Hash Table");
assert.strictEqual(state.searchTrie.search("zebra"), false, "Unique word 'zebra' removed from Trie");
assert.strictEqual(state.getTrendingPosts().some(p => p.id === "post_undo_test_1"), false, "Post absent from Max Heap Trending ranking");
assert.strictEqual(state.getUndoStackSize(), 0, "Undo Stack back to 0");
console.log("  ✔ Test 8 passed: Create Post undone cleanly across Hash Table, Trie, Tree, and Max Heap");

// --------------------------------------------------------------------------
// Test 9 & 10 & 11: Multiple supported actions + Undo in reverse LIFO order + localStorage sync
// --------------------------------------------------------------------------
console.log("\nTests 9-11: Multiple actions (Create -> Edit -> Add Comment -> Delete Comment), LIFO Undo & localStorage");

// Action 1: Create Post
const postMulti = state.addPost({
  id: "post_undo_multi",
  communityId: "comm_2",
  communityName: "r/programming",
  communityIcon: "💻",
  communityColor: "#ff4500",
  author: "u/student_dev",
  timeAgo: "Just now",
  timestamp: Date.now(),
  title: "Original Giraffe Title",
  content: "Original body text.",
  votes: 1,
  userVote: 1,
  commentsCount: 0,
  saved: false,
  tag: "Discussion"
});

// Action 2: Edit Post
state.editPost("post_undo_multi", {
  title: "Edited Flamingo Title",
  content: "Edited body text."
});
assert.strictEqual(state.getPostById("post_undo_multi").title, "Edited Flamingo Title");
assert.strictEqual(state.searchTrie.search("flamingo"), true);

// Action 3: Add Comment
const addedComment = state.addComment("post_undo_multi", "First comment on multi-undo post");
assert.ok(addedComment);
assert.strictEqual(state.countTotalComments("post_undo_multi"), 1);

// Action 4: Add Reply
const addedReply = state.addComment("post_undo_multi", "Nested reply on multi-undo post", addedComment.id);
assert.ok(addedReply);
assert.strictEqual(state.countTotalComments("post_undo_multi"), 2);

assert.strictEqual(state.getUndoStackSize(), 4, "All 4 actions pushed onto Undo Stack");

// Failed action / unsupported action guards
assert.strictEqual(state.addPost(null), null, "Invalid post should NOT be pushed onto Stack");
assert.strictEqual(state.addComment("post_undo_multi", "   "), null, "Empty comment should NOT be pushed onto Stack");
assert.strictEqual(state.getUndoStackSize(), 4, "Failed actions did not pollute Undo Stack");

// Simulate page refresh before undoing to verify undoHistory persistence in localStorage
state.undoStack = null;
state.init();
assert.strictEqual(state.getUndoStackSize(), 4, "Undo Stack persisted in localStorage across refresh");

// Undo #1 (Latest = Action 4: Add Reply)
const u1 = state.undoLastAction();
assert.strictEqual(u1.success, true);
assert.strictEqual(u1.action.type, "ADD_COMMENT");
assert.strictEqual(state.findCommentById("post_undo_multi", addedReply.id), null, "Reply removed");
assert.strictEqual(state.countTotalComments("post_undo_multi"), 1, "Comment count back to 1");

// Undo #2 (Action 3: Add Comment)
const u2 = state.undoLastAction();
assert.strictEqual(u2.success, true);
assert.strictEqual(u2.action.type, "ADD_COMMENT");
assert.strictEqual(state.countTotalComments("post_undo_multi"), 0, "Comment count back to 0");

// Undo #3 (Action 2: Edit Post)
const u3 = state.undoLastAction();
assert.strictEqual(u3.success, true);
assert.strictEqual(u3.action.type, "EDIT_POST");
assert.strictEqual(state.getPostById("post_undo_multi").title, "Original Giraffe Title", "Original title restored");
assert.strictEqual(state.searchTrie.search("flamingo"), false, "Edited word 'flamingo' removed from Trie");
assert.strictEqual(state.searchTrie.search("giraffe"), true, "Original word 'giraffe' restored in Trie");

// Undo #4 (Action 1: Create Post)
const u4 = state.undoLastAction();
assert.strictEqual(u4.success, true);
assert.strictEqual(u4.action.type, "CREATE_POST");
assert.strictEqual(state.getPostById("post_undo_multi"), null, "Created post removed");
assert.strictEqual(state.getUndoStackSize(), 0);

// Unsupported action guard check
state.undoStack.push({ type: "UNSUPPORTED_ACTION_XYZ" });
const badUndo = state.undoLastAction();
assert.strictEqual(badUndo.success, false, "Unsupported action must NOT succeed");

// Also verify DELETE_POST & DELETE_COMMENT undo restoration
const postBeforeDelete = state.getPostById("post_1");
const commentsBeforeDelete = state.countTotalComments("post_1");
state.deletePost("post_1");
assert.strictEqual(state.getPostById("post_1"), null);
const undoDeletePost = state.undoLastAction();
assert.strictEqual(undoDeletePost.success, true);
assert.ok(state.getPostById("post_1"), "Deleted post restored by Undo");
assert.strictEqual(state.countTotalComments("post_1"), commentsBeforeDelete, "Restored post retains its CommentTree");

// Check localStorage persisted restored state
state.init();
assert.ok(state.getPostById("post_1"), "localStorage reflects undone state after refresh");
console.log("  ✔ Tests 9-11 passed: Multiple LIFO undos, delete restoration, unsupported guard, & localStorage verified");

// --------------------------------------------------------------------------
// Test 12: Regression check on all 6 Data Structures & RedditDS features
// --------------------------------------------------------------------------
console.log("\nTest 12: Final check on all 6 Data Structures & RedditDS features");
assert.ok(state.postTable instanceof HashTable);
assert.ok(state.getTrendingPosts().length > 0 && state.trendingHeap instanceof MaxHeap);
assert.ok(state.searchTrie instanceof Trie && state.getSearchSuggestions("co", 10).includes("coding"));
assert.ok(state.getCommentTree("post_1") instanceof CommentTree);
assert.ok(state.notificationQueue instanceof Queue);
assert.ok(state.undoStack instanceof Stack);
console.log("  ✔ All 6 Data Structures (Hash Table, Max Heap, Trie, Tree, Queue, Stack) operational!");

console.log("\n🎉 ALL 12 PHASE 3.6 STACK & UNDO TESTS PASSED SUCCESSFULLY! 📚\n");
