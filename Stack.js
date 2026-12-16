/**
 * RedditDS - Custom LIFO Stack Implementation
 * Phase 3.6: Academic Data Structures Implementation
 *
 * A manual Stack (Last-In, First-Out) implementation from scratch using
 * an internal array with explicit top-of-stack semantics.
 * Built specifically for RedditDS to power the real-time Undo system.
 *
 * LIFO Principle:
 * - Elements are always added (`push`) and removed (`pop`) from the TOP end only.
 * - The most recently performed action sits at `top` (index `items.length - 1`)
 *   and is therefore the first action reversed when Undo is triggered.
 *
 * Theoretical Complexity:
 * - push(element): O(1) Amortized constant time
 * - pop():         O(1) Constant time
 * - peek():        O(1) Constant time
 * - isEmpty():     O(1) Constant time
 * - size():        O(1) Constant time
 * - Space Complexity: O(N) where N is the number of stored elements
 */

class Stack {
  /**
   * Initialize an empty Stack.
   */
  constructor() {
    // Internal sequential storage where index (length - 1) is the TOP of the stack
    this.items = [];
  }

  // ========================================================================
  // 1. Core LIFO Operations - O(1)
  // ========================================================================

  /**
   * Push a new element onto the TOP of the Stack.
   * Time Complexity: O(1)
   *
   * @param {*} element - Element or action record to push
   * @returns {Stack} Returns this Stack instance for method chaining
   */
  push(element) {
    if (element === undefined || element === null) {
      return this;
    }
    this.items.push(element);
    return this;
  }

  /**
   * Remove and return the TOP element from the Stack.
   * Time Complexity: O(1)
   *
   * @returns {*} The top element, or null if the Stack is empty
   */
  pop() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items.pop();
  }

  /**
   * Return the TOP element without removing it from the Stack.
   * Time Complexity: O(1)
   *
   * @returns {*} Top element, or null if the Stack is empty
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items[this.items.length - 1];
  }

  // ========================================================================
  // 2. Utility & Inspection Methods
  // ========================================================================

  /**
   * Check whether the Stack contains zero elements.
   * Time Complexity: O(1)
   *
   * @returns {boolean}
   */
  isEmpty() {
    return this.items.length === 0;
  }

  /**
   * Return the number of elements currently stored in the Stack.
   * Time Complexity: O(1)
   *
   * @returns {number}
   */
  size() {
    return this.items.length;
  }

  /**
   * Remove all elements from the Stack.
   */
  clear() {
    this.items = [];
  }

  /**
   * Return a safe shallow copy of Stack elements ordered from Bottom (index 0)
   * to Top (last index).
   *
   * @returns {Array<*>}
   */
  getItems() {
    return [...this.items];
  }

  /**
   * Return internal stack diagnostics for DS Lab visualization.
   * @returns {{ size: number, topIndex: number, items: Array<*> }}
   */
  getDiagnostics() {
    return {
      size: this.items.length,
      topIndex: this.items.length - 1,
      items: this.getItems()
    };
  }
}

// Universal export for browser window, Web Worker globalThis, and Node.js CommonJS
if (typeof window !== "undefined") {
  window.Stack = Stack;
} else if (typeof globalThis !== "undefined") {
  globalThis.Stack = Stack;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = Stack;
}
