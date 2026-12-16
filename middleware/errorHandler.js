/**
 * RedditDS Backend - Middleware Utilities
 * Provides request logging, 404 Not Found handling, and centralized error responses.
 */

/**
 * Simple request logger for development visibility.
 */
function requestLogger(req, res, next) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
}

/**
 * 404 Not Found handler for unmatched API routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/**
 * Global Express error-handling middleware.
 */
function errorHandler(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload in request body."
    });
  }

  if (err && err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "A record with that unique value already exists."
    });
  }

  const dbErrorCodes = [
    "ECONNREFUSED",
    "ER_BAD_DB_ERROR",
    "ER_NO_SUCH_TABLE",
    "ER_ACCESS_DENIED_ERROR",
    "PROTOCOL_CONNECTION_LOST",
    "ENOTFOUND"
  ];
  if (err && dbErrorCodes.includes(err.code)) {
    console.error("MySQL Database Error:", err.code, err.message);
    return res.status(503).json({
      success: false,
      code: "MYSQL_UNAVAILABLE",
      message: "Express backend is running, but MySQL database is unreachable or not initialized."
    });
  }

  console.error("Unhandled Server Error:", err);
  const statusCode = err.statusCode || 500;
  const safeMessage =
    statusCode >= 500
      ? "Internal Server Error. Please try again later."
      : (err.message || "Request failed.");

  res.status(statusCode).json({
    success: false,
    message: safeMessage
  });
}

module.exports = {
  requestLogger,
  notFoundHandler,
  errorHandler
};
