/**
 * RedditDS - Custom Hash Table Implementation
 * Phase 3.1: Academic Data Structures Implementation
 *
 * A manual Hash Table implementation using separate chaining for collision resolution.
 * Built specifically for RedditDS to provide O(1) average time complexity for:
 * 1. Post lookups by Post ID
 * 2. User lookups by User ID
 * 3. Username lookups by Normalized Username
 *
 * Theoretical Complexity:
 * - Search / Get: O(1) Average, O(N) Worst Case (when all keys collide into one bucket)
 * - Insertion / Set: O(1) Average, O(N) Worst Case
 * - Deletion: O(1) Average, O(N) Worst Case
 * - Space Complexity: O(N + M) where N = entries, M = bucket capacity
 *
 * Collision Resolution: Separate Chaining
 * Each bucket contains an array of [key, value] pairs. When two distinct keys
 * compute to the same bucket index, both entries are stored within that bucket's chain.
 */

class HashTable {
  /**
   * Initialize Hash Table with a fixed or default bucket capacity.
   * @param {number} capacity - Number of buckets (default: 32)
   */
  constructor(capacity = 32) {
    this.capacity = Math.max(4, parseInt(capacity, 10) || 32);
    this.buckets = new Array(this.capacity);

    // Initialize every bucket as an empty chain (array of [key, value] pairs)
    for (let i = 0; i < this.capacity; i++) {
      this.buckets[i] = [];
    }

    // Number of active key-value entries currently stored
    this.count = 0;
  }

  /**
   * Hash Function:
   * Converts a string key into a valid bucket index within [0, capacity - 1].
   *
   * Algorithm (Polynomial Rolling Hash):
   * 1. Iterates through each character code in the key string.
   * 2. Multiplies accumulator by prime number 31 (helps disperse anagrams and sequential keys).
   * 3. Adds character ASCII value and applies modulo to fit within bucket array bounds.
   *
   * @param {string|number} key - The lookup key
   * @returns {number} Integer bucket index in range [0, capacity - 1]
   */
  _hash(key) {
    const strKey = String(key);
    let hash = 0;
    const PRIME = 31;

    for (let i = 0; i < strKey.length; i++) {
      hash = (hash * PRIME + strKey.charCodeAt(i)) % this.capacity;
    }

    return Math.abs(hash);
  }

  /**
   * Public hash method alias for external diagnostics & demonstrations.
   * @param {string|number} key
   * @returns {number}
   */
  hash(key) {
    return this._hash(key);
  }

  /**
   * Insert or update a key-value pair in the Hash Table.
   *
   * Separate Chaining Mechanism:
   * 1. Computes bucket index using `_hash(key)`.
   * 2. Inspects bucket chain:
   *    - If key already exists: updates its value (prevents duplicates).
   *    - If key does not exist: appends [key, value] and increments count.
   *
   * @param {string} key - Unique key identifier
   * @param {*} value - Associated value to store
   * @returns {HashTable} Returns this instance for method chaining
   */
  set(key, value) {
    if (key === null || key === undefined || (typeof key === "string" && key.trim() === "")) {
      throw new Error("HashTable.set: Key cannot be null, undefined, or an empty string.");
    }

    const index = this._hash(key);
    const bucket = this.buckets[index];

    // Check if key already exists in bucket chain -> Update existing
    for (let i = 0; i < bucket.length; i++) {
      if (bucket[i][0] === key) {
        bucket[i][1] = value;
        return this;
      }
    }

    // Key does not exist in chain -> Insert new entry
    bucket.push([key, value]);
    this.count++;

    return this;
  }

  /**
   * Retrieve value associated with a key.
   *
   * @param {string} key - Key to look up
   * @returns {*} Associated value, or undefined if not found
   */
  get(key) {
    if (key === null || key === undefined || key === "") {
      return undefined;
    }

    const index = this._hash(key);
    const bucket = this.buckets[index];

    // Scan bucket chain linearly
    for (let i = 0; i < bucket.length; i++) {
      if (bucket[i][0] === key) {
        return bucket[i][1];
      }
    }

    return undefined;
  }

  /**
   * Check if a key exists in the Hash Table.
   *
   * @param {string} key - Key to verify
   * @returns {boolean} True if key exists, false otherwise
   */
  has(key) {
    if (key === null || key === undefined || key === "") {
      return false;
    }

    const index = this._hash(key);
    const bucket = this.buckets[index];

    for (let i = 0; i < bucket.length; i++) {
      if (bucket[i][0] === key) {
        return true;
      }
    }

    return false;
  }

