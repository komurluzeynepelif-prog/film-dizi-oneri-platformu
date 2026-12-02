const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const register = async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Kullanici adi, e-posta ve sifre zorunludur.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Sifre en az 6 karakter olmalidir.' });
  }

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
    console.error('Register hatasi:', error);
    return res.status(500).json({ message: 'Sunucu hatasi olustu.' });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'E-posta ve sifre zorunludur.' });
  }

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
    console.error('Login hatasi:', error);
    return res.status(500).json({ message: 'Sunucu hatasi olustu.' });
  }
};

const getMe = async (req, res) => {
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
    console.error('GetMe hatasi:', error);
    return res.status(500).json({ message: 'Sunucu hatasi olustu.' });
  }
};
const updateMe = async (req, res) => {
  const { username } = req.body;

  if (!username || !username.trim()) {
    return res.status(400).json({ message: 'Kullanici adi zorunludur.' });
  }

  const cleanUsername = username.trim();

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
    console.error('UpdateMe hatasi:', error);
    return res.status(500).json({ message: 'Sunucu hatasi olustu.' });
  }
};
module.exports = { register, login, getMe, updateMe };