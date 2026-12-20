const pool = require('../config/db');

const LIST_CONFIG = {
  watched: {
    dateKey: 'watchedAt',
    savedAt: 'COALESCE(li.watched_at, li.created_at)',
  },
  favorite: {
    dateKey: 'favoritedAt',
    savedAt: 'li.created_at',
  },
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

  if (!Number.isInteger(id) || id <= 0) {
    return { error: 'Gecersiz TMDB ID.' };
  }
  if (mediaType !== 'movie' && mediaType !== 'tv') {
    return { error: 'Gecersiz yapim turu.' };
  }
  if (!title || title.length > 255) {
    return { error: 'Yapim basligi gecersiz.' };
  }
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
    return { error: 'Afis yolu gecersiz.' };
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
  const mediaType =
    row.media_type === 'tv' || row.type === 'tv' || row.type === 'dizi' ? 'tv' : 'movie';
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

async function upsertMovieCache(client, item) {
  await client.query('SAVEPOINT upsert_movie_cache');
  try {
    await client.query(
      `INSERT INTO movies_cache (tmdb_id, title, type, genres, poster_path, release_year)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)
       ON CONFLICT (tmdb_id, type) DO UPDATE SET
         title = EXCLUDED.title,
         type = EXCLUDED.type,
         genres = EXCLUDED.genres,
         poster_path = EXCLUDED.poster_path,
         release_year = EXCLUDED.release_year`,
      [
        item.id,
        item.title,
        item.mediaType,
        JSON.stringify(item.genres),
        item.posterPath,
        item.releaseYear,
      ]
    );
  } catch (error) {
    if (error.code !== '42P10') throw error;
    await client.query('ROLLBACK TO SAVEPOINT upsert_movie_cache');
    await client.query(
      `INSERT INTO movies_cache (tmdb_id, title, type, genres, poster_path, release_year)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)
       ON CONFLICT (tmdb_id) DO UPDATE SET
         title = EXCLUDED.title,
         type = EXCLUDED.type,
         genres = EXCLUDED.genres,
         poster_path = EXCLUDED.poster_path,
         release_year = EXCLUDED.release_year`,
      [
        item.id,
        item.title,
        item.mediaType,
        JSON.stringify(item.genres),
        item.posterPath,
        item.releaseYear,
      ]
    );
  }
  await client.query('RELEASE SAVEPOINT upsert_movie_cache');
}

async function hasCompositeMovieIdentity() {
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1
       FROM pg_constraint
       WHERE conrelid = 'public.movies_cache'::regclass
         AND contype = 'p'
         AND replace(pg_get_constraintdef(oid), ' ', '') = 'PRIMARYKEY(tmdb_id,type)'
     ) AS enabled`
  );
  return result.rows[0].enabled;
}

function createUserListController(listType) {
  const config = LIST_CONFIG[listType];
  if (!config) {
    throw new Error('Bilinmeyen kullanici listesi turu.');
  }

  async function getItems(req, res) {
    if (!req.user?.id) {
      return res.status(401).json({ message: 'Yetkisiz erisim.' });
    }

    try {
      const compositeIdentity = await hasCompositeMovieIdentity();
      const cacheJoin = compositeIdentity
        ? 'm.tmdb_id = li.tmdb_id AND m.type = li.media_type'
        : 'm.tmdb_id = li.tmdb_id';
      const result = await pool.query(
        `SELECT m.tmdb_id, m.title, m.type, m.genres, m.poster_path, m.release_year,
                li.media_type,
                ${config.savedAt} AS saved_at
         FROM list_items li
         JOIN movies_cache m ON ${cacheJoin}
         WHERE li.user_id = $1 AND li.list_type = $2::text
         ORDER BY saved_at DESC`,
        [req.user.id, listType]
      );

      return res.status(200).json({
        items: result.rows.map((row) => toListEntry(row, config.dateKey)),
      });
    } catch (error) {
      console.error(`[${listType}] getItems hatasi:`, error.code || '', error.message);
      return res.status(500).json({ message: 'Kullanici listesi yuklenemedi.' });
    }
  }

  async function addItem(req, res) {
    if (!req.user?.id) {
      return res.status(401).json({ message: 'Yetkisiz erisim.' });
    }

    const parsed = parseItem(req.body?.item);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');

      await upsertMovieCache(client, parsed.item);

      const watchedAtValue = listType === 'watched' ? new Date().toISOString() : null;
      const existing = await client.query(
        `SELECT id
         FROM list_items
         WHERE user_id = $1
           AND tmdb_id = $2
           AND list_type = $3::text
           AND media_type = $4::text
         LIMIT 1`,
        [req.user.id, parsed.item.id, listType, parsed.item.mediaType]
      );

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE list_items
           SET watched_at = COALESCE($1::timestamptz, watched_at),
               created_at = CASE
                 WHEN list_type = 'favorite' THEN CURRENT_TIMESTAMP
                 ELSE created_at
               END
           WHERE id = $2`,
          [watchedAtValue, existing.rows[0].id]
        );
      } else {
        await client.query('SAVEPOINT insert_list_item');
        try {
          await client.query(
            `INSERT INTO list_items (user_id, tmdb_id, list_type, watched_at, media_type)
             VALUES ($1, $2, $3::text, $4::timestamptz, $5::text)`,
            [req.user.id, parsed.item.id, listType, watchedAtValue, parsed.item.mediaType]
          );
        } catch (insertError) {
          if (insertError.code !== '23505') throw insertError;
          await client.query('ROLLBACK TO SAVEPOINT insert_list_item');
          await client.query(
            `UPDATE list_items
             SET watched_at = COALESCE($1::timestamptz, watched_at),
                 created_at = CASE
                   WHEN list_type = 'favorite' THEN CURRENT_TIMESTAMP
                   ELSE created_at
                 END
             WHERE user_id = $2
               AND tmdb_id = $3
               AND list_type = $4::text
               AND media_type = $5::text`,
            [watchedAtValue, req.user.id, parsed.item.id, listType, parsed.item.mediaType]
          );
        }
        await client.query('RELEASE SAVEPOINT insert_list_item');
      }

      await client.query('COMMIT');
      return res.status(200).json({ saved: true });
    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error(`[${listType}] ROLLBACK hatasi:`, rollbackError.message);
        }
      }
      console.error(`[${listType}] addItem hatasi:`, error.code || '', error.message);
      return res.status(500).json({ message: 'Kullanici listesi kaydedilemedi.' });
    } finally {
      if (client) client.release();
    }
  }

  async function removeItem(req, res) {
    if (!req.user?.id) {
      return res.status(401).json({ message: 'Yetkisiz erisim.' });
    }

    const tmdbId = Number(req.params.tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
      return res.status(400).json({ message: 'Gecersiz TMDB ID.' });
    }

    try {
      await pool.query(
        `DELETE FROM list_items
         WHERE user_id = $1 AND tmdb_id = $2 AND list_type = $3::text
           AND media_type = $4::text`,
        [req.user.id, tmdbId, listType, req.query.mediaType === 'tv' ? 'tv' : 'movie']
      );
      return res.status(200).json({ removed: true });
    } catch (error) {
      console.error(`[${listType}] removeItem hatasi:`, error.code || '', error.message);
      return res.status(500).json({ message: 'Kullanici listesi kaydi silinemedi.' });
    }
  }

  return { getItems, addItem, removeItem };
}

module.exports = createUserListController;