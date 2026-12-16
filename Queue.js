/**
 * RedditDS - Custom FIFO Queue Implementation
 * Phase 3.5: Academic Data Structures Implementation
 *
 * A manual Queue (First-In, First-Out) implementation from scratch using
 * a plain storage object indexed by `front` and `rear` pointers.
 *
 * Why NOT use Array.shift()?
 * In JavaScript, `array.shift()` removes index 0 and shifts every remaining element
 * one position to the left, taking O(N) linear time.
 * By maintaining explicit `front` and `rear` integer indexes, both `enqueue` and `dequeue`
 * execute in true O(1) constant time!
 *
 * Index Mechanics:
 * - `front`: Index of the oldest element currently waiting at the head of the Queue.
 * - `rear`:  Index where the next incoming element will be inserted at the tail.
 * - `size`:  Calculated in O(1) as `this.rear - this.front`.
 *
 * Theoretical Complexity:
 * - enqueue(element): O(1)
 * - dequeue():        O(1)
 * - peek():           O(1)
 * - isEmpty():        O(1)
 * - size():           O(1)
 * - Space Complexity: O(N) where N is the number of active elements
 */

class Queue {
  /**
   * Initialize an empty Queue with front and rear indexes at 0.
   */
  constructor() {
    // Plain object used as indexed storage slots so we avoid O(N) Array.shift()
    this.items = {};

    // Index of the oldest element (head of the queue)
    this.front = 0;

    // Index of the next available slot at the tail of the queue
    this.rear = 0;
  }

  // ========================================================================
  // 1. Core FIFO Operations - O(1)
  // ========================================================================

  /**
   * Add an element to the rear (tail) of the Queue.
   * Time Complexity: O(1)
   *
   * How it works:
   * 1. Store the element at `this.items[this.rear]`.
   * 2. Advance `this.rear` by 1 so the next item goes right after it.
   *
   * @param {*} element - Element to enqueue
   * @returns {Queue} Returns this Queue instance for chaining
   */
  enqueue(element) {
    if (element === undefined || element === null) {
      return this;
    }

    this.items[this.rear] = element;
    this.rear++;
    return this;
  }

  /**
   * Remove and return the oldest element from the front (head) of the Queue.
   * Time Complexity: O(1) — Does NOT use Array.shift()!
   *
   * How it works:
   * 1. If the Queue is empty, return null safely.
   * 2. Read the element at `this.items[this.front]`.
   * 3. Delete that slot to free memory and advance `this.front` by 1.
   * 4. If `this.front === this.rear` (Queue just became empty), reset both indexes to 0.
   *
   * @returns {*} The front element, or null if Queue is empty
   */
  dequeue() {
    if (this.isEmpty()) {
      return null;
    }

    const frontElement = this.items[this.front];
    delete this.items[this.front];
    this.front++;

    // Reset pointers when Queue becomes completely empty to keep indexes small
    if (this.front === this.rear) {
      this.front = 0;
      this.rear = 0;
    }

    return frontElement;
  }

  /**
   * Return the front element without removing it from the Queue.
   * Time Complexity: O(1)
   *
   * @returns {*} Front element, or null if Queue is empty
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items[this.front];
  }

  // ========================================================================
  // 2. Utility & Inspection Methods
  // ========================================================================

  /**
   * Check whether the Queue has zero elements.
   * Time Complexity: O(1)
   *
   * @returns {boolean}
   */
  isEmpty() {
    return this.rear - this.front === 0;
  }

  /**
   * Return the total number of elements currently in the Queue.
   * Time Complexity: O(1)
   *
   * @returns {number}
   */
  size() {
    return this.rear - this.front;
  }

  /**
   * Remove all elements and reset front and rear indexes back to 0.
   */
  clear() {
    this.items = {};
    this.front = 0;
    this.rear = 0;
  }

  /**
   * Return a safe array copy of all Queue elements in strict FIFO order
   * (oldest at index 0, newest at the end).
   *
   * @returns {Array<*>}
   */
  getItems() {
    const result = [];
    for (let i = this.front; i < this.rear; i++) {
      result.push(this.items[i]);
    }
    return result;
  }

  /**
   * Return internal index metadata for DS Lab visualization and debugging.
   *
   * @returns {{ front: number, rear: number, size: number, slots: Array<{ index: number, value: * }> }}
   */
  getDiagnostics() {
    const slots = [];
    for (let i = this.front; i < this.rear; i++) {
      slots.push({
        index: i,
        value: this.items[i]
      });
    }
    return {
      front: this.front,
      rear: this.rear,
      size: this.size(),
      slots
    };
  }
}

// Universal export for browser window, Web Worker globalThis, and Node.js CommonJS
if (typeof window !== "undefined") {
  window.Queue = Queue;
} else if (typeof globalThis !== "undefined") {
  globalThis.Queue = Queue;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = Queue;
}
