import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const { authorization } = req.headers;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authorization token required' });
  }

  const token = authorization.slice(7).trim();
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be defined');
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      _id: decoded._id,
      role: decoded.role,
      email: decoded.email,
    };
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient permissions' });
    }
    next();
  };
}

export function requireInternalSecret(req, res, next) {
  const expected = process.env.INTERNAL_SERVICE_SECRET;
  const provided = req.headers['x-internal-secret'];
  if (!expected || provided !== expected) {
    return res.status(403).json({ success: false, message: 'Forbidden internal call' });
  }
  next();
}
