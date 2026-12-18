const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const DATABASE_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

function respondWithAuthError(res, action, error) {
  const code = typeof error?.code === 'string' ? error.code : 'UNKNOWN';
  const databaseUnavailable =
    !pool.databaseConfigured || DATABASE_ERROR_CODES.has(code) || code.startsWith('08');

  console.error(`${action} hatasi [${code}]:`, error);
  return res
    .status(databaseUnavailable ? 503 : 500)
    .json({
      message: databaseUnavailable
        ? pool.databaseConfigured
          ? 'Veritabanına erişilemiyor. Bağlantı ayarlarını kontrol edip tekrar deneyin.'
          : 'Veritabanı bağlantısı yapılandırılmamış. Supabase bağlantı adresini backend/.env dosyasına ekleyin.'
        : 'Sunucu hatası oluştu.',
    });
}

function rejectIfDatabaseIsNotConfigured(res, action) {
  if (pool.databaseConfigured) return false;

  const error = new Error('DATABASE_URL is not configured.');
  error.code = 'DATABASE_URL_MISSING';
  respondWithAuthError(res, action, error);
  return true;
}

const register = async (req, res) => {
  const { username, email, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({ message: 'Kullanici adi, e-posta ve sifre zorunludur.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Sifre en az 6 karakter olmalidir.' });
  }
  if (rejectIfDatabaseIsNotConfigured(res, 'Register')) return;

  try {
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email.toLowerCase().trim(), username.trim()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({ message: 'Bu e-posta veya kullanici adi zaten kullanimda.' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const result = await pool.query(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, created_at`,
      [username.trim(), email.toLowerCase().trim(), passwordHash]
    );

    const user = result.rows[0];
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      message: 'Kayit basarili.',
      token,
      user,
    });
  } catch (error) {
    return respondWithAuthError(res, 'Register', error);
  }
};

const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({ message: 'E-posta ve sifre zorunludur.' });
  }
  if (rejectIfDatabaseIsNotConfigured(res, 'Login')) return;

  try {
    const result = await pool.query(
      'SELECT id, username, email, password_hash, created_at FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'E-posta veya sifre hatali.' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: 'E-posta veya sifre hatali.' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      message: 'Giris basarili.',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        created_at: user.created_at,
      },
    });
  } catch (error) {
    return respondWithAuthError(res, 'Login', error);
  }
};

const getMe = async (req, res) => {
  if (rejectIfDatabaseIsNotConfigured(res, 'GetMe')) return;

  try {
    const result = await pool.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Kullanici bulunamadi.' });
    }

    return res.status(200).json({ user: result.rows[0] });
  } catch (error) {
    return respondWithAuthError(res, 'GetMe', error);
  }
};
const updateMe = async (req, res) => {
  const { username } = req.body;

  if (!username || !username.trim()) {
    return res.status(400).json({ message: 'Kullanici adi zorunludur.' });
  }

  const cleanUsername = username.trim();
  if (rejectIfDatabaseIsNotConfigured(res, 'UpdateMe')) return;

  try {
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE username = $1 AND id <> $2',
      [cleanUsername, req.user.id]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({ message: 'Bu kullanici adi zaten kullanimda.' });
    }

    const result = await pool.query(
      `UPDATE users
       SET username = $1
       WHERE id = $2
       RETURNING id, username, email, created_at`,
      [cleanUsername, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Kullanici bulunamadi.' });
    }

    return res.status(200).json({
      message: 'Profil guncellendi.',
      user: result.rows[0],
    });
  } catch (error) {
    return respondWithAuthError(res, 'UpdateMe', error);
  }
};
module.exports = { register, login, getMe, updateMe };