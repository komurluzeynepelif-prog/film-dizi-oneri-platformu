require('./config/env');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const discoveryRoutes = require('./routes/discoveryRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const watchHistoryRoutes = require('./routes/watchHistoryRoutes');
const interactionRoutes = require('./routes/interactionRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '100kb' }));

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
app.use('/api/admin', adminRoutes);
app.use('/api', interactionRoutes);

// Canlı ortamda frontend'in derlenmiş dosyaları (frontend/dist) aynı sunucudan verilir.
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
const frontendIndex = path.join(frontendDist, 'index.html');
if (fs.existsSync(frontendIndex)) {
  app.use(express.static(frontendDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(frontendIndex);
  });
}

// Tanımlı olmayan adresler için JSON biçiminde 404 döner
app.use((req, res) => {
  res.status(404).json({ message: 'İstenen adres bulunamadı.' });
});

// Beklenmeyen hataları HTML yerine JSON olarak döndürür; frontend mesajı okuyabilir
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'İstek gövdesi geçerli bir JSON değil.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'İstek gövdesi çok büyük.' });
  }

  console.error('Beklenmeyen sunucu hatasi:', err?.message || err);
  return res.status(500).json({ message: 'Sunucu hatası oluştu.' });
});

async function startServer() {
  if (pool.databaseConfigured) {
    try {
      await pool.ensureListItemsSchema();
    } catch (error) {
      console.error('Veritabani uyumluluk guncellemesi yapilamadi:', error.code || '', error.message);
    }
    try {
      await pool.ensureAdminSchema();
    } catch (error) {
      console.error('Admin semasi guncellenemedi:', error.code || '', error.message);
    }
  }

  app.listen(PORT, () => {
    console.log(`Sunucu http://localhost:${PORT} adresinde calisiyor.`);
  });
}

void startServer();