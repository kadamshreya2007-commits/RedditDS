/**
 * RedditDS - UI Rendering Components & Template Builders
 * Phase 2: Modular UI Presentation & Reusable Feed Renderers
 */

// Format numbers nicely (e.g. 1420 -> 1.4k, 2500000 -> 2.5M)
function formatNumber(num) {
  if (num === null || num === undefined) return "0";
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  }
  return num.toString();
}

// Crisp SVG Icons
const UI_ICONS = {
  upvote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="18 15 12 9 6 15"></polyline></svg>`,
  downvote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><polyline points="6 9 12 15 18 9"></polyline></svg>`,
  comment: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>`,
  save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`,
  saveFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polyline points="20 6 9 17 4 12"></polyline></svg>`
};

/**
 * Generate HTML string for an Empty Feed State
 */
function createEmptyStateHTML(type = "default", message = "") {
  let title = "No posts found";
  let subtitle = "Try switching tabs, clearing search, or creating a new post above!";
  let icon = "📝";
  let actionButton = "";

  if (type === "saved") {
    title = "No saved posts yet";
    subtitle = "Click the 'Save' bookmark button on any discussion in the feed to save it here.";
    icon = "🔖";
  } else if (type === "search") {
    title = "No matching posts";
    subtitle = message ? `We couldn't find any posts matching "${escapeHTML(message)}". Try another keyword, community or author.` : "No matches found.";
    icon = "🔍";
    actionButton = `<button class="btn-clear-search-link" id="btn-empty-clear-search" data-action="clear-search">Clear Search Filter ✕</button>`;
  } else if (type === "community") {
    title = `No posts in ${escapeHTML(message)}`;
    subtitle = "Be the first to start a conversation in this community!";
    icon = "💬";
    actionButton = `<button class="btn-clear-search-link" id="btn-empty-clear-community" data-action="clear-community">Show All Posts ✕</button>`;
  }

  return `
    <div class="empty-feed-card">
      <div class="empty-feed-icon">${icon}</div>
      <h4 class="empty-feed-title">${title}</h4>
      <p class="empty-feed-subtitle">${subtitle}</p>
      ${actionButton}
    </div>
  `;
}

/**
 * Generate loading state HTML for backend feed synchronization.
 */
function createFeedLoadingHTML(message = "Loading posts from RedditDS server...") {
  return `
    <div class="empty-feed-card" id="feed-loading-state">
      <div class="empty-feed-icon">⏳</div>
      <h4 class="empty-feed-title">${escapeHTML(message)}</h4>
      <p class="empty-feed-subtitle">Fetching live data from http://localhost:5000/api...</p>
    </div>
  `;
}

/**
 * Generate error state HTML when backend API is unreachable or fails.
 */
function createBackendErrorHTML(message = "Unable to connect to the RedditDS backend server.") {
  const isDbError = String(message).toLowerCase().includes("mysql");
  const title = isDbError ? "MySQL Database Error" : "Backend Connection Error";
  return `
    <div class="empty-feed-card" id="feed-error-state">
      <div class="empty-feed-icon">⚠️</div>
      <h4 class="empty-feed-title">${title}</h4>
      <p class="empty-feed-subtitle">${escapeHTML(message)}</p>
      <button type="button" class="btn-primary" data-action="retry-backend-sync" style="margin-top: 12px;">
        Retry Connection
      </button>
    </div>
  `;
}

/**
 * Check whether the active signed-in user authored the given post.
 */
function isPostAuthoredByCurrentUser(post) {
  if (!post || typeof RedditDSState === "undefined" || !RedditDSState.currentUser) return false;
  const user = RedditDSState.currentUser;
  const matchId = user.id && post.authorId && post.authorId === user.id;
  const matchName =
    user.username &&
    post.author &&
    String(post.author).toLowerCase() === String(user.username).toLowerCase();
  return Boolean(matchId || matchName);
}

/**
 * Generate HTML string for a single Post Card
 */
