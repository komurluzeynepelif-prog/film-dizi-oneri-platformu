const pool = require('../config/db');

function parseMediaIdentity(tmdbIdValue, mediaTypeValue) {
  const tmdbId = Number(tmdbIdValue);
  const mediaType = String(mediaTypeValue || '').trim();
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { error: 'Gecersiz TMDB ID.' };
  }
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return { error: 'Gecersiz yapim turu.' };
  }
  return { tmdbId, mediaType };
}

function getTitle(value) {
  const title = String(value || '').trim();
  return title && title.length <= 255 ? title : null;
}

async function ensureMediaExists(client, identity, title) {
  await client.query('SAVEPOINT ensure_media_exists');
  try {
    await client.query(
      `INSERT INTO movies_cache (tmdb_id, title, type, genres)
       VALUES ($1, $2, $3, '[]'::jsonb)
       ON CONFLICT (tmdb_id, type) DO NOTHING`,
      [identity.tmdbId, title, identity.mediaType]
    );
  } catch (error) {
    if (error.code !== '42P10') throw error;
    await client.query('ROLLBACK TO SAVEPOINT ensure_media_exists');
    await client.query(
      `INSERT INTO movies_cache (tmdb_id, title, type, genres)
       VALUES ($1, $2, $3, '[]'::jsonb)
       ON CONFLICT (tmdb_id) DO NOTHING`,
      [identity.tmdbId, title, identity.mediaType]
    );
  }
  await client.query('RELEASE SAVEPOINT ensure_media_exists');
}

function logFailure(action, error) {
  console.error(`${action} hatasi [${error.code || 'UNKNOWN'}]:`, error.message);
}

async function getRating(req, res) {
  const identity = parseMediaIdentity(req.params.tmdbId, req.query.mediaType);
  if (identity.error) return res.status(400).json({ message: identity.error });

  try {
    const result = await pool.query(
      `SELECT stars, created_at
       FROM ratings
       WHERE user_id = $1 AND tmdb_id = $2 AND media_type = $3`,
      [req.user.id, identity.tmdbId, identity.mediaType]
    );
    return res.status(200).json({ rating: result.rows[0] || null });
  } catch (error) {
    logFailure('getRating', error);
    return res.status(500).json({ message: 'Puan okunamadi.' });
  }
}

async function listRatings(req, res) {
  try {
    const result = await pool.query(
      `SELECT tmdb_id, media_type, stars
       FROM ratings
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    return res.status(200).json({ ratings: result.rows });
  } catch (error) {
    logFailure('listRatings', error);
    return res.status(500).json({ message: 'Puanlar okunamadi.' });
  }
}

async function saveRating(req, res) {
  const identity = parseMediaIdentity(req.body?.tmdbId, req.body?.mediaType);
  if (identity.error) return res.status(400).json({ message: identity.error });

  const title = getTitle(req.body?.title);
  const stars = Number(req.body?.stars);
  if (!title) return res.status(400).json({ message: 'Yapim basligi gecersiz.' });
  if (!Number.isInteger(stars) || stars < 1 || stars > 10) {
    return res.status(400).json({ message: 'Puan 1 ile 10 arasinda tam sayi olmali.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureMediaExists(client, identity, title);
    const result = await client.query(
      `INSERT INTO ratings (user_id, tmdb_id, media_type, stars)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, tmdb_id, media_type)
       DO UPDATE SET stars = EXCLUDED.stars, created_at = CURRENT_TIMESTAMP
       RETURNING stars, created_at`,
      [req.user.id, identity.tmdbId, identity.mediaType, stars]
    );
    await client.query('COMMIT');
    return res.status(200).json({ rating: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logFailure('saveRating', error);
    return res.status(500).json({ message: 'Puan kaydedilemedi.' });
  } finally {
    client.release();
  }
}

async function deleteRating(req, res) {
  const identity = parseMediaIdentity(req.params.tmdbId, req.query.mediaType);
  if (identity.error) return res.status(400).json({ message: identity.error });

  try {
    await pool.query(
      `DELETE FROM ratings
       WHERE user_id = $1 AND tmdb_id = $2 AND media_type = $3`,
      [req.user.id, identity.tmdbId, identity.mediaType]
    );
    return res.status(200).json({ deleted: true });
  } catch (error) {
    logFailure('deleteRating', error);
    return res.status(500).json({ message: 'Puan silinemedi.' });
  }
}

async function listComments(req, res) {
  const identity = parseMediaIdentity(req.params.tmdbId, req.query.mediaType);
  if (identity.error) return res.status(400).json({ message: identity.error });

  try {
    const result = await pool.query(
      `SELECT id, text, created_at
       FROM comments
       WHERE user_id = $1 AND tmdb_id = $2 AND media_type = $3
       ORDER BY created_at ASC, id ASC`,
      [req.user.id, identity.tmdbId, identity.mediaType]
    );
    return res.status(200).json({ comments: result.rows });
  } catch (error) {
    logFailure('listComments', error);
    return res.status(500).json({ message: 'Yorumlar okunamadi.' });
  }
}

async function createComment(req, res) {
  const identity = parseMediaIdentity(req.body?.tmdbId, req.body?.mediaType);
  if (identity.error) return res.status(400).json({ message: identity.error });

  const title = getTitle(req.body?.title);
  const text = String(req.body?.text || '').trim();
  if (!title) return res.status(400).json({ message: 'Yapim basligi gecersiz.' });
  if (!text || text.length > 1000) {
    return res.status(400).json({ message: 'Yorum bos olamaz ve 1000 karakteri gecemez.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureMediaExists(client, identity, title);
    const result = await client.query(
      `INSERT INTO comments (user_id, tmdb_id, media_type, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, text, created_at`,
      [req.user.id, identity.tmdbId, identity.mediaType, text]
    );
    await client.query('COMMIT');
    return res.status(201).json({ comment: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logFailure('createComment', error);
    return res.status(500).json({ message: 'Yorum kaydedilemedi.' });
  } finally {
    client.release();
  }
}

async function deleteComment(req, res) {
  const commentId = Number(req.params.commentId);
  if (!Number.isInteger(commentId) || commentId <= 0) {
    return res.status(400).json({ message: 'Gecersiz yorum ID.' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM comments WHERE id = $1 AND user_id = $2 RETURNING id',
      [commentId, req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Yorum bulunamadi.' });
    }
    return res.status(200).json({ deleted: true });
  } catch (error) {
    logFailure('deleteComment', error);
    return res.status(500).json({ message: 'Yorum silinemedi.' });
  }
}

module.exports = {
  getRating,
  listRatings,
  saveRating,
  deleteRating,
  listComments,
  createComment,
  deleteComment,
};
