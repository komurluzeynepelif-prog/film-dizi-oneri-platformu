const db = require('../config/db');
const tmdb = require('../services/tmdb');
const movieService = require('../services/movieService');
const movieCacheRepo = require('../repositories/movieCacheRepository');

const pool = db.pool || db;

// Sistem ve önbellek durumunu kontrol eder
async function health(req, res) {
  res.json({
    ok: true,
    cache: movieCacheRepo.getCacheMode(),
  });
}

// Haftalık trend listesini döndürür
async function getTrending(req, res, next) {
  try {
    const data = await tmdb.getTrending();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function getCatalog(req, res, next) {
  try {
    const page = Math.min(500, Math.max(1, Math.floor(Number(req.query.page) || 1)));
    const data = await tmdb.getCatalogPage(page);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

// Popüler filmleri (veya sayfa numarasını) döndürür
async function getPopular(req, res, next) {
  try {
    const page = Math.min(500, Math.max(1, Math.floor(Number(req.query.page) || 1)));
    const items = await tmdb.getPopular(page);
    res.json({ page, items });
  } catch (err) {
    next(err);
  }
}

// Arama kutusundan gelen kelimeye göre arama yapar
async function search(req, res, next) {
  try {
    const rawQuery = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;
    const q = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 200) : '';
    if (!q) {
      return res.status(400).json({ message: "Arama icin 'q' parametresi zorunludur." });
    }

    const page = Math.min(500, Math.max(1, Math.floor(Number(req.query.page) || 1)));
    const data = await tmdb.searchMulti(q, page);
    res.json({ query: q, ...data });
  } catch (err) {
    next(err);
  }
}

// Tek bir filmi önce önbellekten, yoksa TMDB'den getirir
async function getMovieById(req, res) {
  try {
    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Gecersiz TMDB ID.' });
    }

    const type = req.query.type === 'tv' ? 'tv' : 'movie';
    const result = await movieService.getOrCacheMovie(tmdbId, type);
    res.json(result);
  } catch (err) {
    if (err?.status === 404) {
      return res.status(404).json({ message: 'Yapim bulunamadi.' });
    }
    if (err?.message?.includes('TMDB_API_KEY')) {
      return res.status(503).json({ message: 'Sunucuda TMDB_API_KEY ayarı eksik.' });
    }
    console.error('Yapim detayi alinamadi:', err?.message || err);
    return res.status(502).json({ message: "Yapım detayı TMDB'den alınamadı. Daha sonra tekrar deneyin." });
  }
}

// mood_map tablosundaki ruh hâli eşleşmelerini döndürür
async function getMoods(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT id, keyword, genre_ids, mood_label, mood_id
       FROM public.mood_map
       ORDER BY id ASC`
    );
    res.json({ moods: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  health,
  getTrending,
  getCatalog,
  getPopular,
  search,
  getMovieById,
  getMoods,
};