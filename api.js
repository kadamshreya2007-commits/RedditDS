/**
 * RedditDS - Frontend REST API Service
 * Phase 6.2: Connects RedditDS frontend to the Node.js + Express + MySQL backend
 * with JWT authentication and clean error/session handling.
 *
 * Backend Base URL: http://localhost:5000/api
 */

(function (root) {
  const API_BASE_URL = "http://localhost:5000/api";
  const AUTH_TOKEN_KEY = "redditds_auth_token_v1";

  let memoryToken = null;
  let activeRequests = 0;
  const loadingListeners = [];
  const unauthorizedListeners = [];

  function notifyLoadingChange() {
    const loading = activeRequests > 0;
    for (let i = 0; i < loadingListeners.length; i++) {
      try {
        loadingListeners[i](loading, activeRequests);
      } catch (err) {
        console.error("Loading listener error:", err);
      }
    }
  }

  function notifyUnauthorized(error) {
    for (let i = 0; i < unauthorizedListeners.length; i++) {
      try {
        unauthorizedListeners[i](error);
      } catch (err) {
        console.error("Unauthorized listener error:", err);
      }
    }
  }

  function readStoredToken() {
    if (memoryToken) return memoryToken;
    try {
      if (typeof localStorage !== "undefined") {
        const stored = localStorage.getItem(AUTH_TOKEN_KEY);
        if (stored) {
          memoryToken = stored;
          return stored;
        }
      }
    } catch (_) {}
    return null;
  }

  function persistToken(token) {
    memoryToken = token || null;
    try {
      if (typeof localStorage !== "undefined") {
        if (token) {
          localStorage.setItem(AUTH_TOKEN_KEY, token);
        } else {
          localStorage.removeItem(AUTH_TOKEN_KEY);
        }
      }
    } catch (_) {}
  }

  class ApiError extends Error {
    constructor(message, status = 0, data = null, isNetworkError = false) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.data = data;
      this.isNetworkError = isNetworkError;
    }
  }

  /**
   * Core fetch wrapper with JSON parsing, JWT Bearer injection,
   * loading counter, and expired-session detection.
   *
   * @param {string} endpoint
   * @param {object} [options]
   * @returns {Promise<object>}
   */
  async function apiRequest(endpoint, options = {}) {
    const cleanPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${API_BASE_URL}${cleanPath}`;
    const token = readStoredToken();

    const headers = {
      ...(options.headers || {})
    };
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchOptions = {
      method: options.method || "GET",
      headers
    };

    if (options.body !== undefined) {
      fetchOptions.headers["Content-Type"] = "application/json";
      fetchOptions.body = typeof options.body === "string"
        ? options.body
        : JSON.stringify(options.body);
    }

    activeRequests++;
    notifyLoadingChange();

    try {
      const response = await fetch(url, fetchOptions);
      let payload = null;

      try {
        const text = await response.text();
        payload = text ? JSON.parse(text) : {};
      } catch (_) {
        payload = { success: false, message: `Unexpected non-JSON response (${response.status}).` };
      }

      if (!response.ok || (payload && payload.success === false)) {
        const msg =
          (payload && payload.message) ||
          `Request failed with HTTP ${response.status}`;
        const apiErr = new ApiError(msg, response.status, payload, false);

        // If a stored JWT expired or became invalid on a non-login endpoint, clear session & notify UI
        const isAuthCredentialCheck = cleanPath === "/users/login" || cleanPath === "/users/register";
        if (response.status === 401 && token && !isAuthCredentialCheck) {
          persistToken(null);
          notifyUnauthorized(apiErr);
        }

        throw apiErr;
      }

      return payload;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        `Unable to reach RedditDS backend (${API_BASE_URL}). Ensure the Express server is running.`,
        0,
        null,
        true
      );
    } finally {
      activeRequests = Math.max(0, activeRequests - 1);
      notifyLoadingChange();
    }
  }

  const RedditAPI = {
    BASE_URL: API_BASE_URL,
    ApiError,

    getToken() {
      return readStoredToken();
    },

    setToken(token) {
      persistToken(token);
    },

    clearToken() {
      persistToken(null);
    },

    isLoading() {
      return activeRequests > 0;
    },

    onLoadingChange(listener) {
      if (typeof listener === "function") {
        loadingListeners.push(listener);
      }
    },

    onUnauthorized(listener) {
      if (typeof listener === "function") {
        unauthorizedListeners.push(listener);
      }
    },

    // ------------------------------------------------------------------------
    // Health
    // ------------------------------------------------------------------------
    healthCheck() {
      return apiRequest("/health", { method: "GET" });
    },

    // ------------------------------------------------------------------------
    // Users & Authentication
    // ------------------------------------------------------------------------
    async registerUser({ username, email, password, displayName, role, avatar, bio }) {
      const res = await apiRequest("/users/register", {
        method: "POST",
        body: { username, email, password, displayName, role, avatar, bio }
      });
      if (res && res.token) {
        persistToken(res.token);
      }
      return res;
    },

    async loginUser({ username, email, password }) {
      const res = await apiRequest("/users/login", {
        method: "POST",
        body: { username, email, password }
      });
      if (res && res.token) {
        persistToken(res.token);
      }
      return res;
    },

    fetchUserById(userId) {
      return apiRequest(`/users/${encodeURIComponent(userId)}`, {
        method: "GET"
      });
    },

    // ------------------------------------------------------------------------
    // Posts
    // ------------------------------------------------------------------------
    fetchPosts(params = {}) {
      const queryParts = [];
      if (params.sort) queryParts.push(`sort=${encodeURIComponent(params.sort)}`);
      if (params.community) queryParts.push(`community=${encodeURIComponent(params.community)}`);
      if (params.search) queryParts.push(`search=${encodeURIComponent(params.search)}`);
      const qs = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
      return apiRequest(`/posts${qs}`, { method: "GET" });
    },

    fetchPostById(postId) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}`, {
        method: "GET"
      });
    },

    createPost({ title, content, communityId, communityName, community, communityIcon, communityColor, tag, imageUrl }) {
      return apiRequest("/posts", {
        method: "POST",
        body: {
          title,
          content,
          communityId,
          communityName: communityName || community,
          communityIcon,
          communityColor,
          tag,
          imageUrl
        }
      });
    },

    updatePost(postId, updates) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}`, {
        method: "PUT",
        body: updates
      });
    },

    deletePost(postId) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}`, {
        method: "DELETE"
      });
    },

    // ------------------------------------------------------------------------
    // Voting
    // ------------------------------------------------------------------------
    votePost(postId, direction) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}/vote`, {
        method: "POST",
        body: { direction }
      });
    },

    // ------------------------------------------------------------------------
    // Comments & Nested Replies
    // ------------------------------------------------------------------------
    fetchComments(postId) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}/comments`, {
        method: "GET"
      });
    },

    createComment(postId, { content }) {
      return apiRequest(`/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        body: { content }
      });
    },

    createReply(commentId, { content }) {
      return apiRequest(`/comments/${encodeURIComponent(commentId)}/replies`, {
        method: "POST",
        body: { content }
      });
    },

    // ------------------------------------------------------------------------
    // Notifications
    // ------------------------------------------------------------------------
    fetchNotifications(unreadOnly = false) {
      const qs = unreadOnly ? "?unreadOnly=true" : "";
      return apiRequest(`/notifications${qs}`, { method: "GET" });
    },

    markNotificationAsRead(notifId) {
      return apiRequest(`/notifications/${encodeURIComponent(notifId)}/read`, {
        method: "PUT"
      });
    }
  };

  root.RedditAPI = RedditAPI;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = RedditAPI;
  }
})(typeof window !== "undefined" ? window : globalThis);
