/**
 * Test Suite: Phase 3.3 Trie (Prefix Tree) & Search Autocomplete Verification
 * Covers all 13 test cases from Section 6.
 */
const assert = require("assert");

// Load Data Structures
const Trie = require("../js/structures/Trie.js");
const HashTable = require("../js/structures/HashTable.js");
const MaxHeap = require("../js/structures/MaxHeap.js");

console.log("=== RUNNING PHASE 3.3 TRIE & AUTOCOMPLETE TESTS ===");

// --------------------------------------------------------------------------
// Tests 1 - 5: Insert, Search Complete Word, Search Prefix
// --------------------------------------------------------------------------
console.log("\nTests 1-5: Insert 'code' & 'coding', verify search vs startsWith");
const trie = new Trie();
assert.strictEqual(trie.insert("code"), true, "Insert 'code' should return true");
assert.strictEqual(trie.insert("coding"), true, "Insert 'coding' should return true");
assert.strictEqual(trie.size(), 2, "Trie size should be 2");

assert.strictEqual(trie.search("code"), true, "search('code') must return true");
assert.strictEqual(trie.search("cod"), false, "search('cod') must return false when only 'code'/'coding' inserted");
assert.strictEqual(trie.startsWith("cod"), true, "startsWith('cod') must return true");
console.log("  ✔ Tests 1-5 passed: search('code')=true, search('cod')=false, startsWith('cod')=true");

// --------------------------------------------------------------------------
// Test 6: Get suggestions for 'co'
// --------------------------------------------------------------------------
console.log("\nTest 6: Get suggestions for 'co'");
trie.insert("college");
trie.insert("computer");
trie.insert("community");
trie.insert("communication");
trie.insert("algorithms"); // Should NOT appear for 'co'

const coSuggestions = trie.getSuggestions("co", 10);
assert.deepStrictEqual(
  coSuggestions,
  ["code", "coding", "college", "communication", "community", "computer"],
  "Suggestions for 'co' must return all 6 matching 'co*' words alphabetically"
);
const codSuggestions = trie.getSuggestions("cod", 10);
assert.deepStrictEqual(codSuggestions, ["code", "coding"], "More specific prefix 'cod' narrows suggestions");
console.log("  ✔ Suggestions for 'co': [" + coSuggestions.join(", ") + "]");
console.log("  ✔ Specific prefix 'cod': [" + codSuggestions.join(", ") + "]");

// --------------------------------------------------------------------------
// Test 7: Case-insensitive searching ('CODE')
// --------------------------------------------------------------------------
console.log("\nTest 7: Case-insensitive search & suggestions ('CODE', 'CoL')");
assert.strictEqual(trie.search("CODE"), true, "search('CODE') must return true");
assert.strictEqual(trie.startsWith("COD"), true, "startsWith('COD') must return true");
assert.deepStrictEqual(trie.getSuggestions("CoL", 5), ["college"], "getSuggestions('CoL') must find 'college'");
console.log("  ✔ Case-insensitive operations verified");

// --------------------------------------------------------------------------
// Test 8: Insert duplicate words & empty input safety
// --------------------------------------------------------------------------
console.log("\nTest 8: Duplicate words & empty inputs");
const sizeBeforeDup = trie.size();
assert.strictEqual(trie.insert("code"), false, "Inserting duplicate 'code' must return false");
assert.strictEqual(trie.insert("CODE"), false, "Inserting duplicate 'CODE' must return false");
assert.strictEqual(trie.size(), sizeBeforeDup, "Size must not increase on duplicates");
assert.strictEqual(trie.insert(""), false, "Empty string insert safely ignored");
assert.strictEqual(trie.insert("   "), false, "Whitespace insert safely ignored");
assert.strictEqual(trie.search(""), false, "Empty search returns false");
assert.strictEqual(trie.startsWith(""), false, "Empty startsWith returns false");
assert.deepStrictEqual(trie.getSuggestions("", 5), [], "Empty prefix returns []");
console.log("  ✔ Duplicates ignored and empty inputs handled safely");

