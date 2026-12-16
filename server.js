/**
 * RedditDS Backend - Main Express Server
 * Phase 5.1: Express.js REST API Foundation
 */

const express = require("express");
const cors = require("cors");
const appConfig = require("./config/appConfig");
const { testConnection } = require("./config/db");
const { ensureDatabaseAndTables, seedDatabaseIfEmpty } = require("./models/seedDatabase");
const healthRoutes = require("./routes/healthRoutes");
const userRoutes = require("./routes/userRoutes");
const postRoutes = require("./routes/postRoutes");
const commentRoutes = require("./routes/commentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const {
  requestLogger,
  notFoundHandler,
  errorHandler
} = require("./middleware/errorHandler");

const app = express();

// 1. Core Middleware
app.use(cors({
  origin: appConfig.corsOrigin,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use((req, res, next) => {
  if (req.headers["access-control-request-private-network"]) {
    res.setHeader("Access-Control-Allow-Private-Network", "true");
  }
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// 2. API Routes
app.use("/api/health", healthRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/notifications", notificationRoutes);

// Root endpoint for quick browser verification
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    name: "RedditDS API",
    version: "1.0.0",
    healthCheck: "/api/health",
    endpoints: {
      users: "/api/users",
      posts: "/api/posts",
      comments: "/api/comments",
      notifications: "/api/notifications"
    }
  });
});

// 3. Error & 404 Handling Middleware
app.use(notFoundHandler);
app.use(errorHandler);

// 4. Verify/Initialize MySQL & Seed Initial Data, then Start Server on configured port (default: 5000)
async function startServer() {
  try {
    await ensureDatabaseAndTables();
    const dbStatus = await testConnection();
    console.log(`🗄️  MySQL connected: ${dbStatus.database}@${dbStatus.host}:${dbStatus.port}`);
    const seedRes = await seedDatabaseIfEmpty();
    if (seedRes && seedRes.seeded) {
      console.log(`🌱 Seeded ${seedRes.usersCount} starter users + sample posts/comments/notifications into MySQL.`);
    }
  } catch (err) {
    console.warn(`⚠️ MySQL startup check failed (${err.message}). Express server will start, and DB endpoints will return 503 until MySQL is available.`);
  }

  const server = app.listen(appConfig.port, () => {
    console.log(`🚀 RedditDS backend server running on http://localhost:${appConfig.port}`);
    console.log(`🩺 Health check available at http://localhost:${appConfig.port}/api/health`);
  });

  server.on("error", err => {
    if (err && err.code === "EADDRINUSE") {
      console.error(`❌ Port ${appConfig.port} is already in use by another process.`);
    } else {
      console.error("❌ Express server startup error:", err);
    }
    process.exit(1);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
