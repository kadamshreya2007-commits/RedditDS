/**
 * Shared DataStore helper functions for controllers (author lookup & notifications).
 */

const { generateId, parseNonEmptyString } = require("./validation");

/**
 * Resolve author display handle, ID, and avatar from request payload or HashTable.
 * Falls back cleanly to the default demo user when anonymous fields are omitted.
 *
 * @param {object} body
 * @param {object} dataStore
 * @returns {{ author: string, authorId: string, avatar: string }}
 */
function resolveAuthorInfo(body, dataStore) {
  const requestedAuthorId = parseNonEmptyString(body && body.authorId);
  const requestedAuthor = parseNonEmptyString(body && body.author);
  const requestedAvatar = parseNonEmptyString(body && body.avatar);

  if (requestedAuthorId) {
    const userById = dataStore.userTable.get(requestedAuthorId);
    if (userById) {
      return {
        author: userById.username,
        authorId: userById.id,
        avatar: requestedAvatar || userById.avatar || "👤"
      };
    }
  }

  if (requestedAuthor) {
    const clean = requestedAuthor.toLowerCase();
    const userByName =
      dataStore.usernameTable.get(clean) ||
      (!clean.startsWith("u/") ? dataStore.usernameTable.get(`u/${clean}`) : null);

    if (userByName) {
      return {
        author: userByName.username,
        authorId: requestedAuthorId || userByName.id,
        avatar: requestedAvatar || userByName.avatar || "👤"
      };
    }

    return {
      author: requestedAuthor,
      authorId: requestedAuthorId || "anonymous",
      avatar: requestedAvatar || "👤"
    };
  }

  return {
    author: "u/student_dev",
    authorId: "user_demo_101",
    avatar: requestedAvatar || "🧑‍💻"
  };
}

/**
 * Enqueue a new notification item onto dataStore's FIFO Queue.
 *
 * @param {object} dataStore
 * @param {{ type: string, icon: string, actor: string, message: string, postId: string }} details
 * @returns {object} Enqueued notification object
 */
function enqueueNotification(dataStore, { type, icon, actor, message, postId }) {
  const notification = {
    id: generateId("notif"),
    type,
    icon,
    actor,
    message,
    postId,
    timestamp: Date.now(),
    timeAgo: "Just now",
    read: false
  };

  dataStore.notificationQueue.enqueue(notification);
  return notification;
}

module.exports = {
  resolveAuthorInfo,
  enqueueNotification
};