// --------------------------------------------------------------------------
// Test 9: Delete word and verify shared prefixes still work
// --------------------------------------------------------------------------
console.log("\nTest 9: Delete 'coding' and verify shared prefix 'cod' & 'code' still work");
const sizeBeforeDelete = trie.size();
assert.strictEqual(trie.delete("coding"), true, "delete('coding') must return true");
assert.strictEqual(trie.size(), sizeBeforeDelete - 1, "Size must decrease by 1");
assert.strictEqual(trie.search("coding"), false, "search('coding') must be false after deletion");
assert.strictEqual(trie.search("code"), true, "Sibling word 'code' must still exist");
assert.strictEqual(trie.startsWith("cod"), true, "Shared prefix 'cod' must still return true");
assert.deepStrictEqual(trie.getSuggestions("cod", 5), ["code"], "Suggestions for 'cod' should now only include 'code'");
assert.strictEqual(trie.delete("nonexistent"), false, "Deleting non-existent word returns false");
console.log("  ✔ Delete pruned 'coding' cleanly while keeping shared prefix 'cod' & 'code'");

// --------------------------------------------------------------------------
// Setup RedditDS State Environment for Integration Tests (10 - 13)
// --------------------------------------------------------------------------
global.window = global;
global.HashTable = HashTable;
global.MaxHeap = MaxHeap;
global.Trie = Trie;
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
// Test 10: Check initial Trie indexing + create new post & verify title indexed
// --------------------------------------------------------------------------
console.log("\nTest 10: Initial RedditDS Trie index + creating new post indexes its title");
assert.ok(state.searchTrie instanceof Trie, "state.searchTrie must be a Trie instance");
const initialCoSuggestions = state.getSearchSuggestions("co", 15);
console.log("  Initial RedditDS 'co' suggestions:", initialCoSuggestions);
["coding", "college", "community", "computer"].forEach(expectedWord => {
  assert.ok(
    initialCoSuggestions.includes(expectedWord),
    `Expected '${expectedWord}' in initial RedditDS 'co' suggestions`
  );
});

const createdPost = state.addPost({
  id: "post_trie_test_1",
  communityId: "comm_2",
  communityName: "r/programming",
  communityIcon: "💻",
  communityColor: "#ff4500",
  author: "u/student_dev",
  timeAgo: "Just now",
  timestamp: Date.now(),
  title: "Mastering Quantum Cryptography and Coroutines in TypeScript",
  content: "Exploring async coroutines and cryptography.",
  votes: 5,
  userVote: 0,
  commentsCount: 0,
  saved: false,
  tag: "Algorithms"
});

assert.strictEqual(state.searchTrie.search("coroutines"), true, "New post title word 'coroutines' must be indexed in Trie");
assert.strictEqual(state.searchTrie.search("cryptography"), true, "New post title word 'cryptography' must be indexed in Trie");
assert.ok(state.getSearchSuggestions("coro", 5).includes("coroutines"), "Autocomplete must suggest 'coroutines'");

// Also verify deletePost removes unique stale word
state.deletePost(createdPost.id);
assert.strictEqual(state.searchTrie.search("coroutines"), false, "Deleting post must purge stale word 'coroutines' from Trie");
assert.strictEqual(state.searchTrie.search("coding"), true, "Existing shared word 'coding' must still remain indexed");
console.log("  ✔ New post indexed and deleted post cleaned up without stale suggestions");

// --------------------------------------------------------------------------
// Test 11: Select autocomplete suggestion & verify actual search matching works
// --------------------------------------------------------------------------
console.log("\nTest 11: Verify autocomplete suggestion executes real post search");
// Re-add a post with unique searchable keyword for search verification
state.addPost({
  id: "post_trie_search_check",
  communityId: "comm_6",
  communityName: "r/coding",
  communityIcon: "🧩",
  communityColor: "#a445ff",
  author: "u/student_dev",
  timeAgo: "Just now",
  timestamp: Date.now(),
  title: "Compiler Design Basics for Beginners",
  content: "Lexers, parsers, and abstract syntax trees.",
  votes: 12,
  userVote: 0,
  commentsCount: 0,
  saved: false,
  tag: "Tutorial"
});

