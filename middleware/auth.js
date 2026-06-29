// Authentication middleware
function ensureAuth(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  req.flash('error_msg', 'Please log in to access this page');
  res.redirect('/login');
}

function ensureAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') {
    return next();
  }
  req.flash('error_msg', 'Admin access required');
  res.redirect('/dashboard');
}

function ensureOwner(req, res, next) {
  if (req.isAuthenticated() && (req.user.role === 'owner' || req.user.role === 'admin')) {
    return next();
  }
  req.flash('error_msg', 'Owner access required');
  res.redirect('/dashboard');
}

function ensureNotPending(req, res, next) {
  if (req.isAuthenticated() && req.user.role !== 'pending') {
    return next();
  }
  req.flash('error_msg', 'Your account is pending approval. Please contact the admin.');
  res.redirect('/pending');
}

// Check if user can view financial data
function canViewFinancials(req, res, next) {
  if (req.isAuthenticated() && (req.user.role === 'owner' || req.user.role === 'admin')) {
    return next();
  }
  req.flash('error_msg', 'Financial data is restricted to owners');
  res.redirect('/dashboard');
}

module.exports = {
  ensureAuth,
  ensureAdmin,
  ensureOwner,
  ensureNotPending,
  canViewFinancials
};
