/**
 * Test Suite: Phase 3.5 FIFO Queue & Notifications Verification
 * Covers all 11 test cases from Section 6.
 */
const assert = require("assert");

// Load Data Structures
const Queue = require("../js/structures/Queue.js");
const HashTable = require("../js/structures/HashTable.js");
const MaxHeap = require("../js/structures/MaxHeap.js");
const Trie = require("../js/structures/Trie.js");
const CommentTree = require("../js/structures/CommentTree.js");

console.log("=== RUNNING PHASE 3.5 QUEUE & NOTIFICATIONS TESTS ===");

// --------------------------------------------------------------------------
// Tests 1 - 8: Core Queue FIFO Operations & No Array.shift() Check
// --------------------------------------------------------------------------
console.log("\nTests 1-8: Enqueue 3 items, Peek, Dequeue without Array.shift(), Empty, Clear, FIFO order");

// Guard against Array.prototype.shift usage
const originalShift = Array.prototype.shift;
let shiftCalled = false;
Array.prototype.shift = function() {
  shiftCalled = true;
  return originalShift.apply(this, arguments);
};

const q = new Queue();

// 1. Enqueue three notifications
q.enqueue("A user commented on your post.");
q.enqueue("A user replied to your comment.");
q.enqueue("A user upvoted your post.");

assert.strictEqual(q.size(), 3, "Queue size must be 3");
assert.strictEqual(q.isEmpty(), false, "Queue must not be empty");
assert.strictEqual(q.front, 0, "Front index must be 0");
assert.strictEqual(q.rear, 3, "Rear index must be 3");

// 2. Verify first notification is at the front
assert.strictEqual(q.peek(), "A user commented on your post.", "First item must be at front");

// 3. Dequeue one notification
const firstOut = q.dequeue();
assert.strictEqual(firstOut, "A user commented on your post.", "First dequeued must be oldest notification");
assert.strictEqual(shiftCalled, false, "Queue.dequeue() must NOT use Array.prototype.shift()");

// 4. Verify second notification becomes the front
assert.strictEqual(q.peek(), "A user replied to your comment.", "Second item must now be at front");
assert.strictEqual(q.size(), 2, "Queue size must be 2 after 1 dequeue");
assert.strictEqual(q.front, 1, "Front index must advance to 1");

// 5. Test Peek without removing an element
const peekBefore = q.peek();
const sizeBeforePeek = q.size();
assert.strictEqual(peekBefore, "A user replied to your comment.");
assert.strictEqual(q.size(), sizeBeforePeek, "peek() must not change Queue size");

// 8. Verify FIFO order for remaining items
const secondOut = q.dequeue();
const thirdOut = q.dequeue();
assert.strictEqual(secondOut, "A user replied to your comment.");
assert.strictEqual(thirdOut, "A user upvoted your post.");
assert.strictEqual(q.isEmpty(), true, "Queue must be empty after dequeuing all 3 items");
assert.strictEqual(q.front, 0, "Indexes reset cleanly to 0 when Queue empties");
assert.strictEqual(q.rear, 0);

// 6. Test empty Queue safety
assert.strictEqual(q.peek(), null, "peek() on empty Queue returns null");
assert.strictEqual(q.dequeue(), null, "dequeue() on empty Queue returns null");
assert.strictEqual(q.size(), 0);
assert.deepStrictEqual(q.getItems(), []);

// 7. Test Clear Queue
q.enqueue("Notif A");
q.enqueue("Notif B");
assert.strictEqual(q.size(), 2);
q.clear();
assert.strictEqual(q.size(), 0);
assert.strictEqual(q.isEmpty(), true);
assert.strictEqual(q.peek(), null);

// Restore Array.prototype.shift
Array.prototype.shift = originalShift;
console.log("  ✔ Tests 1-8 passed: FIFO order, front/rear pointers, empty safety, clear(), no Array.shift()");

