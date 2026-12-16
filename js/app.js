/**
 * RedditDS - Main Application Logic & Event Handlers
 * Phase 2: Functional Search, Feed Sorting, and Community Filtering
 *
 * Implements:
 * 1. Live case-insensitive search across title, content, community, and username
 * 2. Search clear button and empty-state search clearing
 * 3. Feed sorting: For You, Latest, Trending (isolated ranking formula), Popular, Saved
 * 4. Community filtering with active banner, sidebar indicators, and post badge clicks
 * 5. Upvote/downvote and create post persistence
 */

document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

const pendingPostVotes = {};

/**
 * Main application bootstrap (Phase 5.3: Connects to Backend REST APIs)
 */
async function initApp() {
  if (typeof RedditDSState !== "undefined" && typeof RedditDSState.loadClientPrefs === "function") {
    RedditDSState.loadClientPrefs();
  }

  initAuthUI();
  refreshCurrentUserUI();
  initNotifications();
  initUndoSystem();
  initNavigation();
  initCreatePostModal();
  initPostDetailModal();
  initUserProfileModal();
  initSearch();
  initMobileMenu();
  initFeedInteractions();

  if (document.getElementById("communities-grid")) {
    initCommunitiesPage();
  }
  if (document.getElementById("ds-cards-container")) {
    initDSLabPage();
  }

  // Render initial loading state for feeds while backend API sync runs
  if (typeof RedditAPI !== "undefined") {
    RedditDSState.isSyncing = true;
    if (document.getElementById("main-posts-feed")) {
      initHomePage();
    }
    if (document.getElementById("trending-posts-feed")) {
      initTrendingPage();
    }
    await syncBackendData({ silent: true });
  } else {
    if (document.getElementById("main-posts-feed")) initHomePage();
    if (document.getElementById("trending-posts-feed")) initTrendingPage();
  }
}

/**
 * Prompt guest user to log in before performing a JWT-protected action.
 */
function requireAuthOrOpenModal(actionLabel = "continue") {
  if (typeof RedditDSState === "undefined" || !RedditDSState.backendMode) return true;
  if (typeof RedditAPI !== "undefined" && RedditAPI.getToken()) return true;

  showToast(`🔐 Please sign in or register to ${actionLabel}.`);
  openAuthModal("login");
  return false;
}

/**
 * Fetch primary posts, notifications, and active user profile from MySQL backend.
 */
async function syncBackendData(options = {}) {
  if (typeof RedditAPI === "undefined") return false;

  RedditDSState.isSyncing = true;
  RedditDSState.backendError = null;

  if (!options.silent) {
    if (document.getElementById("main-posts-feed")) renderCurrentFeed();
    if (document.getElementById("trending-posts-feed")) initTrendingPage();
  }

  try {
    const hasToken = Boolean(RedditAPI.getToken());
    const postsPromise = RedditAPI.fetchPosts({ sort: "latest" });
    const notifsPromise = hasToken
      ? RedditAPI.fetchNotifications().catch(() => ({ data: [] }))
      : Promise.resolve({ data: [] });

    const [postsRes, notifRes] = await Promise.all([postsPromise, notifsPromise]);

    // Verify signed-in user still exists in MySQL
    let freshUser = null;
    if (hasToken && RedditDSState.currentUser && RedditDSState.currentUser.id) {
      try {
        const userRes = await RedditAPI.fetchUserById(RedditDSState.currentUser.id);
        if (userRes && userRes.data) {
          freshUser = { ...userRes.data, isAuthenticated: true };
        }
      } catch (userErr) {
        if (userErr && (userErr.status === 404 || userErr.status === 401)) {
          RedditAPI.clearToken();
          RedditDSState.logoutUser();
        }
      }
    }

    RedditDSState.isSyncing = false;
    RedditDSState.hydrateFromBackend({
      posts: Array.isArray(postsRes.data) ? postsRes.data : [],
      notifications: Array.isArray(notifRes.data) ? notifRes.data : [],
      currentUser: freshUser
    });

    refreshCurrentUserUI();
    refreshNotificationUI();
    refreshUndoUI();

    if (document.getElementById("main-posts-feed")) {
      renderCurrentFeed();
    }
    if (document.getElementById("trending-posts-feed")) {
      initTrendingPage();
    }

    return true;
  } catch (error) {
    RedditDSState.isSyncing = false;
    RedditDSState.backendMode = true;
    RedditDSState.backendError = error && error.message
      ? error.message
      : "Failed to load data from RedditDS backend.";
    RedditDSState.posts = [];

    if (document.getElementById("main-posts-feed")) {
      renderCurrentFeed();
    }
    if (document.getElementById("trending-posts-feed")) {
      initTrendingPage();
    }
    if (!options.silent) {
      showToast(`⚠️ ${RedditDSState.backendError}`);
    }
    return false;
  }
}

/**
 * Refresh notifications Queue strictly from backend GET /api/notifications (requires JWT).
 */
async function syncNotificationsFromBackend() {
  if (typeof RedditAPI === "undefined" || !RedditDSState.backendMode) {
    refreshNotificationUI();
    return;
  }
  if (!RedditAPI.getToken()) {
    RedditDSState.applyBackendNotifications([]);
    refreshNotificationUI();
    return;
  }
  try {
    const res = await RedditAPI.fetchNotifications();
    if (res && Array.isArray(res.data)) {
      RedditDSState.applyBackendNotifications(res.data);
      refreshNotificationUI();
    }
  } catch (err) {
    console.warn("Could not refresh notifications from backend:", err);
  }
}

/**
 * Synchronize navbar, sidebar, comment form, and profile modal with active user.
 */
function refreshCurrentUserUI() {
  const user = (typeof RedditDSState !== "undefined" && RedditDSState.currentUser) || {
    id: null,
    username: "Guest",
    displayName: "Guest User",
    role: "Sign in to post & vote",
    bio: "Sign in or register an account stored in MySQL.",
    karma: 0,
    avatar: "👤",
    isAuthenticated: false
  };

  const isAuthed = Boolean(
    user.id &&
    (typeof RedditAPI === "undefined" || !RedditDSState.backendMode || RedditAPI.getToken())
  );

  const karmaValue = typeof user.karma === "number" ? user.karma : parseInt(String(user.karma || "0").replace(/,/g, ""), 10) || 0;
  const karmaLabel = typeof formatNumber === "function" ? formatNumber(karmaValue) : String(karmaValue);

  document.querySelectorAll(".nav-avatar").forEach(el => { el.textContent = user.avatar || "👤"; });
  document.querySelectorAll(".nav-username").forEach(el => { el.textContent = user.username; });
  document.querySelectorAll(".nav-karma").forEach(el => {
    el.textContent = isAuthed ? `${karmaLabel} karma` : "Not signed in";
  });

  document.querySelectorAll(".sidebar-user-avatar").forEach(el => { el.textContent = user.avatar || "👤"; });
  document.querySelectorAll(".sidebar-user-name").forEach(el => { el.textContent = user.username; });
  document.querySelectorAll(".sidebar-user-role").forEach(el => {
    el.textContent = isAuthed ? (user.role || "RedditDS Member") : "Sign in to post & vote";
  });

  document.querySelectorAll(".prompt-avatar").forEach(el => { el.textContent = user.avatar || "👤"; });
  document.querySelectorAll(".comment-author-avatar").forEach(el => { el.textContent = user.avatar || "👤"; });
  const commentUserEl = document.getElementById("comment-author-username");
  if (commentUserEl) commentUserEl.textContent = user.username;

  // Profile modal hero elements
  const profileAvatar = document.querySelector(".profile-avatar-circle");
  const profileDisplay = document.querySelector(".profile-display-name");
  const profileTag = document.querySelector(".profile-username-tag");
  const profileBio = document.querySelector(".profile-bio");
  const profileBadges = document.querySelector(".profile-meta-badges");

  if (profileAvatar) profileAvatar.textContent = user.avatar || "👤";
  if (profileDisplay) profileDisplay.textContent = user.displayName || user.username;
  if (profileTag) profileTag.textContent = user.username;
  if (profileBio) profileBio.textContent = user.bio || `${user.role || "RedditDS Member"} • MySQL backend account`;
  if (profileBadges) {
    profileBadges.innerHTML = isAuthed
      ? `
        <span class="profile-badge">🔥 ${karmaValue.toLocaleString()} Karma</span>
        <span class="profile-badge">🎓 ${escapeHTML(user.role || "RedditDS Member")}</span>
        <span class="profile-badge">🗄️ MySQL + JWT Session</span>
      `
      : `
        <span class="profile-badge">🔓 Guest Session</span>
        <span class="profile-badge">Sign in to post, vote & comment</span>
      `;
  }

  const authBtn = document.getElementById("btn-open-auth-modal");
  if (authBtn) {
    authBtn.textContent = isAuthed ? "Switch Account" : "Sign In / Register";
  }

  const signOutBtn = document.getElementById("profile-signout-btn");
  if (signOutBtn) {
    signOutBtn.style.display = isAuthed ? "inline-flex" : "none";
  }
}

/**
 * Inject Auth Modal (Login / Register) reusing existing RedditDS modal CSS.
 */
