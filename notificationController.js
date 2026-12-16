/**
 * RedditDS Backend - Notification Controller (MySQL + FIFO Queue Sync)
 * Phase 6.2: Strictly scoped to req.user.numericId from verified JWT.
 */

const NotificationModel = require("../models/notificationModel");
const dataStore = require("../models/dataStore");
const { parsePositiveIntId } = require("../utils/validation");

/**
 * GET /api/notifications (Protected: JWT required)
 */
async function getNotifications(req, res, next) {
  try {
    const unreadOnly = String(req.query.unreadOnly || "").toLowerCase() === "true";
    const userId = req.user.numericId;

    const allRows = await NotificationModel.findByUserId(userId, { unreadOnly: false });
    dataStore.syncNotifications(allRows);

    const unreadCount = allRows.filter(item => !item.read).length;
    const filtered = unreadOnly ? allRows.filter(item => !item.read) : allRows;
    const ordered = [...filtered].reverse(); // Newest first in response JSON

    return res.status(200).json({
      success: true,
      totalCount: allRows.length,
      unreadCount,
      count: ordered.length,
      data: ordered
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/notifications/:id/read (Protected: JWT required)
 */
async function markNotificationAsRead(req, res, next) {
  try {
    const rawId = String(req.params.id || "").trim();
    const userId = req.user.numericId;

    if (rawId === "all") {
      const updatedCount = await NotificationModel.markAllReadForUser(userId);
      const refreshed = await NotificationModel.findByUserId(userId);
      dataStore.syncNotifications(refreshed);

      return res.status(200).json({
        success: true,
        message: "All notifications marked as read.",
        updatedCount
      });
    }

    const notifId = parsePositiveIntId(rawId);
    if (!notifId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID format. Expected a positive integer or "all".'
      });
    }

    const updated = await NotificationModel.markReadForUser(notifId, userId);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: `Notification with ID "${rawId}" not found for your account.`
      });
    }

    const refreshed = await NotificationModel.findByUserId(userId);
    dataStore.syncNotifications(refreshed);

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getNotifications,
  markNotificationAsRead
};
