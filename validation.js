/**
 * Shared validation helpers for RedditDS Express controllers.
 */

let idSequence = 1;

/**
 * Generate a collision-free in-memory ID with a readable prefix.
 * @param {string} prefix
 * @returns {string}
 */
function generateId(prefix) {
  const seq = idSequence++;
  return `${prefix}_${Date.now()}_${seq}`;
}

/**
 * Check whether req.body is a plain non-array JSON object.
 * @param {*} body
 * @returns {boolean}
 */
function isPlainObject(body) {
  return Boolean(body) && typeof body === "object" && !Array.isArray(body);
}

/**
 * Validate an ID route parameter. Rejects empty strings, whitespace-only values,
 * literal "null"/"undefined", or characters outside [A-Za-z0-9_-].
 * @param {string} id
 * @returns {boolean}
 */
function isValidIdParam(id) {
  if (typeof id !== "string") return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") {
    return false;
  }
  return /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

/**
 * Extract a trimmed non-empty string or return null if invalid/empty.
 * @param {*} value
 * @returns {string|null}
 */
function parseNonEmptyString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Parse a strict positive integer MySQL ID param (e.g. "1", "42").
 * Rejects non-digits, negatives, zero, decimals, or whitespace.
 * @param {string|number} raw
 * @returns {number|null}
 */
function parsePositiveIntId(raw) {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Validate email syntax cleanly.
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  if (typeof email !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

module.exports = {
  generateId,
  isPlainObject,
  isValidIdParam,
  parseNonEmptyString,
  parsePositiveIntId,
  isValidEmail
};