const compSuggestions = state.getSearchSuggestions("comp", 10);
assert.ok(compSuggestions.includes("compiler"), "Suggestion list for 'comp' must include 'compiler'");
const selectedWord = "compiler";
const matchedPosts = state.posts.filter(p =>
  (p.title && p.title.toLowerCase().includes(selectedWord)) ||
  (p.content && p.content.toLowerCase().includes(selectedWord)) ||
  (p.communityName && p.communityName.toLowerCase().includes(selectedWord)) ||
  (p.author && p.author.toLowerCase().includes(selectedWord)) ||
  (p.tag && p.tag.toLowerCase().includes(selectedWord))
);
assert.strictEqual(matchedPosts.length, 1, "Searching selected suggestion 'compiler' must find the matching post");
assert.strictEqual(matchedPosts[0].id, "post_trie_search_check");
console.log("  ✔ Selected suggestion 'compiler' accurately matched target post");

// --------------------------------------------------------------------------
// Test 12: Simulate website refresh -> Trie rebuilt from localStorage
// --------------------------------------------------------------------------
console.log("\nTest 12: Simulate website refresh & verify Trie rebuilt from localStorage");
state.searchTrie = null; // Wipe in-memory Trie
state.init(); // Re-hydrate from localStorage
assert.ok(state.searchTrie instanceof Trie, "Trie must be rebuilt on init()");
assert.strictEqual(state.searchTrie.search("compiler"), true, "Persisted post title word 'compiler' must be re-indexed after refresh");
assert.ok(state.getSearchSuggestions("co", 15).includes("coding"), "Default & persisted words must be available after refresh");
console.log("  ✔ Trie successfully rebuilt from localStorage on simulated refresh");

// --------------------------------------------------------------------------
// Test 13: Verify Hash Table, Max Heap, voting, comments, communities, saved, profile
// --------------------------------------------------------------------------
console.log("\nTest 13: Regression check on Hash Table, Max Heap, voting, comments, communities, saved, profile");
// Hash Table
assert.ok(state.postTable instanceof HashTable);
assert.strictEqual(state.getPostById("post_1").id, "post_1", "Hash Table lookup intact");
// Max Heap
const trending = state.getTrendingPosts();
assert.ok(state.trendingHeap instanceof MaxHeap);
assert.ok(trending.length > 0, "Max Heap trending ranking intact");
// Voting
const beforeVotes = state.getPostById("post_1").votes;
state.toggleVote("post_1", 1);
assert.strictEqual(state.getPostById("post_1").votes, beforeVotes + 1, "Voting intact");
// Comments
const comment = state.addComment("post_1", "Trie autocomplete test comment");
assert.ok(comment && comment.id, "Adding comment intact");
// Communities
const joinedBefore = state.getJoinedCommunities().length;
state.toggleJoinCommunity("comm_3");
assert.notStrictEqual(state.getJoinedCommunities().length, joinedBefore, "Join/leave community intact");
// Saved posts
const savedBefore = state.getSavedPosts().length;
state.toggleSavePost("post_1");
assert.notStrictEqual(state.getSavedPosts().length, savedBefore, "Save/unsave post intact");
// Profile stats helpers
assert.ok(Array.isArray(state.getUserPosts()), "Profile getUserPosts intact");
assert.ok(Array.isArray(state.getUserComments()), "Profile getUserComments intact");

console.log("  ✔ All existing Data Structures (Hash Table, Max Heap) and Phase 2 features passed");
console.log("\n🎉 ALL 13 PHASE 3.3 TRIE TESTS PASSED SUCCESSFULLY! 🌲\n");
