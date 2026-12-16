/**
 * RedditDS Backend - Notification Routes (JWT protected)
 */

const express = require("express");
const {
  getNotifications,
  markNotificationAsRead
} = require("../controllers/notificationController");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authenticateToken, getNotifications);
router.put("/:id/read", authenticateToken, markNotificationAsRead);

module.exports = router;
