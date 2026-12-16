/**
 * Test Suite: Phase 3.2 Max Heap Verification
 * Covers all 15 test requirements from Part 5.
 */
const assert = require("assert");

// Load Data Structures
const MaxHeap = require("../js/structures/MaxHeap.js");
const HashTable = require("../js/structures/HashTable.js");

console.log("=== RUNNING PHASE 3.2 MAX HEAP TESTS ===");

// --------------------------------------------------------------------------
// Test 1: Insert priorities 10, 30, 20. Expected maximum: 30
// --------------------------------------------------------------------------
console.log("\nTest 1: Insert priorities 10, 30, 20 -> Expected max: 30");
const heap1 = new MaxHeap();
heap1.insert({ id: "p1", priority: 10 });
heap1.insert({ id: "p2", priority: 30 });
heap1.insert({ id: "p3", priority: 20 });
assert.strictEqual(heap1.size(), 3, "Size should be 3");
assert.strictEqual(heap1.peek().priority, 30, "Peek must return 30");
assert.strictEqual(heap1.peek().id, "p2", "Top node must be p2");
console.log("  ✔ Maximum is 30 after bubble-up");

// --------------------------------------------------------------------------
// Test 2: Insert priorities 5, 40, 15, 50, 25. Expected maximum: 50
// --------------------------------------------------------------------------
console.log("\nTest 2: Insert priorities 5, 40, 15, 50, 25 -> Expected max: 50");
const heap2 = new MaxHeap();
[5, 40, 15, 50, 25].forEach((val, i) => {
  heap2.insert({ id: `item_${i}`, priority: val });
});
assert.strictEqual(heap2.size(), 5, "Size should be 5");
assert.strictEqual(heap2.peek().priority, 50, "Peek must return 50");
console.log("  ✔ Maximum is 50 after multiple insertions");

// --------------------------------------------------------------------------
// Test 3: Extract Max repeatedly -> descending order
// --------------------------------------------------------------------------
console.log("\nTest 3: Extract Max repeatedly -> strictly descending order");
const extracted = [];
while (!heap2.isEmpty()) {
  extracted.push(heap2.extractMax().priority);
}
assert.deepStrictEqual(extracted, [50, 40, 25, 15, 5], "Extraction must yield [50, 40, 25, 15, 5]");
assert.strictEqual(heap2.size(), 0, "Heap should be empty after extracting all");
console.log("  ✔ Extracted order strictly descending: " + extracted.join(" -> "));

// --------------------------------------------------------------------------
// Test 4: Duplicate priorities
// --------------------------------------------------------------------------
console.log("\nTest 4: Handle duplicate priorities");
const heapDup = new MaxHeap();
heapDup.insert({ id: "d1", priority: 25, data: { timestamp: 100 } });
heapDup.insert({ id: "d2", priority: 25, data: { timestamp: 200 } });
heapDup.insert({ id: "d3", priority: 25, data: { timestamp: 150 } });
assert.strictEqual(heapDup.size(), 3);
// Ties broken deterministically (d2 has newer timestamp 200)
const topDup = heapDup.extractMax();
assert.strictEqual(topDup.priority, 25);
assert.strictEqual(topDup.id, "d2", "Tie-breaker should prefer newer timestamp");
console.log("  ✔ Duplicate priorities preserved and handled with deterministic tie-breaker");

// --------------------------------------------------------------------------
// Test 5: Negative priorities
// --------------------------------------------------------------------------
console.log("\nTest 5: Handle negative priorities");
const heapNeg = new MaxHeap();
heapNeg.insert({ id: "n1", priority: -50 });
heapNeg.insert({ id: "n2", priority: -10 });
heapNeg.insert({ id: "n3", priority: -30 });
assert.strictEqual(heapNeg.peek().priority, -10, "Highest negative priority is -10");
assert.strictEqual(heapNeg.extractMax().priority, -10);
assert.strictEqual(heapNeg.extractMax().priority, -30);
assert.strictEqual(heapNeg.extractMax().priority, -50);
console.log("  ✔ Negative priorities correctly ordered (-10 > -30 > -50)");

// --------------------------------------------------------------------------
// Test 6: Empty Heap
// --------------------------------------------------------------------------
console.log("\nTest 6: Empty Heap operations");
const heapEmpty = new MaxHeap();
assert.strictEqual(heapEmpty.size(), 0);
assert.strictEqual(heapEmpty.isEmpty(), true);
assert.strictEqual(heapEmpty.peek(), null);
assert.strictEqual(heapEmpty.extractMax(), null);
console.log("  ✔ Empty heap handles peek and extractMax gracefully without errors");

