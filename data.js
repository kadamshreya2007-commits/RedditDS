/**
 * RedditDS - Central State Management & LocalStorage Persistence
 * Phase 2: Functional Frontend Foundation
 *
 * This module manages:
 * 1. Initial sample data (posts, communities, comments, data structures)
 * 2. LocalStorage reading, writing, and synchronization
 * 3. Central application state (`RedditDSState`) with clean mutation methods
 */

// ==========================================================================
// 1. INITIAL SAMPLE DATASETS
// ==========================================================================

const INITIAL_COMMUNITIES = [
  {
    id: "comm_1",
    name: "r/technology",
    displayName: "Technology",
    icon: "⚡",
    color: "#0079d3",
    bannerColor: "#0f283d",
    members: "14.2M",
    memberCount: 14200000,
    online: "12.4k",
    description: "Dedicated to the news and discussions about the creation and use of technology and its surrounding issues.",
    category: "Technology",
    joined: true
  },
  {
    id: "comm_2",
    name: "r/programming",
    displayName: "Programming",
    icon: "💻",
    color: "#ff4500",
    bannerColor: "#3d190f",
    members: "5.8M",
    memberCount: 5800000,
    online: "8.1k",
    description: "Computer programming discussion, code architecture, development methodologies, and software craftsmanship.",
    category: "Development",
    joined: true
  },
  {
    id: "comm_3",
    name: "r/college",
    displayName: "College Life & Studies",
    icon: "🎓",
    color: "#ffb000",
    bannerColor: "#3b2c05",
    members: "2.1M",
    memberCount: 2100000,
    online: "3.2k",
    description: "A community for college students, prospective students, and alumni to discuss classes, dorm life, and academic advice.",
    category: "Education",
    joined: false
  },
  {
    id: "comm_4",
    name: "r/gaming",
    displayName: "Gaming",
    icon: "🎮",
    color: "#7193ff",
    bannerColor: "#111c3b",
    members: "38.5M",
    memberCount: 38500000,
    online: "24.9k",
    description: "A subreddit for (almost) anything related to games - video games, board games, industry news, and setup battlestations.",
    category: "Entertainment",
    joined: false
  },
  {
    id: "comm_5",
    name: "r/artificialintelligence",
    displayName: "Artificial Intelligence",
    icon: "🤖",
    color: "#46d160",
    bannerColor: "#0d2b15",
    members: "1.9M",
    memberCount: 1900000,
    online: "5.7k",
    description: "A hub for artificial intelligence, machine learning, neural networks, large language models, and cognitive science.",
    category: "Technology",
    joined: true
  },
  {
    id: "comm_6",
    name: "r/coding",
    displayName: "Coding & Algorithms",
    icon: "🧩",
    color: "#a445ff",
    bannerColor: "#2a0d42",
    members: "820K",
    memberCount: 820000,
    online: "1.8k",
    description: "Focused strictly on pure code, algorithm optimizations, data structures analysis, and technical problem solving.",
    category: "Development",
    joined: false
  }
];

const INITIAL_POSTS = [
  {
    id: "post_1",
    communityId: "comm_2",
    communityName: "r/programming",
    communityIcon: "💻",
    communityColor: "#ff4500",
    author: "u/algodev_99",
    timeAgo: "2 hours ago",
    timestamp: Date.now() - 2 * 60 * 60 * 1000,
    title: "Why choosing the right Data Structure matters significantly more than micro-optimizing code",
    content: "We recently refactored an internal search subsystem. Originally it relied on nested linear iterations across an array of 500,000 records (O(N) search per query). By introducing a custom Hash Table and a prefix Trie, query latency plummeted from 420ms down to 1.8ms without touching the CPU clock or assembly instructions.\n\nAlways analyze your asymptotic complexity first. Algorithms scale mathematically, whereas hardware brute force hits a physical wall.",
    votes: 1420,
    userVote: 0,
    commentsCount: 238,
    saved: false,
    tag: "Discussion",
    isTrending: true
  },
  {
    id: "post_2",
    communityId: "comm_1",
    communityName: "r/technology",
    communityIcon: "⚡",
    communityColor: "#0079d3",
    author: "u/silicon_insider",
    timeAgo: "4 hours ago",
    timestamp: Date.now() - 4 * 60 * 60 * 1000,
    title: "Quantum silicon qubit coherence achieves new milestone with 99.9% 2-qubit gate fidelity",
    content: "Researchers have demonstrated silicon spin qubits operating at fault-tolerant thresholds. This breakthrough brings commercially viable quantum accelerators one step closer to mainstream data centers, opening doors for cryptographic simulations and chemical molecular folding that classical supercomputers cannot solve in polynomial time.",
    votes: 3890,
    userVote: 1,
    commentsCount: 512,
    saved: true,
    tag: "News",
    isTrending: true
  },
  {
    id: "post_3",
    communityId: "comm_6",
    communityName: "r/coding",
    communityIcon: "🧩",
    communityColor: "#a445ff",
    author: "u/binary_wizard",
    timeAgo: "5 hours ago",
    timestamp: Date.now() - 5 * 60 * 60 * 1000,
    title: "Building an autocomplete search engine: Trie vs Hash Map comparative benchmark",
    content: "When designing autocomplete for large datasets (like subreddits or user queries), a Trie provides O(k) prefix matching where k is key length, independent of dataset size N.\n\nWhile Hash Maps deliver O(1) for exact matches, finding all prefixes starting with 'progr' requires scanning keys or storing every prefix permutation. Here is a breakdown of memory footprint versus lookup throughput.",
    votes: 875,
    userVote: 0,
    commentsCount: 94,
    saved: false,
    tag: "Tutorial",
    isTrending: false
  },
  {
    id: "post_4",
    communityId: "comm_3",
    communityName: "r/college",
    communityIcon: "🎓",
    communityColor: "#ffb000",
    author: "u/student_dev",
    timeAgo: "7 hours ago",
    timestamp: Date.now() - 7 * 60 * 60 * 1000,
    title: "How our team built RedditDS for our Data Structures semester capstone project",
    content: "Instead of building another generic linked list console app, our professor allowed us to build RedditDS — a real social forum where core features explicitly prove data structures in action!\n\nFor example: trending feeds powered by a Max Heap, community autocomplete powered by a Trie, and nested comments mapped through an N-ary Tree. It really helped theoretical concepts click for our entire cohort.",
    votes: 2150,
    userVote: 0,
    commentsCount: 164,
    saved: true,
    tag: "Projects",
    isTrending: true
  },
  {
    id: "post_5",
    communityId: "comm_5",
    communityName: "r/artificialintelligence",
    communityIcon: "🤖",
    communityColor: "#46d160",
    author: "u/neural_craft",
    timeAgo: "9 hours ago",
    timestamp: Date.now() - 9 * 60 * 60 * 1000,
    title: "Visualizing self-attention mechanisms as weighted directed graph structures",
    content: "Transformer self-attention is fundamentally a fully connected directed graph where edge weights correspond to softmax normalized dot products between Query and Key vectors. Representing attention heads as adjacency matrices offers an intuitive bridge for computer science students familiar with graph theory.",
    votes: 1640,
    userVote: 0,
    commentsCount: 120,
    saved: false,
    tag: "Deep Learning",
    isTrending: false
  },
  {
    id: "post_6",
    communityId: "comm_4",
    communityName: "r/gaming",
    communityIcon: "🎮",
    communityColor: "#7193ff",
    author: "u/indie_renderer",
    timeAgo: "12 hours ago",
    timestamp: Date.now() - 12 * 60 * 60 * 1000,
    title: "Spatial Partitioning using Quadtrees and Octrees in modern game engines",
    content: "Testing collision between 10,000 dynamic entities naively takes O(N^2) calculations per frame (100 million comparisons at 60 FPS = severe lag). By organizing game space into recursive hierarchical Quadtrees or Octrees, we reduce collision queries down to O(N log N) or O(N), easily hitting a steady 144 FPS.",
    votes: 2840,
    userVote: 0,
    commentsCount: 310,
    saved: false,
    tag: "Game Dev",
    isTrending: true
  },
  {
    id: "post_7",
    communityId: "comm_2",
    communityName: "r/programming",
    communityIcon: "💻",
    communityColor: "#ff4500",
    author: "u/senior_architect",
    timeAgo: "14 hours ago",
    timestamp: Date.now() - 14 * 60 * 60 * 1000,
    title: "Code review checklist: The 5 red flags in junior developer pull requests",
    content: "1. Premature optimization before profiling\n2. Selecting an Array when lookups are predominantly key-based (use a Set or Map)\n3. Unhandled edge cases in recursion causing stack overflow\n4. Lack of idempotency in REST/API handlers\n5. Cryptic variable naming that obscures algorithmic intent.\n\nKeep code readable first, performant second, and clever never.",
    votes: 4310,
    userVote: 0,
    commentsCount: 680,
    saved: false,
    tag: "Career",
    isTrending: true
  },
  {
    id: "post_8",
    communityId: "comm_1",
    communityName: "r/technology",
    communityIcon: "⚡",
    communityColor: "#0079d3",
    author: "u/embedded_geek",
    timeAgo: "18 hours ago",
    timestamp: Date.now() - 18 * 60 * 60 * 1000,
    title: "Open-source RISC-V hardware hits mass production for edge IoT sensors",
    content: "The open silicon architecture RISC-V is seeing rapid adoption across industrial microcontrollers. With zero licensing royalties and customizable instruction extensions, universities and hardware startups are releasing low-power chips with integrated DSP vectors.",
    votes: 940,
    userVote: 0,
    commentsCount: 88,
    saved: false,
    tag: "Hardware",
    isTrending: false
  },
  {
    id: "post_9",
    communityId: "comm_6",
    communityName: "r/coding",
    communityIcon: "🧩",
    communityColor: "#a445ff",
    author: "u/algo_explorer",
    timeAgo: "1 day ago",
    timestamp: Date.now() - 24 * 60 * 60 * 1000,
    title: "Understanding Monotonic Stack: The secret weapon for Next Greater Element problems",
    content: "A monotonic stack maintains its elements in strictly increasing or decreasing order. Whenever you encounter problems asking for 'nearest smaller element', 'stock span', or 'largest rectangle in histogram', a monotonic stack turns what looks like an O(N^2) brute force solution into a linear O(N) sweep.",
    votes: 1120,
    userVote: 0,
    commentsCount: 76,
    saved: false,
    tag: "Algorithms",
    isTrending: false
  }
];