function createPostCardHTML(post, options = {}) {
  const isUpvoted = post.userVote === 1;
  const isDownvoted = post.userVote === -1;
  const upvoteClass = isUpvoted ? "active" : "";
  const downvoteClass = isDownvoted ? "active" : "";

  let voteCountClass = "";
  if (isUpvoted) voteCountClass = "upvoted";
  if (isDownvoted) voteCountClass = "downvoted";

  const isSaved = post.saved || false;
  const saveIcon = isSaved ? UI_ICONS.saveFilled : UI_ICONS.save;
  const saveLabel = isSaved ? "Saved" : "Save";
  const saveClass = isSaved ? "saved" : "";

  const rankBadge = options.rankNumber
    ? `<span class="trending-rank-badge">#${options.rankNumber}</span>`
    : "";

  const canModify = isPostAuthoredByCurrentUser(post);
  const ownerActionsHTML = canModify
    ? `
      <button class="post-action-btn" data-action="edit-post" title="Edit post">
        <span>✏️ Edit</span>
      </button>
      <button class="post-action-btn" data-action="delete-post" title="Delete post" style="color: #ff6b6b;">
        <span>🗑️ Delete</span>
      </button>
    `
    : "";

  return `
    <article class="post-card" data-post-id="${post.id}">
      <div class="post-card-inner">
        <!-- Upvote / Downvote column -->
        <div class="post-vote-sidebar">
          ${rankBadge}
          <button class="vote-btn upvote ${upvoteClass}" data-action="upvote" title="Upvote" aria-label="Upvote" aria-pressed="${isUpvoted}">
            ${UI_ICONS.upvote}
          </button>
          <span class="vote-count ${voteCountClass}">${formatNumber(post.votes)}</span>
          <button class="vote-btn downvote ${downvoteClass}" data-action="downvote" title="Downvote" aria-label="Downvote" aria-pressed="${isDownvoted}">
            ${UI_ICONS.downvote}
          </button>
        </div>

        <!-- Post Content Main -->
        <div class="post-main">
          <header class="post-header">
            <button class="post-community-badge" data-action="filter-community" data-community-target="${escapeHTML(post.communityName)}" title="Filter posts by ${escapeHTML(post.communityName)}" style="color: ${post.communityColor || 'var(--text-primary)'}">
              <span class="post-comm-icon" style="background: rgba(255,255,255,0.08);">${post.communityIcon || '💬'}</span>
              <span>${escapeHTML(post.communityName)}</span>
            </button>
            <span class="post-meta-dot">•</span>
            <span class="post-time">Posted by</span>
            <span class="post-author">${escapeHTML(post.author)}</span>
            <span class="post-meta-dot">•</span>
            <span class="post-time">${post.timeAgo || 'recently'}</span>
            ${post.tag ? `<span class="post-tag">${escapeHTML(post.tag)}</span>` : ""}
          </header>

          <h3 class="post-title">${escapeHTML(post.title)}</h3>

          ${post.content ? `<div class="post-body">${escapeHTML(post.content)}</div>` : ""}

          ${post.imageUrl ? `
            <div class="post-image-container">
              <img src="${escapeHTML(post.imageUrl)}" alt="${escapeHTML(post.title)}" loading="lazy" onerror="this.parentElement.style.display='none';">
            </div>
          ` : ""}

          <footer class="post-actions">
            <button class="post-action-btn" data-action="comment" title="View comments">
              ${UI_ICONS.comment}
              <span>${formatNumber(post.commentsCount || 0)} Comments</span>
            </button>

            <button class="post-action-btn ${saveClass}" data-action="save" title="Save post">
              ${saveIcon}
              <span>${saveLabel}</span>
            </button>

            <button class="post-action-btn" data-action="share" title="Share link">
              ${UI_ICONS.share}
              <span>Share</span>
            </button>
            ${ownerActionsHTML}
          </footer>
        </div>
      </div>
    </article>
  `;
}

/**
 * Generate Community Card HTML (Used on communities.html)
 */
