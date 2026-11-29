export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  console.error(`[catalog-inventory-service] ${req.method} ${req.originalUrl} ->`, err);
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}