function initAuthUI() {
  const navRight = document.querySelector(".nav-right");
  if (navRight && !document.getElementById("btn-open-auth-modal")) {
    const authBtn = document.createElement("button");
    authBtn.type = "button";
    authBtn.id = "btn-open-auth-modal";
    authBtn.className = "btn-secondary";
    authBtn.style.padding = "7px 13px";
    authBtn.style.fontSize = "12.5px";
    authBtn.style.borderRadius = "999px";
    authBtn.textContent = "Sign In / Register";
    const userNav = navRight.querySelector(".user-nav-profile");
    if (userNav) {
      navRight.insertBefore(authBtn, userNav);
    } else {
      navRight.appendChild(authBtn);
    }
    authBtn.addEventListener("click", () => openAuthModal("login"));
  }

  if (document.body && !document.getElementById("auth-modal")) {
    const modalHTML = `
      <div class="modal-overlay" id="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <div class="modal-card" style="max-width: 440px;">
          <div class="modal-header">
            <h3 class="modal-title" id="auth-modal-title">
              <span>🔐</span> Account Sign In / Register
            </h3>
            <button type="button" class="modal-close-btn" id="auth-modal-close-btn" aria-label="Close auth dialog">✕</button>
          </div>
          <div class="modal-body" style="padding: 18px 22px;">
            <div style="display: flex; gap: 8px; margin-bottom: 16px;">
              <button type="button" class="btn-primary auth-tab-btn" id="auth-tab-login" data-auth-tab="login" style="flex: 1;">Log In</button>
              <button type="button" class="btn-secondary auth-tab-btn" id="auth-tab-register" data-auth-tab="register" style="flex: 1;">Register</button>
            </div>
            <div class="modal-form-error" id="auth-form-error" role="alert" style="display: none; margin-bottom: 12px;"></div>

            <form id="auth-login-form" novalidate>
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" for="login-username-input">Username</label>
                <input type="text" class="form-input" id="login-username-input" placeholder="e.g. u/student_dev" required />
              </div>
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" for="login-password-input">Password</label>
                <input type="password" class="form-input" id="login-password-input" placeholder="Enter password" required />
              </div>
              <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 14px;">
                Sample backend account: <code>u/student_dev</code> / <code>demo123</code>
              </div>
              <div class="modal-footer" style="padding: 0; border-top: none;">
                <button type="button" class="btn-secondary" id="auth-demo-reset-btn">Use Demo User</button>
                <button type="submit" class="btn-primary" id="auth-login-submit-btn">Log In</button>
              </div>
            </form>

            <form id="auth-register-form" style="display: none;" novalidate>
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" for="reg-username-input">Username (min 3 chars)</label>
                <input type="text" class="form-input" id="reg-username-input" placeholder="e.g. u/alex_k" required />
              </div>
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" for="reg-email-input">Email Address</label>
                <input type="email" class="form-input" id="reg-email-input" placeholder="e.g. alex@redditds.edu" required />
              </div>
              <div class="form-group" style="margin-bottom: 12px;">
                <label class="form-label" for="reg-password-input">Password (min 4 chars)</label>
                <input type="password" class="form-input" id="reg-password-input" placeholder="Choose a password" required />
              </div>
              <div class="modal-footer" style="padding: 0; border-top: none;">
                <button type="submit" class="btn-primary" id="auth-register-submit-btn" style="width: 100%;">Create Account</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHTML);
  }

  const modal = document.getElementById("auth-modal");
  const closeBtn = document.getElementById("auth-modal-close-btn");
  const tabLogin = document.getElementById("auth-tab-login");
  const tabRegister = document.getElementById("auth-tab-register");
  const loginForm = document.getElementById("auth-login-form");
  const registerForm = document.getElementById("auth-register-form");
  const errorBox = document.getElementById("auth-form-error");
  const demoResetBtn = document.getElementById("auth-demo-reset-btn");

  function setAuthError(msg) {
    if (!errorBox) return;
    if (msg) {
      errorBox.textContent = `⚠️ ${msg}`;
      errorBox.style.display = "flex";
    } else {
      errorBox.textContent = "";
      errorBox.style.display = "none";
    }
  }

  function switchAuthTab(mode) {
    setAuthError("");
    const isLogin = mode !== "register";
    if (loginForm) loginForm.style.display = isLogin ? "block" : "none";
    if (registerForm) registerForm.style.display = isLogin ? "none" : "block";
    if (tabLogin) tabLogin.className = isLogin ? "btn-primary auth-tab-btn" : "btn-secondary auth-tab-btn";
    if (tabRegister) tabRegister.className = isLogin ? "btn-secondary auth-tab-btn" : "btn-primary auth-tab-btn";
  }

  window._switchAuthModalTab = switchAuthTab;

  if (tabLogin) tabLogin.addEventListener("click", () => switchAuthTab("login"));
  if (tabRegister) tabRegister.addEventListener("click", () => switchAuthTab("register"));
  if (closeBtn) closeBtn.addEventListener("click", closeAuthModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeAuthModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("active")) {
        closeAuthModal();
      }
    });
  }

  if (demoResetBtn) {
    demoResetBtn.addEventListener("click", async () => {
      const userInp = document.getElementById("login-username-input");
      const passInp = document.getElementById("login-password-input");
      if (userInp) userInp.value = "u/student_dev";
      if (passInp) passInp.value = "demo123";
    });
  }

  if (typeof RedditAPI !== "undefined" && typeof RedditAPI.onUnauthorized === "function") {
    RedditAPI.onUnauthorized((err) => {
      RedditDSState.logoutUser();
      refreshCurrentUserUI();
      refreshNotificationUI();
      if (document.getElementById("main-posts-feed")) renderCurrentFeed();
      if (document.getElementById("trending-posts-feed")) initTrendingPage();
      openAuthModal("login");
      showToast(`🔒 ${(err && err.message) || "Session expired. Please log in again."}`);
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthError("");
      const username = document.getElementById("login-username-input")?.value.trim() || "";
      const password = document.getElementById("login-password-input")?.value || "";
      const submitBtn = document.getElementById("auth-login-submit-btn");

      if (!username || !password.trim()) {
        setAuthError("Both username and password are required.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";
      }

      try {
        const res = await RedditAPI.loginUser({ username, password });
        RedditDSState.setCurrentUser({ ...res.data, isAuthenticated: true });
        closeAuthModal();
        await syncBackendData({ silent: true });
        showToast(`👋 Signed in as ${res.data.username}!`);
      } catch (err) {
        setAuthError(err.message || "Failed to log in.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Log In";
        }
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAuthError("");
      const username = document.getElementById("reg-username-input")?.value.trim() || "";
      const email = document.getElementById("reg-email-input")?.value.trim() || "";
      const password = document.getElementById("reg-password-input")?.value || "";
      const submitBtn = document.getElementById("auth-register-submit-btn");

      if (!username || !email || !password.trim()) {
        setAuthError("Username, email address, and password are required.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating account...";
      }

      try {
        const res = await RedditAPI.registerUser({ username, email, password });
        RedditDSState.setCurrentUser({ ...res.data, isAuthenticated: true });
        registerForm.reset();
        closeAuthModal();
        await syncBackendData({ silent: true });
        showToast(`🎉 Welcome to RedditDS, ${res.data.username}!`);
      } catch (err) {
        setAuthError(err.message || "Registration failed.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Create Account";
        }
      }
    });
  }
}

function openAuthModal(mode = "login") {
  const modal = document.getElementById("auth-modal");
  if (!modal) return;
  if (typeof window._switchAuthModalTab === "function") {
    window._switchAuthModalTab(mode);
  }
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  if (document.body) {
    document.body.style.overflow = "hidden";
  }
}

function closeAuthModal() {
  const modal = document.getElementById("auth-modal");
  if (!modal) return;
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
  if (document.body) {
    document.body.style.overflow = "";
  }
}

/**
 * --------------------------------------------------------------------------
 * Notification Bell & FIFO Queue Panel (Phase 3.5)
 * --------------------------------------------------------------------------
 */
function refreshNotificationUI() {
  const badge = document.getElementById("notification-badge");
  const panel = document.getElementById("notifications-dropdown-panel");

  const unreadCount = RedditDSState.getUnreadNotificationCount();
  if (badge) {
    if (unreadCount > 0) {
      badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
      badge.style.display = "inline-flex";
    } else {
      badge.textContent = "";
      badge.style.display = "none";
    }
  }

  if (panel && panel.style.display !== "none") {
    renderNotificationsPanel(panel);
  }
}

function renderNotificationsPanel(panel) {
  if (!panel) return;
  const items = RedditDSState.getNotifications();
  const unreadCount = items.filter(n => !n.read).length;

  let bodyHTML = "";
  if (items.length === 0) {
    bodyHTML = `
      <div class="notif-empty-state">
        <div style="font-size: 24px; margin-bottom: 6px;">📭</div>
        <div>Notification Queue is empty.</div>
        <div style="font-size: 11px; margin-top: 4px;">Upvote, comment, or reply to enqueue new notifications!</div>
      </div>
    `;
  } else {
    bodyHTML = `
      <div class="notif-list">
        ${items.map((n, idx) => {
          const isFront = idx === 0;
          const isRear = idx === items.length - 1;
          const posTags = [];
          if (isFront) posTags.push(`<span class="notif-pos-tag tag-front">FRONT (Oldest)</span>`);
          if (isRear) posTags.push(`<span class="notif-pos-tag tag-rear">REAR (Newest)</span>`);

          return `
            <button type="button" class="notif-item ${n.read ? "read" : "unread"}" data-notif-id="${escapeHTML(n.id)}">
              <span class="notif-item-icon">${n.icon || "🔔"}</span>
              <span class="notif-item-body">
                <div class="notif-item-text">${escapeHTML(n.message)}</div>
                <div class="notif-item-meta">
                  <span>${escapeHTML(n.timeAgo || "Just now")}</span>
                  ${posTags.join("")}
                </div>
              </span>
              ${!n.read ? '<span class="notif-unread-dot" title="Unread"></span>' : ""}
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  panel.innerHTML = `
    <div class="notif-panel-header">
      <div class="notif-panel-title-group">
        <span class="notif-panel-title">Notifications</span>
        <span class="notif-queue-badge">🚶 Queue (${items.length})</span>
      </div>
      <span style="font-size: 11px; color: var(--text-muted);">${unreadCount} unread</span>
    </div>
    <div class="notif-panel-actions">
      <button type="button" class="notif-action-btn" data-notif-action="mark-all-read" ${items.length === 0 ? "disabled" : ""}>
        ✓ Mark all read
      </button>
      <button type="button" class="notif-action-btn btn-dequeue-notif" data-notif-action="dequeue-oldest" ${items.length === 0 ? "disabled" : ""}>
        📤 Process Oldest (Dequeue)
      </button>
    </div>
    ${bodyHTML}
  `;
}

function initNotifications() {
  const notifBtn = document.getElementById("btn-notifications");
  const panel = document.getElementById("notifications-dropdown-panel");
  const wrapper = document.getElementById("notifications-wrapper");

  refreshNotificationUI();

  if (!notifBtn || !panel) return;

  notifBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const isHidden = panel.style.display === "none" || !panel.style.display;
    if (isHidden) {
      renderNotificationsPanel(panel);
      panel.style.display = "block";
      notifBtn.setAttribute("aria-expanded", "true");
      await syncNotificationsFromBackend();
      renderNotificationsPanel(panel);
    } else {
      panel.style.display = "none";
      notifBtn.setAttribute("aria-expanded", "false");
    }
  });

  panel.addEventListener("click", async (e) => {
    e.stopPropagation();

    // 1. Process Oldest (Dequeue from Front - local Queue demo since backend has no dequeue endpoint)
    const dequeueBtn = e.target.closest('[data-notif-action="dequeue-oldest"]');
    if (dequeueBtn) {
      const removed = RedditDSState.dequeueNotification();
      if (removed) {
        showToast(`📤 Dequeued oldest alert locally from Queue: "${removed.message.slice(0, 40)}..."`);
      }
      renderNotificationsPanel(panel);
      refreshNotificationUI();
      return;
    }

    // 2. Mark all read via PUT /api/notifications/all/read
    const markAllBtn = e.target.closest('[data-notif-action="mark-all-read"]');
    if (markAllBtn) {
      if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
        markAllBtn.disabled = true;
        try {
          await RedditAPI.markNotificationAsRead("all");
          RedditDSState.markAllNotificationsRead();
          renderNotificationsPanel(panel);
          refreshNotificationUI();
          showToast("✓ All notifications marked as read.");
        } catch (err) {
          showToast(`⚠️ ${err.message || "Could not mark notifications read."}`);
        } finally {
          markAllBtn.disabled = false;
        }
      } else {
        RedditDSState.markAllNotificationsRead();
        renderNotificationsPanel(panel);
        refreshNotificationUI();
        showToast("✓ All notifications marked as read.");
      }
      return;
    }

    // 3. Click individual notification -> PUT /api/notifications/:id/read
    const itemBtn = e.target.closest(".notif-item");
    if (itemBtn) {
      const notifId = itemBtn.dataset.notifId;
      if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
        try {
          await RedditAPI.markNotificationAsRead(notifId);
          RedditDSState.markNotificationAsRead(notifId);
          renderNotificationsPanel(panel);
          refreshNotificationUI();
        } catch (err) {
          showToast(`⚠️ ${err.message || "Could not update notification."}`);
        }
      } else {
        RedditDSState.markNotificationAsRead(notifId);
        renderNotificationsPanel(panel);
        refreshNotificationUI();
      }
    }
  });

  // Close dropdown when clicking outside
  document.addEventListener("click", (e) => {
    if (wrapper && !wrapper.contains(e.target)) {
      panel.style.display = "none";
      notifBtn.setAttribute("aria-expanded", "false");
    }
  });
}

/**
 * --------------------------------------------------------------------------
 * Home Page Feed Management & Reusable Feed Rendering
 * --------------------------------------------------------------------------
 */
function initHomePage() {
  const trendingCommWidget = document.getElementById("trending-comm-widget");
  const dsMiniWidget = document.getElementById("ds-mini-widget");

  // Read URL query parameter for community filter if present (e.g., ?community=r/programming)
  const urlParams = new URLSearchParams(window.location.search);
  const communityParam = urlParams.get("community");
  if (communityParam) {
    RedditDSState.selectedCommunity = communityParam;
  }

  // Read URL query parameter for search if present (e.g., ?search=coding from DS Lab)
  const searchParam = urlParams.get("search");
  if (searchParam) {
    RedditDSState.searchQuery = searchParam;
    const searchInput = document.getElementById("global-search-input");
    const searchClearBtn = document.getElementById("search-clear-btn");
    if (searchInput) searchInput.value = searchParam;
    if (searchClearBtn) searchClearBtn.style.display = searchParam.trim() !== "" ? "flex" : "none";
  }

  // Initial feed render from application state
  renderCurrentFeed();

  // Initial render of Right Sidebar widgets
  if (trendingCommWidget) {
    renderTrendingCommunitiesWidget(trendingCommWidget, RedditDSState.communities);
  }
  if (dsMiniWidget) {
    renderDSMiniShowcase(dsMiniWidget, RedditDSState.dataStructures);
  }

  // Feed Tab Buttons (For You, Latest, Trending, Popular)
  const tabButtons = document.querySelectorAll(".feed-tab");
  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.tab || "for-you";
      RedditDSState.currentFilter = filter;
      renderCurrentFeed();
    });
  });

  // Community Filter Banner "Clear Filter" button
  const clearFilterBtn = document.getElementById("btn-clear-community-filter");
  if (clearFilterBtn) {
    clearFilterBtn.addEventListener("click", () => {
      RedditDSState.selectedCommunity = null;
      renderCurrentFeed();
      showToast("Showing posts from all communities");
    });
  }

  // Left sidebar popular communities click handler
  const popularCommItems = document.querySelectorAll("#sidebar-popular-communities .sidebar-community-link");
  popularCommItems.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetComm = link.dataset.communityTarget;
      if (targetComm) {
        RedditDSState.selectedCommunity = targetComm;
        renderCurrentFeed();
        showToast(`Filtered feed by ${targetComm}`);
      }
    });
  });
}

/**
 * --------------------------------------------------------------------------
 * Reusable function to filter, sort, and render the home feed
 *
 * Rules:
 * - Search matches: Title, Content, Community Name, Username
 * - Community filter: restricts feed to selected subreddit
 * - Feed sorting:
 *   - "latest": creation time, newest first
 *   - "popular": vote score, highest first
 *   - "trending": isolated ranking formula (calculateTrendingScore)
 *   - "for-you": balanced engagement and recency
 *   - "saved": bookmarked posts
 * --------------------------------------------------------------------------
 */
function renderCurrentFeed() {
  const feedContainer = document.getElementById("main-posts-feed");
  if (!feedContainer) return;

  if (RedditDSState.isSyncing && RedditDSState.posts.length === 0) {
    feedContainer.innerHTML = createFeedLoadingHTML();
    return;
  }

  if (RedditDSState.backendError && RedditDSState.posts.length === 0) {
    feedContainer.innerHTML = createBackendErrorHTML(RedditDSState.backendError);
    return;
  }

  let posts = [...RedditDSState.posts];
  let emptyType = "default";
  let emptyMessage = "";

  // 1. Community Filter
  if (RedditDSState.selectedCommunity) {
    const targetComm = RedditDSState.selectedCommunity.toLowerCase();
    posts = posts.filter(p =>
      (p.communityName && p.communityName.toLowerCase() === targetComm) ||
      (p.communityId && p.communityId.toLowerCase() === targetComm)
    );
    emptyType = "community";
    emptyMessage = RedditDSState.selectedCommunity;
  }

  // Update Community Filter Banner in UI
  const banner = document.getElementById("community-filter-banner");
  const filterCommName = document.getElementById("filter-comm-name");
  const filterCommIcon = document.getElementById("filter-comm-icon");

  if (banner && filterCommName) {
    if (RedditDSState.selectedCommunity) {
      banner.style.display = "flex";
      filterCommName.textContent = RedditDSState.selectedCommunity;
      const matchedComm = RedditDSState.communities.find(
        c => c.name.toLowerCase() === RedditDSState.selectedCommunity.toLowerCase() ||
             c.id.toLowerCase() === RedditDSState.selectedCommunity.toLowerCase()
      );
      if (filterCommIcon && matchedComm) {
        filterCommIcon.textContent = matchedComm.icon || "⚡";
      }
    } else {
      banner.style.display = "none";
    }
  }

  // 2. Saved Filter
  if (RedditDSState.currentFilter === "saved") {
    posts = posts.filter(p => p.saved || RedditDSState.savedPostIds.includes(p.id));
    emptyType = "saved";
  }

  // 3. Search Filter (matches title, content, community, author, tags)
  if (RedditDSState.searchQuery && RedditDSState.searchQuery.trim() !== "") {
    const q = RedditDSState.searchQuery.trim().toLowerCase();
    posts = posts.filter(p => {
      const titleMatch = p.title && p.title.toLowerCase().includes(q);
      const contentMatch = p.content && p.content.toLowerCase().includes(q);
      const commMatch = p.communityName && p.communityName.toLowerCase().includes(q);
      const authorMatch = p.author && p.author.toLowerCase().includes(q);
      const tagMatch = p.tag && p.tag.toLowerCase().includes(q);
      return Boolean(titleMatch || contentMatch || commMatch || authorMatch || tagMatch);
    });
    emptyType = "search";
    emptyMessage = RedditDSState.searchQuery.trim();
  }

  // 4. Feed Sorting
  if (RedditDSState.currentFilter === "latest") {
    // Latest: Sort by timestamp, newest first
    posts.sort((a, b) => b.timestamp - a.timestamp);
  } else if (RedditDSState.currentFilter === "popular") {
    // Popular: Sort by vote score, highest first
    posts.sort((a, b) => b.votes - a.votes);
  } else if (RedditDSState.currentFilter === "trending") {
    // Phase 3.2: Rank using our custom Binary Max Heap (O(N log N) Heap Sort without Array.prototype.sort)
    posts = RedditDSState.getTrendingPosts(posts);
  } else if (RedditDSState.currentFilter !== "saved") {
    // For You: Balanced feed (engaging posts + fresh content)
    posts.sort((a, b) => {
      const scoreA = (a.votes * 1.0) + (a.timestamp / (1000 * 60 * 60 * 24 * 7));
      const scoreB = (b.votes * 1.0) + (b.timestamp / (1000 * 60 * 60 * 24 * 7));
      return scoreB - scoreA;
    });
  } else {
    // Saved: Sort newest saved first
    posts.sort((a, b) => b.timestamp - a.timestamp);
  }

  // Render to DOM via reusable UI builder
  renderPostsFeed(feedContainer, posts, {
    emptyType: emptyType,
    emptyMessage: emptyMessage
  });

  // Update Visual Active States on Feed Tabs
  const tabButtons = document.querySelectorAll(".feed-tab");
  tabButtons.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === RedditDSState.currentFilter);
  });

  // Update Visual Active States on Left Sidebar
  updateSidebarActiveStates();
}

/**
 * Synchronize sidebar active highlight with current state
 */
function updateSidebarActiveStates() {
  const sidebarNavItems = document.querySelectorAll(".sidebar-nav-item");
  const popularCommItems = document.querySelectorAll("#sidebar-popular-communities .sidebar-nav-item");

  sidebarNavItems.forEach(item => item.classList.remove("active"));

  if (RedditDSState.selectedCommunity) {
    const target = RedditDSState.selectedCommunity.toLowerCase();
    popularCommItems.forEach(item => {
      const commName = (item.dataset.community || "").toLowerCase();
      if (commName === target) {
        item.classList.add("active");
      }
    });
  } else if (RedditDSState.currentFilter === "saved") {
    document.querySelectorAll('.sidebar-nav-item[data-nav="saved"]').forEach(i => i.classList.add("active"));
  } else if (RedditDSState.currentFilter === "popular") {
    document.querySelectorAll('.sidebar-nav-item[data-nav="popular"]').forEach(i => i.classList.add("active"));
  } else {
    document.querySelectorAll('.sidebar-nav-item[data-nav="home"]').forEach(i => i.classList.add("active"));
  }
}

/**
 * --------------------------------------------------------------------------
 * Live Search Filter Interface + Phase 3.3 Trie Autocomplete
 * --------------------------------------------------------------------------
 */
function initSearch() {
  const searchInput = document.getElementById("global-search-input");
  const searchClearBtn = document.getElementById("search-clear-btn");
  const dropdown = document.getElementById("search-autocomplete-dropdown");
  if (!searchInput) return;

  let activeIndex = -1;
  let currentSuggestions = [];
  let suppressAutocomplete = false;

  function hideAutocomplete() {
    if (dropdown) {
      dropdown.style.display = "none";
      dropdown.innerHTML = "";
    }
    activeIndex = -1;
    currentSuggestions = [];
  }

  function renderAutocomplete(query) {
    if (!dropdown) return;

    const cleanQuery = (query || "").trim().toLowerCase();
    if (!cleanQuery) {
      hideAutocomplete();
      return;
    }

    // Query actual Trie data structure for O(L) prefix autocomplete
    const suggestions = RedditDSState.getSearchSuggestions(cleanQuery, 7);
    currentSuggestions = suggestions;
    activeIndex = -1;

    if (suggestions.length === 0) {
      dropdown.innerHTML = `
        <div class="autocomplete-header">
          <span>Trie Prefix Search: "${escapeHTML(cleanQuery)}"</span>
          <span class="autocomplete-ds-tag">🌲 Trie O(L)</span>
        </div>
        <div class="autocomplete-empty">No prefix matches in Trie for "${escapeHTML(cleanQuery)}"</div>
      `;
      dropdown.style.display = "block";
      return;
    }

    const itemsHTML = suggestions.map((word, idx) => {
      const matchedPart = escapeHTML(word.slice(0, cleanQuery.length));
      const restPart = escapeHTML(word.slice(cleanQuery.length));
      return `
        <button type="button" class="autocomplete-item" role="option" data-suggestion="${escapeHTML(word)}" data-index="${idx}">
          <span class="autocomplete-item-left">
            <span class="autocomplete-item-icon">🔍</span>
            <span class="autocomplete-word"><span class="autocomplete-match">${matchedPart}</span>${restPart}</span>
          </span>
          <span class="autocomplete-hint">Select</span>
        </button>
      `;
    }).join("");

    dropdown.innerHTML = `
      <div class="autocomplete-header">
        <span>Suggestions for "${escapeHTML(cleanQuery)}"</span>
        <span class="autocomplete-ds-tag">🌲 Trie O(L)</span>
      </div>
      ${itemsHTML}
    `;
    dropdown.style.display = "block";
  }

  function updateSearchUI(showDropdown = true) {
    RedditDSState.searchQuery = searchInput.value;
    if (searchClearBtn) {
      searchClearBtn.style.display = searchInput.value.trim() !== "" ? "flex" : "none";
    }
    if (document.getElementById("main-posts-feed")) {
      renderCurrentFeed();
    }
    if (document.getElementById("trending-posts-feed")) {
      filterTrendingFeed(searchInput.value);
    }
    if (showDropdown) {
      renderAutocomplete(searchInput.value);
    }
  }

  function applySuggestion(word) {
    if (!word) return;
    searchInput.value = word;
    hideAutocomplete();

    // If on DS Lab (no feed/grid on page), route to home search results
    const hasSearchablePage =
      document.getElementById("main-posts-feed") ||
      document.getElementById("trending-posts-feed") ||
      document.getElementById("communities-grid");

    if (!hasSearchablePage) {
      const isPagesDir = window.location.pathname.includes("/pages/");
      const basePath = isPagesDir ? "../index.html" : "index.html";
      window.location.href = `${basePath}?search=${encodeURIComponent(word)}`;
      return;
    }

    // Notify communities page listener if active without reopening dropdown
    if (document.getElementById("communities-grid")) {
      suppressAutocomplete = true;
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      suppressAutocomplete = false;
    } else {
      updateSearchUI(false);
    }
    hideAutocomplete();
  }

  // Live filtering & Trie autocomplete on input
  searchInput.addEventListener("input", () => updateSearchUI(!suppressAutocomplete));

  // Re-open suggestions on focus if input has text
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim() !== "") {
      renderAutocomplete(searchInput.value);
    }
  });

  // Mouse selection from autocomplete dropdown (use mousedown before blur)
  if (dropdown) {
    dropdown.addEventListener("mousedown", (e) => {
      const item = e.target.closest(".autocomplete-item");
      if (!item) return;
      e.preventDefault();
      const chosenWord = item.dataset.suggestion;
      applySuggestion(chosenWord);
    });
  }

  // Keyboard navigation inside search input (ArrowDown, ArrowUp, Enter, Escape)
  searchInput.addEventListener("keydown", (e) => {
    if (!dropdown || dropdown.style.display === "none" || currentSuggestions.length === 0) {
      if (e.key === "Enter" && searchInput.value.trim() !== "") {
        const hasSearchablePage =
          document.getElementById("main-posts-feed") ||
          document.getElementById("trending-posts-feed") ||
          document.getElementById("communities-grid");
        if (!hasSearchablePage) {
          const isPagesDir = window.location.pathname.includes("/pages/");
          const basePath = isPagesDir ? "../index.html" : "index.html";
          window.location.href = `${basePath}?search=${encodeURIComponent(searchInput.value.trim())}`;
        }
      }
      return;
    }

    const items = dropdown.querySelectorAll(".autocomplete-item");
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % currentSuggestions.length;
      items.forEach((el, idx) => el.classList.toggle("active", idx === activeIndex));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = activeIndex <= 0 ? currentSuggestions.length - 1 : activeIndex - 1;
      items.forEach((el, idx) => el.classList.toggle("active", idx === activeIndex));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && currentSuggestions[activeIndex]) {
        e.preventDefault();
        applySuggestion(currentSuggestions[activeIndex]);
      } else {
        hideAutocomplete();
      }
    }
  });

  // Hide dropdown when clicking outside search container
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-container")) {
      hideAutocomplete();
    }
  });

  // Clear search on clear button click
  if (searchClearBtn) {
    searchClearBtn.addEventListener("click", () => {
      searchInput.value = "";
      hideAutocomplete();
      if (document.getElementById("communities-grid")) {
        suppressAutocomplete = true;
        searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        suppressAutocomplete = false;
      } else {
        updateSearchUI(false);
      }
      searchInput.focus();
    });
  }

  // Keyboard shortcut '/' to quickly focus search input
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== searchInput && !isInputFocused()) {
      e.preventDefault();
      searchInput.focus();
    }
    // Escape in search input closes dropdown first, then clears search
    if (e.key === "Escape" && document.activeElement === searchInput) {
      if (dropdown && dropdown.style.display !== "none") {
        hideAutocomplete();
      } else if (searchInput.value !== "") {
        searchInput.value = "";
        if (document.getElementById("communities-grid")) {
          suppressAutocomplete = true;
          searchInput.dispatchEvent(new Event("input", { bubbles: true }));
          suppressAutocomplete = false;
        } else {
          updateSearchUI(false);
        }
      } else {
        searchInput.blur();
      }
    }
  });
}

function isInputFocused() {
  const tag = document.activeElement.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select";
}

/**
 * --------------------------------------------------------------------------
 * Navigation & Sidebar
 * --------------------------------------------------------------------------
 */
function initNavigation() {
  // Handle "Home" link
  const homeLinks = document.querySelectorAll('.sidebar-nav-item[data-nav="home"] a');
  homeLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      const feedContainer = document.getElementById("main-posts-feed");
      if (feedContainer) {
        e.preventDefault();
        RedditDSState.selectedCommunity = null;
        RedditDSState.currentFilter = "for-you";
        RedditDSState.searchQuery = "";
        const searchInput = document.getElementById("global-search-input");
        const searchClearBtn = document.getElementById("search-clear-btn");
        if (searchInput) searchInput.value = "";
        if (searchClearBtn) searchClearBtn.style.display = "none";
        renderCurrentFeed();
      }
    });
  });

  // Handle "Popular" link in left sidebar
  const popularLinks = document.querySelectorAll('.sidebar-nav-item[data-nav="popular"] a');
  popularLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      const feedContainer = document.getElementById("main-posts-feed");
      if (feedContainer) {
        e.preventDefault();
        RedditDSState.selectedCommunity = null;
        RedditDSState.currentFilter = "popular";
        renderCurrentFeed();
        showToast("Showing Popular discussions sorted by highest votes");
      }
    });
  });

  // Handle "Saved" menu link in left sidebar
  const savedLinks = document.querySelectorAll('.sidebar-nav-item[data-nav="saved"] a');
  savedLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const feedContainer = document.getElementById("main-posts-feed");
      if (feedContainer) {
        RedditDSState.selectedCommunity = null;
        RedditDSState.currentFilter = "saved";
        renderCurrentFeed();
        const savedCount = RedditDSState.savedPostIds.length;
        showToast(`Showing ${savedCount} saved bookmark(s)`);
      } else {
        const isPagesDir = window.location.pathname.includes("/pages/");
        window.location.href = isPagesDir ? "../index.html#saved" : "index.html#saved";
      }
    });
  });

  // Handle Profile triggers across navbar, sidebar, and nav list
  const profileTriggers = document.querySelectorAll(
    ".user-nav-profile, .sidebar-user-card, .nav-profile-trigger, [data-action='open-profile']"
  );
  profileTriggers.forEach(el => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openUserProfileModal("posts");
    });
  });

  // Hash-based navigation handler
  function handleUrlHash() {
    const hash = window.location.hash;
    const feedContainer = document.getElementById("main-posts-feed");

    if (hash === "#saved" && feedContainer) {
      RedditDSState.selectedCommunity = null;
      RedditDSState.currentFilter = "saved";
      renderCurrentFeed();
    } else if (hash === "#popular" && feedContainer) {
      RedditDSState.selectedCommunity = null;
      RedditDSState.currentFilter = "popular";
      renderCurrentFeed();
    } else if (hash === "#profile") {
      openUserProfileModal("posts");
    }
  }

  handleUrlHash();
  window.addEventListener("hashchange", handleUrlHash);
}

/**
 * --------------------------------------------------------------------------
 * Centralized Feed Interactions (Event Delegation)
 * --------------------------------------------------------------------------
 */
function initFeedInteractions() {
  document.addEventListener("click", (e) => {
    // 1. Upvote Button
    const upvoteBtn = e.target.closest('button[data-action="upvote"]');
    if (upvoteBtn) {
      const card = upvoteBtn.closest(".post-card");
      if (!card) return;
      const postId = card.dataset.postId;
      handleVote(postId, 1);
      return;
    }

    // 2. Downvote Button
    const downvoteBtn = e.target.closest('button[data-action="downvote"]');
    if (downvoteBtn) {
      const card = downvoteBtn.closest(".post-card");
      if (!card) return;
      const postId = card.dataset.postId;
      handleVote(postId, -1);
      return;
    }

    // 3. Save / Bookmark Button
    const saveBtn = e.target.closest('button[data-action="save"]');
    if (saveBtn) {
      const card = saveBtn.closest(".post-card");
      if (!card) return;
      const postId = card.dataset.postId;
      handleSaveToggle(postId);
      return;
    }

    // 4. Share Button
    const shareBtn = e.target.closest('button[data-action="share"]');
    if (shareBtn) {
      const card = shareBtn.closest(".post-card");
      const postTitle = card ? card.querySelector(".post-title")?.textContent : "RedditDS Discussion";
      if (navigator.clipboard && window.location.href) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      showToast(`🔗 Link copied to clipboard for: "${postTitle.slice(0, 30)}..."`);
      return;
    }

    // 5. Comment Button -> Open Discussion Modal
    const commentBtn = e.target.closest('button[data-action="comment"]');
    if (commentBtn) {
      const card = commentBtn.closest(".post-card");
      const postId = card ? card.dataset.postId : null;
      if (postId) {
        openPostDetail(postId);
      }
      return;
    }

    // 5b. Post Title Click -> Open Discussion Modal
    const titleEl = e.target.closest(".post-title");
    if (titleEl && !titleEl.closest(".post-detail-article")) {
      const card = titleEl.closest(".post-card");
      if (card && card.dataset.postId) {
        openPostDetail(card.dataset.postId);
        return;
      }
    }

    // 6. Community Badge Click on Post Card -> Filter Feed
    const commBadgeBtn = e.target.closest('button[data-action="filter-community"]');
    if (commBadgeBtn) {
      const targetComm = commBadgeBtn.dataset.communityTarget;
      if (targetComm) {
        if (document.getElementById("main-posts-feed")) {
          RedditDSState.selectedCommunity = targetComm;
          renderCurrentFeed();
          showToast(`Filtered feed by ${targetComm}`);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          window.location.href = `../index.html?community=${encodeURIComponent(targetComm)}`;
        }
      }
      return;
    }

    // 6b. View Community Click (from community card banner, title, or view button)
    const viewCommTrigger = e.target.closest('[data-action="view-community"]');
    if (viewCommTrigger) {
      const commCard = viewCommTrigger.closest("[data-community-name]") || viewCommTrigger;
      const commName = commCard.dataset.communityName;
      if (commName) {
        if (document.getElementById("main-posts-feed")) {
          RedditDSState.selectedCommunity = commName;
          renderCurrentFeed();
          if (typeof closeUserProfileModal === "function") {
            closeUserProfileModal();
          }
          showToast(`Filtered feed by ${commName}`);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          const isPagesDir = window.location.pathname.includes("/pages/");
          window.location.href = isPagesDir ? `../index.html?community=${encodeURIComponent(commName)}` : `index.html?community=${encodeURIComponent(commName)}`;
        }
      }
      return;
    }

    // 7. Clear Community Filter from Empty State button
    const clearCommBtn = e.target.closest('button[data-action="clear-community"]');
    if (clearCommBtn) {
      RedditDSState.selectedCommunity = null;
      renderCurrentFeed();
      showToast("Showing posts from all communities");
      return;
    }

    // 8. Clear Search Filter from Empty State button
    const clearSearchBtn = e.target.closest('button[data-action="clear-search"]');
    if (clearSearchBtn) {
      const searchInput = document.getElementById("global-search-input");
      const searchClearBtn = document.getElementById("search-clear-btn");
      if (searchInput) searchInput.value = "";
      if (searchClearBtn) searchClearBtn.style.display = "none";
      RedditDSState.searchQuery = "";
      renderCurrentFeed();
      return;
    }

    // 9. Join / Joined Toggle button (Community cards & sidebar widgets)
    const joinBtn = e.target.closest('button[data-action="toggle-join"]');
    if (joinBtn) {
      const commItem = joinBtn.closest("[data-community-id]");
      if (commItem) {
        const commId = commItem.dataset.communityId;
        const comm = RedditDSState.toggleJoinCommunity(commId);
        if (comm) {
          const allMatchingButtons = document.querySelectorAll(`[data-community-id="${commId}"] button[data-action="toggle-join"]`);
          allMatchingButtons.forEach(btn => {
            btn.textContent = comm.joined ? "Joined" : "Join";
            btn.classList.toggle("joined", comm.joined);
          });

          const memberCountEl = commItem.querySelector(".community-stats-num");
          if (memberCountEl) {
            memberCountEl.textContent = comm.members;
          }

          showToast(comm.joined ? `Joined ${comm.name}!` : `Left ${comm.name}`);
        }
      }
      return;
    }

    // 10. Mini DS card click -> navigate to DS lab anchor
    const dsMini = e.target.closest(".ds-mini-card");
    if (dsMini) {
      const dsId = dsMini.dataset.dsId;
      const isPagesDir = window.location.pathname.includes("/pages/");
      const targetUrl = isPagesDir ? `ds-lab.html#${dsId}` : `pages/ds-lab.html#${dsId}`;
      window.location.href = targetUrl;
      return;
    }

    // 11. Trending Spotlight Card Click -> Open Discussion Modal
    const spotlightCard = e.target.closest(".trending-spotlight-card");
    if (spotlightCard && spotlightCard.dataset.postId) {
      openPostDetail(spotlightCard.dataset.postId);
      return;
    }

    // 12. Edit Post Button
    const editPostBtn = e.target.closest('button[data-action="edit-post"]');
    if (editPostBtn) {
      const holder = editPostBtn.closest(".post-card") || editPostBtn.closest(".post-detail-inner");
      if (holder && holder.dataset.postId && typeof window.openEditPostModal === "function") {
        window.openEditPostModal(holder.dataset.postId, editPostBtn);
      }
      return;
    }

    // 13. Delete Post Button
    const deletePostBtn = e.target.closest('button[data-action="delete-post"]');
    if (deletePostBtn) {
      const holder = deletePostBtn.closest(".post-card") || deletePostBtn.closest(".post-detail-inner");
      if (holder && holder.dataset.postId) {
        handleDeletePost(holder.dataset.postId);
      }
      return;
    }

    // 14. Retry Backend Sync Button
    const retryBtn = e.target.closest('button[data-action="retry-backend-sync"]');
    if (retryBtn) {
      syncBackendData();
      return;
    }
  });
}

/**
 * Update all feed & modal vote DOM elements for a post ID.
 */
function updateVoteDOM(postId, votesCount, userVote) {
  const containers = document.querySelectorAll(
    `.post-card[data-post-id="${postId}"], .post-detail-inner[data-post-id="${postId}"]`
  );
  containers.forEach(card => {
    const upvoteBtn = card.querySelector('.vote-btn[data-action="upvote"]');
    const downvoteBtn = card.querySelector('.vote-btn[data-action="downvote"]');
    const countEl = card.querySelector(".vote-count");

    if (upvoteBtn && downvoteBtn && countEl) {
      const isUp = userVote === 1;
      const isDown = userVote === -1;

      upvoteBtn.classList.toggle("active", isUp);
      upvoteBtn.setAttribute("aria-pressed", isUp ? "true" : "false");

      downvoteBtn.classList.toggle("active", isDown);
      downvoteBtn.setAttribute("aria-pressed", isDown ? "true" : "false");

      countEl.textContent = formatNumber(votesCount);

      countEl.classList.remove("upvoted", "downvoted");
      if (isUp) countEl.classList.add("upvoted");
      if (isDown) countEl.classList.add("downvoted");
    }
  });
}

/**
 * --------------------------------------------------------------------------
 * Upvote and Downvote Handler (Backend synced)
 * --------------------------------------------------------------------------
 */
async function handleVote(postId, direction) {
  if (!postId || pendingPostVotes[postId]) return;
  if (!requireAuthOrOpenModal("vote on posts")) return;

  if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
    const post = RedditDSState.getPostById(postId);
    if (!post) return;

    pendingPostVotes[postId] = true;

    try {
      const res = await RedditAPI.votePost(postId, direction);
      const result = res && res.data;
      if (result) {
        post.votes = result.votes;
        post.upvotes = result.upvotes;
        post.downvotes = result.downvotes;
        post.userVote = result.userVote;
        RedditDSState.userVotes[postId] = result.userVote;
        RedditDSState.refreshTrendingHeap();

        updateVoteDOM(postId, post.votes, post.userVote);

        if (document.getElementById("trending-posts-feed")) {
          initTrendingPage();
        }
        await syncNotificationsFromBackend();
      }
    } catch (err) {
      showToast(`⚠️ ${err.message || "Failed to submit vote."}`);
    } finally {
      delete pendingPostVotes[postId];
    }
    return;
  }

  const updatedPost = RedditDSState.toggleVote(postId, direction);
  if (!updatedPost) return;
  updateVoteDOM(postId, updatedPost.votes, updatedPost.userVote);

  if (typeof refreshNotificationUI === "function") {
    refreshNotificationUI();
  }
}

