/**
 * Test Suite: Phase 3.1 Hash Table Verification
 * Covers all 10 testing requirements from Section 5.
 */
const assert = require("assert");

// 1. Load HashTable
const HashTable = require("../js/structures/HashTable.js");

console.log("=== RUNNING PHASE 3.1 HASH TABLE TESTS ===");

// Test 1: Insert key-value pairs
console.log("Test 1: Insert key-value pairs");
const ht = new HashTable(16);
ht.set("alpha", 100);
ht.set("beta", 200);
ht.set("gamma", 300);
assert.strictEqual(ht.size(), 3, "Size should be 3 after inserting 3 keys");
console.log("  ✔ Inserted 3 key-value pairs, size() === 3");

// Test 2: Get value by key
console.log("Test 2: Get existing key");
assert.strictEqual(ht.get("alpha"), 100, "ht.get('alpha') should return 100");
assert.strictEqual(ht.get("beta"), 200, "ht.get('beta') should return 200");
assert.strictEqual(ht.get("gamma"), 300, "ht.get('gamma') should return 300");
console.log("  ✔ Successfully retrieved values by key");

// Test 3: Get non-existent key
console.log("Test 3: Get non-existent key");
assert.strictEqual(ht.get("delta"), undefined, "ht.get('delta') should return undefined");
assert.strictEqual(ht.get("unknown_key"), undefined, "ht.get('unknown_key') should return undefined");
console.log("  ✔ Missing keys safely return undefined");

// Test 4: Update existing key
console.log("Test 4: Update existing key without increasing size");
ht.set("alpha", 999);
assert.strictEqual(ht.get("alpha"), 999, "ht.get('alpha') should return updated value 999");
assert.strictEqual(ht.size(), 3, "Size must remain 3 after updating an existing key");
console.log("  ✔ Updated existing key value without duplicate entry");

// Test 5: Check has(key)
console.log("Test 5: Check if key exists (has)");
assert.strictEqual(ht.has("alpha"), true, "has('alpha') should be true");
assert.strictEqual(ht.has("beta"), true, "has('beta') should be true");
assert.strictEqual(ht.has("not_there"), false, "has('not_there') should be false");
console.log("  ✔ has() correctly returns true for existing and false for missing keys");

// Test 6 & 7: Delete key and confirm removal
console.log("Test 6 & 7: Delete key and confirm removal");
const deleted = ht.delete("beta");
assert.strictEqual(deleted, true, "delete('beta') should return true");
assert.strictEqual(ht.has("beta"), false, "has('beta') must return false after deletion");
assert.strictEqual(ht.get("beta"), undefined, "get('beta') must return undefined after deletion");
assert.strictEqual(ht.size(), 2, "Size must decrease to 2 after deletion");

const deleteMissing = ht.delete("beta");
assert.strictEqual(deleteMissing, false, "delete non-existent key should return false");
assert.strictEqual(ht.size(), 2, "Size must remain 2");
console.log("  ✔ Successfully deleted key, size reduced, has() and get() confirmed");

// Test 8: Collision handling with predictable pair
console.log("Test 8: Collision handling (separate chaining)");
const collisionTable = new HashTable(16);
const key1 = "cs201";
const key2 = "capstone";

const bucket1 = collisionTable._hash(key1);
const bucket2 = collisionTable._hash(key2);
assert.strictEqual(bucket1, bucket2, `Keys '${key1}' and '${key2}' must map to the same bucket (got ${bucket1} and ${bucket2})`);
assert.strictEqual(bucket1, 3, "Both keys map to bucket index 3");

collisionTable.set(key1, "Lecture Notes");
collisionTable.set(key2, "Final Project");

assert.strictEqual(collisionTable.size(), 2, "Collision table should hold 2 distinct keys");
assert.strictEqual(collisionTable.get(key1), "Lecture Notes", "Should retrieve key1 despite collision");
assert.strictEqual(collisionTable.get(key2), "Final Project", "Should retrieve key2 despite collision");
assert.strictEqual(collisionTable.buckets[3].length, 2, "Bucket 3 must have a separate chain of length 2");

