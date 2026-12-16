/**
 * RedditDS - Custom Binary Max Heap Implementation
 * Phase 3.2: Academic Data Structures Implementation
 *
 * A manual Max Heap (Priority Queue) implementation represented as a zero-indexed array.
 * Built specifically for RedditDS to power the Trending Feed ranking in O(N log N)
 * without using JavaScript's native Array.prototype.sort().
 *
 * Theoretical Complexity:
 * - peek(): O(1) Constant time
 * - insert(): O(log N) Logarithmic time (bubble-up)
 * - extractMax(): O(log N) Logarithmic time (bubble-down)
 * - buildHeap(): O(N) Linear time (bottom-up Floyd heap construction)
 * - updatePriority(): O(log N) after locating element
 * - Space Complexity: O(N) array storage
 *
 * Why represented as an array?
 * A Binary Heap is a "Complete Binary Tree" (all levels filled except possibly the last,
 * filled left-to-right). This property allows direct indexing in an array without pointer
 * overhead:
 * - parent(i)     = floor((i - 1) / 2)
 * - leftChild(i)  = 2 * i + 1
 * - rightChild(i) = 2 * i + 2
 */

class MaxHeap {
  /**
   * Initialize an empty Max Heap.
   */
  constructor() {
    // Zero-indexed array storing heap nodes: { id, priority, data }
    this.heap = [];
  }

  // ========================================================================
  // 1. Array Index Helper Methods
  // ========================================================================

  /**
   * Compute parent index for node at index i.
   * Formula: floor((i - 1) / 2)
   * Example: i = 1 -> parent = 0; i = 2 -> parent = 0; i = 3 -> parent = 1.
   * @param {number} i
   * @returns {number}
   */
  parentIndex(i) {
    return Math.floor((i - 1) / 2);
  }

  /**
   * Compute left child index for node at index i.
   * Formula: 2 * i + 1
   * @param {number} i
   * @returns {number}
   */
  leftChildIndex(i) {
    return 2 * i + 1;
  }

  /**
   * Compute right child index for node at index i.
   * Formula: 2 * i + 2
   * @param {number} i
   * @returns {number}
   */
  rightChildIndex(i) {
    return 2 * i + 2;
  }

  /**
   * Check if node has a valid parent inside bounds.
   * @param {number} i
   * @returns {boolean}
   */
  hasParent(i) {
    return i > 0 && this.parentIndex(i) >= 0;
  }

  /**
   * Check if node has a valid left child inside bounds.
   * @param {number} i
   * @returns {boolean}
   */
  hasLeftChild(i) {
    return this.leftChildIndex(i) < this.heap.length;
  }

  /**
   * Check if node has a valid right child inside bounds.
   * @param {number} i
   * @returns {boolean}
   */
  hasRightChild(i) {
    return this.rightChildIndex(i) < this.heap.length;
  }