/**
 * Delete post handler (Backend synced)
 */
async function handleDeletePost(postId) {
  if (!requireAuthOrOpenModal("delete posts")) return;
  const post = RedditDSState.getPostById(postId);
  if (!post) return;

  const confirmed = typeof confirm === "function"
    ? confirm(`Delete post "${post.title}"?`)
    : true;
  if (!confirmed) return;

  if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
    try {
      await RedditAPI.deletePost(postId);
      RedditDSState.deletePost(postId);
      showToast("🗑️ Post deleted.");
    } catch (err) {
      showToast(`⚠️ ${err.message || "Could not delete post."}`);
      return;
    }
  } else {
    RedditDSState.deletePost(postId);
    showToast("🗑️ Post deleted.");
  }

  if (typeof refreshUndoUI === "function") refreshUndoUI();
  if (document.getElementById("main-posts-feed")) renderCurrentFeed();
  if (document.getElementById("trending-posts-feed")) initTrendingPage();
  if (currentDetailPostId === postId && typeof closePostDetail === "function") {
    closePostDetail();
  }
  const profileModal = document.getElementById("user-profile-modal");
  if (profileModal && profileModal.classList.contains("active")) {
    refreshUserProfileStats();
    refreshUserProfileTab();
  }
}

/**
 * --------------------------------------------------------------------------
 * Handle Post Save Toggle with LocalStorage Persistence
 * --------------------------------------------------------------------------
 */
function handleSaveToggle(postId) {
  const isSaved = RedditDSState.toggleSavePost(postId);

  const cards = document.querySelectorAll(`.post-card[data-post-id="${postId}"]`);
  cards.forEach(card => {
    const saveBtn = card.querySelector('.post-action-btn[data-action="save"]');
    if (saveBtn) {
      saveBtn.classList.toggle("saved", isSaved);
      saveBtn.innerHTML = `
        ${isSaved ? UI_ICONS.saveFilled : UI_ICONS.save}
        <span>${isSaved ? "Saved" : "Save"}</span>
      `;
    }
  });

  showToast(isSaved ? "🔖 Post saved to your bookmarks" : "Post removed from saved");

  if (RedditDSState.currentFilter === "saved") {
    renderCurrentFeed();
  }
}

/**
 * --------------------------------------------------------------------------
 * Create Post Modal Logic (Full Validation, Unique IDs, Image Support)
 * --------------------------------------------------------------------------
 */