// --------------------------------------------------------------------------
// Test 7: One-element Heap
// --------------------------------------------------------------------------
console.log("\nTest 7: One-element Heap");
const heapSingle = new MaxHeap();
heapSingle.insert({ id: "single", priority: 42 });
assert.strictEqual(heapSingle.size(), 1);
assert.strictEqual(heapSingle.peek().priority, 42);
const extractedSingle = heapSingle.extractMax();
assert.strictEqual(extractedSingle.priority, 42);
assert.strictEqual(heapSingle.isEmpty(), true);
assert.strictEqual(heapSingle.extractMax(), null);
console.log("  ✔ One-element heap extracts cleanly and returns to empty state");

// --------------------------------------------------------------------------
// Test 8: buildHeap bottom-up Floyd algorithm
// --------------------------------------------------------------------------
console.log("\nTest 8: buildHeap bottom-up Floyd algorithm");
const rawElements = [
  { id: "a", priority: 12 },
  { id: "b", priority: 85 },
  { id: "c", priority: 34 },
  { id: "d", priority: 67 },
  { id: "e", priority: 99 },
  { id: "f", priority: 4 }
];
const heapBuild = new MaxHeap();
heapBuild.buildHeap(rawElements);
assert.strictEqual(heapBuild.size(), 6);
assert.strictEqual(heapBuild.peek().priority, 99, "Root must be maximum priority 99");
// Confirm array satisfies Max Heap property: for every i > 0, A[parent] >= A[i]
const arr = heapBuild.getHeapArray();
for (let i = 1; i < arr.length; i++) {
  const p = Math.floor((i - 1) / 2);
  assert.ok(arr[p].priority >= arr[i].priority, `Parent [${p}] (${arr[p].priority}) must be >= child [${i}] (${arr[i].priority})`);
}
console.log("  ✔ buildHeap constructed valid Max Heap in O(N) time");

// --------------------------------------------------------------------------
// Test 9: updatePriority
// --------------------------------------------------------------------------
console.log("\nTest 9: updatePriority (increase and decrease)");
// Increase 'f' from 4 to 150 -> should bubble up to root
const updatedInc = heapBuild.updatePriority("f", 150);
assert.strictEqual(updatedInc, true);
assert.strictEqual(heapBuild.peek().id, "f", "Updated node 'f' should now be at root");
assert.strictEqual(heapBuild.peek().priority, 150);

// Decrease 'f' from 150 down to 2 -> should bubble down from root
const updatedDec = heapBuild.updatePriority("f", 2);
assert.strictEqual(updatedDec, true);
assert.strictEqual(heapBuild.peek().priority, 99, "Root should revert back to 99");

// Update non-existent key
assert.strictEqual(heapBuild.updatePriority("non_existent", 100), false);
console.log("  ✔ updatePriority correctly adjusts node position via bubble-up/down");

// --------------------------------------------------------------------------
// Test 10: remove
// --------------------------------------------------------------------------
console.log("\nTest 10: remove node by ID");
const prevSize = heapBuild.size();
const removed = heapBuild.remove("e"); // priority 99
assert.strictEqual(removed, true);
assert.strictEqual(heapBuild.size(), prevSize - 1);
assert.strictEqual(heapBuild.getHeapArray().some(n => n.id === "e"), false);

// Verify heap property remains valid
const afterRemoveArr = heapBuild.getHeapArray();
for (let i = 1; i < afterRemoveArr.length; i++) {
  const p = Math.floor((i - 1) / 2);
  assert.ok(afterRemoveArr[p].priority >= afterRemoveArr[i].priority);
}
console.log("  ✔ remove() safely removes internal node and restores heap property");

// --------------------------------------------------------------------------
// Setup environment for RedditDS Integration Tests (11 - 15)
// --------------------------------------------------------------------------
global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.localStorage = {
  _store: {},
  getItem: function(k) { return this._store[k] || null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; },
  clear: function() { this._store = {}; }
};

const dataModule = require("../js/data.js");
const state = dataModule.RedditDSState;
const calculateTrendingScore = dataModule.calculateTrendingScore;
state.init();

// --------------------------------------------------------------------------
// Test 11: Verify Trending feed uses Heap and does NOT use Array.prototype.sort
// --------------------------------------------------------------------------
console.log("\nTest 11: Verify Trending feed uses Max Heap extraction ranking");
const originalSort = Array.prototype.sort;
let sortCalledOnPosts = false;

