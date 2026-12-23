const pool = require('../config/db');

function parseMediaParams(body) {
  const tmdbId = Number(body?.tmdbId ?? body?.tmdb_id);
  const mediaType = String(body?.mediaType ?? body?.media_type ?? 'movie').trim();

  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { error: 'Gecersiz TMDB ID.' };
  }
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return { error: 'Gecersiz yapim turu.' };
  }
  return { tmdbId, mediaType };
}

// Yorum/puan verilen yapımın movies_cache'te bir satırı olmalı (yabancı anahtar).
// Frontend başlık ve afişi gönderirse admin panelinde okunur bir isim görünür.
async function ensureMovieCache(tmdbId, mediaType, meta = {}) {
  const title =
    typeof meta.title === 'string' && meta.title.trim()
      ? meta.title.trim().slice(0, 255)
      : `${mediaType === 'tv' ? 'Dizi' : 'Film'} ${tmdbId}`;
  const posterPath =
    typeof meta.poster_path === 'string' && meta.poster_path.length <= 2048
      ? meta.poster_path
      : null;
  // Anahtar bazı kurulumlarda yalnızca tmdb_id, bazılarında (tmdb_id, type) olduğu için
  // ON CONFLICT hedef belirtilmeden kullanılır; iki şemada da çalışır.
  await pool.query(
    `INSERT INTO movies_cache (tmdb_id, title, type, genres, poster_path)
     VALUES ($1, $2, $3, '[]'::jsonb, $4)
     ON CONFLICT DO NOTHING`,
    [tmdbId, title, mediaType, posterPath]
  );
  // Daha önce yer tutucu adla ("Film 550") kaydedilmişse gerçek başlıkla düzelt
  await pool.query(
    `UPDATE movies_cache
     SET title = $2, poster_path = COALESCE(poster_path, $4)
     WHERE tmdb_id = $1 AND type = $3 AND title ~ '^(Film|Dizi) [0-9]+$' AND $2 !~ '^(Film|Dizi) [0-9]+$'`,
    [tmdbId, title, mediaType, posterPath]
  );
}

async function getRating(req, res) {
  try {
    const tmdbId = Number(req.params.tmdbId);
    const mediaType = String(req.query.mediaType || 'movie').trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || (mediaType !== 'movie' && mediaType !== 'tv')) {
      return res.status(400).json({ message: 'Gecersiz parametreler.' });
    }

    const result = await pool.query(
      `SELECT stars, media_type, created_at
       FROM ratings
       WHERE user_id = $1 AND tmdb_id = $2 AND media_type = $3`,
      [req.user.id, tmdbId, mediaType]
    );

    return res.status(200).json({ rating: result.rows[0] || null });
  } catch (err) {
    console.error('getRating hatasi:', err.message);
    return res.status(500).json({ message: 'Puan okunamadi.' });
  }
}

async function upsertRating(req, res) {
  try {
    const parsed = parseMediaParams(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const stars = Number(req.body?.stars);
   if (!Number.isInteger(stars) || stars < 1 || stars > 10) {
  return res.status(400).json({ message: 'Puan 1 ile 10 arasinda tam sayi olmali.' });
}

    await ensureMovieCache(parsed.tmdbId, parsed.mediaType, req.body);

    const result = await pool.query(
      `INSERT INTO ratings (user_id, tmdb_id, media_type, stars)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, tmdb_id, media_type)
       DO UPDATE SET stars = EXCLUDED.stars
       RETURNING id, user_id, tmdb_id, media_type, stars, created_at`,
      [req.user.id, parsed.tmdbId, parsed.mediaType, stars]
    );

    return res.status(200).json({ rating: result.rows[0] });
  } catch (err) {
    console.error('upsertRating hatasi:', err.message);
    return res.status(500).json({ message: 'Puan kaydedilemedi.' });
  }
}

async function deleteRating(req, res) {
  try {
    const tmdbId = Number(req.params.tmdbId);
    const mediaType = String(req.query.mediaType || 'movie').trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || (mediaType !== 'movie' && mediaType !== 'tv')) {
      return res.status(400).json({ message: 'Gecersiz parametreler.' });
    }

    await pool.query(
      `DELETE FROM ratings
       WHERE user_id = $1 AND tmdb_id = $2 AND media_type = $3`,
      [req.user.id, tmdbId, mediaType]
    );

    return res.status(200).json({ deleted: true });
  } catch (err) {
    console.error('deleteRating hatasi:', err.message);
    return res.status(500).json({ message: 'Puan silinemedi.' });
  }
}

async function listComments(req, res) {
  try {
    const tmdbId = Number(req.params.tmdbId);
    const mediaType = String(req.query.mediaType || 'movie').trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || (mediaType !== 'movie' && mediaType !== 'tv')) {
      return res.status(400).json({ message: 'Gecersiz parametreler.' });
    }

    const result = await pool.query(
      `SELECT c.id, c.user_id, c.tmdb_id, c.media_type, c.text, c.created_at, u.username
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.tmdb_id = $1 AND c.media_type = $2
       ORDER BY c.created_at DESC`,
      [tmdbId, mediaType]
    );

    return res.status(200).json({ comments: result.rows });
  } catch (err) {
    console.error('listComments hatasi:', err.message);
    return res.status(500).json({ message: 'Yorumlar okunamadi.' });
  }
}

async function createComment(req, res) {
  try {
    const parsed = parseMediaParams(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const text = String(req.body?.text ?? '').trim();
    if (!text || text.length > 1000) {
      return res.status(400).json({ message: 'Yorum bos olamaz ve 1000 karakteri gecemez.' });
    }

    await ensureMovieCache(parsed.tmdbId, parsed.mediaType, req.body);

    const result = await pool.query(
      `INSERT INTO comments (user_id, tmdb_id, media_type, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, tmdb_id, media_type, text, created_at`,
      [req.user.id, parsed.tmdbId, parsed.mediaType, text]
    );

    return res
      .status(201)
      .json({ comment: { ...result.rows[0], username: req.user.username } });
  } catch (err) {
    console.error('createComment hatasi:', err.message);
    return res.status(500).json({ message: 'Yorum kaydedilemedi.' });
  }
}

async function deleteComment(req, res) {
  try {
    const commentId = Number(req.params.id);
    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({ message: 'Gecersiz yorum ID.' });
    }

    // Kullanıcı yalnızca kendi yorumunu, admin ise her yorumu silebilir
    const isAdmin = req.user.role === 'admin';
    const result = await pool.query(
      isAdmin
        ? 'DELETE FROM comments WHERE id = $1 RETURNING id'
        : 'DELETE FROM comments WHERE id = $1 AND user_id = $2 RETURNING id',
      isAdmin ? [commentId] : [commentId, req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Yorum bulunamadi veya yetkiniz yok.' });
    }

    return res.status(200).json({ deleted: true });
  } catch (err) {
    console.error('deleteComment hatasi:', err.message);
    return res.status(500).json({ message: 'Yorum silinemedi.' });
  }
}

module.exports = {
  getRating,
  upsertRating,
  deleteRating,
  listComments,
  createComment,
  deleteComment,
};