function initCreatePostModal() {
  const modalOverlay = document.getElementById("create-post-modal");
  const openButtons = document.querySelectorAll(".btn-open-create-modal");
  const closeBtn = document.getElementById("modal-close-btn");
  const cancelBtn = document.getElementById("modal-cancel-btn");
  const postForm = document.getElementById("create-post-form");
  const modalHeading = document.getElementById("modal-heading");
  const submitBtn = document.getElementById("modal-submit-btn");
  const communitySelect = document.getElementById("post-community-select");
  const titleInput = document.getElementById("post-title-input");
  const bodyInput = document.getElementById("post-body-input");
  const imageInput = document.getElementById("post-image-input");
  const tagSelect = document.getElementById("post-tag-input");
  const charCounter = document.getElementById("title-char-counter");
  const errorBanner = document.getElementById("modal-form-error");

  let lastActiveTrigger = null;
  let editingPostId = null;

  if (!modalOverlay) return;

  if (communitySelect) {
    communitySelect.innerHTML = `
      <option value="" disabled selected>Select a community...</option>
      ${RedditDSState.communities.map(c => `
        <option value="${c.id}">${c.name} — ${c.displayName}</option>
      `).join("")}
    `;
  }

  function clearErrors() {
    if (errorBanner) {
      errorBanner.textContent = "";
      errorBanner.style.display = "none";
    }
    if (communitySelect) communitySelect.classList.remove("input-error");
    if (titleInput) titleInput.classList.remove("input-error");
    if (bodyInput) bodyInput.classList.remove("input-error");
    if (imageInput) imageInput.classList.remove("input-error");
  }

  function showError(message, inputElement) {
    if (errorBanner) {
      errorBanner.textContent = `⚠️ ${message}`;
      errorBanner.style.display = "flex";
    }
    if (inputElement) {
      inputElement.classList.add("input-error");
      inputElement.focus();
    }
    showToast(`⚠️ ${message}`);
  }

  function openModal(triggerElement, postToEdit = null) {
    if (!requireAuthOrOpenModal(postToEdit ? "edit posts" : "create posts")) {
      return;
    }
    clearErrors();
    lastActiveTrigger = triggerElement || null;
    editingPostId = postToEdit ? postToEdit.id : null;

    if (postToEdit) {
      if (modalHeading) modalHeading.innerHTML = `<span>✏️</span> Edit Post`;
      if (submitBtn) submitBtn.textContent = "Save Changes";
      if (communitySelect) {
        const match = RedditDSState.communities.find(
          c => c.id === postToEdit.communityId ||
               c.name.toLowerCase() === (postToEdit.communityName || "").toLowerCase()
        );
        if (match) communitySelect.value = match.id;
      }
      if (titleInput) {
        titleInput.value = postToEdit.title || "";
        if (charCounter) charCounter.textContent = `${titleInput.value.length}/300`;
      }
      if (bodyInput) bodyInput.value = postToEdit.content || "";
      if (imageInput) imageInput.value = postToEdit.imageUrl || "";
      if (tagSelect && postToEdit.tag) tagSelect.value = postToEdit.tag;
    } else {
      if (modalHeading) modalHeading.innerHTML = `<span>📝</span> Create a Post`;
      if (submitBtn) submitBtn.textContent = "Publish Post";
      // Auto-select community if user is currently filtering by one
      if (communitySelect && RedditDSState.selectedCommunity) {
        const match = RedditDSState.communities.find(
          c => c.name.toLowerCase() === RedditDSState.selectedCommunity.toLowerCase() ||
               c.id.toLowerCase() === RedditDSState.selectedCommunity.toLowerCase()
        );
        if (match) {
          communitySelect.value = match.id;
        }
      }
    }

    modalOverlay.style.zIndex = "2100";
    modalOverlay.classList.add("active");
    modalOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (communitySelect && !communitySelect.value) {
      setTimeout(() => communitySelect.focus(), 100);
    } else if (titleInput) {
      setTimeout(() => titleInput.focus(), 100);
    }
  }

  window.openEditPostModal = function (postId, triggerElement) {
    const post = RedditDSState.getPostById(postId);
    if (!post) return;
    openModal(triggerElement, post);
  };

  function closeModal() {
    clearErrors();
    editingPostId = null;
    modalOverlay.classList.remove("active");
    modalOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (postForm) postForm.reset();
    if (charCounter) charCounter.textContent = "0/300";
    if (modalHeading) modalHeading.innerHTML = `<span>📝</span> Create a Post`;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Publish Post";
    }

    if (lastActiveTrigger && typeof lastActiveTrigger.focus === "function") {
      lastActiveTrigger.focus();
    }
  }

  openButtons.forEach(btn => {
    btn.addEventListener("click", (e) => openModal(e.currentTarget));
  });

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("active")) {
      closeModal();
    }
  });

  if (titleInput) {
    titleInput.addEventListener("input", () => {
      if (charCounter) {
        charCounter.textContent = `${titleInput.value.length}/300`;
      }
      if (titleInput.classList.contains("input-error") && titleInput.value.trim().length >= 3) {
        titleInput.classList.remove("input-error");
        if (errorBanner) errorBanner.style.display = "none";
      }
    });
  }

  if (communitySelect) {
    communitySelect.addEventListener("change", () => {
      communitySelect.classList.remove("input-error");
      if (errorBanner) errorBanner.style.display = "none";
    });
  }

  function isValidUrl(string) {
    if (!string) return true;
    try {
      const url = new URL(string);
      return url.protocol === "http:" || url.protocol === "https:" || url.protocol === "data:";
    } catch (_) {
      return false;
    }
  }

  if (postForm) {
    postForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors();

      const commId = communitySelect ? communitySelect.value : "";
      const rawTitle = titleInput ? titleInput.value : "";
      const title = rawTitle.trim();
      const content = bodyInput ? bodyInput.value.trim() : "";
      const rawImageUrl = imageInput ? imageInput.value.trim() : "";
      const tag = tagSelect ? tagSelect.value.trim() : "Discussion";

      if (!commId) {
        showError("Please select a community for your post.", communitySelect);
        return;
      }

      if (!title) {
        showError("Please enter a post title. (Title cannot be empty)", titleInput);
        return;
      }

      if (title.length < 3) {
        showError("Post title is too short. Please enter at least 3 characters.", titleInput);
        return;
      }

      if (rawTitle.length > 300) {
        showError("Post title cannot exceed 300 characters.", titleInput);
        return;
      }

      if (!content) {
        showError("Please enter post content. (Content cannot be empty)", bodyInput);
        return;
      }

      if (rawImageUrl && !isValidUrl(rawImageUrl)) {
        showError("Please enter a valid Image URL (e.g. https://example.com/photo.png)", imageInput);
        return;
      }

      const comm = RedditDSState.communities.find(c => c.id === commId) || {
        id: commId,
        name: "r/general",
        icon: "💬",
        color: "var(--accent-orange)"
      };

      const isEditMode = Boolean(editingPostId);
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = isEditMode ? "Saving..." : "Publishing...";
      }

      try {
        if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
          if (isEditMode) {
            const targetId = editingPostId;
            const res = await RedditAPI.updatePost(targetId, {
              title,
              content,
              communityName: comm.name,
              tag: tag || "Discussion",
              imageUrl: rawImageUrl || ""
            });
            RedditDSState.editPost(targetId, res.data);
            closeModal();
            showToast("✏️ Post updated successfully!");
            if (currentDetailPostId === targetId && typeof updateModalPostArticle === "function") {
              updateModalPostArticle();
            }
          } else {
            const res = await RedditAPI.createPost({
              title,
              content,
              communityId: comm.id,
              communityName: comm.name,
              communityIcon: comm.icon,
              communityColor: comm.color,
              tag: tag || "Discussion",
              imageUrl: rawImageUrl || "",
              author: RedditDSState.currentUser.username,
              authorId: RedditDSState.currentUser.id
            });
            const serverPost = {
              ...res.data,
              userVote: 0,
              saved: false
            };
            RedditDSState.addPost(serverPost);
            closeModal();
            showToast(`🎉 Post published successfully to ${comm.name}!`);
          }
        } else {
          // Fallback non-backend unit-test path
          const uniqueId = `post_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const newPost = {
            id: uniqueId,
            communityId: comm.id,
            communityName: comm.name,
            communityIcon: comm.icon,
            communityColor: comm.color,
            author: RedditDSState.currentUser.username,
            authorId: RedditDSState.currentUser.id,
            timeAgo: "Just now",
            timestamp: Date.now(),
            title: title,
            content: content,
            imageUrl: rawImageUrl || null,
            votes: 1,
            userVote: 1,
            commentsCount: 0,
            saved: false,
            tag: tag || "Discussion",
            isTrending: false
          };
          RedditDSState.addPost(newPost);
          closeModal();
          showToast(`🎉 Post published successfully to ${comm.name}!`);
        }

        if (typeof refreshUndoUI === "function") refreshUndoUI();

        if (document.getElementById("main-posts-feed")) {
          if (RedditDSState.selectedCommunity && RedditDSState.selectedCommunity.toLowerCase() !== comm.name.toLowerCase()) {
            RedditDSState.selectedCommunity = null;
          }
          if (RedditDSState.currentFilter === "saved") {
            RedditDSState.currentFilter = "latest";
          }
          renderCurrentFeed();
        }
        if (document.getElementById("trending-posts-feed")) {
          initTrendingPage();
        }
        const profileModal = document.getElementById("user-profile-modal");
        if (profileModal && profileModal.classList.contains("active")) {
          refreshUserProfileStats();
          refreshUserProfileTab();
        }
      } catch (err) {
        showError(err.message || "Failed to save post.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = isEditMode ? "Save Changes" : "Publish Post";
        }
      }
    });
  }
}

/**
 * --------------------------------------------------------------------------
 * Communities Page Logic
 * --------------------------------------------------------------------------
 */
function initCommunitiesPage() {
  const grid = document.getElementById("communities-grid");
  const chipButtons = document.querySelectorAll(".chip-btn");
  const searchInput = document.getElementById("global-search-input");
  let activeTopic = "all";
  let activeSearch = "";

  function renderFilteredCommunities() {
    if (!grid) return;
    let comms = [...RedditDSState.communities];

    if (activeTopic !== "all") {
      comms = comms.filter(c => c.category.toLowerCase() === activeTopic.toLowerCase());
    }

    if (activeSearch.trim() !== "") {
      const q = activeSearch.trim().toLowerCase();
      comms = comms.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.displayName && c.displayName.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (c.category && c.category.toLowerCase().includes(q))
      );
    }

    if (comms.length === 0) {
      grid.innerHTML = `
        <div class="empty-feed-card" style="grid-column: 1 / -1; width: 100%;">
          <div class="empty-feed-icon">🔍</div>
          <h4 class="empty-feed-title">No communities found</h4>
          <p class="empty-feed-subtitle">We couldn't find any communities matching "${escapeHTML(activeSearch || activeTopic)}". Try another category or keyword.</p>
          <button class="btn-clear-search-link" id="btn-reset-communities-filter">Reset Filters ✕</button>
        </div>
      `;
      const resetBtn = document.getElementById("btn-reset-communities-filter");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          activeTopic = "all";
          activeSearch = "";
          if (searchInput) searchInput.value = "";
          chipButtons.forEach(c => c.classList.toggle("active", c.dataset.topic === "all"));
          renderFilteredCommunities();
        });
      }
    } else {
      grid.innerHTML = comms.map(c => createCommunityCardHTML(c)).join("");
    }
  }

  renderFilteredCommunities();

  chipButtons.forEach(chip => {
    chip.addEventListener("click", () => {
      chipButtons.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeTopic = chip.dataset.topic || "all";
      renderFilteredCommunities();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      activeSearch = searchInput.value;
      renderFilteredCommunities();
    });
  }
}

/**
 * --------------------------------------------------------------------------
 * Trending Page Logic
 * --------------------------------------------------------------------------
 */
function initTrendingPage() {
  const feed = document.getElementById("trending-posts-feed");
  const spotlightContainer = document.getElementById("trending-spotlight");

  if (RedditDSState.isSyncing && RedditDSState.posts.length === 0) {
    if (feed) feed.innerHTML = createFeedLoadingHTML("Loading trending posts from backend...");
    if (spotlightContainer) spotlightContainer.innerHTML = "";
    return;
  }

  if (RedditDSState.backendError && RedditDSState.posts.length === 0) {
    if (feed) feed.innerHTML = createBackendErrorHTML(RedditDSState.backendError);
    if (spotlightContainer) spotlightContainer.innerHTML = "";
    return;
  }

  // Phase 3.2: Rank posts using our custom Binary Max Heap extraction
  const trendingSorted = RedditDSState.getTrendingPosts(RedditDSState.posts);

  // Spotlight top 3 trending posts in hero row
  if (spotlightContainer) {
    const topThree = trendingSorted.slice(0, 3);
    spotlightContainer.innerHTML = topThree.map((post, idx) => `
      <div class="trending-spotlight-card" data-post-id="${post.id}" data-action="open-discussion" style="cursor: pointer;" title="Open discussion for ${escapeHTML(post.title)}">
        <div>
          <div class="spotlight-metric">🔥 #${idx + 1} Trending In ${escapeHTML(post.communityName)}</div>
          <h4 class="spotlight-title">${escapeHTML(post.title)}</h4>
        </div>
        <div class="spotlight-footer">
          <span>${formatNumber(post.votes)} Upvotes</span>
          <span>${formatNumber(post.commentsCount || 0)} Comments</span>
        </div>
      </div>
    `).join("");
  }

  renderPostsFeed(feed, trendingSorted, { showRank: true });
}

function filterTrendingFeed(query) {
  const feed = document.getElementById("trending-posts-feed");
  if (!feed) return;
  // Phase 3.2: Rank posts using our custom Binary Max Heap extraction
  let trendingSorted = RedditDSState.getTrendingPosts(RedditDSState.posts);
  if (query && query.trim() !== "") {
    const q = query.trim().toLowerCase();
    trendingSorted = trendingSorted.filter(p =>
      (p.title && p.title.toLowerCase().includes(q)) ||
      (p.content && p.content.toLowerCase().includes(q)) ||
      (p.communityName && p.communityName.toLowerCase().includes(q)) ||
      (p.author && p.author.toLowerCase().includes(q))
    );
  }
  renderPostsFeed(feed, trendingSorted, {
    showRank: true,
    emptyType: "search",
    emptyMessage: query.trim()
  });
}

/**
 * --------------------------------------------------------------------------
 * DS Lab Page Logic
 * --------------------------------------------------------------------------
 */
function initDSLabPage() {
  const cardsContainer = document.getElementById("ds-cards-container");
  const matrixBody = document.getElementById("ds-matrix-body");
  const mainContent = document.querySelector("main.main-content");
  const switcherBar = document.getElementById("ds-lab-switcher");

  if (cardsContainer) {
    cardsContainer.innerHTML = RedditDSState.dataStructures.map(ds => createDSLabCardHTML(ds)).join("");
  }

  // Render 6-column Comparison Table
  if (matrixBody) {
    matrixBody.innerHTML = RedditDSState.dataStructures.map(ds => {
      const firstComplexityKey = Object.keys(ds.complexity)[0];
      const primaryComplexity = `${ds.complexity[firstComplexityKey]} (${formatCamelKey(firstComplexityKey)})`;
      return `
        <tr>
          <td class="matrix-ds-name">${ds.icon} ${ds.name}</td>
          <td>${ds.dsType || ds.category}</td>
          <td>${ds.mainPrinciple || ds.tag}</td>
          <td><span style="color: var(--accent-orange); font-weight: 600;">${ds.plannedFeature}</span></td>
          <td style="font-family: monospace; font-size: 12px;">${ds.importantOperation || "-"}</td>
          <td class="matrix-complexity">${primaryComplexity}</td>
        </tr>
      `;
    }).join("");
  }

  // Initialize all 6 actual Data Structure visualizers
  initHashTableDemo();
  initMaxHeapDemo();
  initTrieDemo();
  initCommentTreeDemo();
  initQueueDemo();
  initStackDemo();

  // Dashboard Panel Switcher & "Open Demonstration" card buttons
  const labPanels = document.querySelectorAll(".ds-lab-interactive-card");
  const switcherBtns = document.querySelectorAll(".ds-switcher-btn");

  function activateDSLabPanel(targetId, shouldScroll = false) {
    if (!mainContent) return;

    if (targetId === "ALL") {
      mainContent.classList.remove("ds-lab-tabbed-mode");
      labPanels.forEach(p => p.classList.add("active-lab-panel"));
    } else {
      mainContent.classList.add("ds-lab-tabbed-mode");
      labPanels.forEach(p => {
        p.classList.toggle("active-lab-panel", p.id === targetId);
      });
    }

    // Sync switcher button active states
    switcherBtns.forEach(btn => {
      const isMatch = btn.dataset.labTarget === targetId;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    // Sync dashboard card highlight states
    const cards = document.querySelectorAll(".ds-card");
    cards.forEach(card => {
      card.classList.toggle("ds-card-active", card.dataset.targetLab === targetId);
    });

    if (shouldScroll) {
      const targetEl = targetId === "ALL" ? switcherBar : document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  // Click handler for "Open Demonstration" buttons & card headers
  if (cardsContainer) {
    cardsContainer.addEventListener("click", (e) => {
      const openBtn = e.target.closest("[data-open-ds-lab]");
      if (openBtn) {
        const targetId = openBtn.dataset.openDsLab;
        if (targetId) {
          activateDSLabPanel(targetId, true);
        }
      }
    });
  }

  // Click handler for Switcher Bar tabs
  if (switcherBar) {
    switcherBar.addEventListener("click", (e) => {
      const tabBtn = e.target.closest(".ds-switcher-btn");
      if (!tabBtn) return;
      const targetId = tabBtn.dataset.labTarget;
      if (targetId) {
        activateDSLabPanel(targetId, false);
      }
    });
  }

  // Deep-link support from Home sidebar mini-cards (e.g. ds-lab.html#ds_max_heap)
  const hashId = (window.location.hash || "").replace("#", "");
  const matchedDS = RedditDSState.dataStructures.find(d => d.id === hashId || d.targetLabId === hashId);
  if (matchedDS && matchedDS.targetLabId) {
    activateDSLabPanel(matchedDS.targetLabId, true);
  } else {
    activateDSLabPanel("hash-table-interactive-lab", false);
  }
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.1: Interactive Hash Table Demo & Bucket Visualizer Controller
 * --------------------------------------------------------------------------
 */
function initHashTableDemo() {
  const container = document.getElementById("hash-table-interactive-lab");
  if (!container) return;

  // Verify HashTable class is loaded
  if (typeof HashTable !== "function") {
    console.error("HashTable class not found. Ensure HashTable.js is loaded.");
    return;
  }

  // Create dedicated demo table with 16 buckets
  const labTable = new HashTable(16);

  function seedDefaultEntries() {
    labTable.clear();
    labTable.set("post_001", "Binary Trees & BSTs in Practice");
    labTable.set("post_002", "Graph Algorithms for Communities");
    labTable.set("user_alex", "Alex River (CS 2026)");
    labTable.set("user_maya", "Maya Chen (AI Researcher)");
  }

  seedDefaultEntries();

  const inputKey = document.getElementById("ht-input-key");
  const inputValue = document.getElementById("ht-input-value");
  const btnSet = document.getElementById("ht-btn-set");
  const btnGet = document.getElementById("ht-btn-get");
  const btnHas = document.getElementById("ht-btn-has");
  const btnDelete = document.getElementById("ht-btn-delete");
  const btnDemoCollision = document.getElementById("ht-btn-demo-collision");
  const btnLoadPosts = document.getElementById("ht-btn-load-posts");
  const btnReset = document.getElementById("ht-btn-reset");
  const btnClear = document.getElementById("ht-btn-clear");
  const terminalBody = document.getElementById("ht-terminal-body");
  const terminalClear = document.getElementById("ht-terminal-clear");
  const metricsContainer = document.getElementById("ht-metrics-summary");
  const bucketsGrid = document.getElementById("ht-buckets-grid");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function renderVisualizer() {
    // 1. Render Metrics Summary
    if (metricsContainer) {
      const size = labTable.size();
      const capacity = labTable.capacity;
      const loadFactor = labTable.getLoadFactor().toFixed(2);
      const collisions = labTable.getCollisionCount();

      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${size}</span>
          <span class="ht-metric-label">Entries (Size)</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #a78bfa;">${capacity}</span>
          <span class="ht-metric-label">Buckets (Cap)</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: ${loadFactor > 0.75 ? '#f87171' : '#34d399'};">${loadFactor}</span>
          <span class="ht-metric-label">Load Factor (α)</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: ${collisions > 0 ? '#fbbf24' : '#9ca3af'};">${collisions}</span>
          <span class="ht-metric-label">Colliding Buckets</span>
        </div>
      `;
    }

    // 2. Render Buckets Grid
    if (bucketsGrid) {
      const bucketsHTML = [];
      for (let i = 0; i < labTable.capacity; i++) {
        const chain = labTable.buckets[i] || [];
        const count = chain.length;
        const hasCollision = count > 1;
        const hasItems = count > 0;

        let chainContent = "";
        if (count === 0) {
          chainContent = `<div class="ht-empty-bucket">null (empty)</div>`;
        } else {
          chainContent = chain.map((entry, idx) => {
            const key = escapeHTML(String(entry[0]));
            let valPreview = typeof entry[1] === "object" ? JSON.stringify(entry[1]) : String(entry[1]);
            valPreview = escapeHTML(valPreview);

            const isLast = idx === chain.length - 1;
            return `
              <div class="ht-node-card">
                <div class="ht-node-row">
                  <span class="ht-node-key">"${key}"</span>
                  <span style="font-size: 10px; color: var(--text-muted);">#${idx}</span>
                </div>
                <div class="ht-node-val" title="${valPreview}">${valPreview}</div>
              </div>
              ${!isLast ? '<div class="ht-chain-arrow">↓ linked to next</div>' : ''}
            `;
          }).join("");
        }

        const badgeClass = hasCollision ? "ht-bucket-badge badge-collision" : "ht-bucket-badge";
        const badgeText = hasCollision 
          ? `⚠️ ${count} entries (COLLISION)` 
          : (count === 1 ? "1 entry" : "empty");

        bucketsHTML.push(`
          <div class="ht-bucket-box ${hasCollision ? 'has-collision' : ''} ${hasItems ? 'has-items' : ''}">
            <div class="ht-bucket-header">
              <span class="ht-bucket-index">[ Bucket ${i.toString().padStart(2, '0')} ]</span>
              <span class="${badgeClass}">${badgeText}</span>
            </div>
            <div class="ht-bucket-chain">
              ${chainContent}
            </div>
          </div>
        `);
      }
      bucketsGrid.innerHTML = bucketsHTML.join("");
    }
  }

  // --- Actions ---

  // 1. SET (Insert or Update)
  if (btnSet) {
    btnSet.addEventListener("click", () => {
      const key = (inputKey.value || "").trim();
      const val = (inputValue.value || "").trim();

      if (!key) {
        logTerminal("⚠️ Cannot insert: Key cannot be empty.", "warning");
        inputKey.focus();
        return;
      }

      const assignedVal = val || `Value for ${key}`;
      const existing = labTable.has(key);
      labTable.set(key, assignedVal);
      const diag = labTable.inspectKey(key);

      if (existing) {
        logTerminal(`🔄 UPDATE: Key "${key}" updated in Bucket [${diag.bucketIndex}]. Total keys: ${labTable.size()}.`, "info");
      } else {
        logTerminal(`➕ SET: Key "${key}" inserted into Bucket [${diag.bucketIndex}]. Polynomial hash: ${diag.bucketIndex}. Total keys: ${labTable.size()}.`, "success");
      }

      if (diag.chainLength > 1) {
        logTerminal(`⚠️ COLLISION NOTICE: Bucket [${diag.bucketIndex}] now holds ${diag.chainLength} chained entries! Handled gracefully via Separate Chaining.`, "collision");
      }

      renderVisualizer();
      inputKey.value = "";
      inputValue.value = "";
    });
  }

  // 2. GET (Lookup)
  if (btnGet) {
    btnGet.addEventListener("click", () => {
      const key = (inputKey.value || "").trim();
      if (!key) {
        logTerminal("⚠️ Enter a key to lookup.", "warning");
        inputKey.focus();
        return;
      }

      const diag = labTable.inspectKey(key);
      if (diag.exists) {
        const valPreview = typeof diag.value === "object" ? JSON.stringify(diag.value) : String(diag.value);
        logTerminal(`🎯 GET: Key "${key}" found in Bucket [${diag.bucketIndex}] at chain position ${diag.chainPosition}. Value: "${valPreview}" (O(1) lookup).`, "success");
      } else {
        logTerminal(`❌ GET: Key "${key}" not found in Hash Table (checked Bucket [${diag.bucketIndex}]).`, "error");
      }
    });
  }

  // 3. HAS (Contains)
  if (btnHas) {
    btnHas.addEventListener("click", () => {
      const key = (inputKey.value || "").trim();
      if (!key) {
        logTerminal("⚠️ Enter a key to test with has().", "warning");
        inputKey.focus();
        return;
      }

      const exists = labTable.has(key);
      const diag = labTable.inspectKey(key);
      if (exists) {
        logTerminal(`✔️ HAS: true — Key "${key}" exists in Bucket [${diag.bucketIndex}].`, "success");
      } else {
        logTerminal(`❌ HAS: false — Key "${key}" does not exist in Hash Table.`, "warning");
      }
    });
  }

  // 4. DELETE
  if (btnDelete) {
    btnDelete.addEventListener("click", () => {
      const key = (inputKey.value || "").trim();
      if (!key) {
        logTerminal("⚠️ Enter a key to delete.", "warning");
        inputKey.focus();
        return;
      }

      const diag = labTable.inspectKey(key);
      const deleted = labTable.delete(key);
      if (deleted) {
        logTerminal(`🗑️ DELETE: Key "${key}" removed from Bucket [${diag.bucketIndex}]. Remaining entries: ${labTable.size()}.`, "warning");
        renderVisualizer();
      } else {
        logTerminal(`⚠️ DELETE: Key "${key}" does not exist; nothing deleted.`, "error");
      }
      inputKey.value = "";
    });
  }

  // 5. DEMO COLLISION
  if (btnDemoCollision) {
    btnDemoCollision.addEventListener("click", () => {
      labTable.set("cs201", "Data Structures Lecture Notes");
      labTable.set("capstone", "RedditDS College Capstone Project");

      const diag1 = labTable.inspectKey("cs201");
      const diag2 = labTable.inspectKey("capstone");

      renderVisualizer();

      logTerminal(`⚡ COLLISION DEMONSTRATION TRIGGERED:`, "collision");
      logTerminal(`🔑 Key 1: "cs201" -> Maps to Bucket [${diag1.bucketIndex}] (Polynomial rolling hash: ${diag1.bucketIndex})`, "warning");
      logTerminal(`🔑 Key 2: "capstone" -> Maps to Bucket [${diag2.bucketIndex}] (Polynomial rolling hash: ${diag2.bucketIndex})`, "warning");
      logTerminal(`🔗 Separate Chaining in action: Bucket [${diag1.bucketIndex}] now holds both entries sequentially: ["cs201"] -> ["capstone"] -> null.`, "success");
      logTerminal(`✨ Both items are fully preserved and retrievable via get("cs201") and get("capstone")!`, "info");
    });
  }

  // 6. LOAD LIVE REDDITDS POSTS
  if (btnLoadPosts) {
    btnLoadPosts.addEventListener("click", () => {
      labTable.clear();
      const currentPosts = RedditDSState.posts || [];
      currentPosts.forEach(post => {
        labTable.set(post.id, post.title);
      });

      renderVisualizer();
      logTerminal(`📦 Live RedditDS Posts Loaded: ${currentPosts.length} posts mapped into Hash Table buckets by post ID.`, "info");
      logTerminal(`ℹ️ Observe how real post IDs (e.g. post_001, post_002...) disperse across buckets via the hash function.`, "info");
    });
  }

  // 7. RESET DEMO
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultEntries();
      renderVisualizer();
      logTerminal(`🔄 RESET DEMO: Restored 4 sample entries across 16 buckets.`, "info");
    });
  }

  // 8. CLEAR TABLE
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      labTable.clear();
      renderVisualizer();
      logTerminal(`🧹 Hash Table cleared. Size: 0, Capacity: ${labTable.capacity}.`, "info");
    });
  }

  // 8. CLEAR TERMINAL LOG
  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next operation.</div>`;
      }
    });
  }

  // Initial render of default table
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.2: Interactive Binary Max Heap Demo & Visualizer Controller
 * --------------------------------------------------------------------------
 */
function initMaxHeapDemo() {
  const container = document.getElementById("max-heap-interactive-lab");
  if (!container) return;

  // Verify MaxHeap class is loaded
  if (typeof MaxHeap !== "function") {
    console.error("MaxHeap class not found. Ensure MaxHeap.js is loaded.");
    return;
  }

  // Create dedicated demo heap
  const demoHeap = new MaxHeap();

  // Seed sample initial posts
  function seedDefaultPosts() {
    demoHeap.clear();
    const initialSamples = [
      { id: "post_2", title: "Quantum silicon qubit coherence 99.9%", priority: 3950 },
      { id: "post_7", title: "Redis in-memory caching & eviction", priority: 2900 },
      { id: "post_4", title: "How our team built RedditDS capstone", priority: 2200 },
      { id: "post_5", title: "Self-attention as weighted graphs", priority: 1680 },
      { id: "post_1", title: "Why Data Structures matter", priority: 1460 },
      { id: "post_6", title: "Dijkstra vs A* pathfinding", priority: 1250 },
      { id: "post_3", title: "Trie vs Hash Map benchmarks", priority: 910 }
    ];
    demoHeap.buildHeap(initialSamples);
  }

  seedDefaultPosts();

  const inputTitle = document.getElementById("heap-input-title");
  const inputScore = document.getElementById("heap-input-score");
  const btnInsert = document.getElementById("heap-btn-insert");
  const btnExtract = document.getElementById("heap-btn-extract");
  const btnPeek = document.getElementById("heap-btn-peek");
  const btnBuild = document.getElementById("heap-btn-build");
  const btnLoadLive = document.getElementById("heap-btn-load-live");
  const btnReset = document.getElementById("heap-btn-reset");
  const btnClear = document.getElementById("heap-btn-clear");
  const terminalBody = document.getElementById("heap-terminal-body");
  const terminalClear = document.getElementById("heap-terminal-clear");
  const metricsContainer = document.getElementById("heap-metrics-summary");
  const treeContainer = document.getElementById("heap-tree-view");
  const arrayContainer = document.getElementById("heap-array-view");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function renderVisualizer(highlightIdx = -1) {
    const heapArray = demoHeap.getHeapArray();
    const N = heapArray.length;

    // 1. Render Metrics Summary
    if (metricsContainer) {
      const maxPrio = demoHeap.peek() ? demoHeap.peek().priority : 0;
      const height = N === 0 ? 0 : Math.floor(Math.log2(N)) + 1;

      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${N}</span>
          <span class="ht-metric-label">Nodes (Size)</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #fbbf24;">${maxPrio}</span>
          <span class="ht-metric-label">Root Priority</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #a78bfa;">${height}</span>
          <span class="ht-metric-label">Tree Height</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #34d399; font-size: 13px;">O(log N)</span>
          <span class="ht-metric-label">Extract/Insert</span>
        </div>
      `;
    }

    // 2. Render Binary Tree Representation (Level by Level)
    if (treeContainer) {
      if (N === 0) {
        treeContainer.innerHTML = `<div class="ht-empty-bucket" style="width: 100%;">Max Heap is currently empty. Insert nodes or click "Build Heap".</div>`;
      } else {
        const height = Math.floor(Math.log2(N)) + 1;
        let levelsHTML = "";

        for (let level = 0; level < height; level++) {
          const startIdx = Math.pow(2, level) - 1;
          const endIdx = Math.min(N - 1, Math.pow(2, level + 1) - 2);

          let nodesHTML = "";
          for (let i = startIdx; i <= endIdx; i++) {
            const node = heapArray[i];
            const isRoot = i === 0;
            const isHighlighted = i === highlightIdx;
            const title = (node.data && node.data.title) ? node.data.title : (node.id || `Node ${i}`);

            nodesHTML += `
              <div class="heap-tree-node ${isRoot ? 'node-root' : ''} ${isHighlighted ? 'node-highlight' : ''}" title="Index: ${i} | Title: ${escapeHTML(title)}">
                <div class="heap-node-header">
                  <span>[${i}]</span>
                  <span>${isRoot ? '👑 Root' : (i % 2 !== 0 ? 'L-Child' : 'R-Child')}</span>
                </div>
                <div class="heap-node-priority">${node.priority}</div>
                <div class="heap-node-title">${escapeHTML(title)}</div>
              </div>
            `;
          }

          levelsHTML += `
            <div class="heap-tree-level">
              ${nodesHTML}
            </div>
          `;
        }

        treeContainer.innerHTML = levelsHTML;
      }
    }

    // 3. Render Array Representation (Zero-Indexed Layout)
    if (arrayContainer) {
      if (N === 0) {
        arrayContainer.innerHTML = `<div class="ht-empty-bucket" style="grid-column: 1 / -1;">Array storage is empty.</div>`;
      } else {
        arrayContainer.innerHTML = heapArray.map((node, i) => {
          const isRoot = i === 0;
          const isHighlighted = i === highlightIdx;
          const parentIdx = isRoot ? "-" : Math.floor((i - 1) / 2);
          const title = (node.data && node.data.title) ? node.data.title : (node.id || `Node ${i}`);

          return `
            <div class="heap-array-cell ${isRoot ? 'cell-root' : ''} ${isHighlighted ? 'cell-highlight' : ''}">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span class="heap-cell-index">[Index ${i}]</span>
                <span style="font-size: 9px; color: var(--text-muted);">${isRoot ? 'Root' : `P: [${parentIdx}]`}</span>
              </div>
              <div class="heap-cell-score">${node.priority}</div>
              <div class="heap-cell-name" title="${escapeHTML(title)}">${escapeHTML(title)}</div>
              <div class="heap-cell-rel">${isRoot ? '👑 Maximum' : (i % 2 !== 0 ? `Left of [${parentIdx}]` : `Right of [${parentIdx}]`)}</div>
            </div>
          `;
        }).join("");
      }
    }
  }

  // --- Button Action Handlers ---

  // 1. Insert Node (Bubble-Up)
  if (btnInsert) {
    btnInsert.addEventListener("click", () => {
      const title = (inputTitle.value || "").trim();
      const scoreRaw = inputScore.value;

      if (!title) {
        logTerminal("⚠️ Enter a post title or identifier to insert.", "warning");
        inputTitle.focus();
        return;
      }

      const score = scoreRaw !== "" ? Number(scoreRaw) : Math.floor(Math.random() * 2500) + 500;
      const newNode = {
        id: `post_custom_${Date.now()}`,
        title: title,
        priority: score
      };

      demoHeap.insert(newNode);
      const newSize = demoHeap.size();
      const insertedIdx = demoHeap.getHeapArray().findIndex(n => n.id === newNode.id);

      logTerminal(`➕ INSERT: Added "${title}" with priority ${score}.`, "success");
      logTerminal(`🔄 BUBBLE-UP: Restored Max Heap invariant (final index [${insertedIdx}]) in O(log N) time. Total nodes: ${newSize}.`, "info");

      renderVisualizer(insertedIdx);
      inputTitle.value = "";
      inputScore.value = "";
    });
  }

  // 2. Extract Max (Bubble-Down)
  if (btnExtract) {
    btnExtract.addEventListener("click", () => {
      if (demoHeap.isEmpty()) {
        logTerminal("⚠️ Cannot extract: Max Heap is empty.", "warning");
        return;
      }

      const maxNode = demoHeap.extractMax();
      const title = (maxNode.data && maxNode.data.title) ? maxNode.data.title : maxNode.id;
      const nextMax = demoHeap.peek();

      logTerminal(`👑 EXTRACT MAX: Removed Root "${title}" (Priority: ${maxNode.priority}).`, "warning");
      logTerminal(`🔄 BUBBLE-DOWN: Moved last leaf to root and sifted down in O(log N) time. Next root priority: ${nextMax ? nextMax.priority : "None"}.`, "info");

      renderVisualizer(demoHeap.isEmpty() ? -1 : 0);
    });
  }

  // 3. Peek Max
  if (btnPeek) {
    btnPeek.addEventListener("click", () => {
      const top = demoHeap.peek();
      if (!top) {
        logTerminal("👁️ PEEK: Heap is empty. No root element.", "warning");
      } else {
        const title = (top.data && top.data.title) ? top.data.title : top.id;
        logTerminal(`👁️ PEEK MAX: Root node [0] is "${title}" with highest priority ${top.priority} (O(1) constant time).`, "success");
      }
    });
  }

  // 4. Build Heap (Bottom-Up Floyd Heapify)
  if (btnBuild) {
    btnBuild.addEventListener("click", () => {
      seedDefaultPosts();
      logTerminal(`📦 BUILD HEAP: Bottom-up Floyd heapification executed in O(N) linear time on ${demoHeap.size()} sample posts.`, "info");
      renderVisualizer();
    });
  }

  // 5. Load Live RedditDS Trending Posts
  if (btnLoadLive) {
    btnLoadLive.addEventListener("click", () => {
      const currentPosts = RedditDSState.posts || [];
      if (currentPosts.length === 0) {
        logTerminal("⚠️ No RedditDS posts available to load.", "warning");
        return;
      }

      const heapElements = currentPosts.map(post => ({
        id: post.id,
        title: post.title,
        priority: calculateTrendingScore(post),
        data: post
      }));

      demoHeap.buildHeap(heapElements);
      logTerminal(`🔥 LOADED LIVE POSTS: Constructed Max Heap with ${currentPosts.length} posts using dynamic trending formula: Vote + 2*Comments + Freshness Bonus.`, "success");
      renderVisualizer();
    });
  }

  // 6. Reset Demonstration
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultPosts();
      logTerminal(`🔄 Reset Max Heap demonstration to default 7 sample posts.`, "info");
      renderVisualizer();
    });
  }

  // 7. Clear Heap
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      demoHeap.clear();
      logTerminal(`🗑️ Cleared all nodes from Max Heap. Size: 0.`, "warning");
      renderVisualizer();
    });
  }

  // 8. Clear Terminal Log
  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next operation.</div>`;
      }
    });
  }

  // Initial render
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.3: Interactive Trie (Prefix Tree) & Autocomplete Lab Controller
 * --------------------------------------------------------------------------
 */
function initTrieDemo() {
  const container = document.getElementById("trie-interactive-lab");
  if (!container) return;

  if (typeof Trie !== "function") {
    console.error("Trie class not found. Ensure Trie.js is loaded.");
    return;
  }

  const SAMPLE_WORDS = [
    "coding",
    "code",
    "college",
    "computer",
    "community",
    "communication"
  ];

  const demoTrie = new Trie();
  let activeHighlightQuery = "";
  let currentSuggestions = [];

  function seedDefaultWords() {
    demoTrie.clear();
    SAMPLE_WORDS.forEach(w => demoTrie.insert(w));
    activeHighlightQuery = "";
    currentSuggestions = [];
  }

  seedDefaultWords();

  const inputWord = document.getElementById("trie-input-word");
  const btnInsert = document.getElementById("trie-btn-insert");
  const btnSearch = document.getElementById("trie-btn-search");
  const btnPrefix = document.getElementById("trie-btn-prefix");
  const btnSuggestions = document.getElementById("trie-btn-suggestions");
  const btnDelete = document.getElementById("trie-btn-delete");
  const btnReset = document.getElementById("trie-btn-reset");
  const btnClear = document.getElementById("trie-btn-clear");
  const terminalBody = document.getElementById("trie-terminal-body");
  const terminalClear = document.getElementById("trie-terminal-clear");
  const metricsContainer = document.getElementById("trie-metrics-summary");
  const wordsCountEl = document.getElementById("trie-words-count");
  const wordChipsEl = document.getElementById("trie-word-chips");
  const suggestionsLabelEl = document.getElementById("trie-suggestions-prefix-label");
  const suggestionsOutputEl = document.getElementById("trie-suggestions-output");
  const treeCanvas = document.getElementById("trie-tree-canvas");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  /**
   * Render clean top-down SVG tree representation of the Trie.
   * Uses leaf-width allocation so branches never overlap.
   */
  function renderTrieTreeSVG(highlightQuery = "") {
    if (!treeCanvas) return;

    const totalNodes = demoTrie.countNodes();
    if (totalNodes === 0) {
      treeCanvas.innerHTML = `<div class="ht-empty-bucket" style="width: 100%;">Trie is empty (only Root node exists). Insert words or click "Reset Demo".</div>`;
      return;
    }

    const inspection = highlightQuery ? demoTrie.inspectPath(highlightQuery) : { pathPrefixes: [] };
    const activePathMap = {};
    (inspection.pathPrefixes || []).forEach(p => {
      activePathMap[p] = true;
    });

    const NODE_RADIUS = 16;
    const X_STEP = 44;
    const Y_STEP = 58;
    const PADDING_X = 36;
    const PADDING_Y = 34;

    const layoutNodes = [];
    const layoutEdges = [];
    let maxDepth = 0;

    // 1. Compute leaf-count widths recursively for balanced horizontal spacing
    function computeWidth(node) {
      const keys = Object.keys(node.children).sort();
      if (keys.length === 0) {
        return 1;
      }
      let sum = 0;
      for (let i = 0; i < keys.length; i++) {
        sum += computeWidth(node.children[keys[i]]);
      }
      return sum;
    }

    // 2. Assign exact (x, y) coordinates to every node
    function assignCoords(node, prefix, depth, xStartUnits) {
      if (depth > maxDepth) maxDepth = depth;
      const widthUnits = computeWidth(node);
      const xCenter = PADDING_X + (xStartUnits + widthUnits / 2) * X_STEP;
      const yPos = PADDING_Y + depth * Y_STEP;

      layoutNodes.push({
        prefix,
        char: depth === 0 ? "ROOT" : node.char,
        isRoot: depth === 0,
        isEnd: node.isEndOfWord,
        isHighlighted: Boolean(activePathMap[prefix]) && (highlightQuery.trim() !== ""),
        x: xCenter,
        y: yPos
      });

      const keys = Object.keys(node.children).sort();
      let cursorUnits = xStartUnits;

      for (let i = 0; i < keys.length; i++) {
        const ch = keys[i];
        const child = node.children[ch];
        const childWidth = computeWidth(child);
        const childPrefix = prefix + ch;
        const childCoords = assignCoords(child, childPrefix, depth + 1, cursorUnits);

        layoutEdges.push({
          x1: xCenter,
          y1: yPos,
          x2: childCoords.x,
          y2: childCoords.y,
          isHighlighted:
            highlightQuery.trim() !== "" &&
            Boolean(activePathMap[prefix]) &&
            Boolean(activePathMap[childPrefix])
        });

        cursorUnits += childWidth;
      }

      return { x: xCenter, y: yPos };
    }

    const totalWidthUnits = computeWidth(demoTrie.root);
    assignCoords(demoTrie.root, "", 0, 0);

    const svgWidth = Math.max(540, totalWidthUnits * X_STEP + PADDING_X * 2);
    const svgHeight = (maxDepth + 1) * Y_STEP + PADDING_Y * 1.6;

    const edgesSVG = layoutEdges.map(edge => {
      const strokeColor = edge.isHighlighted ? "#ff4500" : "#374151";
      const strokeWidth = edge.isHighlighted ? 3 : 1.75;
      return `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round" />`;
    }).join("");

    const nodesSVG = layoutNodes.map(n => {
      let fill = "#1b2028";
      let stroke = "#4b5563";
      let textColor = "#e5e7eb";
      let strokeWidth = 2;

      if (n.isRoot) {
        fill = "#2e1f4d";
        stroke = "#a78bfa";
        textColor = "#ddd6fe";
      } else if (n.isEnd && n.isHighlighted) {
        fill = "#163d25";
        stroke = "#ff4500";
        textColor = "#46d160";
        strokeWidth = 3;
      } else if (n.isEnd) {
        fill = "#12301e";
        stroke = "#46d160";
        textColor = "#6ee7b7";
        strokeWidth = 2.5;
      } else if (n.isHighlighted) {
        fill = "#431a0d";
        stroke = "#ff4500";
        textColor = "#fdba74";
        strokeWidth = 2.5;
      }

      const r = n.isRoot ? 20 : NODE_RADIUS;
      const fontSize = n.isRoot ? 9.5 : 13;
      const endStar = n.isEnd
        ? `<text x="${n.x + r - 2}" y="${n.y - r + 5}" font-size="11" fill="#46d160" font-weight="700">★</text>`
        : "";
      const tooltipWord = n.isRoot ? "Trie Root" : (n.isEnd ? `Complete word: "${n.prefix}"` : `Prefix: "${n.prefix}"`);

      return `
        <g>
          <title>${escapeHTML(tooltipWord)}</title>
          <circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />
          <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="${fontSize}" fill="${textColor}">${escapeHTML(n.char)}</text>
          ${endStar}
        </g>
      `;
    }).join("");

    treeCanvas.innerHTML = `
      <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Trie Tree Diagram">
        ${edgesSVG}
        ${nodesSVG}
      </svg>
    `;
  }

  function renderVisualizer() {
    const words = demoTrie.getAllWords();
    const wordCount = demoTrie.size();
    const nodeCount = demoTrie.countNodes();

    // 1. Metrics Summary
    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #46d160;">${wordCount}</span>
          <span class="ht-metric-label">Words Stored</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${nodeCount}</span>
          <span class="ht-metric-label">Char Nodes</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #fbbf24;">${currentSuggestions.length}</span>
          <span class="ht-metric-label">Matches</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #a78bfa; font-size: 13px;">O(L)</span>
          <span class="ht-metric-label">Search / Insert</span>
        </div>
      `;
    }

    // 2. Inserted Words Chips
    if (wordsCountEl) wordsCountEl.textContent = wordCount;
    if (wordChipsEl) {
      if (words.length === 0) {
        wordChipsEl.innerHTML = `<span class="trie-empty-hint">No words stored in Trie yet.</span>`;
      } else {
        wordChipsEl.innerHTML = words.map(w => `
          <button type="button" class="trie-word-chip ${activeHighlightQuery === w ? 'active-chip' : ''}" data-trie-word="${escapeHTML(w)}">
            <span>★</span> ${escapeHTML(w)}
          </button>
        `).join("");
      }
    }

    // 3. Suggestions Output
    if (suggestionsOutputEl) {
      const cleanQ = activeHighlightQuery.trim().toLowerCase();
      if (!cleanQ) {
        if (suggestionsLabelEl) suggestionsLabelEl.textContent = 'Type or click "Get Suggestions"';
        suggestionsOutputEl.innerHTML = `<span class="trie-empty-hint">Enter a prefix (e.g. "co") and click Get Suggestions.</span>`;
      } else {
        if (suggestionsLabelEl) suggestionsLabelEl.textContent = `Prefix: "${cleanQ}" (${currentSuggestions.length} match${currentSuggestions.length === 1 ? "" : "es"})`;
        if (currentSuggestions.length === 0) {
          suggestionsOutputEl.innerHTML = `<span class="trie-empty-hint">No words start with "${escapeHTML(cleanQ)}".</span>`;
        } else {
          suggestionsOutputEl.innerHTML = currentSuggestions.map(s => {
            const p = escapeHTML(s.slice(0, cleanQ.length));
            const rest = escapeHTML(s.slice(cleanQ.length));
            return `<button type="button" class="trie-suggestion-pill" data-trie-word="${escapeHTML(s)}"><span class="trie-prefix-hl">${p}</span>${rest}</button>`;
          }).join("");
        }
      }
    }

    // 4. SVG Tree
    renderTrieTreeSVG(activeHighlightQuery);
  }

  // Click word chip or suggestion pill to inspect/highlight its path
  container.addEventListener("click", (e) => {
    const wordBtn = e.target.closest("[data-trie-word]");
    if (!wordBtn) return;
    const chosen = wordBtn.dataset.trieWord;
    if (!chosen) return;
    inputWord.value = chosen;
    activeHighlightQuery = chosen;
    currentSuggestions = demoTrie.getSuggestions(chosen, 10);
    logTerminal(`🌿 HIGHLIGHT PATH: Tracing "${chosen}" from ROOT through ${chosen.length} nodes (O(L) where L = ${chosen.length}).`, "info");
    renderVisualizer();
  });

  // --- Controls ---

  if (btnInsert) {
    btnInsert.addEventListener("click", () => {
      const raw = (inputWord.value || "").trim();
      if (!raw) {
        logTerminal("⚠️ Enter a word to insert.", "warning");
        inputWord.focus();
        return;
      }

      const normalized = raw.toLowerCase();
      const inserted = demoTrie.insert(raw);
      activeHighlightQuery = normalized;
      currentSuggestions = demoTrie.getSuggestions(normalized, 10);

      if (inserted) {
        logTerminal(`➕ INSERT: Inserted "${normalized}" character-by-character in O(${normalized.length}) time. Total words: ${demoTrie.size()}.`, "success");
      } else {
        logTerminal(`ℹ️ DUPLICATE IGNORED: "${normalized}" already exists in the Trie. End-of-word flag preserved without duplicate entry.`, "warning");
      }
      renderVisualizer();
    });
  }

  if (btnSearch) {
    btnSearch.addEventListener("click", () => {
      const raw = (inputWord.value || "").trim();
      if (!raw) {
        logTerminal("⚠️ Enter a complete word to search.", "warning");
        inputWord.focus();
        return;
      }

      const normalized = raw.toLowerCase();
      activeHighlightQuery = normalized;
      const found = demoTrie.search(raw);
      const isPref = demoTrie.startsWith(raw);
      currentSuggestions = demoTrie.getSuggestions(normalized, 10);

      if (found) {
        logTerminal(`🎯 SEARCH("${raw}"): true — Complete word "${normalized}" found at end-of-word node (★) in O(${normalized.length}) time.`, "success");
      } else if (isPref) {
        logTerminal(`❌ SEARCH("${raw}"): false — "${normalized}" exists as a shared prefix path, but is NOT marked as a complete inserted word.`, "warning");
      } else {
        logTerminal(`❌ SEARCH("${raw}"): false — Character path for "${normalized}" does not exist in the Trie.`, "error");
      }
      renderVisualizer();
    });
  }

  if (btnPrefix) {
    btnPrefix.addEventListener("click", () => {
      const raw = (inputWord.value || "").trim();
      if (!raw) {
        logTerminal("⚠️ Enter a prefix to check.", "warning");
        inputWord.focus();
        return;
      }

      const normalized = raw.toLowerCase();
      activeHighlightQuery = normalized;
      const hasPrefix = demoTrie.startsWith(raw);
      currentSuggestions = demoTrie.getSuggestions(normalized, 10);

      if (hasPrefix) {
        logTerminal(`🌿 STARTS_WITH("${raw}"): true — Prefix path "${normalized}" exists! (${currentSuggestions.length} matching word(s) underneath).`, "success");
      } else {
        logTerminal(`❌ STARTS_WITH("${raw}"): false — No words begin with "${normalized}".`, "error");
      }
      renderVisualizer();
    });
  }

  if (btnSuggestions) {
    btnSuggestions.addEventListener("click", () => {
      const raw = (inputWord.value || "").trim();
      if (!raw) {
        logTerminal("⚠️ Enter a prefix (e.g. 'co') to get suggestions.", "warning");
        inputWord.focus();
        return;
      }

      const normalized = raw.toLowerCase();
      activeHighlightQuery = normalized;
      currentSuggestions = demoTrie.getSuggestions(raw, 10);

      if (currentSuggestions.length > 0) {
        logTerminal(`✨ SUGGESTIONS("${raw}"): [${currentSuggestions.join(", ")}] (${currentSuggestions.length} match(es) via DFS from prefix node).`, "success");
      } else {
        logTerminal(`✨ SUGGESTIONS("${raw}"): [] — No matching words found.`, "warning");
      }
      renderVisualizer();
    });
  }

  if (btnDelete) {
    btnDelete.addEventListener("click", () => {
      const raw = (inputWord.value || "").trim();
      if (!raw) {
        logTerminal("⚠️ Enter a word to delete.", "warning");
        inputWord.focus();
        return;
      }

      const normalized = raw.toLowerCase();
      const deleted = demoTrie.delete(raw);
      activeHighlightQuery = "";
      currentSuggestions = [];

      if (deleted) {
        logTerminal(`🗑️ DELETE("${raw}"): Removed "${normalized}" safely while preserving any shared prefix paths. Remaining words: ${demoTrie.size()}.`, "warning");
        inputWord.value = "";
      } else {
        logTerminal(`⚠️ DELETE("${raw}"): "${normalized}" is not stored as a complete word in the Trie.`, "error");
      }
      renderVisualizer();
    });
  }

  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultWords();
      inputWord.value = "";
      logTerminal(`🔄 RESET DEMO: Restored 6 sample words (${SAMPLE_WORDS.join(", ")}).`, "info");
      renderVisualizer();
    });
  }

  if (btnClear) {
    btnClear.addEventListener("click", () => {
      demoTrie.clear();
      activeHighlightQuery = "";
      currentSuggestions = [];
      inputWord.value = "";
      logTerminal(`🧹 CLEARED TRIE: Removed all words. Words stored: 0.`, "warning");
      renderVisualizer();
    });
  }

  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next Trie operation.</div>`;
      }
    });
  }

  // Live highlight preview as user types inside Trie input
  if (inputWord) {
    inputWord.addEventListener("input", () => {
      const val = inputWord.value.trim().toLowerCase();
      activeHighlightQuery = val;
      currentSuggestions = val ? demoTrie.getSuggestions(val, 10) : [];
      renderVisualizer();
    });
  }

  // Initial render
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.4: Interactive N-ary Comment Tree Lab & Visualizer Controller
 * --------------------------------------------------------------------------
 */
