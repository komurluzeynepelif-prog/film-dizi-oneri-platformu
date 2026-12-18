const pool = require('../config/db');

const LIST_CONFIG = {
  watched: { dateKey: 'watchedAt', savedAt: 'COALESCE(li.watched_at, li.created_at)' },
  favorite: { dateKey: 'favoritedAt', savedAt: 'li.created_at' },
  watchlist: { dateKey: 'watchlistedAt', savedAt: 'li.created_at' },
};

function parseItem(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Gecersiz yapim bilgisi.' };
  }

  const id = Number(value.id);
  const mediaType = value.media_type;
  const title = String(value.title || value.name || '').trim();
  const genres = value.genre_ids === undefined ? [] : value.genre_ids;
  const posterPath = value.poster_path ?? null;

  if (!Number.isInteger(id) || id <= 0) return { error: 'Gecersiz TMDB ID.' };
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return { error: 'Gecersiz yapim turu.' };
  }
  if (!title || title.length > 255) return { error: 'Yapim basligi gecersiz.' };
  if (
    !Array.isArray(genres) ||
    genres.length > 100 ||
    !genres.every((genre) => Number.isInteger(genre) && genre > 0)
  ) {
    return { error: 'Yapim tur bilgileri gecersiz.' };
  }
  if (
    posterPath !== null &&
    (typeof posterPath !== 'string' || posterPath.length > 2048)
  ) {
    return { error: 'Afiş yolu gecersiz.' };
  }

  const rawDate = value.release_date || value.first_air_date || '';
  const yearMatch = typeof rawDate === 'string' ? rawDate.match(/^(\d{4})/) : null;
  const releaseYear = yearMatch ? Number(yearMatch[1]) : null;

  return {
    item: {
      id,
      mediaType,
      title,
      genres,
      posterPath,
      releaseYear:
        releaseYear && releaseYear >= 1800 && releaseYear <= 2200 ? releaseYear : null,
    },
  };
}

function toListEntry(row, dateKey) {
  const mediaType = row.type === 'tv' || row.type === 'dizi' ? 'tv' : 'movie';
  const genres = Array.isArray(row.genres) ? row.genres : [];
  const genreIds = genres
    .map((genre) => (typeof genre === 'number' ? genre : Number(genre?.id)))
    .filter((id) => Number.isInteger(id) && id > 0);
  const year = row.release_year ? String(row.release_year) : '';
  const item = {
    id: row.tmdb_id,
    media_type: mediaType,
    genre_ids: genreIds,
    poster_path: row.poster_path,
  };

  if (mediaType === 'tv') {
    item.name = row.title;
    if (year) item.first_air_date = `${year}-01-01`;
  } else {
    item.title = row.title;
    if (year) item.release_date = `${year}-01-01`;
  }

  return {
    item,
    [dateKey]: new Date(row.saved_at).toISOString(),
  };
}

function createUserListController(listType) {
  const config = LIST_CONFIG[listType];
  if (!config) throw new Error('Bilinmeyen kullanıcı listesi türü.');

  async function getItems(req, res) {
    try {
      const result = await pool.query(
        `SELECT m.tmdb_id, m.title, m.type, m.genres, m.poster_path, m.release_year,
                ${config.savedAt} AS saved_at
         FROM list_items li
         JOIN movies_cache m ON m.tmdb_id = li.tmdb_id
         WHERE li.user_id = $1 AND li.list_type = $2
         ORDER BY saved_at DESC`,
        [req.user.id, listType]
      );
      return res.status(200).json({
        items: result.rows.map((row) => toListEntry(row, config.dateKey)),
      });
    } catch (error) {
      console.error(`${listType} listesi yukleme hatasi:`, error);
      return res.status(500).json({ message: 'Kullanıcı listesi yüklenemedi.' });
    }
  }

  async function addItem(req, res) {
    const parsed = parseItem(req.body?.item);
    if (parsed.error) return res.status(400).json({ message: parsed.error });

    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO movies_cache (tmdb_id, title, type, genres, poster_path, release_year)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)
         ON CONFLICT (tmdb_id) DO NOTHING`,
        [
          parsed.item.id,
          parsed.item.title,
          parsed.item.mediaType,
          JSON.stringify(parsed.item.genres),
          parsed.item.posterPath,
          parsed.item.releaseYear,
        ]
      );
      await client.query(
        `INSERT INTO list_items (user_id, tmdb_id, list_type, watched_at)
         VALUES ($1, $2, $3, CASE WHEN $3 = 'watched' THEN CURRENT_TIMESTAMP ELSE NULL END)
         ON CONFLICT (user_id, tmdb_id, list_type)
         DO UPDATE SET
           watched_at = CASE WHEN $3 = 'watched' THEN CURRENT_TIMESTAMP ELSE list_items.watched_at END,
           created_at = CASE WHEN $3 = 'favorite' THEN CURRENT_TIMESTAMP ELSE list_items.created_at END`,
        [req.user.id, parsed.item.id, listType]
      );
      await client.query('COMMIT');
      return res.status(200).json({ saved: true });
    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Kullanıcı listesi transaction geri alma hatası:', rollbackError);
        }
      }
      console.error(`${listType} listesi kaydetme hatasi:`, error);
      return res.status(500).json({ message: 'Kullanıcı listesi kaydedilemedi.' });
    } finally {
      if (client) client.release();
    }
  }

  async function removeItem(req, res) {
    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Gecersiz TMDB ID.' });
    }

    try {
      await pool.query(
        `DELETE FROM list_items WHERE user_id = $1 AND tmdb_id = $2 AND list_type = $3`,
        [req.user.id, tmdbId, listType]
      );
      return res.status(200).json({ removed: true });
    } catch (error) {
      console.error(`${listType} listesi silme hatasi:`, error);
      return res.status(500).json({ message: 'Kullanıcı listesi kaydı silinemedi.' });
    }
  }

  return { getItems, addItem, removeItem };
}

module.exports = createUserListController;