  /**
   * Remove a key and its associated value from the Hash Table.
   *
   * @param {string} key - Key to remove
   * @returns {boolean} True if entry was removed, false if key was not found
   */
  delete(key) {
    if (key === null || key === undefined || key === "") {
      return false;
    }

    const index = this._hash(key);
    const bucket = this.buckets[index];

    for (let i = 0; i < bucket.length; i++) {
      if (bucket[i][0] === key) {
        bucket.splice(i, 1);
        this.count--;
        return true;
      }
    }

    return false;
  }

  /**
   * Remove all entries and reset bucket chains.
   */
  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.buckets[i] = [];
    }
    this.count = 0;
  }

  /**
   * Get total number of active entries currently stored.
   * @returns {number} Active entry count
   */
  size() {
    return this.count;
  }

  /**
   * Return an array of all keys stored in the Hash Table.
   * @returns {string[]} Array of keys
   */
  keys() {
    const allKeys = [];
    for (let i = 0; i < this.capacity; i++) {
      const bucket = this.buckets[i];
      for (let j = 0; j < bucket.length; j++) {
        allKeys.push(bucket[j][0]);
      }
    }
    return allKeys;
  }

  /**
   * Return an array of all values stored in the Hash Table.
   * @returns {Array} Array of values
   */
  values() {
    const allValues = [];
    for (let i = 0; i < this.capacity; i++) {
      const bucket = this.buckets[i];
      for (let j = 0; j < bucket.length; j++) {
        allValues.push(bucket[j][1]);
      }
    }
    return allValues;
  }

  /**
   * Return an array of all [key, value] pairs stored in the Hash Table.
   * @returns {Array<[string, *]>} Array of [key, value] pairs
   */
  entries() {
    const allEntries = [];
    for (let i = 0; i < this.capacity; i++) {
      const bucket = this.buckets[i];
      for (let j = 0; j < bucket.length; j++) {
        allEntries.push([bucket[j][0], bucket[j][1]]);
      }
    }
    return allEntries;
  }

  /**
   * Calculate current load factor: alpha = count / capacity.
   * In academic terms: alpha < 0.75 ensures O(1) performance.
   * @returns {number} Load factor float
   */
  getLoadFactor() {
    return Number((this.count / this.capacity).toFixed(3));
  }

  /**
   * Get collision count: entries that share a bucket beyond the first entry.
   * @returns {number} Number of collided entries
   */
  getCollisionCount() {
    let collisions = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (this.buckets[i].length > 1) {
        collisions += (this.buckets[i].length - 1);
      }
    }
    return collisions;
  }

  /**
   * Detailed diagnostic snapshot of all buckets.
   * Used for the DS Lab visualizer and testing demonstrations.
   * @returns {Array<{ index: number, count: number, entries: Array<[string, *]> }>}
   */
  getDiagnostics() {
    const snapshot = [];
    for (let i = 0; i < this.capacity; i++) {
      snapshot.push({
        index: i,
        count: this.buckets[i].length,
        entries: this.buckets[i].map(e => ({ key: e[0], value: e[1] }))
      });
    }
    return snapshot;
  }

  /**
   * Compute hash details and collision diagnostics for a given key.
   * @param {string} key
   * @returns {{ key: string, bucketIndex: number, chainLength: number, chainPosition: number, exists: boolean, value: * }}
   */
  inspectKey(key) {
    const bucketIndex = this._hash(key);
    const chain = this.buckets[bucketIndex] || [];
    let chainPosition = -1;
    let foundValue = undefined;

    for (let i = 0; i < chain.length; i++) {
      if (chain[i][0] === String(key)) {
        chainPosition = i;
        foundValue = chain[i][1];
        break;
      }
    }

    return {
      key: String(key),
      bucketIndex,
      chainLength: chain.length,
      chainPosition,
      exists: chainPosition !== -1,
      value: foundValue
    };
  }
}

// Global accessibility across browser and Node.js testing environments
if (typeof window !== "undefined") {
  window.HashTable = HashTable;
}
if (typeof globalThis !== "undefined") {
  globalThis.HashTable = HashTable;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = HashTable;
}