  /**
   * Swap two nodes in the heap array in-place.
   * @param {number} i
   * @param {number} j
   */
  swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }

  // ========================================================================
  // 2. Priority Comparison & Deterministic Tie-Breaker
  // ========================================================================

  /**
   * Compare two nodes based on priority and deterministic tie-breaker.
   * Returns:
   * > 0 if nodeA has higher priority than nodeB
   * < 0 if nodeA has lower priority than nodeB
   * === 0 if both are strictly equal
   *
   * Tie-breaker rule:
   * If priority scores are equal, compare post creation timestamp (newer post wins).
   * If timestamps are also equal or unavailable, compare IDs alphabetically.
   *
   * @param {object} nodeA
   * @param {object} nodeB
   * @returns {number}
   */
  _compare(nodeA, nodeB) {
    if (!nodeA && !nodeB) return 0;
    if (!nodeA) return -1;
    if (!nodeB) return 1;

    const prioA = Number(nodeA.priority) || 0;
    const prioB = Number(nodeB.priority) || 0;

    if (prioA !== prioB) {
      return prioA - prioB;
    }

    // Tie-breaker 1: Creation timestamp (newer wins)
    const timeA = (nodeA.data && typeof nodeA.data.timestamp === "number") ? nodeA.data.timestamp : 0;
    const timeB = (nodeB.data && typeof nodeB.data.timestamp === "number") ? nodeB.data.timestamp : 0;
    if (timeA !== timeB) {
      return timeA - timeB;
    }

    // Tie-breaker 2: String ID comparison for deterministic ordering
    const idA = String(nodeA.id || "");
    const idB = String(nodeB.id || "");
    return idA.localeCompare(idB);
  }

  /**
   * Normalize input into standard heap node: { id, priority, data }
   * @param {object|*} element
   * @param {number} [explicitPriority]
   * @returns {{ id: string, priority: number, data: * }}
   */
  _normalizeElement(element, explicitPriority) {
    if (element === null || element === undefined) {
      return {
        id: `node_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        priority: Number(explicitPriority) || 0,
        data: null
      };
    }

    // If already in { id, priority, data } format
    if (typeof element === "object" && "priority" in element) {
      return {
        id: element.id !== undefined ? String(element.id) : (element.data && element.data.id ? String(element.data.id) : `node_${Date.now()}`),
        priority: Number(element.priority !== undefined ? element.priority : explicitPriority) || 0,
        data: element.data !== undefined ? element.data : element
      };
    }

    // If passed as (post, priority)
    const id = (typeof element === "object" && element.id) ? String(element.id) : String(element);
    return {
      id: id,
      priority: Number(explicitPriority !== undefined ? explicitPriority : (element.priority || 0)) || 0,
      data: element
    };
  }

  // ========================================================================
  // 3. Heap Operations: Insert (Bubble-Up) & Peek
  // ========================================================================

  /**
   * Insert a new element into the Max Heap.
   *
   * Algorithm (Bubble-Up / Percolate-Up):
   * 1. Append new element to the end of the array (preserving Complete Binary Tree property).
   * 2. Compare newly added element with its parent.
   * 3. If new element priority > parent priority, swap them.
   * 4. Repeat upward until the Max Heap property (parent >= child) is satisfied or root is reached.
   *
   * Time Complexity: O(log N)
   *
   * @param {object|*} element - Node or payload
   * @param {number} [priority] - Numeric priority (trending score)
   * @returns {MaxHeap} Returns this heap for method chaining
   */
  insert(element, priority) {
    const node = this._normalizeElement(element, priority);
    this.heap.push(node);
    this._bubbleUp(this.heap.length - 1);
    return this;
  }

  /**
   * Restore Max Heap property upwards starting at given index.
   * @param {number} index
   */
  _bubbleUp(index) {
    let current = index;

    while (this.hasParent(current)) {
      const parent = this.parentIndex(current);

      // If current node has higher priority than its parent, swap them
      if (this._compare(this.heap[current], this.heap[parent]) > 0) {
        this.swap(current, parent);
        current = parent;
      } else {
        // Max Heap property satisfied
        break;
      }
    }
  }

  /**
   * Return the highest priority element without removing it.
   * Time Complexity: O(1)
   * @returns {object|null} The root node or null if heap is empty
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return { ...this.heap[0] };
  }

  // ========================================================================
  // 4. Heap Operations: Extract Max (Bubble-Down)
  // ========================================================================

  /**
   * Remove and return the highest priority element (the root).
   *
   * Algorithm (Bubble-Down / Sift-Down):
   * 1. If heap is empty, return null.
   * 2. If heap has only 1 element, pop and return it.
   * 3. Store root element (max priority) to return at the end.
   * 4. Move the last element in the array to the root position (index 0).
   * 5. Compare current node with its children (left and right).
   * 6. Swap with the LARGER child if the child has higher priority than the parent.
   * 7. Repeat downward until parent >= children or a leaf position is reached.
   *
   * Time Complexity: O(log N)
   *
   * @returns {object|null} The extracted maximum node or null if empty
   */
  extractMax() {
    if (this.isEmpty()) {
      return null;
    }

    if (this.heap.length === 1) {
      return this.heap.pop();
    }

    const maxNode = this.heap[0];

    // Move last element to root position
    this.heap[0] = this.heap.pop();

    // Restore Max Heap property downwards
    this._bubbleDown(0);

    return maxNode;
  }

  /**
   * Restore Max Heap property downwards starting at given index.
   * @param {number} index
   */
  _bubbleDown(index) {
    let current = index;

    while (this.hasLeftChild(current)) {
      let largestChildIndex = this.leftChildIndex(current);
      const rightIndex = this.rightChildIndex(current);

      // If right child exists and has higher priority than left child, select right child
      if (
        this.hasRightChild(current) &&
        this._compare(this.heap[rightIndex], this.heap[largestChildIndex]) > 0
      ) {
        largestChildIndex = rightIndex;
      }

      // If largest child has higher priority than current node, swap them
      if (this._compare(this.heap[largestChildIndex], this.heap[current]) > 0) {
        this.swap(current, largestChildIndex);
        current = largestChildIndex;
      } else {
        // Max Heap property satisfied
        break;
      }
    }
  }

  // ========================================================================
  // 5. Build Heap: Bottom-Up Heapify (Floyd's Algorithm)
  // ========================================================================

  /**
   * Build a Max Heap from an array of elements in O(N) time.
   *
   * Why O(N) instead of O(N log N)?
   * Rather than inserting elements one-by-one from the top (which takes N * log N),
   * Floyd's algorithm starts at the last non-leaf node: floor(N / 2) - 1.
   * All leaf nodes (the bottom half) are already trivial 1-element heaps.
   * We then bubble-down each internal node from bottom to top.
   * Mathematically, sum of node heights equals O(N).
   *
   * @param {Array<object|*>} elements
   * @returns {MaxHeap} Returns this heap for method chaining
   */
  buildHeap(elements) {
    if (!Array.isArray(elements)) {
      this.clear();
      return this;
    }

    // Populate array with normalized nodes
    this.heap = elements.map(el => this._normalizeElement(el));

    if (this.heap.length <= 1) {
      return this;
    }

    // Start from last non-leaf parent node and sift down to root
    const startIdx = Math.floor(this.heap.length / 2) - 1;

    for (let i = startIdx; i >= 0; i--) {
      this._bubbleDown(i);
    }

    return this;
  }

  // ========================================================================
  // 6. Utility & State Methods
  // ========================================================================

  /**
   * Return the current number of elements in the heap.
   * @returns {number}
   */
  size() {
    return this.heap.length;
  }

  /**
   * Check if the heap has no elements.
   * @returns {boolean}
   */
  isEmpty() {
    return this.heap.length === 0;
  }

  /**
   * Clear all elements from the heap.
   */
  clear() {
    this.heap = [];
  }

  /**
   * Return a safe shallow copy of the internal heap array.
   * Used for visualizers, inspector tools, and unit testing.
   * @returns {Array<object>}
   */
  getHeapArray() {
    return this.heap.map(node => ({
      id: node.id,
      priority: node.priority,
      data: node.data
    }));
  }

  // ========================================================================
  // 7. Dynamic Priority Updates & Removal
  // ========================================================================

  /**
   * Update the priority of an existing element by ID and restore heap property.
   * Time Complexity: O(N) search + O(log N) sift
   *
   * @param {string} id - Identifier of the node
   * @param {number} newPriority - New numeric trending score
   * @returns {boolean} True if found and updated, false otherwise
   */
  updatePriority(id, newPriority) {
    const targetId = String(id);
    const index = this.heap.findIndex(n => String(n.id) === targetId);

    if (index === -1) {
      return false;
    }

    const oldPriority = this.heap[index].priority;
    this.heap[index].priority = Number(newPriority) || 0;

    // If priority increased, bubble up; if decreased, bubble down
    if (this.heap[index].priority > oldPriority) {
      this._bubbleUp(index);
    } else if (this.heap[index].priority < oldPriority) {
      this._bubbleDown(index);
    }

    return true;
  }

  /**
   * Remove an element by its ID and restore the Max Heap property.
   * Time Complexity: O(N) search + O(log N) sift
   *
   * @param {string} id - Identifier of the node to remove
   * @returns {boolean} True if found and removed, false otherwise
   */
  remove(id) {
    const targetId = String(id);
    const index = this.heap.findIndex(n => String(n.id) === targetId);

    if (index === -1) {
      return false;
    }

    // If it's the last element, simply pop it
    if (index === this.heap.length - 1) {
      this.heap.pop();
      return true;
    }

    // Swap target element with last element, pop old last, and restore heap
    this.heap[index] = this.heap.pop();

    // Check if we need to bubble down or bubble up
    const parent = this.parentIndex(index);
    if (this.hasParent(index) && this._compare(this.heap[index], this.heap[parent]) > 0) {
      this._bubbleUp(index);
    } else {
      this._bubbleDown(index);
    }

    return true;
  }
}

// Universal export for browser window, Web Worker globalThis, and Node.js CommonJS
if (typeof window !== "undefined") {
  window.MaxHeap = MaxHeap;
} else if (typeof globalThis !== "undefined") {
  globalThis.MaxHeap = MaxHeap;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = MaxHeap;
}
