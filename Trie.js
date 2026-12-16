/**
 * RedditDS - Custom Trie (Prefix Tree) Implementation
 * Phase 3.3: Academic Data Structures Implementation
 *
 * A manual Trie (pronounced "try", from reTRIEval) implementation from scratch.
 * Built specifically for RedditDS to power real-time Search Autocomplete in O(L) time,
 * where L is the length of the search word or prefix (independent of total stored words).
 *
 * Theoretical Complexity:
 * - insert(word):            O(L) where L = word.length
 * - search(word):            O(L) where L = word.length
 * - startsWith(prefix):      O(L) where L = prefix.length
 * - getSuggestions(prefix):  O(L + K) where L = prefix.length, K = characters in matching subtree
 * - delete(word):            O(L) where L = word.length
 * - Space Complexity:        O(N * L) in worst case, much less when prefixes are shared
 *
 * Constraints:
 * - Uses character-by-character TrieNode objects.
 * - Uses a plain JavaScript object `{}` for children (no Map, no external libraries).
 * - Case-insensitive normalization (stores and matches lowercase characters).
 */

/**
 * Represents a single character node inside the Trie.
 */
class TrieNode {
  constructor(char = "") {
    // Character stored at this edge/node ("" for root)
    this.char = char;

    // Plain JavaScript object mapping character -> child TrieNode
    // Example: { 'c': TrieNode, 'r': TrieNode }
    this.children = {};

    // True if a complete inserted word ends at this node
    this.isEndOfWord = false;
  }
}

/**
 * Trie (Prefix Tree) Data Structure for fast word & prefix lookups.
 */
class Trie {
  /**
   * Initialize an empty Trie with a root node.
   */
  constructor() {
    this.root = new TrieNode("");
    // Tracks total number of unique complete words currently stored
    this.wordCount = 0;
  }

  /**
   * Normalize input text for safe, case-insensitive operations.
   * Trims extra spaces and converts to lowercase.
   *
   * @param {string} text
   * @returns {string}
   */
  _normalize(text) {
    if (typeof text !== "string") {
      return "";
    }
    return text.trim().toLowerCase();
  }

  // ========================================================================
  // 1. Insert Word - O(L)
  // ========================================================================

  /**
   * Insert a word into the Trie character by character.
   *
   * How it works:
   * 1. Normalize the word (lowercase, trimmed). Ignore empty strings.
   * 2. Start at the root node.
   * 3. For each character in the word:
   *    - If the current node does not have a child for that character, create one.
   *    - Move to that child node.
   * 4. After the last character, mark `isEndOfWord = true`.
   * 5. Only increment `wordCount` if this word was not already stored (prevents duplicates).
   *
   * @param {string} word - Word to insert
   * @returns {boolean} True if a new word was added, false if empty or duplicate
   */
  insert(word) {
    const cleanWord = this._normalize(word);
    if (!cleanWord) {
      return false;
    }

    let currentNode = this.root;

    for (let i = 0; i < cleanWord.length; i++) {
      const char = cleanWord[i];

      // Create child node if character path does not exist yet
      if (!Object.prototype.hasOwnProperty.call(currentNode.children, char)) {
        currentNode.children[char] = new TrieNode(char);
      }

      // Move down to the child node
      currentNode = currentNode.children[char];
    }

    // Handle duplicate words safely: only count if not already marked as end of word
    if (currentNode.isEndOfWord) {
      return false;
    }

    currentNode.isEndOfWord = true;
    this.wordCount++;
    return true;
  }

  // ========================================================================
  // 2. Search Exact Word & Prefix - O(L)
  // ========================================================================

  /**
   * Helper to traverse down the Trie following a given string.
   * Returns the final TrieNode if the full path exists, or null if broken.
   *
   * @param {string} text
   * @returns {TrieNode|null}
   */
  _traverse(text) {
    const cleanText = this._normalize(text);
    if (!cleanText) {
      return null;
    }

    let currentNode = this.root;

    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText[i];

      if (!Object.prototype.hasOwnProperty.call(currentNode.children, char)) {
        return null;
      }

      currentNode = currentNode.children[char];
    }