// Initial comments mapped by Post ID for the central state (nested comment structure)
const INITIAL_COMMENTS = {
  post_1: [
    {
      id: "comm_p1_1",
      postId: "post_1",
      parentId: null,
      author: "u/algo_wizard",
      avatar: "🧙‍♂️",
      content: "Completely agree on Trie vs brute force scanning. We had a similar bottleneck in our routing tables that dropped from O(N) to O(k).",
      timestamp: Date.now() - 90 * 60 * 1000,
      timeAgo: "1 hour ago",
      votes: 42,
      replies: []
    },
    {
      id: "comm_p1_2",
      postId: "post_1",
      parentId: null,
      author: "u/cs_student_22",
      avatar: "🧑‍💻",
      content: "What hash collision resolution did you use? Separate chaining with linked lists or open addressing with Robin Hood hashing?",
      timestamp: Date.now() - 45 * 60 * 1000,
      timeAgo: "45 mins ago",
      votes: 18,
      replies: [
        {
          id: "comm_p1_2_1",
          postId: "post_1",
          parentId: "comm_p1_2",
          author: "u/algodev_99",
          avatar: "💻",
          content: "We opted for separate chaining with compact singly-linked lists since our max load factor stays under 0.75.",
          timestamp: Date.now() - 30 * 60 * 1000,
          timeAgo: "30 mins ago",
          votes: 12,
          replies: [
            {
              id: "comm_p1_2_1_1",
              postId: "post_1",
              parentId: "comm_p1_2_1",
              author: "u/student_dev",
              avatar: "🧑‍💻",
              content: "Makes total sense for low latency! Thanks for sharing your architecture.",
              timestamp: Date.now() - 15 * 60 * 1000,
              timeAgo: "15 mins ago",
              votes: 5,
              replies: []
            }
          ]
        }
      ]
    }
  ],
  post_2: [
    {
      id: "comm_p2_1",
      postId: "post_2",
      parentId: null,
      author: "u/quantum_coder",
      avatar: "🔬",
      content: "99.9% 2-qubit gate fidelity is the magic threshold needed for surface codes error correction in quantum lattices!",
      timestamp: Date.now() - 3 * 60 * 60 * 1000,
      timeAgo: "3 hours ago",
      votes: 85,
      replies: []
    }
  ],
  post_4: [
    {
      id: "comm_p4_1",
      postId: "post_4",
      parentId: null,
      author: "u/prof_turing",
      avatar: "👨‍🏫",
      content: "Fantastic project architecture! Mapping real features to Max Heap, Trie, and N-ary Tree makes abstract theory tangible.",
      timestamp: Date.now() - 5 * 60 * 60 * 1000,
      timeAgo: "5 hours ago",
      votes: 110,
      replies: [
        {
          id: "comm_p4_1_1",
          postId: "post_4",
          parentId: "comm_p4_1",
          author: "u/sophomore_cs",
          avatar: "🎓",
          content: "Thank you Professor! The students are learning a ton seeing their data structures actually power RedditDS.",
          timestamp: Date.now() - 4 * 60 * 60 * 1000,
          timeAgo: "4 hours ago",
          votes: 38,
          replies: []
        }
      ]
    }
  ],
  post_7: [
    {
      id: "comm_p7_1",
      postId: "post_7",
      parentId: null,
      author: "u/junior_coder",
      avatar: "💻",
      content: "Rule #1 (premature optimization) hit home. I spent 3 days optimizing a loop that only ran 10 times in production.",
      timestamp: Date.now() - 8 * 60 * 60 * 1000,
      timeAgo: "8 hours ago",
      votes: 64,
      replies: []
    }
  ]
};

const DATA_STRUCTURES_SHOWCASE = [
  {
    id: "ds_hash_table",
    targetLabId: "hash-table-interactive-lab",
    name: "Hash Table",
    dsType: "Linear (Bucket Array + Chains)",
    mainPrinciple: "Key-to-Bucket Hashing + Separate Chaining",
    importantOperation: "set(k, v) / get(k)",
    tag: "O(1) Average",
    category: "Lookup & Storage",
    icon: "🔑",
    plannedFeature: "User & Post Fast Lookup",
    description: "Maps unique string keys to bucket indexes via a hash function for constant-time average lookup.",
    roleInRedditDS: "Provides instant O(1) retrieval for posts, user profiles, voting, bookmarks, and comment syncing by unique ID.",
    status: "Implemented (Phase 3.1)",
    complexity: {
      search: "O(1)",
      insert: "O(1)",
      delete: "O(1)"
    }
  },
  {
    id: "ds_max_heap",
    targetLabId: "max-heap-interactive-lab",
    name: "Max Heap",
    dsType: "Non-Linear (Complete Binary Tree)",
    mainPrinciple: "Parent Priority >= Child Priority",
    importantOperation: "insert() / extractMax()",
    tag: "O(log N) Priority",
    category: "Priority Queue",
    icon: "🏔️",
    plannedFeature: "Trending Posts Ranking",
    description: "Array-backed complete binary tree that always keeps the highest-priority item at the root.",
    roleInRedditDS: "Ranks the RedditDS Trending feed dynamically from votes, comment counts, and freshness bonus without Array.sort().",
    status: "Implemented (Phase 3.2)",
    complexity: {
      peekMax: "O(1)",
      insert: "O(log N)",
      extractMax: "O(log N)"
    }
  },
  {
    id: "ds_trie",
    targetLabId: "trie-interactive-lab",
    name: "Trie",
    dsType: "Non-Linear (Prefix Tree)",
    mainPrinciple: "Character-by-Character Shared Prefixes",
    importantOperation: "startsWith() / getSuggestions()",
    tag: "O(L) Prefix",
    category: "String Search",
    icon: "🌲",
    plannedFeature: "Search Bar Autocomplete",
    description: "Multi-way character tree where words sharing prefixes reuse the exact same root-to-node path.",
    roleInRedditDS: "Powers real-time prefix autocomplete suggestions in the top search bar from post titles, communities, and tags.",
    status: "Implemented (Phase 3.3)",
    complexity: {
      searchPrefix: "O(L)",
      insertWord: "O(L)",
      getSuggestions: "O(L + K)"
    }
  },
  {
    id: "ds_tree",
    targetLabId: "comment-tree-interactive-lab",
    name: "Tree (N-ary)",
    dsType: "Non-Linear (Hierarchical Tree)",
    mainPrinciple: "Parent-Child Hierarchy & Subtrees",
    importantOperation: "addComment() / deleteComment()",
    tag: "Hierarchical",
    category: "Nested Hierarchy",
    icon: "🌿",
    plannedFeature: "Nested Comments & Replies",
    description: "Hierarchical tree where every parent comment can link to an arbitrary number of nested child replies.",
    roleInRedditDS: "Stores multi-level discussion threads under each post, preserving replies and removing full subtrees cleanly.",
    status: "Implemented (Phase 3.4)",
    complexity: {
      findComment: "O(N)",
      traverseTree: "O(N)",
      deleteSubtree: "O(k)"
    }
  },
  {
    id: "ds_queue",
    targetLabId: "queue-interactive-lab",
    name: "Queue",
    dsType: "Linear",
    mainPrinciple: "FIFO (First In, First Out)",
    importantOperation: "enqueue() / dequeue()",
    tag: "FIFO Processing",
    category: "Linear Structure",
    icon: "🚶‍♂️🚶‍♀️",
    plannedFeature: "Notifications Pipeline",
    description: "Linear structure with explicit front and rear pointers so the oldest item is processed first in O(1).",
    roleInRedditDS: "Manages RedditDS upvote, comment, and reply alerts in arrival order inside the navbar notifications panel.",
    status: "Implemented (Phase 3.5)",
    complexity: {
      enqueue: "O(1)",
      dequeue: "O(1)",
      peek: "O(1)"
    }
  },
  {
    id: "ds_stack",
    targetLabId: "stack-interactive-lab",
    name: "Stack",
    dsType: "Linear",
    mainPrinciple: "LIFO (Last In, First Out)",
    importantOperation: "push() / pop()",
    tag: "LIFO Operations",
    category: "Linear Structure",
    icon: "📚",
    plannedFeature: "Undo Action System",
    description: "Linear structure where insertions and removals happen strictly at the TOP element.",
    roleInRedditDS: "Powers the RedditDS Undo button, reversing the most recent post or comment action in exact reverse order.",
    status: "Implemented (Phase 3.6)",
    complexity: {
      push: "O(1)",
      pop: "O(1)",
      peek: "O(1)"
    }
  }
];

