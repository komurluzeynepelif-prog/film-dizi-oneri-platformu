const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { jwtSecret } = require('../config/env');

// Token'ı doğrular ve kullanıcının güncel rolünü/engel durumunu veritabanından okur.
// Rol token'a güvenilerek değil her istekte veritabanından alınır; böylece bir
// kullanıcı engellendiğinde veya yetkisi alındığında bu hemen geçerli olur.
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Yetkilendirme tokeni bulunamadi.' });
  }

  if (!jwtSecret) {
    return res.status(503).json({ message: 'Sunucuda JWT_SECRET ayarı eksik.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();

  let decoded;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch {
    return res.status(401).json({ message: 'Gecersiz veya suresi dolmus token.' });
  }
  if (!decoded || typeof decoded !== 'object' || !Number.isInteger(decoded.id)) {
    return res.status(401).json({ message: 'Gecersiz veya suresi dolmus token.' });
  }

  req.user = { id: decoded.id, username: decoded.username, email: decoded.email, role: 'user' };

  if (pool.databaseConfigured) {
    try {
      const result = await pool.query('SELECT role, is_banned FROM users WHERE id = $1', [decoded.id]);
      const row = result.rows[0];
      if (!row) {
        return res.status(401).json({ message: 'Hesap bulunamadi.' });
      }
      if (row.is_banned) {
        return res.status(403).json({ message: 'Hesabiniz engellenmistir.' });
      }
      req.user.role = row.role || 'user';
    } catch (err) {
      console.error('Kullanici durumu okunamadi:', err.code || '', err.message);
      return res.status(503).json({ message: 'Veritabanına erişilemiyor.' });
    }
  }

  return next();
};

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Bu islem icin admin yetkisi gerekli.' });
  }
  return next();
}

// Token varsa kullanıcıyı tanır, yoksa isteği anonim olarak geçirir
function optionalAuth(req, res, next) {
  if (!req.headers.authorization) return next();
  return authMiddleware(req, res, next);
}

module.exports = authMiddleware;
module.exports.requireAdmin = requireAdmin;
module.exports.optionalAuth = optionalAuth;