    return currentNode;
  }

  /**
   * Check whether a complete word exists in the Trie.
   * Time Complexity: O(L) where L is word length.
   *
   * Note: Even if "coding" is inserted, search("cod") returns false unless
   * "cod" itself was explicitly inserted as a complete word.
   *
   * @param {string} word
   * @returns {boolean}
   */
  search(word) {
    const endNode = this._traverse(word);
    return Boolean(endNode && endNode.isEndOfWord);
  }

  /**
   * Check whether any stored word in the Trie starts with the given prefix.
   * Time Complexity: O(L) where L is prefix length.
   *
   * @param {string} prefix
   * @returns {boolean}
   */
  startsWith(prefix) {
    const cleanPrefix = this._normalize(prefix);
    if (!cleanPrefix) {
      return false;
    }
    return this._traverse(cleanPrefix) !== null;
  }

  // ========================================================================
  // 3. Autocomplete Suggestions - O(L + K)
  // ========================================================================

  /**
   * Return autocomplete suggestions matching the given prefix.
   *
   * How it works:
   * 1. Walk down to the node representing the end of `prefix` in O(L) time.
   * 2. If the prefix path doesn't exist, return [].
   * 3. Run Depth-First Search (DFS) from that prefix node to collect complete words.
   * 4. Stop early once `limit` matching words are collected.
   *
   * @param {string} prefix - Prefix typed by the user
   * @param {number} [limit=8] - Maximum number of suggestions to return
   * @returns {string[]} Array of matching words
   */
  getSuggestions(prefix, limit = 8) {
    const cleanPrefix = this._normalize(prefix);
    const maxResults = typeof limit === "number" && limit > 0 ? Math.floor(limit) : 8;

    if (!cleanPrefix || maxResults <= 0) {
      return [];
    }

    const prefixNode = this._traverse(cleanPrefix);
    if (!prefixNode) {
      return [];
    }

    const suggestions = [];
    this._collectWords(prefixNode, cleanPrefix, suggestions, maxResults);
    return suggestions;
  }

  /**
   * Depth-First Search helper to gather complete words under a starting node.
   * Iterates child keys alphabetically for clean, predictable ordering.
   *
   * @param {TrieNode} node
   * @param {string} currentPath
   * @param {string[]} results
   * @param {number} limit
   */
  _collectWords(node, currentPath, results, limit) {
    if (!node || results.length >= limit) {
      return;
    }

    if (node.isEndOfWord) {
      results.push(currentPath);
      if (results.length >= limit) {
        return;
      }
    }

    // Sort character keys alphabetically for clean autocomplete order
    const childChars = Object.keys(node.children).sort();
    for (let i = 0; i < childChars.length; i++) {
      const char = childChars[i];
      this._collectWords(node.children[char], currentPath + char, results, limit);
      if (results.length >= limit) {
        return;
      }
    }
  }

  // ========================================================================
  // 4. Safe Word Deletion - O(L)
  // ========================================================================

  /**
   * Remove a word safely from the Trie while preserving shared prefixes.
   *
   * Example: If both "code" and "coding" exist:
   * - Deleting "coding" removes 'i', 'n', 'g' nodes, and stops at 'd' because
   *   'd' still has child 'e' for "code".
   * - Deleting "code" unmarks 'e' and removes 'e', while keeping "c-o-d-i-n-g".
   *
   * @param {string} word
   * @returns {boolean} True if word existed and was deleted, false otherwise
   */
  delete(word) {
    const cleanWord = this._normalize(word);
    if (!cleanWord) {
      return false;
    }

    let wasDeleted = false;

    const deleteRecursive = (node, index) => {
      // Base case: reached end of word
      if (index === cleanWord.length) {
        if (!node.isEndOfWord) {
          return false; // Word does not exist as a complete word
        }
        node.isEndOfWord = false;
        this.wordCount = Math.max(0, this.wordCount - 1);
        wasDeleted = true;

        // Tell parent: this node can be pruned if it has no children left
        return Object.keys(node.children).length === 0;
      }

      const char = cleanWord[index];
      if (!Object.prototype.hasOwnProperty.call(node.children, char)) {
        return false; // Word path not found
      }

      const childNode = node.children[char];
      const shouldDeleteChild = deleteRecursive(childNode, index + 1);

      // Remove child link if child became an unused dead-end
      if (shouldDeleteChild) {
        delete node.children[char];
        // Current node can also be pruned only if it is not root, not end of another word, and has no other children
        return !node.isEndOfWord && Object.keys(node.children).length === 0;
      }

      return false;
    };

    deleteRecursive(this.root, 0);
    return wasDeleted;
  }

  // ========================================================================
  // 5. Utility, Diagnostics & Visualization Helpers
  // ========================================================================

  /**
   * Remove all words and reset the Trie to an empty root node.
   */
  clear() {
    this.root = new TrieNode("");
    this.wordCount = 0;
  }

  /**
   * Return the total number of unique complete words stored in the Trie.
   * @returns {number}
   */
  size() {
    return this.wordCount;
  }

  /**
   * Return whether the Trie has zero stored words.
   * @returns {boolean}
   */
  isEmpty() {
    return this.wordCount === 0;
  }

  /**
   * Return all stored complete words in alphabetical order.
   * Useful for debugging and DS Lab visualization.
   *
   * @returns {string[]}
   */
  getAllWords() {
    const words = [];
    this._collectWords(this.root, "", words, Infinity);
    return words;
  }

  /**
   * Count total character nodes in the Trie (excluding root, or including root if noted).
   * Useful for DS Lab metrics to demonstrate memory sharing across prefixes.
   *
   * @returns {number}
   */
  countNodes() {
    let total = 0;
    const countRecursive = (node) => {
      const keys = Object.keys(node.children);
      for (let i = 0; i < keys.length; i++) {
        total++;
        countRecursive(node.children[keys[i]]);
      }
    };
    countRecursive(this.root);
    return total;
  }

  /**
   * Trace the exact path for a query string to highlight nodes in the DS Lab visualizer.
   *
   * @param {string} text
   * @returns {{ query: string, pathPrefixes: string[], matchedLength: number, isPrefix: boolean, isCompleteWord: boolean }}
   */
  inspectPath(text) {
    const cleanText = this._normalize(text);
    const pathPrefixes = [""]; // Always starts at root ""
    let currentNode = this.root;
    let currentPrefix = "";
    let matchedAll = true;

    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText[i];
      if (Object.prototype.hasOwnProperty.call(currentNode.children, char)) {
        currentNode = currentNode.children[char];
        currentPrefix += char;
        pathPrefixes.push(currentPrefix);
      } else {
        matchedAll = false;
        break;
      }
    }

    return {
      query: cleanText,
      pathPrefixes,
      matchedLength: pathPrefixes.length - 1,
      isPrefix: Boolean(cleanText && matchedAll),
      isCompleteWord: Boolean(cleanText && matchedAll && currentNode.isEndOfWord)
    };
  }
}

// Universal export for browser window, Web Worker globalThis, and Node.js CommonJS
if (typeof window !== "undefined") {
  window.Trie = Trie;
  window.TrieNode = TrieNode;
} else if (typeof globalThis !== "undefined") {
  globalThis.Trie = Trie;
  globalThis.TrieNode = TrieNode;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = Trie;
  module.exports.TrieNode = TrieNode;
}
