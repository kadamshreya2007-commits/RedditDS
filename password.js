/**
 * RedditDS Backend - Password Security Helper
 * Phase 6.1: Uses bcryptjs so plain-text passwords are never stored in MySQL.
 */

const bcrypt = require("bcryptjs");

const DEFAULT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

/**
 * Hash a plain-text password using bcryptjs.
 *
 * @param {string} plainPassword
 * @returns {Promise<string>} Salted bcrypt hash
 */
async function hashPassword(plainPassword) {
  if (typeof plainPassword !== "string" || plainPassword.trim().length === 0) {
    throw new Error("Password must be a non-empty string.");
  }
  const salt = await bcrypt.genSalt(DEFAULT_SALT_ROUNDS);
  return bcrypt.hash(plainPassword, salt);
}

/**
 * Compare a plain-text password candidate against a stored bcrypt hash.
 *
 * @param {string} plainPassword
 * @param {string} hashedPassword
 * @returns {Promise<boolean>}
 */
async function comparePassword(plainPassword, hashedPassword) {
  if (typeof plainPassword !== "string" || typeof hashedPassword !== "string") {
    return false;
  }
  return bcrypt.compare(plainPassword, hashedPassword);
}

module.exports = {
  hashPassword,
  comparePassword
};
