const { db } = require('../config/firebase');

// Log admin actions
async function logAction(action, details, userId) {
  try {
    await db.collection('audit_logs').add({
      action,
      details,
      userId,
      timestamp: new Date().toISOString(),
      createdAt: new Date()
    });
  } catch (error) {
    console.error('Audit log error:', error);
  }
}

// Middleware to wrap admin routes with audit logging
function auditAction(actionName) {
  return async (req, res, next) => {
    // Store original json/send methods
    const originalJson = res.json;
    const originalSend = res.send;

    res.json = function(data) {
      logAction(actionName, {
        method: req.method,
        path: req.path,
        body: sanitizeBody(req.body),
        params: req.params,
        query: req.query,
        statusCode: res.statusCode
      }, req.user?.id);
      return originalJson.call(this, data);
    };

    res.send = function(data) {
      logAction(actionName, {
        method: req.method,
        path: req.path,
        body: sanitizeBody(req.body),
        statusCode: res.statusCode
      }, req.user?.id);
      return originalSend.call(this, data);
    };

    next();
  };
}

function sanitizeBody(body) {
  if (!body) return {};
  const sanitized = { ...body };
  delete sanitized.password;
  delete sanitized.token;
  return sanitized;
}

module.exports = { logAction, auditAction };