function initCommentTreeDemo() {
  const container = document.getElementById("comment-tree-interactive-lab");
  if (!container) return;

  if (typeof CommentTree !== "function") {
    console.error("CommentTree class not found. Ensure CommentTree.js is loaded.");
    return;
  }

  let demoTree = new CommentTree("demo_post", "Post: Favourite Programming Language?");
  let highlightedNodeId = null;
  let nextCommentCounter = 3;
  let nextReplyCounter = 5;

  function seedDefaultTree() {
    demoTree = new CommentTree("demo_post", "Post: Favourite Programming Language?");
    // Comment 1: Python
    demoTree.addComment(null, { id: "c1", content: "Python", author: "Comment 1" });
    demoTree.addComment("c1", { id: "r1", content: "Why Python?", author: "Reply 1" });
    demoTree.addComment("r1", { id: "r2", content: "It is beginner-friendly.", author: "Reply 2" });
    demoTree.addComment("c1", { id: "r3", content: "Python has many libraries.", author: "Reply 3" });

    // Comment 2: Java
    demoTree.addComment(null, { id: "c2", content: "Java", author: "Comment 2" });
    demoTree.addComment("c2", { id: "r4", content: "Java is good for OOP.", author: "Reply 1" });

    highlightedNodeId = null;
    nextCommentCounter = 3;
    nextReplyCounter = 5;
  }

  seedDefaultTree();

  const inputId = document.getElementById("ctree-input-id");
  const inputText = document.getElementById("ctree-input-text");
  const btnAddRoot = document.getElementById("ctree-btn-add-root");
  const btnAddReply = document.getElementById("ctree-btn-add-reply");
  const btnFind = document.getElementById("ctree-btn-find");
  const btnDelete = document.getElementById("ctree-btn-delete");
  const btnReset = document.getElementById("ctree-btn-reset");
  const btnClear = document.getElementById("ctree-btn-clear");
  const terminalBody = document.getElementById("ctree-terminal-body");
  const terminalClear = document.getElementById("ctree-terminal-clear");
  const metricsContainer = document.getElementById("ctree-metrics-summary");
  const treeCanvas = document.getElementById("ctree-tree-canvas");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function computeTreeStats(node, depth = 0) {
    let maxDepth = depth;
    let leafCount = (!node.isRoot && node.children.length === 0) ? 1 : 0;

    for (let i = 0; i < node.children.length; i++) {
      const childStats = computeTreeStats(node.children[i], depth + 1);
      if (childStats.maxDepth > maxDepth) maxDepth = childStats.maxDepth;
      leafCount += childStats.leafCount;
    }
    return { maxDepth, leafCount };
  }

  function truncateLabel(text, maxLen = 22) {
    const str = String(text || "");
    return str.length > maxLen ? str.slice(0, maxLen - 1) + "…" : str;
  }

  /**
   * Render top-down SVG Tree diagram connecting Root -> Comments -> Nested Replies.
   */
  function renderTreeSVG() {
    if (!treeCanvas) return;

    const BOX_W = 176;
    const BOX_H = 58;
    const X_STEP = 194;
    const Y_STEP = 92;
    const PADDING_X = 24;
    const PADDING_Y = 22;

    const layoutNodes = [];
    const layoutEdges = [];
    let maxDepth = 0;

    function computeWidthUnits(node) {
      if (!node.children || node.children.length === 0) return 1;
      let sum = 0;
      for (let i = 0; i < node.children.length; i++) {
        sum += computeWidthUnits(node.children[i]);
      }
      return sum;
    }

    function assignCoords(node, depth, xStartUnits) {
      if (depth > maxDepth) maxDepth = depth;
      const widthUnits = computeWidthUnits(node);
      const xCenter = PADDING_X + (xStartUnits + widthUnits / 2) * X_STEP;
      const yTop = PADDING_Y + depth * Y_STEP;

      layoutNodes.push({
        node,
        depth,
        xCenter,
        yTop,
        hasChildren: node.children.length > 0
      });

      let cursorUnits = xStartUnits;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const childWidth = computeWidthUnits(child);
        const childCoords = assignCoords(child, depth + 1, cursorUnits);

        layoutEdges.push({
          x1: xCenter,
          y1: yTop + BOX_H,
          x2: childCoords.xCenter,
          y2: childCoords.yTop,
          isHighlighted: highlightedNodeId && (child.id === highlightedNodeId || node.id === highlightedNodeId)
        });

        cursorUnits += childWidth;
      }

      return { xCenter, yTop };
    }

    const totalWidthUnits = computeWidthUnits(demoTree.root);
    assignCoords(demoTree.root, 0, 0);

    const svgWidth = Math.max(580, totalWidthUnits * X_STEP + PADDING_X * 2);
    const svgHeight = (maxDepth + 1) * Y_STEP + PADDING_Y + 10;

    const edgesSVG = layoutEdges.map(edge => {
      const midY = (edge.y1 + edge.y2) / 2;
      const stroke = edge.isHighlighted ? "#ff4500" : "#4b5563";
      const width = edge.isHighlighted ? 2.6 : 1.75;
      return `<path d="M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}" fill="none" stroke="${stroke}" stroke-width="${width}" />`;
    }).join("");

    const nodesSVG = layoutNodes.map(item => {
      const n = item.node;
      const x = item.xCenter - BOX_W / 2;
      const y = item.yTop;
      const isHighlighted = highlightedNodeId && String(n.id) === String(highlightedNodeId);

      // Distinct visual styling for Root, Parent nodes, Leaf replies, and Highlighted node
      let fill = "#122b20";
      let stroke = "#46d160";
      let roleText = "LEAF REPLY";
      let roleColor = "#6ee7b7";

      if (n.isRoot) {
        fill = "#281c45";
        stroke = "#a78bfa";
        roleText = "POST ROOT";
        roleColor = "#ddd6fe";
      } else if (item.hasChildren) {
        fill = "#12263a";
        stroke = "#38bdf8";
        roleText = "PARENT";
        roleColor = "#7dd3fc";
      }

      let strokeWidth = 2;
      if (isHighlighted) {
        stroke = "#ff4500";
        strokeWidth = 3;
        roleText = n.isRoot ? "ROOT (SELECTED)" : "SELECTED ★";
        roleColor = "#fb923c";
      }

      const idLabel = n.isRoot ? "ROOT" : `#${escapeHTML(n.id)}`;
      const mainLabel = escapeHTML(truncateLabel(n.content, 21));
      const subLabel = n.isRoot
        ? `${n.children.length} root comment(s)`
        : `${escapeHTML(n.author)} • ${n.children.length} ${n.children.length === 1 ? "reply" : "replies"}`;

      return `
        <g class="ctree-svg-node" data-ctree-node-id="${escapeHTML(n.id)}">
          <title>${escapeHTML(n.id)}: ${escapeHTML(n.content)}</title>
          <rect x="${x}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />
          <text x="${x + 10}" y="${y + 16}" font-family="monospace" font-size="10" font-weight="700" fill="#fbbf24">${idLabel}</text>
          <text x="${x + BOX_W - 10}" y="${y + 16}" text-anchor="end" font-family="sans-serif" font-size="9" font-weight="700" fill="${roleColor}">${roleText}</text>
          <text x="${x + 10}" y="${y + 34}" font-family="sans-serif" font-size="12" font-weight="700" fill="#f3f4f6">${mainLabel}</text>
          <text x="${x + 10}" y="${y + 49}" font-family="sans-serif" font-size="10" fill="#9ca3af">${subLabel}</text>
        </g>
      `;
    }).join("");

    treeCanvas.innerHTML = `
      <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Comment Tree Diagram">
        ${edgesSVG}
        ${nodesSVG}
      </svg>
    `;
  }

  function renderVisualizer() {
    const totalComments = demoTree.size();
    const rootComments = demoTree.root.children.length;
    const stats = computeTreeStats(demoTree.root, 0);

    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${totalComments}</span>
          <span class="ht-metric-label">Comments</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #a78bfa;">${rootComments}</span>
          <span class="ht-metric-label">Root Nodes</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #fbbf24;">${stats.maxDepth}</span>
          <span class="ht-metric-label">Tree Depth</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #46d160;">${stats.leafCount}</span>
          <span class="ht-metric-label">Leaf Nodes</span>
        </div>
      `;
    }

    renderTreeSVG();
  }

  // Click any node in the SVG tree to select its ID
  if (treeCanvas) {
    treeCanvas.addEventListener("click", (e) => {
      const nodeEl = e.target.closest("[data-ctree-node-id]");
      if (!nodeEl) return;
      const nodeId = nodeEl.dataset.ctreeNodeId;
      highlightedNodeId = nodeId;
      if (inputId) inputId.value = nodeId === "ROOT" ? "" : nodeId;

      if (nodeId === "ROOT") {
        logTerminal(`🌲 Selected Post ROOT ("${demoTree.root.content}"). Click "Add Root Comment" to add a top-level comment.`, "info");
      } else {
        const found = demoTree.findComment(nodeId);
        if (found) {
          logTerminal(`🎯 Selected node #${found.id} ("${found.content}") — ${found.children.length} direct reply/replies.`, "info");
        }
      }
      renderVisualizer();
    });
  }

  // 1. Add Root Comment
  if (btnAddRoot) {
    btnAddRoot.addEventListener("click", () => {
      const text = (inputText.value || "").trim();
      if (!text) {
        logTerminal("⚠️ Enter comment text before clicking Add Root Comment.", "warning");
        inputText.focus();
        return;
      }

      const newId = `c${nextCommentCounter++}`;
      const added = demoTree.addComment(null, {
        id: newId,
        content: text,
        author: `Comment ${nextCommentCounter - 1}`
      });

      if (added) {
        highlightedNodeId = added.id;
        logTerminal(`💬 ADD ROOT COMMENT: Added #${added.id} ("${added.content}") directly under Post ROOT. Tree size: ${demoTree.size()}.`, "success");
        inputText.value = "";
        renderVisualizer();
      }
    });
  }

  // 2. Add Reply
  if (btnAddReply) {
    btnAddReply.addEventListener("click", () => {
      const parentId = (inputId.value || "").trim();
      const text = (inputText.value || "").trim();

      if (!parentId) {
        logTerminal("⚠️ Enter or click a Parent Comment ID (e.g. c1, r1) to reply to.", "warning");
        inputId.focus();
        return;
      }
      if (!text) {
        logTerminal("⚠️ Enter reply text.", "warning");
        inputText.focus();
        return;
      }

      const newId = `r${nextReplyCounter++}`;
      const added = demoTree.addComment(parentId, {
        id: newId,
        content: text,
        author: `Reply ${nextReplyCounter - 1}`
      });

      if (added) {
        highlightedNodeId = added.id;
        logTerminal(`↪️ ADD REPLY: Attached #${added.id} ("${added.content}") as child of #${parentId}. Tree size: ${demoTree.size()}.`, "success");
        inputText.value = "";
        renderVisualizer();
      } else {
        nextReplyCounter--;
        logTerminal(`❌ ADD REPLY FAILED: Parent ID "${parentId}" not found in Tree.`, "error");
      }
    });
  }

  // 3. Find Comment (by ID via DFS)
  if (btnFind) {
    btnFind.addEventListener("click", () => {
      const query = (inputId.value || "").trim();
      if (!query) {
        logTerminal("⚠️ Enter a Comment ID to find (e.g. c1, r2).", "warning");
        inputId.focus();
        return;
      }

      const found = demoTree.findComment(query);
      if (found) {
        highlightedNodeId = found.id;
        const parentLabel = found.parentId ? `#${found.parentId}` : "ROOT";
        logTerminal(`🔍 FIND("${query}"): Found #${found.id} ("${found.content}") under parent ${parentLabel} via O(N) DFS! Children: ${found.children.length}.`, "success");
        renderVisualizer();
      } else {
        highlightedNodeId = null;
        logTerminal(`❌ FIND("${query}"): No comment node found with ID "${query}".`, "error");
        renderVisualizer();
      }
    });
  }

  // 4. Delete Comment (Subtree Deletion)
  if (btnDelete) {
    btnDelete.addEventListener("click", () => {
      const targetId = (inputId.value || "").trim();
      if (!targetId) {
        logTerminal("⚠️ Enter or click a Comment ID to delete (e.g. c1, r1).", "warning");
        inputId.focus();
        return;
      }

      const beforeSize = demoTree.size();
      const deleted = demoTree.deleteComment(targetId);

      if (deleted) {
        const removedCount = beforeSize - demoTree.size();
        highlightedNodeId = null;
        inputId.value = "";
        logTerminal(`🗑️ DELETE SUBTREE("${targetId}"): Removed #${targetId} and its replies (${removedCount} node(s) total in O(k) time). Remaining: ${demoTree.size()}.`, "warning");
        renderVisualizer();
      } else {
        logTerminal(`❌ DELETE FAILED: Comment ID "${targetId}" not found (cannot delete ROOT).`, "error");
      }
    });
  }

  // 5. Reset Demo
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultTree();
      if (inputId) inputId.value = "";
      if (inputText) inputText.value = "";
      logTerminal(`🔄 RESET DEMO: Restored "Post: Favourite Programming Language?" with Python & Java nested sample comments.`, "info");
      renderVisualizer();
    });
  }

  // 6. Clear Tree
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      demoTree.clear();
      highlightedNodeId = null;
      if (inputId) inputId.value = "";
      if (inputText) inputText.value = "";
      logTerminal(`🧹 CLEARED TREE: Removed all comments and replies. Size: 0.`, "warning");
      renderVisualizer();
    });
  }

  // 7. Clear Log
  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next Tree operation.</div>`;
      }
    });
  }

  // Initial render
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.5: Interactive FIFO Queue (Notifications) Lab Controller
 * --------------------------------------------------------------------------
 */
function initQueueDemo() {
  const container = document.getElementById("queue-interactive-lab");
  if (!container) return;

  if (typeof Queue !== "function") {
    console.error("Queue class not found. Ensure Queue.js is loaded.");
    return;
  }

  const SAMPLE_NOTIFICATIONS = [
    "A user commented on your post.",
    "A user replied to your comment.",
    "A user upvoted your post."
  ];

  const demoQueue = new Queue();
  let lastActionType = ""; // "enqueue" | "dequeue" | ""

  function seedDefaultQueue() {
    demoQueue.clear();
    SAMPLE_NOTIFICATIONS.forEach(msg => demoQueue.enqueue(msg));
    lastActionType = "";
  }

  seedDefaultQueue();

  const inputMsg = document.getElementById("queue-input-msg");
  const btnEnqueue = document.getElementById("queue-btn-enqueue");
  const btnDequeue = document.getElementById("queue-btn-dequeue");
  const btnPeek = document.getElementById("queue-btn-peek");
  const btnIsEmpty = document.getElementById("queue-btn-isempty");
  const btnReset = document.getElementById("queue-btn-reset");
  const btnClear = document.getElementById("queue-btn-clear");
  const terminalBody = document.getElementById("queue-terminal-body");
  const terminalClear = document.getElementById("queue-terminal-clear");
  const metricsContainer = document.getElementById("queue-metrics-summary");
  const laneView = document.getElementById("queue-lane-view");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function renderVisualizer() {
    const diag = demoQueue.getDiagnostics();

    // 1. Metrics Summary
    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${diag.size}</span>
          <span class="ht-metric-label">Size</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #46d160;">${diag.front}</span>
          <span class="ht-metric-label">Front Index</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #a78bfa;">${diag.rear}</span>
          <span class="ht-metric-label">Rear Index</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: ${diag.size === 0 ? '#f87171' : '#fbbf24'}; font-size: 13px;">${diag.size === 0 ? 'EMPTY' : 'FIFO O(1)'}</span>
          <span class="ht-metric-label">Queue State</span>
        </div>
      `;
    }

    // 2. FIFO Lane Visualization
    if (laneView) {
      if (diag.size === 0) {
        laneView.innerHTML = `
          <div class="ht-empty-bucket" style="width: 100%; height: 84px;">
            Queue is empty (front = ${diag.front}, rear = ${diag.rear}). Enqueue a notification or click "Reset Demo".
          </div>
        `;
      } else {
        const cardsHTML = diag.slots.map((slot, pos) => {
          const isFront = pos === 0;
          const isRearItem = pos === diag.slots.length - 1;
          const animClass =
            (lastActionType === "enqueue" && isRearItem) ? "anim-enqueue" :
            (lastActionType === "dequeue" && isFront) ? "anim-dequeue-next" : "";

          return `
            <div class="queue-node-card ${isFront ? "is-front" : ""} ${isRearItem ? "is-rear" : ""} ${animClass}">
              <div class="queue-card-pointers">
                <span class="queue-card-index">Slot [${slot.index}]</span>
                <div style="display: flex; gap: 4px;">
                  ${isFront ? '<span class="queue-ptr-badge ptr-front">FRONT</span>' : ""}
                  ${isRearItem ? '<span class="queue-ptr-badge ptr-rear">LAST</span>' : ""}
                </div>
              </div>
              <div class="queue-card-msg">🔔 ${escapeHTML(String(slot.value))}</div>
            </div>
            <span class="queue-arrow-sep">&rarr;</span>
          `;
        }).join("");

        laneView.innerHTML = `
          <div class="queue-lane">
            ${cardsHTML}
            <div class="queue-rear-slot">
              <span style="font-weight: 700;">REAR [${diag.rear}]</span>
              <span style="font-size: 10px; color: var(--text-muted);">Next Enqueue Slot</span>
            </div>
          </div>
        `;
      }
    }
  }

  // 1. Enqueue Notification
  if (btnEnqueue) {
    btnEnqueue.addEventListener("click", () => {
      const msg = (inputMsg.value || "").trim();
      if (!msg) {
        logTerminal("⚠️ Enter a notification message to enqueue.", "warning");
        inputMsg.focus();
        return;
      }

      const rearSlotBefore = demoQueue.rear;
      demoQueue.enqueue(msg);
      lastActionType = "enqueue";

      logTerminal(`➕ ENQUEUE: Added "${msg}" at REAR index [${rearSlotBefore}] in O(1) time. New rear = ${demoQueue.rear}, size = ${demoQueue.size()}.`, "success");
      inputMsg.value = "";
      renderVisualizer();
    });
  }

  // 2. Dequeue Notification
  if (btnDequeue) {
    btnDequeue.addEventListener("click", () => {
      if (demoQueue.isEmpty()) {
        logTerminal("⚠️ DEQUEUE: Queue is empty! Nothing to remove (returned null safely).", "warning");
        return;
      }

      const frontBefore = demoQueue.front;
      const removed = demoQueue.dequeue();
      lastActionType = "dequeue";
      const nextFront = demoQueue.peek();

      logTerminal(`📤 DEQUEUE: Removed FRONT [${frontBefore}] "${removed}" in O(1) time (without Array.shift()).`, "warning");
      logTerminal(`ℹ️ Next FRONT: ${nextFront ? `"${nextFront}" (index ${demoQueue.front})` : "Queue is now empty (front = 0, rear = 0)"}.`, "info");
      renderVisualizer();
    });
  }

  // 3. Peek Front
  if (btnPeek) {
    btnPeek.addEventListener("click", () => {
      const frontItem = demoQueue.peek();
      lastActionType = "";
      if (frontItem === null) {
        logTerminal("👁️ PEEK: Queue is empty (front = null).", "warning");
      } else {
        logTerminal(`👁️ PEEK: Oldest item at FRONT [${demoQueue.front}] is "${frontItem}" (O(1), not removed).`, "success");
      }
    });
  }

  // 4. Check Empty
  if (btnIsEmpty) {
    btnIsEmpty.addEventListener("click", () => {
      const empty = demoQueue.isEmpty();
      logTerminal(`❓ isEmpty(): ${empty} — Current size = ${demoQueue.size()} (front=${demoQueue.front}, rear=${demoQueue.rear}).`, empty ? "warning" : "info");
    });
  }

  // 5. Reset Demo
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultQueue();
      if (inputMsg) inputMsg.value = "";
      logTerminal(`🔄 RESET DEMO: Restored 3 sample notifications in FIFO arrival order.`, "info");
      renderVisualizer();
    });
  }

  // 6. Clear Queue
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      demoQueue.clear();
      lastActionType = "";
      if (inputMsg) inputMsg.value = "";
      logTerminal(`🧹 CLEAR QUEUE: Removed all notifications and reset front = 0, rear = 0.`, "warning");
      renderVisualizer();
    });
  }

  // 7. Clear Log
  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next Queue operation.</div>`;
      }
    });
  }

  // Initial render
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.6: Global Undo System (LIFO Stack Controller)
 * --------------------------------------------------------------------------
 */
function refreshUndoUI() {
  const undoBtn = document.getElementById("btn-global-undo");
  const countPill = document.getElementById("undo-count-pill");
  if (!undoBtn) return;

  const size = RedditDSState.getUndoStackSize();
  const topAction = RedditDSState.peekUndoAction();

  if (size > 0 && topAction) {
    undoBtn.disabled = false;
    undoBtn.title = `Undo: ${topAction.label || topAction.type}`;
    if (countPill) {
      countPill.textContent = String(size);
      countPill.style.display = "inline-block";
    }
  } else {
    undoBtn.disabled = true;
    undoBtn.title = "Nothing to undo (Stack is empty)";
    if (countPill) {
      countPill.textContent = "0";
      countPill.style.display = "none";
    }
  }
}

function initUndoSystem() {
  const undoBtn = document.getElementById("btn-global-undo");
  refreshUndoUI();

  if (!undoBtn) return;

  undoBtn.addEventListener("click", async () => {
    const topAction = RedditDSState.peekUndoAction();
    if (!topAction) {
      refreshUndoUI();
      showToast("⚠️ Nothing to undo.");
      return;
    }

    if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
      undoBtn.disabled = true;
      try {
        if (topAction.type === "CREATE_POST") {
          await RedditAPI.deletePost(topAction.postId);
        } else if (topAction.type === "EDIT_POST" && topAction.previous) {
          await RedditAPI.updatePost(topAction.postId, {
            title: topAction.previous.title,
            content: topAction.previous.content,
            tag: topAction.previous.tag,
            imageUrl: topAction.previous.imageUrl || ""
          });
        } else if (topAction.type === "DELETE_POST" && topAction.postSnapshot) {
          const recreated = await RedditAPI.createPost({
            title: topAction.postSnapshot.title,
            content: topAction.postSnapshot.content,
            communityId: topAction.postSnapshot.communityId,
            communityName: topAction.postSnapshot.communityName,
            communityIcon: topAction.postSnapshot.communityIcon,
            communityColor: topAction.postSnapshot.communityColor,
            tag: topAction.postSnapshot.tag,
            imageUrl: topAction.postSnapshot.imageUrl || "",
            author: topAction.postSnapshot.author,
            authorId: topAction.postSnapshot.authorId
          });
          if (recreated && recreated.data && topAction.postSnapshot) {
            topAction.postSnapshot.id = recreated.data.id;
          }
        } else if (topAction.type === "ADD_COMMENT") {
          showToast("ℹ️ Comment deletion endpoint is not yet implemented on the backend.");
          refreshUndoUI();
          return;
        }
      } catch (err) {
        if (!err || err.status !== 404) {
          showToast(`⚠️ Undo failed on backend: ${err ? err.message : "Server error"}`);
          refreshUndoUI();
          return;
        }
      }
    }

    const result = RedditDSState.undoLastAction();
    refreshUndoUI();

    if (!result.success) {
      showToast(`⚠️ ${result.reason || "Nothing to undo."}`);
      return;
    }

    if (document.getElementById("main-posts-feed")) {
      renderCurrentFeed();
    }
    if (document.getElementById("trending-posts-feed")) {
      initTrendingPage();
    }

    const detailModal = document.getElementById("post-detail-modal");
    if (detailModal && detailModal.classList.contains("active")) {
      if (currentDetailPostId && RedditDSState.getPostById(currentDetailPostId)) {
        refreshPostDetailDiscussion();
      } else {
        closePostDetail();
      }
    }

    const profileModal = document.getElementById("user-profile-modal");
    if (profileModal && profileModal.classList.contains("active")) {
      refreshUserProfileStats();
      refreshUserProfileTab();
    }

    if (typeof refreshNotificationUI === "function") {
      refreshNotificationUI();
    }

    const actionLabel = result.action && result.action.label ? result.action.label : "Latest action";
    showToast(`↩️ Undone: ${actionLabel}`);
  });
}

/**
 * --------------------------------------------------------------------------
 * Phase 3.6: Interactive LIFO Stack (Undo History) Lab Controller
 * --------------------------------------------------------------------------
 */
function initStackDemo() {
  const container = document.getElementById("stack-interactive-lab");
  if (!container) return;

  if (typeof Stack !== "function") {
    console.error("Stack class not found. Ensure Stack.js is loaded.");
    return;
  }

  const SAMPLE_ACTIONS = [
    "Create a post.",
    "Edit a post.",
    "Add a comment."
  ];

  const demoStack = new Stack();
  let lastActionType = ""; // "push" | "pop" | ""

  function seedDefaultStack() {
    demoStack.clear();
    SAMPLE_ACTIONS.forEach(action => demoStack.push(action));
    lastActionType = "";
  }

  seedDefaultStack();

  const inputVal = document.getElementById("stack-input-val");
  const btnPush = document.getElementById("stack-btn-push");
  const btnPop = document.getElementById("stack-btn-pop");
  const btnPeek = document.getElementById("stack-btn-peek");
  const btnIsEmpty = document.getElementById("stack-btn-isempty");
  const btnReset = document.getElementById("stack-btn-reset");
  const btnClear = document.getElementById("stack-btn-clear");
  const terminalBody = document.getElementById("stack-terminal-body");
  const terminalClear = document.getElementById("stack-terminal-clear");
  const metricsContainer = document.getElementById("stack-metrics-summary");
  const verticalView = document.getElementById("stack-vertical-view");

  function logTerminal(message, type = "info") {
    if (!terminalBody) return;
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement("div");
    line.className = `terminal-line text-${type}`;
    line.innerHTML = `<span style="opacity: 0.6;">[${timeStr}]</span> ${message}`;
    terminalBody.appendChild(line);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function renderVisualizer() {
    const diag = demoStack.getDiagnostics();
    const topItem = demoStack.peek();

    // 1. Metrics Summary
    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #38bdf8;">${diag.size}</span>
          <span class="ht-metric-label">Size</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: #fb923c;">${diag.topIndex}</span>
          <span class="ht-metric-label">Top Index</span>
        </div>
        <div class="ht-metric-pill">
          <span class="ht-metric-num" style="color: ${diag.size === 0 ? '#f87171' : '#46d160'}; font-size: 13px;">${diag.size === 0 ? 'EMPTY' : 'LIFO O(1)'}</span>
          <span class="ht-metric-label">Stack State</span>
        </div>
      `;
    }

    // 2. Vertical Stack Visualization (Top at top -> Bottom at bottom)
    if (verticalView) {
      if (diag.size === 0) {
        verticalView.innerHTML = `
          <div class="stack-column">
            <div class="ht-empty-bucket" style="height: 80px;">
              Stack is empty (top = -1). Push an action or click "Reset Demo".
            </div>
          </div>
        `;
      } else {
        // Render from top (highest index) down to bottom (index 0)
        const reversed = [...diag.items].map((val, idx) => ({ val, idx })).reverse();
        const cardsHTML = reversed.map(entry => {
          const isTop = entry.idx === diag.topIndex;
          const animClass =
            (lastActionType === "push" && isTop) ? "anim-push" :
            (lastActionType === "pop" && isTop) ? "anim-pop-next" : "";

          return `
            <div class="stack-node-card ${isTop ? "is-top" : ""} ${animClass}">
              <div class="stack-node-left">
                <span class="stack-node-index">Index [${entry.idx}] ${entry.idx === 0 ? "(Bottom)" : ""}</span>
                <span class="stack-node-title">📚 ${escapeHTML(String(entry.val))}</span>
              </div>
              ${isTop ? '<span class="stack-top-badge">TOP &larr;</span>' : ""}
            </div>
          `;
        }).join("");

        verticalView.innerHTML = `
          <div class="stack-column" title="TOP: ${escapeHTML(String(topItem || ""))}">
            ${cardsHTML}
          </div>
        `;
      }
    }
  }

  // 1. Push Element
  if (btnPush) {
    btnPush.addEventListener("click", () => {
      const val = (inputVal.value || "").trim();
      if (!val) {
        logTerminal("⚠️ Enter an action or element name to push.", "warning");
        inputVal.focus();
        return;
      }

      demoStack.push(val);
      lastActionType = "push";
      logTerminal(`⬇️ PUSH: Added "${val}" onto TOP [index ${demoStack.size() - 1}] in O(1) time.`, "success");
      inputVal.value = "";
      renderVisualizer();
    });
  }

  // 2. Pop Element
  if (btnPop) {
    btnPop.addEventListener("click", () => {
      if (demoStack.isEmpty()) {
        logTerminal("⚠️ POP: Stack is empty! Nothing to pop (returned null safely).", "warning");
        return;
      }

      const popped = demoStack.pop();
      lastActionType = "pop";
      const nextTop = demoStack.peek();

      logTerminal(`⬆️ POP: Removed latest action "${popped}" from TOP in O(1) time (LIFO).`, "warning");
      logTerminal(`ℹ️ New TOP: ${nextTop ? `"${nextTop}" (index ${demoStack.size() - 1})` : "Stack is now empty (top = -1)"}.`, "info");
      renderVisualizer();
    });
  }

  // 3. Peek Top
  if (btnPeek) {
    btnPeek.addEventListener("click", () => {
      const top = demoStack.peek();
      lastActionType = "";
      if (top === null) {
        logTerminal("👁️ PEEK: Stack is empty (top = null).", "warning");
      } else {
        logTerminal(`👁️ PEEK: Current TOP [index ${demoStack.size() - 1}] is "${top}" (O(1), not removed).`, "success");
      }
    });
  }

  // 4. Check Empty
  if (btnIsEmpty) {
    btnIsEmpty.addEventListener("click", () => {
      const empty = demoStack.isEmpty();
      logTerminal(`❓ isEmpty(): ${empty} — Current size = ${demoStack.size()}.`, empty ? "warning" : "info");
    });
  }

  // 5. Reset Demo
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      seedDefaultStack();
      if (inputVal) inputVal.value = "";
      logTerminal(`🔄 RESET DEMO: Restored 3 sample actions (Create a post -> Edit a post -> Add a comment [TOP]).`, "info");
      renderVisualizer();
    });
  }

  // 6. Clear Stack
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      demoStack.clear();
      lastActionType = "";
      if (inputVal) inputVal.value = "";
      logTerminal(`🧹 CLEAR STACK: Removed all elements. Size: 0.`, "warning");
      renderVisualizer();
    });
  }

  // 7. Clear Log
  if (terminalClear) {
    terminalClear.addEventListener("click", () => {
      if (terminalBody) {
        terminalBody.innerHTML = `<div class="terminal-line text-muted">Log cleared. Ready for next Stack operation.</div>`;
      }
    });
  }

  // Initial render
  renderVisualizer();
}