// Delete one of the colliding keys
collisionTable.delete(key1);
assert.strictEqual(collisionTable.get(key1), undefined, "Deleted colliding key should return undefined");
assert.strictEqual(collisionTable.get(key2), "Final Project", "Other colliding key must remain intact");
assert.strictEqual(collisionTable.buckets[3].length, 1, "Bucket 3 chain length should now be 1");
console.log("  ✔ Predictable collision ('cs201' & 'capstone') verified in bucket 3 with separate chaining");

// Test 9: Hash table methods (keys, values, entries, clear)
console.log("Test 9: Helper methods keys(), values(), entries(), clear()");
const helperTable = new HashTable(8);
helperTable.set("k1", "v1");
helperTable.set("k2", "v2");
assert.deepStrictEqual(helperTable.keys().sort(), ["k1", "k2"]);
assert.deepStrictEqual(helperTable.values().sort(), ["v1", "v2"]);
assert.strictEqual(helperTable.entries().length, 2);
helperTable.clear();
assert.strictEqual(helperTable.size(), 0);
assert.strictEqual(helperTable.has("k1"), false);
console.log("  ✔ keys(), values(), entries(), clear() verified");

// Test 10: RedditDS State Integration
console.log("Test 10: RedditDS State Integration");
// Setup mock window & localStorage for data.js
global.window = global;
global.localStorage = {
  _store: {},
  getItem: function(k) { return this._store[k] || null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; },
  clear: function() { this._store = {}; }
};

// Load data.js
require("../js/data.js");

const state = global.RedditDSState;
assert.ok(state, "RedditDSState must exist");
state.init();

assert.ok(state.postTable instanceof HashTable, "state.postTable must be an instance of HashTable");
assert.ok(state.userTable instanceof HashTable, "state.userTable must be an instance of HashTable");
assert.ok(state.usernameTable instanceof HashTable, "state.usernameTable must be an instance of HashTable");

// Verify all initial posts are loaded into postTable
assert.strictEqual(state.postTable.size(), state.posts.length, "postTable size must match state.posts.length");
state.posts.forEach(post => {
  const lookedUp = state.getPostById(post.id);
  assert.strictEqual(lookedUp, post, `getPostById('${post.id}') must return identical post object`);
});
console.log(`  ✔ state.postTable loaded ${state.postTable.size()} posts with O(1) getPostById lookup`);

// Test adding a post updates postTable
const newPost = {
  id: "post_test_999",
  community: "r/technology",
  title: "Test Post for Hash Table",
  content: "Testing HashTable insertion during post creation.",
  author: "u/student_dev",
  authorAvatar: "🧑‍💻",
  tag: "Discussion",
  score: 0,
  userVote: 0,
  commentsCount: 0,
  comments: [],
  createdAt: new Date().toISOString()
};

state.addPost(newPost);
assert.strictEqual(state.postTable.has("post_test_999"), true, "postTable must contain newly added post");
assert.strictEqual(state.getPostById("post_test_999"), newPost, "getPostById must return newly added post");
console.log("  ✔ addPost() updates postTable immediately");

// Test voting uses Hash Table lookup
const votePost = state.getPostById("post_1");
const initialScore = votePost.votes;
state.toggleVote("post_1", 1);
assert.strictEqual(state.getPostById("post_1").votes, initialScore + 1, "Voting must update post votes via getPostById");
console.log("  ✔ toggleVote() operates seamlessly via HashTable lookup");

// Test toggleSavePost uses Hash Table lookup
const isSavedInitial = Boolean(state.getPostById("post_1").saved);
const newSavedStatus = state.toggleSavePost("post_1");
assert.strictEqual(newSavedStatus, !isSavedInitial, "toggleSavePost must return toggled saved state");
assert.strictEqual(state.getPostById("post_1").saved, !isSavedInitial, "toggleSavePost must update post.saved via getPostById");
console.log("  ✔ toggleSavePost() operates seamlessly via HashTable lookup");

// Test addComment uses Hash Table lookup
const commentPost = state.getPostById("post_1");
const initialCommentCount = commentPost.commentsCount;
state.addComment("post_1", "This is an algorithmic comment test.");
assert.strictEqual(state.getPostById("post_1").commentsCount, initialCommentCount + 1, "addComment must update comment count via getPostById");
console.log("  ✔ addComment() operates seamlessly via HashTable lookup");

console.log("\nALL 10 TESTS PASSED SUCCESSFULLY! 🚀");