function createCommunityCardHTML(comm) {
  const isJoined = comm.joined || false;
  const joinBtnText = isJoined ? "Joined" : "Join";
  const joinBtnClass = isJoined ? "joined" : "";

  return `
    <div class="community-card" data-community-id="${comm.id}" data-community-name="${escapeHTML(comm.name)}">
      <div class="community-card-banner" style="background: ${comm.bannerColor || '#182430'};" data-action="view-community" data-community-name="${escapeHTML(comm.name)}" title="View ${escapeHTML(comm.name)} discussions">
        <div class="community-card-avatar" style="border-color: var(--bg-card);">
          ${comm.icon}
        </div>
      </div>
      <div class="community-card-body">
        <div class="community-card-head">
          <div class="community-title-wrap" data-action="view-community" data-community-name="${escapeHTML(comm.name)}" title="View ${escapeHTML(comm.name)} discussions" style="cursor: pointer;">
            <h4 class="community-card-name">${escapeHTML(comm.name)}</h4>
            <div class="community-card-slug">${escapeHTML(comm.displayName)}</div>
          </div>
          <button class="btn-join-outline ${joinBtnClass}" data-action="toggle-join">
            ${joinBtnText}
          </button>
        </div>
        <p class="community-card-desc">${escapeHTML(comm.description)}</p>
        <div class="community-card-footer">
          <div class="community-stats-item">
            <span class="community-stats-num">${comm.members}</span>
            <span>Members</span>
          </div>
          <div class="community-stats-item">
            <span class="community-stats-num" style="color: #46d160;">${comm.online}</span>
            <span>Online</span>
          </div>
          <div class="community-stats-item">
            <span class="community-stats-num">${comm.category}</span>
            <span>Topic</span>
          </div>
        </div>
        <div class="community-card-action-bar">
          <button class="btn-view-comm-posts" data-action="view-community" data-community-name="${escapeHTML(comm.name)}">
            View Discussions →
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generate DS Lab Card HTML (Used on pages/ds-lab.html)
 */
function createDSLabCardHTML(ds) {
  const targetSection = ds.targetLabId || "";
  return `
    <div class="ds-card" id="${ds.id}" data-target-lab="${targetSection}">
      <div class="ds-card-header">
        <div class="ds-icon-title-wrap">
          <div class="ds-icon-bubble">${ds.icon}</div>
          <div>
            <h3 class="ds-name">${ds.name}</h3>
            <span class="ds-category-badge">${ds.dsType || ds.category}</span>
          </div>
        </div>
        <span class="ds-status-tag ds-status-live">${ds.status}</span>
      </div>

      <p class="ds-feature-desc" style="margin-top: 6px;">${ds.description}</p>

      <div class="ds-section-block">
        <div class="ds-section-label">Application in RedditDS</div>
        <div class="ds-feature-mapping">${ds.plannedFeature}</div>
        <p class="ds-feature-desc">${ds.roleInRedditDS}</p>
      </div>

      <div class="ds-section-block">
        <div class="ds-section-label">Time Complexities</div>
        <div class="complexity-table">
          ${Object.entries(ds.complexity).map(([key, val]) => `
            <div class="complexity-metric">
              <div class="complexity-metric-name">${formatCamelKey(key)}</div>
              <div class="complexity-metric-val">${val}</div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="ds-card-footer">
        <button type="button" class="btn-ds-open-demo" data-open-ds-lab="${targetSection}" data-ds-id="${ds.id}">
          <span>Open Demonstration</span>
          <span>&rarr;</span>
        </button>
      </div>
    </div>
  `;
}

/**
 * Generate Post Detail Article for the Discussion Modal
 */
function createPostDetailHTML(post) {
  const isUpvoted = post.userVote === 1;
  const isDownvoted = post.userVote === -1;
  const upvoteClass = isUpvoted ? "active" : "";
  const downvoteClass = isDownvoted ? "active" : "";

  let voteCountClass = "";
  if (isUpvoted) voteCountClass = "upvoted";
  if (isDownvoted) voteCountClass = "downvoted";

  const isSaved = post.saved || false;
  const saveIcon = isSaved ? UI_ICONS.saveFilled : UI_ICONS.save;
  const saveLabel = isSaved ? "Saved" : "Save";
  const saveClass = isSaved ? "saved" : "";
  const canModify = isPostAuthoredByCurrentUser(post);
  const ownerDetailActionsHTML = canModify
    ? `
        <button class="post-action-btn" data-action="edit-post" title="Edit post">
          <span>✏️ Edit</span>
        </button>
        <button class="post-action-btn" data-action="delete-post" title="Delete post" style="color: #ff6b6b;">
          <span>🗑️ Delete</span>
        </button>
    `
    : "";

  const imageHTML = post.imageUrl
    ? `
      <div class="post-image-container" style="max-height: 480px; margin: 14px 0;">
        <img src="${escapeHTML(post.imageUrl)}" alt="${escapeHTML(post.title)}" loading="lazy" onerror="this.parentElement.style.display='none';">
      </div>
    `
    : "";

  return `
    <div class="post-detail-inner" data-post-id="${post.id}">
      <header class="post-header" style="margin-bottom: 12px;">
        <span class="post-community-badge" style="color: ${post.communityColor || 'var(--text-primary)'}">
          <span class="post-comm-icon" style="background: rgba(255,255,255,0.08);">${post.communityIcon || '💬'}</span>
          <span>${escapeHTML(post.communityName)}</span>
        </span>
        <span class="post-meta-dot">•</span>
        <span class="post-time">Posted by</span>
        <span class="post-author">${escapeHTML(post.author)}</span>
        <span class="post-meta-dot">•</span>
        <span class="post-time">${post.timeAgo || 'recently'}</span>
        ${post.tag ? `<span class="post-tag">${escapeHTML(post.tag)}</span>` : ""}
      </header>

      <h2 class="post-title" style="font-size: 20px; line-height: 1.4; margin-bottom: 14px;">${escapeHTML(post.title)}</h2>

      ${post.content ? `<div class="post-body" style="font-size: 14.5px; line-height: 1.6; color: #d7dadc; margin-bottom: 14px;">${escapeHTML(post.content)}</div>` : ""}

      ${imageHTML}

      <footer class="post-actions" style="border-top: 1px solid var(--border-subtle); padding-top: 10px; margin-top: 14px;">
        <div style="display: flex; align-items: center; background: var(--bg-surface-active); border-radius: var(--border-radius-pill); padding: 2px 8px; gap: 4px;">
          <button class="vote-btn upvote ${upvoteClass}" data-action="upvote" title="Upvote" aria-label="Upvote" aria-pressed="${isUpvoted}">
            ${UI_ICONS.upvote}
          </button>
          <span class="vote-count ${voteCountClass}" style="font-size: 13px; font-weight: 700;">${formatNumber(post.votes)}</span>
          <button class="vote-btn downvote ${downvoteClass}" data-action="downvote" title="Downvote" aria-label="Downvote" aria-pressed="${isDownvoted}">
            ${UI_ICONS.downvote}
          </button>
        </div>

        <button class="post-action-btn ${saveClass}" data-action="save" title="Save post">
          ${saveIcon}
          <span>${saveLabel}</span>
        </button>

        <button class="post-action-btn" data-action="share" title="Share link">
          ${UI_ICONS.share}
          <span>Share</span>
        </button>
        ${ownerDetailActionsHTML}
      </footer>
    </div>
  `;
}

/**
 * Generate a single Comment Item HTML (with recursive replies)
 */
function createCommentItemHTML(comment, postAuthor) {
  const isOP = postAuthor && comment.author === postAuthor;
  const isCurrentUser = RedditDSState.currentUser && comment.author === RedditDSState.currentUser.username;

  const repliesHTML = (comment.replies && comment.replies.length > 0)
    ? `
      <div class="comment-replies-list" id="replies-list-${comment.id}">
        ${comment.replies.map(reply => createCommentItemHTML(reply, postAuthor)).join("")}
      </div>
    `
    : `<div class="comment-replies-list" id="replies-list-${comment.id}" style="display: none;"></div>`;

  const deleteBtn = isCurrentUser
    ? `<button class="comment-action-btn btn-delete-comment" data-action="delete-comment" data-comment-id="${comment.id}" title="Delete your comment">Delete</button>`
    : "";

  return `
    <div class="comment-item" id="comment-${comment.id}" data-comment-id="${comment.id}">
      <div class="comment-header">
        <span class="comment-author-avatar">${comment.avatar || "🧑‍💻"}</span>
        <span class="comment-author-name">${escapeHTML(comment.author)}</span>
        ${isOP ? `<span class="comment-author-badge badge-op">OP</span>` : ""}
        ${isCurrentUser ? `<span class="comment-author-badge badge-you">You</span>` : ""}
        <span class="comment-time">• ${comment.timeAgo || "recently"}</span>
      </div>

      <div class="comment-content">${escapeHTML(comment.content)}</div>

      <div class="comment-actions">
        <button class="comment-action-btn" data-action="open-reply" data-comment-id="${comment.id}">
          💬 Reply
        </button>
        ${deleteBtn}
      </div>

      <!-- Inline Reply Form (Hidden by default) -->
      <div class="comment-inline-reply-box" id="reply-box-${comment.id}" style="display: none;">
        <textarea 
          class="comment-inline-textarea" 
          id="reply-textarea-${comment.id}" 
          placeholder="Reply to ${escapeHTML(comment.author)}..."
        ></textarea>
        <div class="comment-inline-actions">
          <button type="button" class="btn-secondary" data-action="cancel-reply" data-comment-id="${comment.id}">Cancel</button>
          <button type="button" class="btn-primary" data-action="submit-reply" data-comment-id="${comment.id}" style="padding: 4px 14px; font-size: 12px;">Reply</button>
        </div>
      </div>

      ${repliesHTML}
    </div>
  `;
}

/**
 * Generate full Comments Tree HTML for Discussion Thread
 */
function createCommentsTreeHTML(commentsList, postAuthor) {
  if (!commentsList || commentsList.length === 0) {
    return `
      <div class="empty-comments-box">
        <div class="empty-comments-icon">💬</div>
        <div class="empty-comments-title">No comments yet</div>
        <div class="empty-comments-sub">Be the first to share your thoughts on this discussion!</div>
      </div>
    `;
  }
  return commentsList.map(c => createCommentItemHTML(c, postAuthor)).join("");
}

// Convert camelCase to Space words for clean complexity labels
function formatCamelKey(str) {
  return str.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
}

/**
 * Render Posts into a container element with empty state handling
 */
function renderPostsFeed(container, posts, options = {}) {
  if (!container) return;

  if (!posts || posts.length === 0) {
    const emptyType = options.emptyType || "default";
    const emptyMessage = options.emptyMessage || "";
    container.innerHTML = createEmptyStateHTML(emptyType, emptyMessage);
    return;
  }

  container.innerHTML = posts.map((post, index) => {
    const opts = options.showRank ? { rankNumber: index + 1 } : {};
    return createPostCardHTML(post, opts);
  }).join("");
}

/**
 * Render Right Sidebar Widgets
 */
function renderTrendingCommunitiesWidget(container, communities) {
  if (!container) return;
  const topComm = communities.slice(0, 5);

  container.innerHTML = topComm.map((comm, idx) => `
    <div class="trending-comm-item" data-community-id="${comm.id}" data-community-name="${escapeHTML(comm.name)}">
      <div class="trending-comm-info" data-action="view-community" data-community-name="${escapeHTML(comm.name)}" style="cursor: pointer;" title="View posts in ${escapeHTML(comm.name)}">
        <span class="trending-comm-rank">${idx + 1}</span>
        <span class="post-comm-icon" style="background: rgba(255,255,255,0.06);">${comm.icon}</span>
        <div>
          <div class="trending-comm-name">${escapeHTML(comm.name)}</div>
          <div class="trending-comm-members">${comm.members} members</div>
        </div>
      </div>
      <button class="btn-join-outline ${comm.joined ? 'joined' : ''}" data-action="toggle-join">
        ${comm.joined ? 'Joined' : 'Join'}
      </button>
    </div>
  `).join("");
}

function renderDSMiniShowcase(container, dsList) {
  if (!container) return;
  container.innerHTML = dsList.map(ds => `
    <div class="ds-mini-card" data-ds-id="${ds.id}" title="${ds.name}: ${ds.plannedFeature}">
      <div class="ds-mini-header">
        <span class="ds-mini-icon">${ds.icon}</span>
        <span class="ds-mini-badge">${ds.tag}</span>
      </div>
      <div class="ds-mini-title">${ds.name}</div>
      <div class="ds-mini-sub">${ds.plannedFeature}</div>
    </div>
  `).join("");
}

/**
 * Toast Notification system
 */
function showToast(message) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = "toast";
  const span = document.createElement("span");
  span.textContent = String(message || "");
  toast.appendChild(span);

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = "opacity 0.3s ease, transform 0.3s ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, 3200);
}

/**
 * Generate User Profile Tab Content HTML
 */
function createUserProfileContentHTML(activeTab = "posts") {
  const isPagesDir = typeof window !== "undefined" && window.location.pathname.includes("/pages/");

  if (activeTab === "posts") {
    const userPosts = RedditDSState.getUserPosts();
    if (userPosts.length === 0) {
      return `
        <div class="profile-empty-tab">
          <div class="profile-empty-icon">📝</div>
          <div class="profile-empty-title">You haven't posted anything yet</div>
          <div class="profile-empty-sub">Share your code insights, algorithm questions, or project updates with the community.</div>
          <button class="btn-primary btn-open-create-modal" style="margin-top: 14px;">+ Create Your First Post</button>
        </div>
      `;
    }
    return userPosts.map(p => createPostCardHTML(p)).join("");
  }

  if (activeTab === "communities") {
    const joinedComms = RedditDSState.getJoinedCommunities();
    if (joinedComms.length === 0) {
      const commsUrl = isPagesDir ? "communities.html" : "pages/communities.html";
      return `
        <div class="profile-empty-tab">
          <div class="profile-empty-icon">🌐</div>
          <div class="profile-empty-title">No joined communities yet</div>
          <div class="profile-empty-sub">Explore the communities directory and join discussions that interest you.</div>
          <a href="${commsUrl}" class="btn-primary" style="margin-top: 14px; text-decoration: none; display: inline-block;">
            Browse Communities →
          </a>
        </div>
      `;
    }
    return `
      <div class="profile-comms-list">
        ${joinedComms.map(comm => `
          <div class="profile-comm-item" data-community-id="${comm.id}">
            <div class="profile-comm-left" data-action="view-community" data-community-name="${escapeHTML(comm.name)}" style="cursor: pointer;">
              <span class="profile-comm-icon">${comm.icon}</span>
              <div>
                <div class="profile-comm-name">${escapeHTML(comm.name)}</div>
                <div class="profile-comm-meta">${comm.members} members • ${escapeHTML(comm.category)}</div>
              </div>
            </div>
            <div class="profile-comm-right">
              <button class="btn-join-outline joined" data-action="toggle-join">
                Joined
              </button>
              <button class="btn-subtle-link" data-action="view-community" data-community-name="${escapeHTML(comm.name)}" title="Open feed for ${escapeHTML(comm.name)}">
                View Feed →
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  if (activeTab === "saved") {
    const savedPosts = RedditDSState.getSavedPosts();
    if (savedPosts.length === 0) {
      return `
        <div class="profile-empty-tab">
          <div class="profile-empty-icon">🔖</div>
          <div class="profile-empty-title">No saved bookmarks yet</div>
          <div class="profile-empty-sub">Click the Save bookmark icon on any post in the feed to store it here for quick access.</div>
        </div>
      `;
    }
    return savedPosts.map(p => createPostCardHTML(p)).join("");
  }

  return "";
}

/**
 * HTML Escape helper to prevent XSS
 */
function escapeHTML(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Ensure global accessibility across scripts and testing environments
if (typeof window !== "undefined") {
  window.createPostCardHTML = createPostCardHTML;
  window.createPostDetailHTML = createPostDetailHTML;
  window.createCommentItemHTML = createCommentItemHTML;
  window.createCommentsTreeHTML = createCommentsTreeHTML;
  window.createEmptyStateHTML = createEmptyStateHTML;
  window.createFeedLoadingHTML = createFeedLoadingHTML;
  window.createBackendErrorHTML = createBackendErrorHTML;
  window.isPostAuthoredByCurrentUser = isPostAuthoredByCurrentUser;
  window.createCommunityCardHTML = createCommunityCardHTML;
  window.createDSLabCardHTML = createDSLabCardHTML;
  window.createUserProfileContentHTML = createUserProfileContentHTML;
  window.renderPostsFeed = renderPostsFeed;
  window.renderTrendingCommunitiesWidget = renderTrendingCommunitiesWidget;
  window.renderDSMiniShowcase = renderDSMiniShowcase;
  window.showToast = showToast;
  window.formatNumber = formatNumber;
  window.escapeHTML = escapeHTML;
  window.formatCamelKey = formatCamelKey;
} else if (typeof globalThis !== "undefined") {
  globalThis.createPostCardHTML = createPostCardHTML;
  globalThis.createPostDetailHTML = createPostDetailHTML;
  globalThis.createCommentItemHTML = createCommentItemHTML;
  globalThis.createCommentsTreeHTML = createCommentsTreeHTML;
  globalThis.createEmptyStateHTML = createEmptyStateHTML;
  globalThis.createFeedLoadingHTML = createFeedLoadingHTML;
  globalThis.createBackendErrorHTML = createBackendErrorHTML;
  globalThis.isPostAuthoredByCurrentUser = isPostAuthoredByCurrentUser;
  globalThis.createCommunityCardHTML = createCommunityCardHTML;
  globalThis.createDSLabCardHTML = createDSLabCardHTML;
  globalThis.createUserProfileContentHTML = createUserProfileContentHTML;
  globalThis.renderPostsFeed = renderPostsFeed;
  globalThis.renderTrendingCommunitiesWidget = renderTrendingCommunitiesWidget;
  globalThis.renderDSMiniShowcase = renderDSMiniShowcase;
  globalThis.showToast = showToast;
  globalThis.formatNumber = formatNumber;
  globalThis.escapeHTML = escapeHTML;
  globalThis.formatCamelKey = formatCamelKey;
}