/**
 * --------------------------------------------------------------------------
 * Mobile Menu Drawer Toggle
 * --------------------------------------------------------------------------
 */
function initMobileMenu() {
  const menuBtn = document.getElementById("mobile-menu-btn");
  const leftSidebar = document.querySelector(".left-sidebar");
  let backdrop = document.querySelector(".sidebar-backdrop");

  if (!menuBtn || !leftSidebar) return;

  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.className = "sidebar-backdrop";
    document.body.appendChild(backdrop);
  }

  function toggleSidebar() {
    leftSidebar.classList.toggle("open");
    backdrop.classList.toggle("active");
  }

  menuBtn.addEventListener("click", toggleSidebar);
  backdrop.addEventListener("click", toggleSidebar);
}

/**
 * --------------------------------------------------------------------------
 * Post Detail & Discussion Modal with Nested Comments (N-ary Tree Model)
 * --------------------------------------------------------------------------
 */
let currentDetailPostId = null;

function initPostDetailModal() {
  const modalOverlay = document.getElementById("post-detail-modal");
  if (!modalOverlay) return;

  const closeBtn = document.getElementById("post-detail-close-btn");
  const newCommentForm = document.getElementById("new-comment-form");
  const newCommentTextarea = document.getElementById("new-comment-textarea");
  const commentErrorEl = document.getElementById("comment-form-error");
  const commentsTreeContainer = document.getElementById("comments-tree-container");
  const articleContainer = document.getElementById("post-detail-article");

  // Close discussion button
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      closePostDetail();
    });
  }

  // Backdrop click to close
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) {
      closePostDetail();
    }
  });

  // Escape key handler
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("active")) {
      closePostDetail();
    }
  });

  // Top-level comment submission (Backend synced)
  if (newCommentForm) {
    newCommentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!currentDetailPostId) return;
      if (!requireAuthOrOpenModal("post a comment")) return;

      const content = newCommentTextarea ? newCommentTextarea.value.trim() : "";
      if (!content) {
        if (commentErrorEl) {
          commentErrorEl.textContent = "⚠️ Comment cannot be empty. Please enter your thoughts.";
          commentErrorEl.style.display = "block";
        }
        if (newCommentTextarea) newCommentTextarea.focus();
        showToast("⚠️ Comment cannot be empty");
        return;
      }

      if (commentErrorEl) {
        commentErrorEl.style.display = "none";
        commentErrorEl.textContent = "";
      }

      const commentSubmitBtn = newCommentForm.querySelector('button[type="submit"]');
      if (commentSubmitBtn) {
        commentSubmitBtn.disabled = true;
        commentSubmitBtn.dataset.origText = commentSubmitBtn.textContent;
        commentSubmitBtn.textContent = "Posting...";
      }

      try {
        if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
          await RedditAPI.createComment(currentDetailPostId, {
            content,
            author: RedditDSState.currentUser.username,
            authorId: RedditDSState.currentUser.id,
            avatar: RedditDSState.currentUser.avatar || "🧑‍💻"
          });
          const commentsRes = await RedditAPI.fetchComments(currentDetailPostId);
          RedditDSState.setPostCommentsFromBackend(currentDetailPostId, commentsRes.data || []);
          await syncNotificationsFromBackend();
        } else {
          RedditDSState.addComment(currentDetailPostId, content);
        }

        if (newCommentTextarea) newCommentTextarea.value = "";
        refreshPostDetailDiscussion();
        if (typeof refreshNotificationUI === "function") refreshNotificationUI();
        if (typeof refreshUndoUI === "function") refreshUndoUI();
        showToast("💬 Comment posted successfully!");
      } catch (err) {
        const msg = err.message || "Failed to post comment.";
        if (commentErrorEl) {
          commentErrorEl.textContent = `⚠️ ${msg}`;
          commentErrorEl.style.display = "block";
        }
        showToast(`⚠️ ${msg}`);
      } finally {
        if (commentSubmitBtn) {
          commentSubmitBtn.disabled = false;
          commentSubmitBtn.textContent = commentSubmitBtn.dataset.origText || "Post Comment";
        }
      }
    });
  }

  // Nested reply & comment action delegation
  if (commentsTreeContainer) {
    commentsTreeContainer.addEventListener("click", async (e) => {
      // 1. Toggle Reply form
      const replyToggleBtn = e.target.closest('[data-action="open-reply"]');
      if (replyToggleBtn) {
        const commentId = replyToggleBtn.dataset.commentId;
        const replyBox = document.getElementById(`reply-box-${commentId}`);
        if (replyBox) {
          const isCurrentlyHidden = replyBox.style.display === "none" || !replyBox.style.display;
          replyBox.style.display = isCurrentlyHidden ? "flex" : "none";
          if (isCurrentlyHidden) {
            const textarea = document.getElementById(`reply-textarea-${commentId}`);
            if (textarea) textarea.focus();
          }
        }
        return;
      }

      // 2. Cancel Reply
      const cancelReplyBtn = e.target.closest('[data-action="cancel-reply"]');
      if (cancelReplyBtn) {
        const commentId = cancelReplyBtn.dataset.commentId;
        const replyBox = document.getElementById(`reply-box-${commentId}`);
        if (replyBox) {
          replyBox.style.display = "none";
          const textarea = document.getElementById(`reply-textarea-${commentId}`);
          if (textarea) textarea.value = "";
        }
        return;
      }

      // 3. Submit Reply (Backend synced)
      const submitReplyBtn = e.target.closest('[data-action="submit-reply"]');
      if (submitReplyBtn) {
        if (!requireAuthOrOpenModal("post a reply")) return;
        const parentCommentId = submitReplyBtn.dataset.commentId;
        const textarea = document.getElementById(`reply-textarea-${parentCommentId}`);
        const content = textarea ? textarea.value.trim() : "";

        if (!content) {
          showToast("⚠️ Reply cannot be empty.");
          if (textarea) textarea.focus();
          return;
        }

        submitReplyBtn.disabled = true;
        submitReplyBtn.textContent = "Replying...";

        try {
          if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
            await RedditAPI.createReply(parentCommentId, {
              content,
              author: RedditDSState.currentUser.username,
              authorId: RedditDSState.currentUser.id,
              avatar: RedditDSState.currentUser.avatar || "🧑‍💻"
            });
            const commentsRes = await RedditAPI.fetchComments(currentDetailPostId);
            RedditDSState.setPostCommentsFromBackend(currentDetailPostId, commentsRes.data || []);
            await syncNotificationsFromBackend();
          } else {
            RedditDSState.addComment(currentDetailPostId, content, parentCommentId);
          }

          refreshPostDetailDiscussion();
          if (typeof refreshNotificationUI === "function") refreshNotificationUI();
          if (typeof refreshUndoUI === "function") refreshUndoUI();
          showToast("💬 Reply added!");
        } catch (err) {
          showToast(`⚠️ ${err.message || "Failed to post reply."}`);
        } finally {
          submitReplyBtn.disabled = false;
          submitReplyBtn.textContent = "Reply";
        }
        return;
      }

      // 4. Delete Comment
      const deleteCommentBtn = e.target.closest('[data-action="delete-comment"]');
      if (deleteCommentBtn) {
        if (RedditDSState.backendMode) {
          showToast("ℹ️ Comment deletion endpoint is not yet implemented on the backend.");
          return;
        }
        const commentId = deleteCommentBtn.dataset.commentId;
        const confirmed = typeof confirm === "function" ? confirm("Are you sure you want to delete this comment?") : true;
        if (confirmed) {
          const deleted = RedditDSState.deleteComment(currentDetailPostId, commentId);
          if (deleted) {
            refreshPostDetailDiscussion();
            if (typeof refreshUndoUI === "function") {
              refreshUndoUI();
            }
            showToast("🗑️ Comment deleted.");
          }
        }
        return;
      }
    });
  }

  // Voting & post interaction delegation inside the modal article
  if (articleContainer) {
    articleContainer.addEventListener("click", async (e) => {
      const upvoteBtn = e.target.closest('button[data-action="upvote"]');
      if (upvoteBtn && currentDetailPostId) {
        e.stopPropagation();
        await handleVote(currentDetailPostId, 1);
        updateModalPostArticle();
        return;
      }

      const downvoteBtn = e.target.closest('button[data-action="downvote"]');
      if (downvoteBtn && currentDetailPostId) {
        e.stopPropagation();
        await handleVote(currentDetailPostId, -1);
        updateModalPostArticle();
        return;
      }

      const saveBtn = e.target.closest('button[data-action="save"]');
      if (saveBtn && currentDetailPostId) {
        e.stopPropagation();
        handleSaveToggle(currentDetailPostId);
        updateModalPostArticle();
        return;
      }

      const shareBtn = e.target.closest('button[data-action="share"]');
      if (shareBtn && currentDetailPostId) {
        e.stopPropagation();
        if (navigator.clipboard && window.location.href) {
          navigator.clipboard.writeText(window.location.href).catch(() => {});
        }
        showToast("🔗 Link copied to clipboard!");
        return;
      }
    });
  }
}