// --------------------------------------------------------------------------
// Setup RedditDS State Environment for Integration Tests (9 - 11)
// --------------------------------------------------------------------------
global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.Trie = Trie;
global.CommentTree = CommentTree;
global.Queue = Queue;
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
// Tests 9 - 10: Website notifications integration, mark-as-read, localStorage persistence
// --------------------------------------------------------------------------
console.log("\nTests 9-10: RedditDS notification Queue triggers, mark-read, dequeue, & localStorage refresh");
assert.ok(state.notificationQueue instanceof Queue, "state.notificationQueue must be a Queue instance");
const initialNotifs = state.getNotifications();
assert.strictEqual(initialNotifs.length, 3, "Initial seeded notification Queue should have 3 alerts");

// Trigger real events:
// A) Comment on a post -> enqueues at Rear
const countBefore = state.notificationQueue.size();
state.addComment("post_4", "Great Capstone Data Structures project!");
assert.strictEqual(state.notificationQueue.size(), countBefore + 1, "Adding comment enqueues notification");

// B) Reply to a comment -> enqueues at Rear
const addedComm = state.addComment("post_4", "Parent comment for reply test");
state.addComment("post_4", "Nested reply triggering notification!", addedComm.id);
assert.strictEqual(state.notificationQueue.size(), countBefore + 3, "Replying enqueues notification");

// C) Upvote a post -> enqueues at Rear
state.toggleVote("post_4", 1);
assert.strictEqual(state.notificationQueue.size(), countBefore + 4, "Upvoting enqueues notification");

const currentList = state.getNotifications();
const newestNotif = currentList[currentList.length - 1];
assert.strictEqual(newestNotif.type, "upvote", "Newest notification at REAR must be the upvote event");

// Mark oldest notification as read WITHOUT removing it or other notifications
const oldestNotif = state.peekNotification();
const sizeBeforeMarkRead = state.notificationQueue.size();
assert.strictEqual(state.markNotificationAsRead(oldestNotif.id), true);
assert.strictEqual(state.notificationQueue.size(), sizeBeforeMarkRead, "Marking read must NOT remove notifications");
assert.strictEqual(state.peekNotification().read, true, "Oldest notification marked as read in Queue");

// Process (Dequeue) the oldest notification explicitly
const dequeuedNotif = state.dequeueNotification();
assert.strictEqual(dequeuedNotif.id, oldestNotif.id, "Dequeue removes exact oldest FRONT notification");
assert.strictEqual(state.notificationQueue.size(), sizeBeforeMarkRead - 1);

// Simulate website refresh (re-hydrate from localStorage)
const expectedAfterRefresh = state.getNotifications().map(n => n.id);
state.notificationQueue = null;
state.notifications = [];
state.init();

assert.ok(state.notificationQueue instanceof Queue, "Queue must be rebuilt on refresh");
assert.deepStrictEqual(
  state.getNotifications().map(n => n.id),
  expectedAfterRefresh,
  "Saved notifications & FIFO order must persist across refresh"
);
console.log("  ✔ Tests 9-10 passed: Comment/Reply/Upvote events, mark-read, dequeue, & localStorage persistence verified");

// --------------------------------------------------------------------------
// Test 11: Regression check on all completed Data Structures & RedditDS features
// --------------------------------------------------------------------------
console.log("\nTest 11: Regression check on Hash Table, Max Heap, Trie, CommentTree, voting, comments, etc.");
assert.ok(state.postTable instanceof HashTable && state.getPostById("post_1").id === "post_1");
const trending = state.getTrendingPosts();
assert.ok(state.trendingHeap instanceof MaxHeap && trending.length > 0);
assert.ok(state.searchTrie instanceof Trie && state.getSearchSuggestions("co", 10).includes("coding"));
assert.ok(state.getCommentTree("post_4") instanceof CommentTree && state.countTotalComments("post_4") > 0);
assert.ok(Array.isArray(state.getSavedPosts()));
assert.ok(Array.isArray(state.getJoinedCommunities()));
assert.ok(Array.isArray(state.getUserPosts()) && Array.isArray(state.getUserComments()));

console.log("  ✔ All 5 implemented Data Structures & Phase 2 features operate seamlessly together");
console.log("\n🎉 ALL 11 PHASE 3.5 QUEUE TESTS PASSED SUCCESSFULLY! 🚶‍♂️\n");
