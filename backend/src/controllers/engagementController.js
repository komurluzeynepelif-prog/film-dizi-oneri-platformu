const pool = require('../config/db');

async function ensureMovieInCache(tmdbId) {
  const existing = await pool.query(
    'SELECT tmdb_id FROM movies_cache WHERE tmdb_id = $1',
    [tmdbId]
  );
  if (existing.rows.length > 0) return;

  await pool.query(
    `INSERT INTO movies_cache (tmdb_id, title, media_type)
     VALUES ($1, $2, $3)
     ON CONFLICT (tmdb_id) DO NOTHING`,
    [tmdbId, `İçerik #${tmdbId}`, 'movie']
  );
}

// POST /api/engagement/ratings  -> { tmdbId, stars }
exports.upsertRating = async (req, res) => {
  try {
    const userId = req.user.id;
    const tmdbId = Number(req.body.tmdbId ?? req.body.tmdb_id);
    const stars = Number(req.body.stars);

    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir tmdbId gönderilmelidir.' });
    }
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ message: 'Puan 1 ile 5 arasında tam sayı olmalıdır.' });
    }

    await ensureMovieInCache(tmdbId);

    const result = await pool.query(
      `INSERT INTO ratings (user_id, tmdb_id, stars)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, tmdb_id)
       DO UPDATE SET stars = EXCLUDED.stars, created_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [userId, tmdbId, stars]
    );

    const stats = await pool.query(
      `SELECT ROUND(AVG(stars)::numeric, 1)::float AS average_stars,
              COUNT(*)::int AS rating_count
       FROM ratings
       WHERE tmdb_id = $1`,
      [tmdbId]
    );

    return res.status(200).json({
      rating: result.rows[0],
      stats: stats.rows[0],
    });
  } catch (err) {
    console.error('upsertRating error:', err);
    return res.status(500).json({ message: 'Puan kaydedilirken hata oluştu.' });
  }
};

// GET /api/engagement/ratings/:tmdbId
exports.getMovieRatings = async (req, res) => {
  try {
    const tmdbId = Number(req.params.tmdbId);
    const userId = req.user?.id;

    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir tmdbId gönderilmelidir.' });
    }

    const stats = await pool.query(
      `SELECT ROUND(AVG(stars)::numeric, 1)::float AS average_stars,
              COUNT(*)::int AS rating_count
       FROM ratings
       WHERE tmdb_id = $1`,
      [tmdbId]
    );

    let userRating = null;
    if (userId) {
      const own = await pool.query(
        'SELECT stars, created_at FROM ratings WHERE user_id = $1 AND tmdb_id = $2',
        [userId, tmdbId]
      );
      userRating = own.rows[0] || null;
    }

    return res.status(200).json({
      tmdb_id: tmdbId,
      average_stars: stats.rows[0]?.average_stars ?? null,
      rating_count: stats.rows[0]?.rating_count ?? 0,
      user_rating: userRating,
    });
  } catch (err) {
    console.error('getMovieRatings error:', err);
    return res.status(500).json({ message: 'Puan bilgileri alınırken hata oluştu.' });
  }
};

// GET /api/engagement/comments/:tmdbId
exports.getComments = async (req, res) => {
  try {
    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir tmdbId gönderilmelidir.' });
    }

    const result = await pool.query(
      `SELECT c.id, c.user_id, c.tmdb_id, c.text, c.created_at, u.username
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.tmdb_id = $1
       ORDER BY c.created_at DESC`,
      [tmdbId]
    );

    return res.status(200).json({ comments: result.rows });
  } catch (err) {
    console.error('getComments error:', err);
    return res.status(500).json({ message: 'Yorumlar getirilirken hata oluştu.' });
  }
};

// POST /api/engagement/comments  -> { tmdbId, text }
exports.addComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const tmdbId = Number(req.body.tmdbId ?? req.body.tmdb_id);
    const text = String(req.body.text ?? '').trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir tmdbId gönderilmelidir.' });
    }
    if (!text) {
      return res.status(400).json({ message: 'Yorum metni boş olamaz.' });
    }

    await ensureMovieInCache(tmdbId);

    const result = await pool.query(
      `INSERT INTO comments (user_id, tmdb_id, text)
       VALUES ($1, $2, $3)
       RETURNING id, user_id, tmdb_id, text, created_at`,
      [userId, tmdbId, text]
    );

    return res.status(201).json({ comment: result.rows[0] });
  } catch (err) {
    console.error('addComment error:', err);
    return res.status(500).json({ message: 'Yorum eklenirken hata oluştu.' });
  }
};