/**
 * Open discussion modal for a specific post
 */
async function openPostDetail(postId) {
  const modalOverlay = document.getElementById("post-detail-modal");
  if (!modalOverlay) return;

  // O(1) lookup via custom Hash Table
  const post = RedditDSState.getPostById(postId);
  if (!post) return;

  currentDetailPostId = postId;

  // Update header badges
  const commBadge = document.getElementById("detail-community-badge");
  if (commBadge) {
    commBadge.innerHTML = `<span style="margin-right: 4px;">${post.communityIcon || "💬"}</span> ${escapeHTML(post.communityName)}`;
  }

  const commentUsername = document.getElementById("comment-author-username");
  if (commentUsername && RedditDSState.currentUser) {
    commentUsername.textContent = RedditDSState.currentUser.username;
  }

  // Render post article
  updateModalPostArticle();

  // Reset top comment input
  const newCommentTextarea = document.getElementById("new-comment-textarea");
  if (newCommentTextarea) newCommentTextarea.value = "";
  const commentErrorEl = document.getElementById("comment-form-error");
  if (commentErrorEl) {
    commentErrorEl.style.display = "none";
    commentErrorEl.textContent = "";
  }

  // Show modal immediately
  modalOverlay.classList.add("active");
  modalOverlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  if (typeof RedditAPI !== "undefined" && RedditDSState.backendMode) {
    const commentsTreeContainer = document.getElementById("comments-tree-container");
    if (commentsTreeContainer) {
      commentsTreeContainer.innerHTML = `
        <div class="empty-comments-box">
          <div class="empty-comments-icon">⏳</div>
          <div class="empty-comments-title">Loading comments from backend...</div>
        </div>
      `;
    }
    try {
      const res = await RedditAPI.fetchComments(postId);
      if (currentDetailPostId === postId) {
        RedditDSState.setPostCommentsFromBackend(postId, res.data || []);
        refreshPostDetailDiscussion();
      }
    } catch (err) {
      if (commentsTreeContainer && currentDetailPostId === postId) {
        commentsTreeContainer.innerHTML = `
          <div class="empty-comments-box">
            <div class="empty-comments-icon">⚠️</div>
            <div class="empty-comments-title">Could not load comments</div>
            <div class="empty-comments-sub">${escapeHTML(err.message || "Backend request failed.")}</div>
          </div>
        `;
      }
      showToast(`⚠️ ${err.message || "Failed to load comments."}`);
    }
  } else {
    refreshPostDetailDiscussion();
  }
}

