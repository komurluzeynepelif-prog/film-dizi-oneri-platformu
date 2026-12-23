const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Yetkilendirme tokeni bulunamadi.' });
  }

  if (!jwtSecret) {
    return res.status(503).json({ message: 'Sunucuda JWT_SECRET ayarı eksik.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();

  try {
    const decoded = jwt.verify(token, jwtSecret);
    if (!decoded || typeof decoded !== 'object' || !Number.isInteger(decoded.id)) {
      return res.status(401).json({ message: 'Gecersiz veya suresi dolmus token.' });
    }
    req.user = decoded; // { id, username, email }
    next();
  } catch {
    return res.status(401).json({ message: 'Gecersiz veya suresi dolmus token.' });
  }
};

module.exports = authMiddleware;