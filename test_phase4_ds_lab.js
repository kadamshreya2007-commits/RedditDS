/**
 * Test Suite: Phase 4 Complete DS Lab Visualizer & Dashboard Verification
 * Executes initDSLabPage() and exercises every operation & reset across all 6 visualizers.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

// Minimal DOM Element mock for testing DS Lab JS controllers in Node
class MockClassList {
  constructor() { this._map = {}; }
  add(...cls) { cls.forEach(c => { this._map[c] = true; }); }
  remove(...cls) { cls.forEach(c => { delete this._map[c]; }); }
  toggle(c, force) {
    if (force === undefined) {
      if (this._map[c]) delete this._map[c];
      else this._map[c] = true;
    } else if (force) this._map[c] = true;
    else delete this._map[c];
  }
  contains(c) { return Boolean(this._map[c]); }
}

class MockElement {
  constructor(tag = "div", id = "") {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.value = "";
    this.innerHTML = "";
    this.textContent = "";
    this.className = "";
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.classList = new MockClassList();
    this.listeners = {};
    this.scrollTop = 0;
    this.scrollHeight = 100;
  }
  addEventListener(type, fn) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(fn);
  }
  click() {
    const ev = { target: this, preventDefault: () => {}, stopPropagation: () => {} };
    (this.listeners.click || []).forEach(fn => fn(ev));
  }
  appendChild(child) { this.children.push(child); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  focus() {}
  scrollIntoView() {}
  closest() { return null; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

const elementsById = {};
function regEl(id, tag = "div") {
  elementsById[id] = new MockElement(tag, id);
  return elementsById[id];
}

// Register all DS Lab IDs
[
  "ds-cards-container", "ds-matrix-body", "ds-lab-switcher", "ds-switcher-all-btn",
  // Hash Table
  "hash-table-interactive-lab", "ht-metrics-summary", "ht-input-key", "ht-input-value",
  "ht-btn-set", "ht-btn-get", "ht-btn-has", "ht-btn-delete", "ht-btn-demo-collision",
  "ht-btn-load-posts", "ht-btn-reset", "ht-btn-clear", "ht-terminal-body", "ht-terminal-clear", "ht-buckets-grid",
  // Max Heap
  "max-heap-interactive-lab", "heap-metrics-summary", "heap-input-title", "heap-input-score",
  "heap-btn-insert", "heap-btn-extract", "heap-btn-peek", "heap-btn-build", "heap-btn-load-live",
  "heap-btn-reset", "heap-btn-clear", "heap-terminal-body", "heap-terminal-clear", "heap-tree-view", "heap-array-view",
  // Trie
  "trie-interactive-lab", "trie-metrics-summary", "trie-input-word",
  "trie-btn-insert", "trie-btn-search", "trie-btn-prefix", "trie-btn-suggestions", "trie-btn-delete",
  "trie-btn-reset", "trie-btn-clear", "trie-terminal-body", "trie-terminal-clear",
  "trie-words-count", "trie-word-chips", "trie-suggestions-prefix-label", "trie-suggestions-output", "trie-tree-canvas",
  // Comment Tree
  "comment-tree-interactive-lab", "ctree-metrics-summary", "ctree-input-id", "ctree-input-text",
  "ctree-btn-add-root", "ctree-btn-add-reply", "ctree-btn-find", "ctree-btn-delete",
  "ctree-btn-reset", "ctree-btn-clear", "ctree-terminal-body", "ctree-terminal-clear", "ctree-tree-canvas",
  // Queue
  "queue-interactive-lab", "queue-metrics-summary", "queue-input-msg",
  "queue-btn-enqueue", "queue-btn-dequeue", "queue-btn-peek", "queue-btn-isempty",
  "queue-btn-reset", "queue-btn-clear", "queue-terminal-body", "queue-terminal-clear", "queue-lane-view",
  // Stack
  "stack-interactive-lab", "stack-metrics-summary", "stack-input-val",
  "stack-btn-push", "stack-btn-pop", "stack-btn-peek", "stack-btn-isempty",
  "stack-btn-reset", "stack-btn-clear", "stack-terminal-body", "stack-terminal-clear", "stack-vertical-view"
].forEach(id => regEl(id));

const mainContentEl = new MockElement("main");
const labPanelIds = [
  "hash-table-interactive-lab",
  "max-heap-interactive-lab",
  "trie-interactive-lab",
  "comment-tree-interactive-lab",
  "queue-interactive-lab",
  "stack-interactive-lab"
];
const labPanelEls = labPanelIds.map(id => elementsById[id]);

const switcherBtns = [...labPanelIds, "ALL"].map(target => {
  const b = new MockElement("button");
  b.dataset.labTarget = target;
  return b;
});

const docListeners = {};
global.window = global;
global.window.location = { search: "", hash: "", pathname: "/pages/ds-lab.html" };
global.window.addEventListener = () => {};
global.document = {
  readyState: "complete",
  addEventListener: (type, fn) => {
    if (!docListeners[type]) docListeners[type] = [];
    docListeners[type].push(fn);
  },
  createElement: (tag) => new MockElement(tag),
  getElementById: (id) => elementsById[id] || null,
  querySelector: (sel) => (sel === "main.main-content" ? mainContentEl : null),
  querySelectorAll: (sel) => {
    if (sel === ".ds-lab-interactive-card") return labPanelEls;
    if (sel === ".ds-switcher-btn") return switcherBtns;
    return [];
  }
};
global.localStorage = {
  _store: {},
  getItem: function(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; },
  clear: function() { this._store = {}; }
};

// Load all 6 DS classes + data + ui + app
global.HashTable = require("../js/structures/HashTable.js");
global.MaxHeap = require("../js/structures/MaxHeap.js");
global.Trie = require("../js/structures/Trie.js");
global.CommentTree = require("../js/structures/CommentTree.js");
global.Queue = require("../js/structures/Queue.js");
global.Stack = require("../js/structures/Stack.js");

const dataMod = require("../js/data.js");
global.RedditDSState = dataMod.RedditDSState;
global.StorageService = dataMod.StorageService;
global.calculateTrendingScore = dataMod.calculateTrendingScore;

require("../js/ui.js");
require("../js/app.js");

// Trigger DOMContentLoaded to bootstrap initApp() and initDSLabPage()
(docListeners.DOMContentLoaded || []).forEach(fn => fn());

console.log("=== RUNNING PHASE 4 DS LAB VISUALIZER TESTS ===");

// Verify Dashboard Cards & 6-column Comparison Table
console.log("\n[1/7] Dashboard Cards & Comparison Table");
const cardsHTML = elementsById["ds-cards-container"].innerHTML;
["Hash Table", "Max Heap", "Trie", "Tree (N-ary)", "Queue", "Stack"].forEach(name => {
  assert.ok(cardsHTML.includes(name), `Dashboard must include card for ${name}`);
});
assert.strictEqual((cardsHTML.match(/Open Demonstration/g) || []).length, 6, "All 6 cards must have Open Demonstration button");

const matrixHTML = elementsById["ds-matrix-body"].innerHTML;
assert.strictEqual((matrixHTML.match(/<tr>/g) || []).length, 6, "Comparison table must have 6 rows");
assert.ok(matrixHTML.includes("FIFO (First In, First Out)") && matrixHTML.includes("LIFO (Last In, First Out)"));

// Verify HTML Comparison Table Headers & Common 6-Point Panels in ds-lab.html
const dsLabHtml = fs.readFileSync(path.join(__dirname, "..", "pages/ds-lab.html"), "utf8");
["Type (Linear / Non-linear)", "Main Principle", "Application in RedditDS", "Important Operation", "Time Complexity"].forEach(col => {
  assert.ok(dsLabHtml.includes(col), `Comparison table missing column '${col}'`);
});
assert.strictEqual((dsLabHtml.match(/ds-common-explanation-grid/g) || []).length, 6, "All 6 DS visualizers must have the common 6-point explanation grid");
assert.ok(mainContentEl.classList.contains("ds-lab-tabbed-mode"), "Tabbed mode active by default");
assert.ok(elementsById["hash-table-interactive-lab"].classList.contains("active-lab-panel"), "Hash Table panel active by default");
console.log("  ✔ 6 cards, Open Demonstration buttons, 6-column comparison table & 6 explanation panels verified");

// Helper to read latest terminal line
function lastLog(termId) {
  const ch = elementsById[termId].children;
  return ch.length > 0 ? ch[ch.length - 1].innerHTML : "";
}

// 2. Hash Table Visualizer Operations
console.log("\n[2/7] Hash Table Visualizer Operations");
elementsById["ht-input-key"].value = "demo_key";
elementsById["ht-input-value"].value = "Demo Value";
elementsById["ht-btn-set"].click();
assert.ok(elementsById["ht-buckets-grid"].innerHTML.includes("demo_key"), "Set renders key in bucket grid");
elementsById["ht-input-key"].value = "demo_key";
elementsById["ht-btn-get"].click();
assert.ok(lastLog("ht-terminal-body").includes("Demo Value"), "Get retrieves value");
elementsById["ht-input-key"].value = "demo_key";
elementsById["ht-btn-has"].click();
assert.ok(lastLog("ht-terminal-body").includes("HAS: true"), "Has confirms existence");
elementsById["ht-btn-demo-collision"].click();
assert.ok(elementsById["ht-buckets-grid"].innerHTML.includes("COLLISION"), "Collision demo highlights bucket chain");
elementsById["ht-input-key"].value = "demo_key";
elementsById["ht-btn-delete"].click();
assert.ok(lastLog("ht-terminal-body").includes("DELETE"), "Delete logs removal");
elementsById["ht-btn-load-posts"].click();
assert.ok(elementsById["ht-buckets-grid"].innerHTML.includes("post_1"), "Load live posts populates Hash Table");
elementsById["ht-btn-reset"].click();
assert.ok(elementsById["ht-buckets-grid"].innerHTML.includes("post_001"), "Reset restores default 4 entries");
elementsById["ht-btn-clear"].click();
assert.ok(!elementsById["ht-buckets-grid"].innerHTML.includes("post_001"), "Clear empties buckets");
elementsById["ht-btn-reset"].click();
console.log("  ✔ All Hash Table visualizer operations passed");

// 3. Max Heap Visualizer Operations
console.log("\n[3/7] Max Heap Visualizer Operations");
elementsById["heap-input-title"].value = "Super Viral Post";
elementsById["heap-input-score"].value = "9999";
elementsById["heap-btn-insert"].click();
assert.ok(elementsById["heap-tree-view"].innerHTML.includes("9999"), "Inserted node appears in tree view");
assert.ok(elementsById["heap-array-view"].innerHTML.includes("9999"), "Inserted node appears in array view");
elementsById["heap-btn-peek"].click();
assert.ok(lastLog("heap-terminal-body").includes("9999"), "Peek identifies 9999 as root max");
elementsById["heap-btn-extract"].click();
assert.ok(lastLog("heap-terminal-body").includes("Next root priority"), "ExtractMax bubbles down cleanly");
elementsById["heap-btn-load-live"].click();
assert.ok(elementsById["heap-tree-view"].innerHTML.includes("Quantum silicon"), "Load live RedditDS posts into heap");
elementsById["heap-btn-clear"].click();
assert.ok(elementsById["heap-tree-view"].innerHTML.includes("empty"), "Clear heap empties tree");
elementsById["heap-btn-reset"].click();
assert.ok(elementsById["heap-tree-view"].innerHTML.includes("3950"), "Reset restores default heap");
console.log("  ✔ All Max Heap visualizer operations passed");

// 4. Trie Visualizer Operations
console.log("\n[4/7] Trie Visualizer Operations");
elementsById["trie-input-word"].value = "compiler";
elementsById["trie-btn-insert"].click();
assert.ok(elementsById["trie-word-chips"].innerHTML.includes("compiler"), "Insert adds word chip");
assert.ok(elementsById["trie-tree-canvas"].innerHTML.includes("<svg"), "Trie renders SVG tree");
elementsById["trie-input-word"].value = "comp";
elementsById["trie-btn-suggestions"].click();
assert.ok(elementsById["trie-suggestions-output"].innerHTML.includes("compiler"), "Suggestions include 'compiler'");
elementsById["trie-input-word"].value = "comp";
elementsById["trie-btn-search"].click();
assert.ok(lastLog("trie-terminal-body").includes("false"), "Exact search('comp') returns false");
elementsById["trie-input-word"].value = "comp";
elementsById["trie-btn-prefix"].click();
assert.ok(lastLog("trie-terminal-body").includes("true"), "Prefix search('comp') returns true");
elementsById["trie-input-word"].value = "compiler";
elementsById["trie-btn-delete"].click();
assert.ok(!elementsById["trie-word-chips"].innerHTML.includes("compiler"), "Delete removes word");
elementsById["trie-btn-clear"].click();
assert.strictEqual(elementsById["trie-words-count"].textContent, 0, "Clear sets word count to 0");
elementsById["trie-btn-reset"].click();
assert.strictEqual(elementsById["trie-words-count"].textContent, 6, "Reset restores 6 sample words");
console.log("  ✔ All Trie visualizer operations passed");

// 5. Comment Tree Visualizer Operations
console.log("\n[5/7] Comment Tree Visualizer Operations");
elementsById["ctree-input-text"].value = "C++";
elementsById["ctree-btn-add-root"].click();
assert.ok(elementsById["ctree-tree-canvas"].innerHTML.includes("C++"), "Add Root Comment renders C++ in SVG tree");
elementsById["ctree-input-id"].value = "c3";
elementsById["ctree-input-text"].value = "Fast systems language";
elementsById["ctree-btn-add-reply"].click();
assert.ok(elementsById["ctree-tree-canvas"].innerHTML.includes("Fast systems"), "Add Reply attaches child node");
elementsById["ctree-input-id"].value = "c3";
elementsById["ctree-btn-find"].click();
assert.ok(lastLog("ctree-terminal-body").includes("Found #c3"), "Find Comment locates node by ID");
elementsById["ctree-input-id"].value = "c3";
elementsById["ctree-btn-delete"].click();
assert.ok(!elementsById["ctree-tree-canvas"].innerHTML.includes("Fast systems"), "Delete removes parent & child subtree");
elementsById["ctree-btn-clear"].click();
assert.ok(elementsById["ctree-metrics-summary"].innerHTML.includes(">0<"), "Clear resets tree comments to 0");
elementsById["ctree-btn-reset"].click();
assert.ok(elementsById["ctree-tree-canvas"].innerHTML.includes("Python"), "Reset restores Python & Java sample tree");
console.log("  ✔ All Comment Tree visualizer operations passed");

// 6. Queue Visualizer Operations
console.log("\n[6/7] Queue Visualizer Operations");
elementsById["queue-input-msg"].value = "A user shared your post.";
elementsById["queue-btn-enqueue"].click();
assert.ok(elementsById["queue-lane-view"].innerHTML.includes("A user shared your post."), "Enqueue renders item in lane");
elementsById["queue-btn-peek"].click();
assert.ok(lastLog("queue-terminal-body").includes("A user commented on your post."), "Peek shows oldest front item");
elementsById["queue-btn-dequeue"].click();
assert.ok(lastLog("queue-terminal-body").includes("A user replied to your comment."), "Dequeue advances front to 2nd item");
elementsById["queue-btn-isempty"].click();
assert.ok(lastLog("queue-terminal-body").includes("isEmpty(): false"), "isEmpty reports false");
elementsById["queue-btn-clear"].click();
assert.ok(elementsById["queue-lane-view"].innerHTML.includes("Queue is empty"), "Clear renders empty queue");
elementsById["queue-btn-reset"].click();
assert.ok(elementsById["queue-lane-view"].innerHTML.includes("A user commented on your post."), "Reset restores 3 notifications");
console.log("  ✔ All Queue visualizer operations passed");

// 7. Stack Visualizer Operations
console.log("\n[7/7] Stack Visualizer Operations");
elementsById["stack-input-val"].value = "Delete a post.";
elementsById["stack-btn-push"].click();
assert.ok(elementsById["stack-vertical-view"].innerHTML.includes("Delete a post."), "Push renders element at TOP");
elementsById["stack-btn-peek"].click();
assert.ok(lastLog("stack-terminal-body").includes("Delete a post."), "Peek shows latest pushed action");
elementsById["stack-btn-pop"].click();
assert.ok(lastLog("stack-terminal-body").includes("Add a comment."), "Pop restores previous action as TOP");
elementsById["stack-btn-isempty"].click();
assert.ok(lastLog("stack-terminal-body").includes("isEmpty(): false"), "isEmpty reports false");
elementsById["stack-btn-clear"].click();
assert.ok(elementsById["stack-vertical-view"].innerHTML.includes("Stack is empty"), "Clear empties stack");
elementsById["stack-btn-reset"].click();
assert.ok(elementsById["stack-vertical-view"].innerHTML.includes("Create a post."), "Reset restores 3 sample actions");
console.log("  ✔ All Stack visualizer operations passed");

console.log("\n🎉 ALL PHASE 4 DS LAB VISUALIZER & DASHBOARD TESTS PASSED 100%! 🧪\n");