// Mock Array.prototype.sort to verify it is NOT called during getTrendingPosts
Array.prototype.sort = function() {
  sortCalledOnPosts = true;
  return originalSort.apply(this, arguments);
};

const trendingPosts = state.getTrendingPosts();

// Restore sort
Array.prototype.sort = originalSort;

assert.strictEqual(sortCalledOnPosts, false, "getTrendingPosts must NOT call Array.prototype.sort()");
assert.ok(trendingPosts.length > 0, "Trending posts array should not be empty");
assert.ok(state.trendingHeap instanceof MaxHeap, "state.trendingHeap must be an instance of MaxHeap");

// Verify descending order of trending scores
for (let i = 0; i < trendingPosts.length - 1; i++) {
  const score1 = calculateTrendingScore(trendingPosts[i]);
  const score2 = calculateTrendingScore(trendingPosts[i + 1]);
  assert.ok(score1 >= score2, `Trending score at index ${i} (${score1}) must be >= index ${i+1} (${score2})`);
}
console.log("  ✔ Trending feed extracted purely via MaxHeap without Array.prototype.sort()");

// --------------------------------------------------------------------------
// Test 12: Upvote a post and confirm its Trending score and ranking update
// --------------------------------------------------------------------------
console.log("\nTest 12: Upvoting post updates trending score and ranking");
const targetPostId = "post_3"; // Autocomplete post (initially has fewer votes)
const postBefore = state.getPostById(targetPostId);
const initialScore = calculateTrendingScore(postBefore);

// Add massive upvotes to post_3 to observe ranking jump
postBefore.votes += 5000;
state.save();

const newScore = calculateTrendingScore(postBefore);
assert.strictEqual(newScore, initialScore + 5000, "Trending score must increase by the vote delta");

const newTrendingList = state.getTrendingPosts();
assert.strictEqual(newTrendingList[0].id, targetPostId, "Post with +5000 votes must now be #1 in Trending feed");
console.log("  ✔ Upvoted post immediately promoted to #1 in Trending feed via Max Heap");

// --------------------------------------------------------------------------
// Test 13: Add comment and confirm Trending priority updates
// --------------------------------------------------------------------------
console.log("\nTest 13: Adding comment updates Trending priority (+2 points per comment)");
const postForComment = state.getPostById("post_1");
const scoreBeforeComment = calculateTrendingScore(postForComment);

state.addComment("post_1", "Testing trending score increase through new comments.");
const scoreAfterComment = calculateTrendingScore(postForComment);
assert.strictEqual(scoreAfterComment, scoreBeforeComment + 2, "Each comment must add exactly 2 points to trending score");
console.log(`  ✔ Comment added: score increased from ${scoreBeforeComment} to ${scoreAfterComment} (+2 points)`);

// --------------------------------------------------------------------------
// Test 14: Create a new post and confirm it enters Trending feed
// --------------------------------------------------------------------------
console.log("\nTest 14: Creating a brand new post enters Trending feed with Freshness Bonus");
const brandNewPost = {
  id: "post_brand_new_trending",
  communityName: "r/technology",
  title: "Brand New Breaking Tech Post",
  content: "Just published fresh post testing freshness bonus.",
  votes: 10,
  userVote: 0,
  commentsCount: 0,
  timestamp: Date.now() // Brand new
};

state.addPost(brandNewPost);

// Freshness bonus should be maximum (20 points)
const newPostTrendingScore = calculateTrendingScore(brandNewPost);
assert.strictEqual(newPostTrendingScore, 10 + (2 * 0) + 20, "Score should be 10 votes + 0 comments + 20 freshness bonus = 30");

const rankedWithNewPost = state.getTrendingPosts();
const foundInTrending = rankedWithNewPost.find(p => p.id === "post_brand_new_trending");
assert.ok(foundInTrending, "Newly created post must be present in the MaxHeap-ranked trending list");
console.log(`  ✔ Brand-new post entered Trending feed with maximum freshness bonus (Score: ${newPostTrendingScore})`);

// --------------------------------------------------------------------------
// Test 15: State persistence and existing features integrity
// --------------------------------------------------------------------------
console.log("\nTest 15: State persistence and existing features check");
// Re-initialize from storage
state.init();
assert.ok(state.getPostById("post_brand_new_trending"), "Newly created post persists in localStorage / state");
assert.ok(state.postTable instanceof HashTable, "Phase 3.1 Hash Table continues to operate seamlessly");
assert.ok(state.posts.length > 0, "Posts collection intact");
console.log("  ✔ All existing features and state persistence remain fully functional");

console.log("\n🎉 ALL 15 TESTS PASSED SUCCESSFULLY! 🚀\n");