// Initial registered users for O(1) Hash Table lookup demonstration
const INITIAL_USERS = [
  {
    id: "user_demo_101",
    username: "u/student_dev",
    displayName: "Alex Rivera",
    role: "CS Undergrad • Batch 2026",
    avatar: "🧑‍💻",
    karma: "4,820",
    bio: "CS Undergrad • Batch 2026 • Building RedditDS with core Data Structures"
  },
  {
    id: "user_102",
    username: "u/algodev_99",
    displayName: "Sarah Chen",
    role: "Senior Systems Engineer",
    avatar: "💻",
    karma: "12.4k",
    bio: "Specializing in distributed databases and asymptotic performance profiling."
  },
  {
    id: "user_103",
    username: "u/silicon_insider",
    displayName: "Dr. Marcus Vance",
    role: "Quantum Hardware Physicist",
    avatar: "⚡",
    karma: "8.9k",
    bio: "Researching qubit coherence in cryogenic silicon spin architectures."
  },
  {
    id: "user_104",
    username: "u/binary_wizard",
    displayName: "Elena Rostova",
    role: "Algorithm Architect",
    avatar: "🧩",
    karma: "6.7k",
    bio: "Deep diving into string search algorithms and comparative Trie structures."
  },
  {
    id: "user_105",
    username: "u/prof_turing",
    displayName: "Prof. Alan Mitchell",
    role: "Faculty Advisor • CS Dept",
    avatar: "👨‍🏫",
    karma: "31.2k",
    bio: "Teaching Data Structures & Algorithms. Capstone project coordinator."
  }
];

// Initial FIFO notifications (oldest at Front -> newest at Rear)
const INITIAL_NOTIFICATIONS = [
  {
    id: "notif_init_1",
    type: "comment",
    icon: "💬",
    actor: "u/prof_turing",
    message: 'u/prof_turing commented on your post: "How our team built RedditDS for our Data Structures semester capstone project"',
    postId: "post_4",
    timestamp: Date.now() - 5 * 60 * 60 * 1000,
    timeAgo: "5 hours ago",
    read: false
  },
  {
    id: "notif_init_2",
    type: "reply",
    icon: "↪️",
    actor: "u/algo_wizard",
    message: 'u/algo_wizard replied in discussion: "Why choosing the right Data Structure matters..."',
    postId: "post_1",
    timestamp: Date.now() - 90 * 60 * 1000,
    timeAgo: "1 hour ago",
    read: false
  },
  {
    id: "notif_init_3",
    type: "upvote",
    icon: "⬆️",
    actor: "u/binary_wizard",
    message: 'u/binary_wizard upvoted your post: "How our team built RedditDS for our Data Structures semester capstone project"',
    postId: "post_4",
    timestamp: Date.now() - 25 * 60 * 1000,
    timeAgo: "25 mins ago",
    read: false
  }
];

// ==========================================================================
// 2. LOCALSTORAGE HELPER SERVICE
// ==========================================================================

const REDDIT_DS_STORAGE_KEY = "redditds_app_state_v2";

const StorageService = {
  /**
   * Save the state object into browser localStorage as a JSON string
   */
  save(stateData) {
    try {
      const serialized = JSON.stringify({
        posts: stateData.posts,
        communities: stateData.communities,
        comments: stateData.comments,
        savedPostIds: stateData.savedPostIds,
        userVotes: stateData.userVotes,
        currentUser: stateData.currentUser,
        users: stateData.users,
        notifications: stateData.notifications,
        undoHistory: stateData.undoStack && typeof stateData.undoStack.getItems === "function"
          ? stateData.undoStack.getItems().slice(-30)
          : []
      });
      localStorage.setItem(REDDIT_DS_STORAGE_KEY, serialized);
      return true;
    } catch (error) {
      console.error("StorageService.save error:", error);
      return false;
    }
  },

  /**
   * Load state object from browser localStorage
   */
  load() {
    try {
      const dataStr = localStorage.getItem(REDDIT_DS_STORAGE_KEY);
      if (!dataStr) return null;
      return JSON.parse(dataStr);
    } catch (error) {
      console.error("StorageService.load error:", error);
      return null;
    }
  },

  /**
   * Clear localStorage (useful for debugging or resetting data)
   */
  clear() {
    try {
      localStorage.removeItem(REDDIT_DS_STORAGE_KEY);
      return true;
    } catch (error) {
      console.error("StorageService.clear error:", error);
      return false;
    }
  }
};

// Lightweight client-side session/preferences store (used in backend mode so
// backend posts/comments/notifications are never mixed with legacy localStorage data)
const REDDIT_DS_CLIENT_PREFS_KEY = "redditds_client_prefs_v1";