/**
 * Close discussion modal
 */
function closePostDetail() {
  const modalOverlay = document.getElementById("post-detail-modal");
  if (!modalOverlay) return;

  modalOverlay.classList.remove("active");
  modalOverlay.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  currentDetailPostId = null;
}

/**
 * Refresh comments tree and comment counts inside modal & sync feed card
 */
function refreshPostDetailDiscussion() {
  if (!currentDetailPostId) return;

  // O(1) lookup via custom Hash Table
  const post = RedditDSState.getPostById(currentDetailPostId);
  const comments = RedditDSState.getComments(currentDetailPostId);
  const totalCount = RedditDSState.countTotalComments(currentDetailPostId);

  const commentsTreeContainer = document.getElementById("comments-tree-container");
  if (commentsTreeContainer) {
    commentsTreeContainer.innerHTML = createCommentsTreeHTML(comments, post ? post.author : "");
  }

  const totalCommentsEl = document.getElementById("detail-total-comments");
  if (totalCommentsEl) totalCommentsEl.textContent = formatNumber(totalCount);

  const threadCountBadge = document.getElementById("thread-count-badge");
  if (threadCountBadge) threadCountBadge.textContent = `${totalCount} ${totalCount === 1 ? "comment" : "comments"}`;

  // Synchronize post card comment count in main feed
  updateFeedPostCommentCount(currentDetailPostId, totalCount);
}

/**
 * Update the post article inside the discussion modal (e.g. after voting)
 */
function updateModalPostArticle() {
  if (!currentDetailPostId) return;
  const articleContainer = document.getElementById("post-detail-article");
  // O(1) lookup via custom Hash Table
  const post = RedditDSState.getPostById(currentDetailPostId);
  if (articleContainer && post) {
    articleContainer.innerHTML = createPostDetailHTML(post);
  }
}

/**
 * Synchronize comment count on the feed card
 */
function updateFeedPostCommentCount(postId, count) {
  const cards = document.querySelectorAll(`.post-card[data-post-id="${postId}"]`);
  cards.forEach(card => {
    const commentBtnSpan = card.querySelector('.post-action-btn[data-action="comment"] span');
    if (commentBtnSpan) {
      commentBtnSpan.textContent = `${formatNumber(count)} Comments`;
    }
  });
}

// Global accessibility
/**
 * --------------------------------------------------------------------------
 * User Profile Modal Logic
 * --------------------------------------------------------------------------
 */
let currentProfileTab = "posts";

function initUserProfileModal() {
  const modalOverlay = document.getElementById("user-profile-modal");
  if (!modalOverlay) return;

  const closeBtn = document.getElementById("profile-close-btn");
  const tabBtns = document.querySelectorAll(".profile-tab-btn");
  const contentContainer = document.getElementById("profile-tab-content");

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      closeUserProfileModal();
    });
  }

  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) {
      closeUserProfileModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("active")) {
      closeUserProfileModal();
    }
  });

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.profileTab || "posts";
      currentProfileTab = tab;
      tabBtns.forEach(b => b.classList.toggle("active", b.dataset.profileTab === tab));
      refreshUserProfileTab(tab);
    });
  });

  // Interactions inside profile modal content
  if (contentContainer) {
    contentContainer.addEventListener("click", (e) => {
      // 1. Toggle Save inside profile (stopPropagation prevents double-toggle by document listener)
      const saveBtn = e.target.closest('button[data-action="save"]');
      if (saveBtn) {
        e.stopPropagation();
        const card = saveBtn.closest(".post-card");
        if (card && card.dataset.postId) {
          handleSaveToggle(card.dataset.postId);
          refreshUserProfileStats();
          if (currentProfileTab === "saved") {
            refreshUserProfileTab("saved");
          }
        }
        return;
      }

      // 2. Toggle Join inside profile (stopPropagation prevents double-toggle)
      const joinBtn = e.target.closest('button[data-action="toggle-join"]');
      if (joinBtn) {
        e.stopPropagation();
        const commItem = joinBtn.closest("[data-community-id]");
        if (commItem && commItem.dataset.communityId) {
          const commId = commItem.dataset.communityId;
          const comm = RedditDSState.toggleJoinCommunity(commId);
          if (comm) {
            showToast(comm.joined ? `Joined ${comm.name}!` : `Left ${comm.name}`);
            refreshUserProfileStats();
            if (currentProfileTab === "communities") {
              refreshUserProfileTab("communities");
            }
          }
        }
        return;
      }

      // 3. Open post detail from profile (stopPropagation prevents duplicate GET /comments fetch)
      const commentBtn = e.target.closest('button[data-action="comment"]');
      if (commentBtn) {
        e.stopPropagation();
        const card = commentBtn.closest(".post-card");
        if (card && card.dataset.postId) {
          openPostDetail(card.dataset.postId);
        }
        return;
      }

      const postTitle = e.target.closest(".post-title");
      if (postTitle && !postTitle.closest(".post-detail-article")) {
        e.stopPropagation();
        const card = postTitle.closest(".post-card");
        if (card && card.dataset.postId) {
          openPostDetail(card.dataset.postId);
        }
        return;
      }
    });
  }
}

async function openUserProfileModal(tab = "posts") {
  const modalOverlay = document.getElementById("user-profile-modal");
  if (!modalOverlay) return;

  currentProfileTab = tab;

  // Inject quick "Switch Account / Register" & "Sign Out" buttons inside profile hero once
  const profileNameRow = modalOverlay.querySelector(".profile-user-name-row");
  if (profileNameRow && !document.getElementById("profile-switch-account-btn")) {
    const actionsWrap = document.createElement("div");
    actionsWrap.style.marginLeft = "auto";
    actionsWrap.style.display = "flex";
    actionsWrap.style.gap = "8px";

    const switchBtn = document.createElement("button");
    switchBtn.type = "button";
    switchBtn.id = "profile-switch-account-btn";
    switchBtn.className = "btn-secondary";
    switchBtn.style.padding = "4px 10px";
    switchBtn.style.fontSize = "12px";
    switchBtn.textContent = "Switch Account / Register";
    switchBtn.addEventListener("click", () => {
      closeUserProfileModal();
      openAuthModal("login");
    });

    const signOutBtn = document.createElement("button");
    signOutBtn.type = "button";
    signOutBtn.id = "profile-signout-btn";
    signOutBtn.className = "btn-secondary";
    signOutBtn.style.padding = "4px 10px";
    signOutBtn.style.fontSize = "12px";
    signOutBtn.textContent = "Sign Out";
    signOutBtn.addEventListener("click", async () => {
      if (typeof RedditAPI !== "undefined") RedditAPI.clearToken();
      RedditDSState.logoutUser();
      refreshCurrentUserUI();
      refreshNotificationUI();
      if (document.getElementById("main-posts-feed")) renderCurrentFeed();
      if (document.getElementById("trending-posts-feed")) initTrendingPage();
      closeUserProfileModal();
      showToast("👋 Signed out.");
    });

    actionsWrap.appendChild(switchBtn);
    actionsWrap.appendChild(signOutBtn);
    profileNameRow.appendChild(actionsWrap);
  }

  refreshCurrentUserUI();

  // Update tabs active state
  const tabBtns = document.querySelectorAll(".profile-tab-btn");
  tabBtns.forEach(b => b.classList.toggle("active", b.dataset.profileTab === tab));

  // Refresh stats & counters
  refreshUserProfileStats();

  // Render content
  refreshUserProfileTab(tab);

  // Show modal
  modalOverlay.classList.add("active");
  modalOverlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  // Pull live profile info from GET /api/users/:id in backend mode when signed in
  if (
    typeof RedditAPI !== "undefined" &&
    RedditDSState.backendMode &&
    RedditAPI.getToken() &&
    RedditDSState.currentUser &&
    RedditDSState.currentUser.id
  ) {
    try {
      const res = await RedditAPI.fetchUserById(RedditDSState.currentUser.id);
      if (res && res.data) {
        const { postsCount, posts: userPostsFromApi, ...userProfile } = res.data;
        RedditDSState.setCurrentUser({ ...userProfile, isAuthenticated: true });
        refreshCurrentUserUI();
        refreshUserProfileStats();
        refreshUserProfileTab(currentProfileTab);
      }
    } catch (err) {
      console.warn("Could not refresh profile from backend:", err);
    }
  }
}

function closeUserProfileModal() {
  const modalOverlay = document.getElementById("user-profile-modal");
  if (!modalOverlay) return;

  modalOverlay.classList.remove("active");
  modalOverlay.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  // Reset hash if it was #profile
  if (window.location.hash === "#profile") {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}

function refreshUserProfileStats() {
  const userPosts = RedditDSState.getUserPosts();
  const userComments = RedditDSState.getUserComments();
  const joinedComms = RedditDSState.getJoinedCommunities();
  const savedPosts = RedditDSState.getSavedPosts();

  const postsCountEl = document.getElementById("profile-stat-posts-count");
  const commentsCountEl = document.getElementById("profile-stat-comments-count");
  const commsCountEl = document.getElementById("profile-stat-communities-count");
  const savedCountEl = document.getElementById("profile-stat-saved-count");

  if (postsCountEl) postsCountEl.textContent = formatNumber(userPosts.length);
  if (commentsCountEl) commentsCountEl.textContent = formatNumber(userComments.length);
  if (commsCountEl) commsCountEl.textContent = formatNumber(joinedComms.length);
  if (savedCountEl) savedCountEl.textContent = formatNumber(savedPosts.length);

  const tabPostsCount = document.getElementById("profile-tab-posts-count");
  const tabCommCount = document.getElementById("profile-tab-comm-count");
  const tabSavedCount = document.getElementById("profile-tab-saved-count");

  if (tabPostsCount) tabPostsCount.textContent = userPosts.length;
  if (tabCommCount) tabCommCount.textContent = joinedComms.length;
  if (tabSavedCount) tabSavedCount.textContent = savedPosts.length;
}

function refreshUserProfileTab(tab = currentProfileTab) {
  const contentContainer = document.getElementById("profile-tab-content");
  if (!contentContainer) return;
  contentContainer.innerHTML = createUserProfileContentHTML(tab);
}

// Global accessibility
if (typeof window !== "undefined") {
  window.openPostDetail = openPostDetail;
  window.closePostDetail = closePostDetail;
  window.refreshPostDetailDiscussion = refreshPostDetailDiscussion;
  window.updateFeedPostCommentCount = updateFeedPostCommentCount;
  window.openUserProfileModal = openUserProfileModal;
  window.closeUserProfileModal = closeUserProfileModal;
  window.refreshUserProfileStats = refreshUserProfileStats;
  window.refreshUserProfileTab = refreshUserProfileTab;
} else if (typeof globalThis !== "undefined") {
  globalThis.openPostDetail = openPostDetail;
  globalThis.closePostDetail = closePostDetail;
  globalThis.refreshPostDetailDiscussion = refreshPostDetailDiscussion;
  globalThis.updateFeedPostCommentCount = updateFeedPostCommentCount;
  globalThis.openUserProfileModal = openUserProfileModal;
  globalThis.closeUserProfileModal = closeUserProfileModal;
  globalThis.refreshUserProfileStats = refreshUserProfileStats;
  globalThis.refreshUserProfileTab = refreshUserProfileTab;
}
