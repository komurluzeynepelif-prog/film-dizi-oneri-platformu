const tmdb = require('../services/tmdb');
const movieService = require('../services/movieService');
const movieCacheRepo = require('../repositories/movieCacheRepository');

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
    const items = await tmdb.getTrending();
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

// Popüler filmleri (veya sayfa numarasını) döndürür
async function getPopular(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const items = await tmdb.getPopular(page);
    res.json({ page, items });
  } catch (err) {
    next(err);
  }
}

// Arama kutusundan gelen kelimeye göre arama yapar
async function search(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ message: "Arama icin 'q' parametresi zorunludur." });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const results = await tmdb.searchMulti(q, page);
    res.json({ query: q, page, results });
  } catch (err) {
    next(err);
  }
}

// Tek bir filmi önce önbellekten, yoksa TMDB'den getirir
async function getMovieById(req, res, next) {
  try {
    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Gecersiz TMDB ID.' });
    }

    const type = req.query.type === 'tv' ? 'tv' : 'movie';
    const result = await movieService.getOrCacheMovie(tmdbId, type);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  health,
  getTrending,
  getPopular,
  search,
  getMovieById,
};