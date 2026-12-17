function notFound(req, res, _next) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(error, _req, res, _next) {
  console.error(error);
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "Email or account already exists" });
  }
  res.status(error.status || 500).json({
    success: false,
    message: error.message || "Internal server error"
  });
}

module.exports = { notFound, errorHandler };
