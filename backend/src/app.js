const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const discoveryRoutes = require('./routes/discoveryRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const watchHistoryRoutes = require('./routes/watchHistoryRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const engagementRoutes = require('./routes/engagementRoutes');
const socialRoutes = require('./routes/socialRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  if (!pool.databaseConfigured) {
    return res.status(503).json({
      status: 'ERROR',
      db: 'not_configured',
      message: 'DATABASE_URL backend yapılandırmasında bulunamadı.',
    });
  }

  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'OK', db: 'connected' });
  } catch (err) {
    console.error(`Database health check failed [${err.code || 'UNKNOWN'}].`);
    res.status(503).json({
      status: 'ERROR',
      db: 'disconnected',
      message: 'Veritabanına erişilemiyor.',
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/watch-history', watchHistoryRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/engagement', engagementRoutes);
app.use('/api/social', socialRoutes);

app.listen(PORT, () => {
  console.log(`Sunucu http://localhost:${PORT} adresinde calisiyor.`);
});