const ClientSessionStorage = {
  save(prefs) {
    try {
      if (typeof localStorage === "undefined") return false;
      localStorage.setItem(REDDIT_DS_CLIENT_PREFS_KEY, JSON.stringify(prefs));
      return true;
    } catch (error) {
      console.error("ClientSessionStorage.save error:", error);
      return false;
    }
  },
  load() {
    try {
      if (typeof localStorage === "undefined") return null;
      const raw = localStorage.getItem(REDDIT_DS_CLIENT_PREFS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.error("ClientSessionStorage.load error:", error);
      return null;
    }
  }
};

// ==========================================================================
// 3. TRENDING RANKING ALGORITHM & CENTRAL APPLICATION STATE
// ==========================================================================

/**
 * Phase 3.2 Trending Priority Formula:
 * 
 * Trending Score = Vote Score + (2 * Comment Count) + Freshness Bonus
 * 
 * Where:
 * 1. Vote Score = upvotes - downvotes (stored in post.votes)
 * 2. Comment Count = total comments and replies (or post.commentsCount)
 * 3. Freshness Bonus:
 *    - Starts at 20 points for brand-new posts
 *    - Reduces by 1 point for every 6 hours of age
 *    - Never drops below 0 (clamped between 0 and 20)
 *    - Handles missing/invalid timestamps safely
 * 
 * @param {object} post - The post object to evaluate
 * @returns {number} Numeric trending score
 */
function calculateTrendingScore(post) {
  if (!post || typeof post !== "object") return 0;

  // 1. Vote Score (net upvotes - downvotes)
  const voteScore = typeof post.votes === "number" ? post.votes : 0;

  // 2. Comment Count (prefer recursive count if available, else post.commentsCount)
  let commentCount = 0;
  if (typeof RedditDSState !== "undefined" && typeof RedditDSState.countTotalComments === "function" && post.id) {
    commentCount = RedditDSState.countTotalComments(post.id);
  } else if (typeof post.commentsCount === "number") {
    commentCount = post.commentsCount;
  } else if (Array.isArray(post.comments)) {
    commentCount = post.comments.length;
  }

  // 3. Freshness Bonus (20 max, -1 point every 6 hours, min 0)
  const now = Date.now();
  let postTimestamp = post.timestamp;
  if (!postTimestamp || typeof postTimestamp !== "number" || isNaN(postTimestamp) || postTimestamp > now) {
    postTimestamp = now;
  }

  const ageInHours = Math.max(0, (now - postTimestamp) / (1000 * 60 * 60));
  const agePenalty = Math.floor(ageInHours / 6);
  const freshnessBonus = Math.max(0, Math.min(20, 20 - agePenalty));

  // Compute final Trending Score
  const trendingScore = voteScore + (2 * commentCount) + freshnessBonus;
  return Number(trendingScore.toFixed(2));
}

const RedditDSState = {
  // Collections
  posts: [],
  communities: [],
  comments: {},
  savedPostIds: [],
  userVotes: {},
  users: [...INITIAL_USERS],
  notifications: [],
  dataStructures: [...DATA_STRUCTURES_SHOWCASE],

  // Data Structure instances (Phase 3.1, 3.2, 3.3, 3.4, 3.5 & 3.6)
  postTable: null,         // Phase 3.1: Custom Hash Table for O(1) post lookup
  userTable: null,         // Phase 3.1: Custom Hash Table for O(1) user lookup
  usernameTable: null,     // Phase 3.1: Custom Hash Table for O(1) username lookup
  trendingHeap: null,      // Phase 3.2: Custom Binary Max Heap for Trending feed ranking
  searchTrie: null,        // Phase 3.3: Custom Trie (Prefix Tree) for search autocomplete
  commentTrees: {},        // Phase 3.4: Custom CommentTree instances keyed by postId
  notificationQueue: null, // Phase 3.5: Custom FIFO Queue for notification processing
  undoStack: null,         // Phase 3.6: Custom LIFO Stack for Undo actions

  // UI & Backend sync state
  currentFilter: "for-you", // "for-you", "latest", "trending", "popular", "saved"
  searchQuery: "",
  selectedCommunity: null, // null for all communities, or community name e.g. "r/technology"
  backendMode: false,
  backendError: null,
  isSyncing: false,
  userVotesByUser: {}, // keyed `${userId}:${postId}` -> 1 | -1 for session highlight state

  // Current session user (demo user ID for single-user client session)
  currentUser: {
    id: "user_demo_101",
    username: "u/student_dev",
    displayName: "Alex Rivera",
    role: "CS Undergrad • Batch 2026",
    bio: "CS Undergrad • Batch 2026 • Building RedditDS with core Data Structures",
    karma: 4820,
    avatar: "🧑‍💻"
  },

  /**
   * Deduplicate an array of string IDs without using JavaScript Set.
   */
  _dedupeIds(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = {};
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const id = arr[i];
      if (typeof id === "string" && id.trim() !== "" && !Object.prototype.hasOwnProperty.call(seen, id)) {
        seen[id] = true;
        out.push(id);
      }
    }
    return out;
  },

  /**
   * Initialize state from localStorage or seed initial sample data
   * Safely guards against missing, malformed, or duplicate localStorage records.
   */
  init() {
    const savedData = StorageService.load();

    // Sanitize & deduplicate saved posts if localStorage returned valid object
    let validSavedPosts = [];
    if (savedData && typeof savedData === "object" && Array.isArray(savedData.posts)) {
      const seenPostIds = {};
      for (let i = 0; i < savedData.posts.length; i++) {
        const p = savedData.posts[i];
        if (p && typeof p === "object" && typeof p.id === "string" && p.id.trim() !== "" && typeof p.title === "string" && p.title.trim() !== "") {
          if (!Object.prototype.hasOwnProperty.call(seenPostIds, p.id)) {
            seenPostIds[p.id] = true;
            validSavedPosts.push(p);
          }
        }
      }
    }

    if (savedData && validSavedPosts.length > 0) {
      // Hydrate state from sanitized localStorage
      this.posts = validSavedPosts;
      this.communities = (Array.isArray(savedData.communities) && savedData.communities.length > 0)
        ? savedData.communities.filter(c => c && typeof c === "object" && c.id && c.name)
        : JSON.parse(JSON.stringify(INITIAL_COMMUNITIES));
      this.comments = (savedData.comments && typeof savedData.comments === "object" && !Array.isArray(savedData.comments))
        ? savedData.comments
        : JSON.parse(JSON.stringify(INITIAL_COMMENTS));
      this.savedPostIds = this._dedupeIds(savedData.savedPostIds);
      this.userVotes = (savedData.userVotes && typeof savedData.userVotes === "object" && !Array.isArray(savedData.userVotes))
        ? savedData.userVotes
        : {};
      this.currentUser = (savedData.currentUser && typeof savedData.currentUser === "object" && savedData.currentUser.username)
        ? savedData.currentUser
        : this.currentUser;
      this.users = (Array.isArray(savedData.users) && savedData.users.length > 0)
        ? savedData.users.filter(u => u && typeof u === "object" && u.id && u.username)
        : JSON.parse(JSON.stringify(INITIAL_USERS));
      this.notifications = Array.isArray(savedData.notifications)
        ? savedData.notifications.filter(n => n && typeof n === "object" && n.id && n.message)
        : JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS));

      // Sync post attributes with explicit vote and saved maps
      this.posts.forEach(post => {
        if (this.userVotes[post.id] !== undefined) {
          post.userVote = this.userVotes[post.id];
        } else {
          this.userVotes[post.id] = post.userVote || 0;
        }

        post.saved = this.savedPostIds.includes(post.id);
        if (!Array.isArray(this.comments[post.id])) {
          this.comments[post.id] = [];
        }
        post.commentsCount = this.countTotalComments(post.id);
      });
    } else {
      // First visit or corrupted storage: Seed defaults and persist
      this.posts = JSON.parse(JSON.stringify(INITIAL_POSTS));
      this.communities = JSON.parse(JSON.stringify(INITIAL_COMMUNITIES));
      this.comments = JSON.parse(JSON.stringify(INITIAL_COMMENTS));
      this.users = JSON.parse(JSON.stringify(INITIAL_USERS));
      this.notifications = JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS));

      // Build initial lookup maps
      this.savedPostIds = this.posts.filter(p => p.saved).map(p => p.id);
      this.userVotes = {};
      this.posts.forEach(p => {
        this.userVotes[p.id] = p.userVote || 0;
        if (!this.comments[p.id]) {
          this.comments[p.id] = [];
        }
        p.commentsCount = this.countTotalComments(p.id);
      });

      this.save();
    }

    // Build/rebuild Hash Tables for O(1) runtime lookup
    this.rebuildHashTables();

    // Build/rebuild Trie for O(L) search autocomplete
    this.rebuildTrie();

    // Build/rebuild N-ary Comment Trees from stored nested comments
    this.rebuildCommentTrees();

    // Build/rebuild Max Heap for Trending Posts
    this.refreshTrendingHeap();

    // Build/rebuild FIFO Notification Queue from stored notifications
    this.rebuildNotificationQueue();

    // Build/rebuild LIFO Undo Stack from persisted undo history
    this.rebuildUndoStack(savedData && savedData.undoHistory);
  },

  /**
   * Phase 3.6: Supported reversible Undo action types
   */
  SUPPORTED_UNDO_ACTIONS: ["CREATE_POST", "EDIT_POST", "DELETE_POST", "ADD_COMMENT", "DELETE_COMMENT"],

  /**
   * Phase 3.6: Rebuild custom Stack from persisted history.
   */
  rebuildUndoStack(historyArray = []) {
    if (typeof Stack !== "function") return;
    this.undoStack = new Stack();
    if (Array.isArray(historyArray)) {
      for (let i = 0; i < historyArray.length; i++) {
        const item = historyArray[i];
        if (item && this.SUPPORTED_UNDO_ACTIONS.includes(item.type)) {
          this.undoStack.push(item);
        }
      }
    }
  },

  /**
   * Push a verified reversible action onto the Undo Stack.
   * Rejects unsupported action types and stores no sensitive data.
   */
  _recordUndoAction(actionRecord) {
    if (!this.undoStack || typeof this.undoStack.push !== "function") return false;
    if (!actionRecord || !this.SUPPORTED_UNDO_ACTIONS.includes(actionRecord.type)) {
      return false;
    }
    this.undoStack.push(actionRecord);
    return true;
  },

  getUndoStackSize() {
    return this.undoStack && typeof this.undoStack.size === "function" ? this.undoStack.size() : 0;
  },

  peekUndoAction() {
    return this.undoStack && typeof this.undoStack.peek === "function" ? this.undoStack.peek() : null;
  },

  /**
   * Pop and reverse the latest supported action from the Undo Stack (LIFO).
   * Updates all affected Data Structures (Hash Table, Max Heap, Trie, Tree) and localStorage.
   *
   * @returns {{ success: boolean, action?: object, reason?: string }}
   */
  undoLastAction() {
    if (!this.undoStack || this.undoStack.isEmpty()) {
      return { success: false, reason: "Nothing to undo." };
    }

    const action = this.undoStack.pop();
    if (!action || !this.SUPPORTED_UNDO_ACTIONS.includes(action.type)) {
      this.save();
      return { success: false, reason: "Unsupported or invalid undo action." };
    }

    let reversed = false;

    switch (action.type) {
      case "CREATE_POST": {
        reversed = this.deletePost(action.postId, { recordUndo: false });
        break;
      }

      case "EDIT_POST": {
        const post = this.getPostById(action.postId);
        if (post && action.previous) {
          post.title = action.previous.title;
          post.content = action.previous.content;
          post.tag = action.previous.tag;
          post.imageUrl = action.previous.imageUrl;
          if (this.commentTrees && this.commentTrees[action.postId]) {
            this.commentTrees[action.postId].root.content = post.title;
          }
          this.rebuildTrie();
          this.refreshTrendingHeap();
          this.save();
          reversed = true;
        }
        break;
      }

      case "DELETE_POST": {
        if (action.postSnapshot && action.postSnapshot.id && !this.getPostById(action.postSnapshot.id)) {
          const restoredPost = JSON.parse(JSON.stringify(action.postSnapshot));
          const insertIdx = typeof action.index === "number"
            ? Math.max(0, Math.min(action.index, this.posts.length))
            : 0;

          this.posts.splice(insertIdx, 0, restoredPost);
          this.userVotes[restoredPost.id] = typeof action.userVote === "number" ? action.userVote : (restoredPost.userVote || 0);
          restoredPost.userVote = this.userVotes[restoredPost.id];

          if (action.wasSaved && !this.savedPostIds.includes(restoredPost.id)) {
            this.savedPostIds.push(restoredPost.id);
          }
          restoredPost.saved = this.savedPostIds.includes(restoredPost.id);

          const restoredComments = Array.isArray(action.commentsSnapshot)
            ? JSON.parse(JSON.stringify(action.commentsSnapshot))
            : [];

          if (typeof CommentTree === "function") {
            const tree = CommentTree.fromArray(restoredPost.id, restoredPost.title, restoredComments);
            this.commentTrees[restoredPost.id] = tree;
            this.comments[restoredPost.id] = tree.getAllComments();
            restoredPost.commentsCount = tree.size();
          } else {
            this.comments[restoredPost.id] = restoredComments;
          }

          if (this.postTable && typeof this.postTable.set === "function") {
            this.postTable.set(restoredPost.id, restoredPost);
          }

          this.rebuildTrie();
          this.refreshTrendingHeap();
          this.save();
          reversed = true;
        }
        break;
      }

      case "ADD_COMMENT": {
        reversed = this.deleteComment(action.postId, action.commentId, { recordUndo: false });
        break;
      }

      case "DELETE_COMMENT": {
        if (action.commentSnapshot && action.postId) {
          const restored = this._restoreCommentSubtree(
            action.postId,
            action.parentId || null,
            action.commentSnapshot
          );
          reversed = Boolean(restored);
        }
        break;
      }

      default:
        reversed = false;
    }

    if (!reversed) {
      this.save();
      return { success: false, action, reason: "Could not reverse the selected action." };
    }

    return { success: true, action };
  },

  /**
   * Helper to restore a deleted comment (and its nested replies subtree) into CommentTree.
   */
  _restoreCommentSubtree(postId, parentId, commentSnapshot) {
    if (!commentSnapshot) return false;
    const tree = this.getCommentTree(postId);

    if (tree) {
      const insertRec = (snap, pId) => {
        const added = tree.addComment(pId, {
          id: snap.id,
          postId: snap.postId || postId,
          parentId: pId,
          author: snap.author,
          authorId: snap.authorId,
          avatar: snap.avatar,
          content: snap.content,
          timestamp: snap.timestamp,
          timeAgo: snap.timeAgo,
          votes: snap.votes
        });
        const children = Array.isArray(snap.replies) ? snap.replies : (Array.isArray(snap.children) ? snap.children : []);
        if (added && children.length > 0) {
          children.forEach(ch => insertRec(ch, added.id));
        }
        return added;
      };

      const rootRestored = insertRec(commentSnapshot, parentId);
      if (!rootRestored) return false;

      this.comments[postId] = tree.getAllComments();
      const post = this.getPostById(postId);
      if (post) {
        post.commentsCount = tree.size();
      }
      this.refreshTrendingHeap();
      this.save();
      return true;
    }
    return false;
  },

  /**
   * Phase 3.5: Rebuild the custom FIFO Queue from persisted notification history.
   */
  rebuildNotificationQueue() {
    if (typeof Queue !== "function") return;
    this.notificationQueue = new Queue();
    const list = Array.isArray(this.notifications) ? this.notifications : [];
    const seenIds = {};
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item && typeof item === "object" && item.id && !Object.prototype.hasOwnProperty.call(seenIds, item.id)) {
        seenIds[item.id] = true;
        this.notificationQueue.enqueue(item);
      }
    }
    this.notifications = this.notificationQueue.getItems();
  },

  /**
   * Add a new notification to the REAR of the Queue (FIFO) and persist.
   * @param {object} payload
   * @returns {object|null}
   */
  enqueueNotification(payload) {
    if (!payload || !payload.message) return null;

    const notif = {
      id: payload.id || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type: payload.type || "info",
      icon: payload.icon || "🔔",
      actor: payload.actor || this.currentUser.username,
      message: String(payload.message).trim(),
      postId: payload.postId || null,
      timestamp: typeof payload.timestamp === "number" ? payload.timestamp : Date.now(),
      timeAgo: payload.timeAgo || "Just now",
      read: Boolean(payload.read)
    };

    if (this.notificationQueue && typeof this.notificationQueue.enqueue === "function") {
      this.notificationQueue.enqueue(notif);
      this.notifications = this.notificationQueue.getItems();
    } else {
      this.notifications.push(notif);
    }

    this.save();
    return notif;
  },

  /**
   * Remove and return the oldest notification from the FRONT of the Queue (FIFO).
   * @returns {object|null}
   */
  dequeueNotification() {
    let removed = null;
    if (this.notificationQueue && typeof this.notificationQueue.dequeue === "function") {
      removed = this.notificationQueue.dequeue();
      this.notifications = this.notificationQueue.getItems();
    } else if (this.notifications.length > 0) {
      removed = this.notifications.shift();
    }

    if (removed) {
      this.save();
    }
    return removed;
  },

  /**
   * Inspect the oldest notification at the FRONT without removing it.
   * @returns {object|null}
   */
  peekNotification() {
    if (this.notificationQueue && typeof this.notificationQueue.peek === "function") {
      return this.notificationQueue.peek();
    }
    return this.notifications.length > 0 ? this.notifications[0] : null;
  },

  /**
   * Return all notifications in FIFO arrival order (Front -> Rear).
   * @returns {Array<object>}
   */
  getNotifications() {
    if (this.notificationQueue && typeof this.notificationQueue.getItems === "function") {
      return this.notificationQueue.getItems();
    }
    return [...this.notifications];
  },

  /**
   * Count unread notifications inside the Queue.
   * @returns {number}
   */
  getUnreadNotificationCount() {
    return this.getNotifications().filter(n => !n.read).length;
  },

  /**
   * Mark a specific notification as read WITHOUT removing it or altering Queue order.
   * @param {string} notifId
   * @returns {boolean}
   */
  markNotificationAsRead(notifId) {
    if (!notifId) return false;
    const items = this.getNotifications();
    const target = items.find(n => n.id === notifId);
    if (!target) return false;

    if (!target.read) {
      target.read = true;
      this.notifications = items;
      this.save();
    }
    return true;
  },

  /**
   * Mark all notifications as read WITHOUT dequeuing them.
   */
  markAllNotificationsRead() {
    const items = this.getNotifications();
    let changed = false;
    items.forEach(n => {
      if (!n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (changed) {
      this.notifications = items;
      this.save();
    }
  },

  /**
   * Clear all notifications from the Queue.
   */
  clearNotifications() {
    if (this.notificationQueue && typeof this.notificationQueue.clear === "function") {
      this.notificationQueue.clear();
    }
    this.notifications = [];
    this.save();
  },

  /**
   * Phase 3.4: Convert stored comment arrays into real CommentTree instances per post.
   * Ensures every post's discussion thread is managed by a CommentTree data structure.
   */
  rebuildCommentTrees() {
    this.commentTrees = {};
    if (typeof CommentTree !== "function") return;

    const postIdsMap = {};
    const allPostIds = [];
    this.posts.forEach(p => {
      if (p && p.id && !Object.prototype.hasOwnProperty.call(postIdsMap, p.id)) {
        postIdsMap[p.id] = true;
        allPostIds.push(p.id);
      }
    });
    Object.keys(this.comments || {}).forEach(pid => {
      if (!Object.prototype.hasOwnProperty.call(postIdsMap, pid)) {
        postIdsMap[pid] = true;
        allPostIds.push(pid);
      }
    });

    allPostIds.forEach(postId => {
      const post = this.getPostById(postId);
      const rootTitle = post ? post.title : `Post ${postId}`;
      const existingArr = Array.isArray(this.comments[postId]) ? this.comments[postId] : [];
      const tree = CommentTree.fromArray(postId, rootTitle, existingArr);
      this.commentTrees[postId] = tree;
      this.comments[postId] = tree.getAllComments();
      if (post) {
        post.commentsCount = tree.size();
      }
    });
  },

  /**
   * Retrieve (or lazily create) the CommentTree instance for a post.
   * @param {string} postId
   * @returns {CommentTree|null}
   */
  getCommentTree(postId) {
    if (!postId || typeof CommentTree !== "function") return null;
    if (!this.commentTrees[postId]) {
      const post = this.getPostById(postId);
      const rootTitle = post ? post.title : `Post ${postId}`;
      const existingArr = Array.isArray(this.comments[postId]) ? this.comments[postId] : [];
      this.commentTrees[postId] = CommentTree.fromArray(postId, rootTitle, existingArr);
      this.comments[postId] = this.commentTrees[postId].getAllComments();
    }
    return this.commentTrees[postId];
  },

  /**
   * Extract clean searchable words from text for Trie indexing.
   * Preserves handles like "r/coding" while also indexing "coding".
   * Filters out ultra-common stop words and 1-character noise.
   *
   * @param {string} text
   * @returns {string[]}
   */
  _extractIndexWords(text) {
    if (!text || typeof text !== "string") return [];

    const stopWords = {
      the: true, and: true, "for": true, are: true, but: true, not: true, you: true,
      all: true, can: true, had: true, was: true, were: true, one: true, our: true,
      out: true, has: true, his: true, her: true, how: true, its: true, may: true,
      "with": true, from: true, that: true, "this": true, into: true, your: true,
      more: true, when: true, what: true, why: true, will: true, have: true, been: true,
      they: true, them: true, than: true, then: true, some: true, such: true, only: true,
      very: true, most: true, also: true, about: true, using: true, used: true
    };

    const tokens = [];
    const rawParts = text.toLowerCase().split(/\s+/);

    for (let i = 0; i < rawParts.length; i++) {
      // Trim punctuation around each whitespace-delimited token
      const cleaned = rawParts[i].replace(/^[^a-z0-9/]+|[^a-z0-9]+$/g, "");
      if (!cleaned) continue;

      // Preserve community handles like "r/coding" and also index "coding"
      if (cleaned.startsWith("r/") && cleaned.length > 2) {
        tokens.push(cleaned);
        const subName = cleaned.slice(2).replace(/[^a-z0-9]/g, "");
        if (subName.length >= 2 && !Object.prototype.hasOwnProperty.call(stopWords, subName)) {
          tokens.push(subName);
        }
        continue;
      }

      // Split remaining punctuation / hyphens into individual words
      const subWords = cleaned.split(/[^a-z0-9]+/);
      for (let j = 0; j < subWords.length; j++) {
        const w = subWords[j];
        if (w.length >= 2 && !Object.prototype.hasOwnProperty.call(stopWords, w)) {
          tokens.push(w);
        }
      }
    }

    return tokens;
  },

  /**
   * Index words from a single post (title, community name, tag) into the Trie.
   * @param {object} post
   */
  indexPostInTrie(post) {
    if (!this.searchTrie || !post) return;

    const sources = [post.title, post.communityName, post.tag];
    sources.forEach(src => {
      const words = this._extractIndexWords(src);
      words.forEach(w => this.searchTrie.insert(w));
    });
  },

  /**
   * Index words from a single community (name, displayName, category, description) into the Trie.
   * @param {object} comm
   */
  indexCommunityInTrie(comm) {
    if (!this.searchTrie || !comm) return;

    const sources = [comm.name, comm.displayName, comm.category, comm.description];
    sources.forEach(src => {
      const words = this._extractIndexWords(src);
      words.forEach(w => this.searchTrie.insert(w));
    });
  },

  /**
   * Build/rebuild the custom Trie from all active posts and communities.
   * Prevents outdated or orphaned autocomplete suggestions after edits or deletions.
   */
  rebuildTrie() {
    if (typeof Trie === "function") {
      this.searchTrie = new Trie();

      this.communities.forEach(comm => {
        this.indexCommunityInTrie(comm);
      });

      this.posts.forEach(post => {
        this.indexPostInTrie(post);
      });
    }
  },

  /**
   * Get real-time search autocomplete suggestions directly from the Trie.
   * @param {string} prefix
   * @param {number} [limit=7]
   * @returns {string[]}
   */
  getSearchSuggestions(prefix, limit = 7) {
    if (!this.searchTrie || typeof this.searchTrie.getSuggestions !== "function") {
      return [];
    }
    return this.searchTrie.getSuggestions(prefix, limit);
  },

  /**
   * Rebuild or update the Hash Tables from current in-memory collections.
   * Enables O(1) average lookup performance:
   * - postTable: Key = post.id -> Value = post object
   * - userTable: Key = user.id -> Value = user object
   * - usernameTable: Key = normalized username -> Value = user object
   */
  rebuildHashTables() {
    if (typeof HashTable === "function") {
      this.postTable = new HashTable(32);
      this.userTable = new HashTable(16);
      this.usernameTable = new HashTable(16);

      // Populate Posts Hash Table
      this.posts.forEach(post => {
        this.postTable.set(post.id, post);
      });

      // Populate Users Hash Tables
      this.users.forEach(user => {
        this.userTable.set(user.id, user);
        this.usernameTable.set(user.username.toLowerCase(), user);
      });
    }
  },

  /**
   * Fast O(1) lookup of a post by Post ID using the custom Hash Table
   * @param {string} postId
   * @returns {Object|null}
   */
  getPostById(postId) {
    if (!postId) return null;
    if (this.postTable && typeof this.postTable.get === "function") {
      const found = this.postTable.get(postId);
      if (found) return found;
    }
    return this.posts.find(p => p.id === postId) || null;
  },

  /**
   * Fast O(1) lookup of a user by User ID using the custom Hash Table
   * @param {string} userId
   * @returns {Object|null}
   */
  getUserById(userId) {
    if (!userId) return null;
    if (this.userTable && typeof this.userTable.get === "function") {
      const found = this.userTable.get(userId);
      if (found) return found;
    }
    return this.users.find(u => u.id === userId) || null;
  },

  /**
   * Fast O(1) lookup of a user by normalized username using the custom Hash Table
   * @param {string} username
   * @returns {Object|null}
   */
  getUserByUsername(username) {
    if (!username) return null;
    const normalized = String(username).toLowerCase().trim();
    if (this.usernameTable && typeof this.usernameTable.get === "function") {
      const found = this.usernameTable.get(normalized);
      if (found) return found;
    }
    return this.users.find(u => u.username.toLowerCase() === normalized) || null;
  },

  /**
   * Persist current state to localStorage (or client-only session prefs in backend mode)
   */
  save() {
    if (this.backendMode) {
      this.saveClientPrefs();
      return;
    }
    StorageService.save(this);
  },

  /**
   * Persist only lightweight client-side preferences/session without mixing backend entities.
   */
  saveClientPrefs() {
    const joinedIds = (this.communities || []).filter(c => c.joined).map(c => c.id);
    ClientSessionStorage.save({
      currentUser: this.currentUser,
      savedPostIds: this._dedupeIds(this.savedPostIds),
      joinedCommunityIds: this._dedupeIds(joinedIds),
      userVotesByUser: this.userVotesByUser || {}
    });
  },

  /**
   * Load temporary client-side preferences/session.
   */
  loadClientPrefs() {
    const prefs = ClientSessionStorage.load();
    if (!prefs || typeof prefs !== "object") return;

    if (prefs.currentUser && typeof prefs.currentUser === "object" && prefs.currentUser.username) {
      this.currentUser = prefs.currentUser;
    }
    if (Array.isArray(prefs.savedPostIds)) {
      this.savedPostIds = this._dedupeIds(prefs.savedPostIds);
    }
    if (Array.isArray(prefs.joinedCommunityIds)) {
      const joinedSet = {};
      prefs.joinedCommunityIds.forEach(id => { joinedSet[id] = true; });
      (this.communities || []).forEach(c => {
        c.joined = Boolean(joinedSet[c.id]);
      });
    }
    if (prefs.userVotesByUser && typeof prefs.userVotesByUser === "object" && !Array.isArray(prefs.userVotesByUser)) {
      this.userVotesByUser = prefs.userVotesByUser;
    }
  },

  /**
   * Set active authenticated user and index into user HashTables.
   */
  setCurrentUser(user) {
    if (!user || typeof user !== "object" || !user.username) return;
    const { password, ...safeUser } = user;
    this.currentUser = {
      ...safeUser,
      id: safeUser.id !== undefined && safeUser.id !== null ? String(safeUser.id) : null,
      karma: safeUser.karma !== undefined ? safeUser.karma : 0,
      avatar: safeUser.avatar || "👤",
      isAuthenticated: safeUser.isAuthenticated !== undefined ? Boolean(safeUser.isAuthenticated) : Boolean(safeUser.id)
    };

    if (this.userTable && typeof this.userTable.set === "function" && this.currentUser.id) {
      this.userTable.set(this.currentUser.id, this.currentUser);
    }
    if (this.usernameTable && typeof this.usernameTable.set === "function") {
      this.usernameTable.set(this.currentUser.username.toLowerCase(), this.currentUser);
    }

    if (this.currentUser.id) {
      const existingIdx = this.users.findIndex(u => String(u.id) === String(this.currentUser.id));
      if (existingIdx !== -1) {
        this.users[existingIdx] = this.currentUser;
      } else {
        this.users.push(this.currentUser);
      }
    }

    this.saveClientPrefs();
  },

  /**
   * Clear authenticated session cleanly back to Guest mode (without deleting legacy localStorage).
   */
  logoutUser() {
    this.currentUser = {
      id: null,
      username: "Guest",
      displayName: "Guest User",
      role: "Sign in to post & vote",
      bio: "Sign in or register an account stored in MySQL.",
      karma: 0,
      avatar: "👤",
      isAuthenticated: false
    };
    this.userVotes = {};
    (this.posts || []).forEach(p => {
      p.userVote = 0;
    });
    this.applyBackendNotifications([]);
    this.saveClientPrefs();
  },

  /**
   * Synchronize posts and notifications strictly from MySQL backend APIs
   * and rebuild all custom Data Structures cleanly.
   */
  hydrateFromBackend({ posts = [], notifications = [], currentUser = null } = {}) {
    this.backendMode = true;
    this.backendError = null;
    this.loadClientPrefs();

    const hasToken = typeof RedditAPI !== "undefined" && typeof RedditAPI.getToken === "function" && Boolean(RedditAPI.getToken());

    if (currentUser && typeof currentUser === "object" && currentUser.username) {
      this.setCurrentUser({ ...currentUser, isAuthenticated: currentUser.isAuthenticated !== false });
    } else if (!hasToken || (this.currentUser && this.currentUser.id === "user_demo_101")) {
      this.currentUser = {
        id: null,
        username: "Guest",
        displayName: "Guest User",
        role: "Sign in to post & vote",
        bio: "Sign in or register an account stored in MySQL.",
        karma: 0,
        avatar: "👤",
        isAuthenticated: false
      };
    }

    const freshPosts = Array.isArray(posts) ? posts.map(p => ({ ...p, id: String(p.id) })) : [];

    // Clear stale seed comments/votes so only MySQL backend data powers the feed
    this.posts = freshPosts;
    this.comments = {};
    this.commentTrees = {};
    this._loadedCommentsByPost = {};
    this.userVotes = {};

    this.posts.forEach(post => {
      const serverVote = typeof post.userVote === "number" ? post.userVote : 0;
      post.userVote = serverVote;
      this.userVotes[post.id] = serverVote;
      post.saved = this.savedPostIds.includes(post.id);

      if (Array.isArray(post.comments)) {
        this.comments[post.id] = post.comments;
      } else {
        this.comments[post.id] = [];
      }
      if (typeof post.commentsCount !== "number") {
        post.commentsCount = 0;
      }
    });

    this.rebuildHashTables();
    if (this.currentUser && this.currentUser.id && this.userTable) {
      this.userTable.set(this.currentUser.id, this.currentUser);
      this.usernameTable.set(this.currentUser.username.toLowerCase(), this.currentUser);
    }
    this.rebuildTrie();
    this.posts.forEach(p => {
      const knownCount = p.commentsCount || 0;
      if (typeof CommentTree === "function") {
        const tree = CommentTree.fromArray(p.id, p.title, this.comments[p.id] || []);
        this.commentTrees[p.id] = tree;
        this.comments[p.id] = tree.getAllComments();
        if (tree.size() > 0) {
          p.commentsCount = tree.size();
        } else {
          p.commentsCount = knownCount;
        }
      }
    });
    this.refreshTrendingHeap();

    this.applyBackendNotifications(notifications);
  },

  /**
   * Replace comment thread for a specific post directly from backend GET /api/posts/:id/comments
   */
  setPostCommentsFromBackend(postId, commentsArray = []) {
    if (!postId) return [];
    if (!this._loadedCommentsByPost) this._loadedCommentsByPost = {};
    this._loadedCommentsByPost[postId] = true;

    const post = this.getPostById(postId);
    const rootTitle = post ? post.title : `Post ${postId}`;

    if (typeof CommentTree === "function") {
      const tree = CommentTree.fromArray(postId, rootTitle, Array.isArray(commentsArray) ? commentsArray : []);
      this.commentTrees[postId] = tree;
      this.comments[postId] = tree.getAllComments();
      if (post) {
        post.commentsCount = tree.size();
      }
    } else {
      this.comments[postId] = Array.isArray(commentsArray) ? commentsArray : [];
      if (post) {
        post.commentsCount = this.countTotalComments(postId);
      }
    }

    this.refreshTrendingHeap();
    return this.getComments(postId);
  },

  /**
   * Hydrate Queue with notifications received from GET /api/notifications
   * Sorted oldest -> newest so Queue FRONT = Oldest and Queue REAR = Newest.
   */
  applyBackendNotifications(notifications = []) {
    const list = Array.isArray(notifications) ? [...notifications] : [];
    list.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    this.notifications = list;
    this.rebuildNotificationQueue();
  },

  /**
   * Add a new post, prepend to posts array, insert into Hash Table, and save
   */
  addPost(newPost, options = { recordUndo: true }) {
    if (!newPost || !newPost.id || !newPost.title) return null;

    // Prevent duplicate posts with the same ID
    if (this.getPostById(newPost.id)) return null;

    this.posts.unshift(newPost);
    this.userVotes[newPost.id] = newPost.userVote || 0;
    if (newPost.saved) {
      if (!this.savedPostIds.includes(newPost.id)) {
        this.savedPostIds.push(newPost.id);
      }
    }
    if (!this.comments[newPost.id]) {
      this.comments[newPost.id] = [];
    }
    if (typeof CommentTree === "function") {
      this.commentTrees[newPost.id] = new CommentTree(newPost.id, newPost.title);
      this.comments[newPost.id] = this.commentTrees[newPost.id].getAllComments();
    }
    newPost.commentsCount = 0;

    // Insert into custom Hash Table for O(1) lookup
    if (this.postTable && typeof this.postTable.set === "function") {
      this.postTable.set(newPost.id, newPost);
    }

    // Index new post's title, community, and tag into the Trie for autocomplete
    this.indexPostInTrie(newPost);

    // Keep Max Heap trending priority queue synced
    this.refreshTrendingHeap();

    // Record reversible Undo action AFTER creation succeeds
    if (!options || options.recordUndo !== false) {
      const shortTitle = newPost.title.length > 40 ? newPost.title.slice(0, 37) + "..." : newPost.title;
      this._recordUndoAction({
        type: "CREATE_POST",
        label: `Create post "${shortTitle}"`,
        postId: newPost.id,
        timestamp: Date.now()
      });
    }

    this.save();
    return newPost;
  },

  /**
   * Edit an existing post, synchronize Trie & Hash Table, push Undo action, and save
   */
  editPost(postId, updates = {}, options = { recordUndo: true }) {
    const post = this.getPostById(postId);
    if (!post) return null;

    if (updates.title !== undefined && String(updates.title).trim() === "") {
      return null;
    }

    const previous = {
      title: post.title,
      content: post.content,
      tag: post.tag,
      imageUrl: post.imageUrl
    };

    if (updates.title !== undefined) post.title = String(updates.title).trim();
    if (updates.content !== undefined) post.content = String(updates.content).trim();
    if (updates.tag !== undefined) post.tag = updates.tag;
    if (updates.imageUrl !== undefined) post.imageUrl = updates.imageUrl;

    if (this.commentTrees && this.commentTrees[postId]) {
      this.commentTrees[postId].root.content = post.title;
    }

    this.rebuildTrie();
    this.refreshTrendingHeap();

    if (!options || options.recordUndo !== false) {
      const shortTitle = post.title.length > 40 ? post.title.slice(0, 37) + "..." : post.title;
      this._recordUndoAction({
        type: "EDIT_POST",
        label: `Edit post "${shortTitle}"`,
        postId: post.id,
        previous,
        timestamp: Date.now()
      });
    }

    this.save();
    return post;
  },

  /**
   * Delete a post by ID, update Hash Table, rebuild Trie to remove stale suggestions, and save
   */
  deletePost(postId, options = { recordUndo: true }) {
    const idx = this.posts.findIndex(p => p.id === postId);
    if (idx === -1) return false;

    const targetPost = this.posts[idx];
    const postSnapshot = JSON.parse(JSON.stringify(targetPost));
    const commentsSnapshot = JSON.parse(JSON.stringify(this.comments[postId] || []));
    const prevVote = this.userVotes[postId] || 0;
    const wasSaved = this.savedPostIds.includes(postId);

    this.posts.splice(idx, 1);
    delete this.userVotes[postId];
    delete this.comments[postId];
    if (this.commentTrees) {
      delete this.commentTrees[postId];
    }
    this.savedPostIds = this.savedPostIds.filter(id => id !== postId);

    if (this.postTable && typeof this.postTable.delete === "function") {
      this.postTable.delete(postId);
    }

    // Rebuild Trie so words unique to the deleted post are no longer suggested
    this.rebuildTrie();
    this.refreshTrendingHeap();

    if (!options || options.recordUndo !== false) {
      const shortTitle = postSnapshot.title.length > 40 ? postSnapshot.title.slice(0, 37) + "..." : postSnapshot.title;
      this._recordUndoAction({
        type: "DELETE_POST",
        label: `Delete post "${shortTitle}"`,
        postId: postSnapshot.id,
        index: idx,
        postSnapshot,
        commentsSnapshot,
        userVote: prevVote,
        wasSaved,
        timestamp: Date.now()
      });
    }

    this.save();
    return true;
  },

  /**
   * Add a new community, index into Trie, and save
   */
  addCommunity(newComm) {
    if (!newComm || !newComm.id || !newComm.name) return null;
    const exists = this.communities.some(
      c => c.id === newComm.id || c.name.toLowerCase() === newComm.name.toLowerCase()
    );
    if (exists) return null;

    this.communities.push(newComm);
    this.indexCommunityInTrie(newComm);
    this.save();
    return newComm;
  },

  /**
   * Delete a community by ID, rebuild Trie to remove stale suggestions, and save
   */
  deleteCommunity(communityId) {
    const idx = this.communities.findIndex(c => c.id === communityId);
    if (idx === -1) return false;

    this.communities.splice(idx, 1);
    this.rebuildTrie();
    this.save();
    return true;
  },

  /**
   * Handle voting with realistic state toggling (upvote, downvote, or undo)
   * Uses O(1) Hash Table post lookup
   */
  toggleVote(postId, direction) {
    const post = this.getPostById(postId);
    if (!post) return null;

    const currentVote = this.userVotes[postId] || 0;

    if (currentVote === direction) {
      // Undo vote back to 0
      post.votes -= direction;
      post.userVote = 0;
      this.userVotes[postId] = 0;
    } else {
      // If was opposite vote, delta is 2; if neutral, delta is 1
      const delta = currentVote === 0 ? direction : direction * 2;
      post.votes += delta;
      post.userVote = direction;
      this.userVotes[postId] = direction;

      // Enqueue upvote notification into FIFO Queue
      if (direction === 1) {
        const shortTitle = post.title && post.title.length > 48
          ? post.title.slice(0, 45) + "..."
          : (post.title || "a post");
        const msg = post.author === this.currentUser.username
          ? `Your post "${shortTitle}" received an upvote!`
          : `You upvoted "${shortTitle}"`;
        this.enqueueNotification({
          type: "upvote",
          icon: "⬆️",
          actor: this.currentUser.username,
          message: msg,
          postId: post.id
        });
      }
    }

    this.refreshTrendingHeap();
    this.save();
    return post;
  },

  /**
   * Toggle saved/bookmark status of a post
   * Uses O(1) Hash Table post lookup
   */
  toggleSavePost(postId) {
    const post = this.getPostById(postId);
    if (!post) return false;

    post.saved = !post.saved;

    if (post.saved) {
      if (!this.savedPostIds.includes(postId)) {
        this.savedPostIds.push(postId);
      }
    } else {
      this.savedPostIds = this.savedPostIds.filter(id => id !== postId);
    }
    // Prevent duplicate saved post IDs without Set
    this.savedPostIds = this._dedupeIds(this.savedPostIds);

    this.save();
    return post.saved;
  },

  /**
   * Get posts authored by the specified user
   */
  getUserPosts(username = this.currentUser.username) {
    const activeId = this.currentUser && this.currentUser.id;
    const normalized = String(username || "").toLowerCase();
    return this.posts.filter(p =>
      (p.author && p.author.toLowerCase() === normalized) ||
      (activeId && username === this.currentUser.username && p.authorId === activeId)
    );
  },

  /**
   * Get comments authored by the specified user across all posts
   */
  getUserComments(username = this.currentUser.username) {
    const results = [];
    const activeId = this.currentUser && this.currentUser.id;
    const normalized = String(username || "").toLowerCase();
    const crawl = (list, postId, postTitle) => {
      if (!list || !Array.isArray(list)) return;
      for (const c of list) {
        const matchName = c.author && c.author.toLowerCase() === normalized;
        const matchId = activeId && username === this.currentUser.username && c.authorId === activeId;
        if (matchName || matchId) {
          results.push({ ...c, postId, postTitle });
        }
        const children = c.replies || c.children;
        if (children && children.length > 0) {
          crawl(children, postId, postTitle);
        }
      }
    };
    for (const [postId, commentList] of Object.entries(this.comments)) {
      const post = this.getPostById(postId);
      crawl(commentList, postId, post ? post.title : "Discussion");
    }
    return results;
  },

  /**
   * Get communities joined by the current user
   */
  getJoinedCommunities() {
    return this.communities.filter(c => c.joined);
  },

  /**
   * Get all saved posts
   */
  getSavedPosts() {
    return this.posts.filter(p => p.saved || this.savedPostIds.includes(p.id));
  },

  /**
   * Keep `this.trendingHeap` synced with all active posts and fresh trending scores.
   */
  refreshTrendingHeap() {
    if (typeof MaxHeap !== "function") return null;
    const heap = new MaxHeap();
    const heapElements = (this.posts || []).map(post => ({
      id: post.id,
      priority: calculateTrendingScore(post),
      data: post
    }));
    heap.buildHeap(heapElements);
    this.trendingHeap = heap;
    return heap;
  },

  /**
   * Phase 3.2: Get posts ranked by Trending Score using our custom MaxHeap.
   *
   * Algorithmic Guarantee:
   * 1. Constructs a Max Heap in O(N) using buildHeap().
   * 2. Extracts elements sequentially using extractMax() in O(log N) per item.
   * 3. Total extraction ranking: O(N log N) without using Array.prototype.sort().
   *
   * @param {Array<object>} [sourcePosts] - Optional filtered subset of posts
   * @returns {Array<object>} Posts ordered by trending score descending
   */
  getTrendingPosts(sourcePosts = null) {
    const postsToRank = Array.isArray(sourcePosts) ? sourcePosts : this.posts;
    if (!postsToRank || postsToRank.length === 0) return [];

    if (typeof MaxHeap !== "function") {
      console.warn("MaxHeap class not loaded; fallback to basic sort.");
      return [...postsToRank].sort((a, b) => calculateTrendingScore(b) - calculateTrendingScore(a));
    }

    // Ensure central trendingHeap stays updated with all posts
    this.refreshTrendingHeap();

    // 1. Prepare elements with calculated trending priority for extraction ranking
    const heapElements = postsToRank.map(post => ({
      id: post.id,
      priority: calculateTrendingScore(post),
      data: post
    }));

    // 2. Build an extraction Max Heap in O(N) time without emptying `this.trendingHeap`
    const extractionHeap = new MaxHeap();
    extractionHeap.buildHeap(heapElements);

    // 3. Repeatedly extract max element in O(log N) - Priority Queue / Heap Sort
    const rankedPosts = [];
    while (!extractionHeap.isEmpty()) {
      const maxItem = extractionHeap.extractMax();
      if (maxItem && maxItem.data) {
        // Attach current calculated trending score for UI display/badges
        maxItem.data.trendingScore = maxItem.priority;
        rankedPosts.push(maxItem.data);
      }
    }

    return rankedPosts;
  },

  /**
   * Toggle join status for a community
   */
  toggleJoinCommunity(communityId) {
    const comm = this.communities.find(c => c.id === communityId);
    if (!comm) return null;

    comm.joined = !comm.joined;

    // Increment/decrement member count realistically
    if (comm.memberCount) {
      comm.memberCount += comm.joined ? 1 : -1;
      if (comm.memberCount >= 1000000) {
        comm.members = (comm.memberCount / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
      } else if (comm.memberCount >= 1000) {
        comm.members = (comm.memberCount / 1000).toFixed(1).replace(/\.0$/, "") + "K";
      } else {
        comm.members = comm.memberCount.toString();
      }
    }

    this.save();
    return comm;
  },

  /**
   * Add a comment or nested reply to a specific post using our custom CommentTree.
   * If parentId is null, adds as a top-level comment under the Tree root.
   * If parentId is specified, locates the parent node and adds as a child reply.
   */
  addComment(postId, content, parentId = null, options = { recordUndo: true }) {
    if (!content || content.trim().length === 0) return null;

    const uniqueId = `comm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const newCommentPayload = {
      id: uniqueId,
      postId: postId,
      parentId: parentId || null,
      author: this.currentUser.username,
      authorId: this.currentUser.id,
      avatar: this.currentUser.avatar || "🧑‍💻",
      content: content.trim(),
      timestamp: Date.now(),
      timeAgo: "Just now",
      votes: 1
    };

    const tree = this.getCommentTree(postId);
    let insertedComment = null;

    if (tree) {
      // Prepend top-level user comments so newest comments appear at top of thread
      insertedComment = tree.addComment(parentId, newCommentPayload, { prepend: !parentId });
      // If parentId was missing/invalid, fallback to root attach only if needed
      if (!insertedComment && parentId) {
        insertedComment = tree.addComment(null, newCommentPayload);
      }
      this.comments[postId] = tree.getAllComments();
    } else {
      if (!this.comments[postId]) {
        this.comments[postId] = [];
      }
      const fallbackComment = { ...newCommentPayload, replies: [] };
      if (!parentId) {
        this.comments[postId].unshift(fallbackComment);
      } else {
        const parentComment = this._findCommentInTree(this.comments[postId], parentId);
        if (parentComment) {
          if (!parentComment.replies) parentComment.replies = [];
          parentComment.replies.push(fallbackComment);
        } else {
          this.comments[postId].push(fallbackComment);
        }
      }
      insertedComment = fallbackComment;
    }

    // Sync total comment count on post (uses O(1) Hash Table lookup)
    const post = this.getPostById(postId);
    if (post) {
      post.commentsCount = this.countTotalComments(postId);
    }

    // Enqueue comment / reply notification into FIFO Queue & push onto Undo Stack
    if (insertedComment) {
      const shortTitle = post && post.title
        ? (post.title.length > 48 ? post.title.slice(0, 45) + "..." : post.title)
        : "a discussion";
      if (parentId) {
        const parentComment = this.findCommentById(postId, parentId);
        const parentAuthor = parentComment && parentComment.author ? parentComment.author : "a user";
        this.enqueueNotification({
          type: "reply",
          icon: "↪️",
          actor: this.currentUser.username,
          message: `New reply to ${parentAuthor}'s comment on "${shortTitle}"`,
          postId: postId
        });
      } else {
        const msg = post && post.author === this.currentUser.username
          ? `New comment on your post "${shortTitle}"`
          : `New comment added on "${shortTitle}"`;
        this.enqueueNotification({
          type: "comment",
          icon: "💬",
          actor: this.currentUser.username,
          message: msg,
          postId: postId
        });
      }

      if (!options || options.recordUndo !== false) {
        this._recordUndoAction({
          type: "ADD_COMMENT",
          label: parentId ? `Add reply on "${shortTitle}"` : `Add comment on "${shortTitle}"`,
          postId: postId,
          commentId: insertedComment.id,
          parentId: insertedComment.parentId || null,
          timestamp: Date.now()
        });
      }
    }

    this.refreshTrendingHeap();
    this.save();
    return insertedComment;
  },

  /**
   * Delete a comment (and its entire child replies subtree) using CommentTree.
   */
  deleteComment(postId, commentId, options = { recordUndo: true }) {
    const targetNode = this.findCommentById(postId, commentId);
    const commentSnapshot = targetNode ? JSON.parse(JSON.stringify(targetNode)) : null;
    const parentId = targetNode ? (targetNode.parentId || null) : null;

    const tree = this.getCommentTree(postId);
    let removed = false;

    if (tree) {
      removed = tree.deleteComment(commentId);
      if (removed) {
        this.comments[postId] = tree.getAllComments();
      }
    } else if (this.comments[postId]) {
      removed = this._removeCommentFromTree(this.comments[postId], commentId);
    }

    if (removed) {
      const post = this.getPostById(postId);
      if (post) {
        post.commentsCount = this.countTotalComments(postId);
      }

      if (commentSnapshot && (!options || options.recordUndo !== false)) {
        const shortText = commentSnapshot.content && commentSnapshot.content.length > 35
          ? commentSnapshot.content.slice(0, 32) + "..."
          : (commentSnapshot.content || "comment");
        this._recordUndoAction({
          type: "DELETE_COMMENT",
          label: `Delete comment "${shortText}"`,
          postId: postId,
          parentId: parentId,
          commentSnapshot: commentSnapshot,
          timestamp: Date.now()
        });
      }

      this.refreshTrendingHeap();
      this.save();
      return true;
    }
    return false;
  },

  /**
   * Calculate total comment count (comments + all nested replies) from CommentTree.
   */
  countTotalComments(postId) {
    if (this.backendMode && (!this._loadedCommentsByPost || !this._loadedCommentsByPost[postId])) {
      const post = this.getPostById(postId);
      if (post && typeof post.commentsCount === "number") {
        return post.commentsCount;
      }
    }
    if (this.commentTrees && this.commentTrees[postId]) {
      return this.commentTrees[postId].size();
    }
    const list = this.comments[postId] || [];
    function countTree(arr) {
      if (!arr || !Array.isArray(arr)) return 0;
      let total = arr.length;
      for (const item of arr) {
        const children = item.children || item.replies;
        if (children && children.length > 0) {
          total += countTree(children);
        }
      }
      return total;
    }
    return countTree(list);
  },

  /**
   * Helper: find a comment by ID inside a post's CommentTree
   */
  findCommentById(postId, commentId) {
    const tree = this.getCommentTree(postId);
    if (tree) {
      return tree.findComment(commentId);
    }
    return this._findCommentInTree(this.comments[postId], commentId);
  },

  /**
   * Helper: search for a comment by ID recursively within a nested tree
   */
  _findCommentInTree(list, targetId) {
    if (!list || !Array.isArray(list)) return null;
    for (const item of list) {
      if (item.id === targetId) return item;
      if (item.replies && item.replies.length > 0) {
        const found = this._findCommentInTree(item.replies, targetId);
        if (found) return found;
      }
    }
    return null;
  },

  /**
   * Helper: remove comment by ID recursively from a nested tree
   */
  _removeCommentFromTree(list, targetId) {
    if (!list || !Array.isArray(list)) return false;
    const index = list.findIndex(c => c.id === targetId);
    if (index !== -1) {
      list.splice(index, 1);
      return true;
    }
    for (const item of list) {
      if (item.replies && item.replies.length > 0) {
        if (this._removeCommentFromTree(item.replies, targetId)) return true;
      }
    }
    return false;
  },

  /**
   * Get comments tree for a post via CommentTree
   */
  getComments(postId) {
    const tree = this.getCommentTree(postId);
    if (tree) {
      return tree.getAllComments();
    }
    return this.comments[postId] || [];
  },

  /**
   * Reset data back to initial sample state (for testing or restarting demo)
   */
  resetToDefault() {
    StorageService.clear();
    this.init();
  }
};

// Initialize state on script load
RedditDSState.init();

// Ensure global accessibility across scripts and testing environments
if (typeof window !== "undefined") {
  window.RedditDSState = RedditDSState;
  window.StorageService = StorageService;
  window.calculateTrendingScore = calculateTrendingScore;
} else if (typeof globalThis !== "undefined") {
  globalThis.RedditDSState = RedditDSState;
  globalThis.StorageService = StorageService;
  globalThis.calculateTrendingScore = calculateTrendingScore;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    RedditDSState,
    StorageService,
    calculateTrendingScore,
    INITIAL_POSTS,
    INITIAL_COMMUNITIES
  };
}

