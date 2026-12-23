const pool = require('../config/db');

// Frontend'deki ruh hâli kimlikleri (frontend/src/lib/moods.js ile aynı olmalı)
const MOOD_IDS = ['mutlu', 'uzgun', 'aglamak', 'gergin', 'kafa', 'keyifli', 'bilimkurgu'];

// Admin panelinde seçilebilen TMDB tür kimlikleri
const GENRE_IDS = new Set([
  28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752,
  37, 10759, 10762, 10763, 10764, 10765, 10766, 10767, 10768,
]);

function fail(res, status, message) {
  return res.status(status).json({ message });
}

function handleError(res, action, err) {
  console.error(`Admin ${action} hatasi:`, err.code || '', err.message);
  return fail(res, 500, 'İşlem sırasında sunucu hatası oluştu.');
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function cleanText(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
}

function parseGenres(value) {
  if (!Array.isArray(value)) return null;
  const ids = [...new Set(value.map(Number))];
  if (!ids.length || ids.length > 10 || !ids.every((id) => GENRE_IDS.has(id))) return null;
  return ids;
}

// ---------- İstatistikler ----------

async function getStats(req, res) {
  try {
    const counts = await pool.query(`
      SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM users WHERE is_banned)::int AS banned_users,
        (SELECT count(*) FROM users WHERE created_at > now() - interval '7 days')::int AS new_users_week,
        (SELECT count(*) FROM list_items WHERE list_type = 'favorite')::int AS favorites,
        (SELECT count(*) FROM list_items WHERE list_type = 'watched')::int AS watched,
        (SELECT count(*) FROM comments)::int AS comments,
        (SELECT count(*) FROM ratings)::int AS ratings,
        (SELECT count(*) FROM movies_cache WHERE is_custom)::int AS custom_media
    `);

    const topList = (listType) =>
      pool.query(
        `SELECT li.tmdb_id, li.media_type, count(*)::int AS total,
                max(m.title) AS title, max(m.poster_path) AS poster_path
         FROM list_items li
         LEFT JOIN movies_cache m ON m.tmdb_id = li.tmdb_id
         WHERE li.list_type = $1
         GROUP BY li.tmdb_id, li.media_type
         ORDER BY total DESC, title ASC
         LIMIT 5`,
        [listType]
      );

    const [topFavorites, topWatched, recentUsers] = await Promise.all([
      topList('favorite'),
      topList('watched'),
      pool.query(
        `SELECT id, username, email, created_at
         FROM users ORDER BY created_at DESC NULLS LAST LIMIT 5`
      ),
    ]);

    return res.json({
      counts: counts.rows[0],
      topFavorites: topFavorites.rows,
      topWatched: topWatched.rows,
      recentUsers: recentUsers.rows,
    });
  } catch (err) {
    return handleError(res, 'istatistik', err);
  }
}

// ---------- Kullanıcılar ----------

async function listUsers(req, res) {
  try {
    const q = cleanText(req.query.q, 120);
    const params = [];
    let where = '';
    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      where = 'WHERE u.username ILIKE $1 OR u.email ILIKE $1';
    }
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.role, u.is_banned, u.created_at,
              (SELECT count(*) FROM list_items li WHERE li.user_id = u.id AND li.list_type = 'favorite')::int AS favorites,
              (SELECT count(*) FROM list_items li WHERE li.user_id = u.id AND li.list_type = 'watched')::int AS watched,
              (SELECT count(*) FROM comments c WHERE c.user_id = u.id)::int AS comments
       FROM users u
       ${where}
       ORDER BY u.created_at DESC NULLS LAST, u.id DESC
       LIMIT 200`,
      params
    );
    return res.json({ users: result.rows });
  } catch (err) {
    return handleError(res, 'kullanici listesi', err);
  }
}

async function updateUser(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz kullanıcı.');
  if (id === req.user.id) return fail(res, 400, 'Kendi hesabınızı buradan değiştiremezsiniz.');

  const { is_banned: isBanned, role } = req.body || {};
  const sets = [];
  const params = [];
  if (isBanned !== undefined) {
    if (typeof isBanned !== 'boolean') return fail(res, 400, 'Engel durumu geçersiz.');
    params.push(isBanned);
    sets.push(`is_banned = $${params.length}`);
  }
  if (role !== undefined) {
    if (role !== 'user' && role !== 'admin') return fail(res, 400, 'Rol geçersiz.');
    params.push(role);
    sets.push(`role = $${params.length}`);
  }
  if (!sets.length) return fail(res, 400, 'Değiştirilecek bir alan yok.');

  try {
    params.push(id);
    const result = await pool.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}
       RETURNING id, username, email, role, is_banned, created_at`,
      params
    );
    if (!result.rowCount) return fail(res, 404, 'Kullanıcı bulunamadı.');
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return handleError(res, 'kullanici guncelleme', err);
  }
}

async function deleteUser(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz kullanıcı.');
  if (id === req.user.id) return fail(res, 400, 'Kendi hesabınızı silemezsiniz.');

  try {
    // Favoriler, geçmiş, puan ve yorumlar ON DELETE CASCADE ile birlikte silinir
    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) return fail(res, 404, 'Kullanıcı bulunamadı.');
    return res.json({ deleted: true });
  } catch (err) {
    return handleError(res, 'kullanici silme', err);
  }
}

// ---------- Yorumlar ----------

async function listComments(req, res) {
  try {
    const q = cleanText(req.query.q, 200);
    const params = [];
    let where = '';
    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      where = 'WHERE c.text ILIKE $1 OR u.username ILIKE $1 OR m.title ILIKE $1';
    }
    const result = await pool.query(
      `SELECT c.id, c.text, c.created_at, c.tmdb_id, c.media_type,
              u.id AS user_id, u.username, m.title
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       LEFT JOIN movies_cache m ON m.tmdb_id = c.tmdb_id
       ${where}
       ORDER BY c.created_at DESC
       LIMIT 300`,
      params
    );
    return res.json({ comments: result.rows });
  } catch (err) {
    return handleError(res, 'yorum listesi', err);
  }
}

async function deleteComment(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz yorum.');
  try {
    const result = await pool.query('DELETE FROM comments WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) return fail(res, 404, 'Yorum bulunamadı.');
    return res.json({ deleted: true });
  } catch (err) {
    return handleError(res, 'yorum silme', err);
  }
}

// ---------- Ruh hâli eşleşmeleri ----------

function parseMoodBody(body) {
  const keyword = cleanText(body?.keyword, 100)?.toLocaleLowerCase('tr-TR');
  const moodId = String(body?.mood_id || '').trim();
  const genreIds = parseGenres(body?.genre_ids);
  if (!keyword) return { error: 'Anahtar kelime zorunludur.' };
  if (!MOOD_IDS.includes(moodId)) return { error: 'Geçerli bir ruh hâli seçin.' };
  if (!genreIds) return { error: 'En az bir (en fazla 10) geçerli tür seçin.' };
  const moodLabel = cleanText(body?.mood_label, 100) || moodId;
  return { keyword, moodId, genreIds, moodLabel };
}

async function listMoods(req, res) {
  try {
    const result = await pool.query(
      'SELECT id, keyword, genre_ids, mood_label, mood_id FROM mood_map ORDER BY id ASC'
    );
    return res.json({ moods: result.rows, moodIds: MOOD_IDS });
  } catch (err) {
    return handleError(res, 'ruh hali listesi', err);
  }
}

async function saveMood(req, res) {
  const parsed = parseMoodBody(req.body);
  if (parsed.error) return fail(res, 400, parsed.error);
  const id = req.params.id ? parseId(req.params.id) : null;
  if (req.params.id && !id) return fail(res, 400, 'Geçersiz kayıt.');

  try {
    const duplicate = await pool.query(
      'SELECT id FROM mood_map WHERE lower(keyword) = $1 AND ($2::int IS NULL OR id <> $2)',
      [parsed.keyword, id]
    );
    if (duplicate.rowCount) return fail(res, 409, 'Bu anahtar kelime zaten var.');

    const values = [parsed.keyword, JSON.stringify(parsed.genreIds), parsed.moodLabel, parsed.moodId];
    const result = id
      ? await pool.query(
          `UPDATE mood_map SET keyword = $1, genre_ids = $2::jsonb, mood_label = $3, mood_id = $4
           WHERE id = $5 RETURNING id, keyword, genre_ids, mood_label, mood_id`,
          [...values, id]
        )
      : await pool.query(
          `INSERT INTO mood_map (keyword, genre_ids, mood_label, mood_id)
           VALUES ($1, $2::jsonb, $3, $4) RETURNING id, keyword, genre_ids, mood_label, mood_id`,
          values
        );
    if (!result.rowCount) return fail(res, 404, 'Kayıt bulunamadı.');
    return res.status(id ? 200 : 201).json({ mood: result.rows[0] });
  } catch (err) {
    return handleError(res, 'ruh hali kaydetme', err);
  }
}

async function deleteMood(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz kayıt.');
  try {
    const result = await pool.query('DELETE FROM mood_map WHERE id = $1 RETURNING id', [id]);
    if (!result.rowCount) return fail(res, 404, 'Kayıt bulunamadı.');
    return res.json({ deleted: true });
  } catch (err) {
    return handleError(res, 'ruh hali silme', err);
  }
}

// ---------- Film / dizi ekleme ----------

const MEDIA_COLUMNS = `tmdb_id, title, type, runtime, director, genres, poster_path, release_year,
  overview, backdrop_path, trailer_url, vote_average, is_custom, created_at`;

function isImageUrl(value) {
  return value === null || /^https?:\/\/\S+$/i.test(value);
}

function parseMediaBody(body) {
  const title = cleanText(body?.title, 255);
  const type = body?.type === 'tv' ? 'tv' : body?.type === 'movie' ? 'movie' : null;
  const overview = cleanText(body?.overview, 2000);
  const posterUrl = cleanText(body?.poster_path, 2048);
  const backdropUrl = cleanText(body?.backdrop_path, 2048);
  const trailerUrl = cleanText(body?.trailer_url, 500);
  const director = cleanText(body?.director, 150);
  const genreIds = parseGenres(body?.genre_ids);

  const toInt = (value, min, max) => {
    if (value === undefined || value === null || value === '') return { value: null };
    const number = Number(value);
    if (!Number.isInteger(number) || number < min || number > max) return { error: true };
    return { value: number };
  };
  const year = toInt(body?.release_year, 1880, 2100);
  const runtime = toInt(body?.runtime, 1, 1000);
  let vote = null;
  if (body?.vote_average !== undefined && body?.vote_average !== null && body?.vote_average !== '') {
    vote = Number(body.vote_average);
    if (!Number.isFinite(vote) || vote < 0 || vote > 10) return { error: 'Puan 0 ile 10 arasında olmalı.' };
    vote = Math.round(vote * 10) / 10;
  }

  if (!title) return { error: 'Başlık zorunludur.' };
  if (!type) return { error: 'Tür (film/dizi) seçin.' };
  if (!genreIds) return { error: 'En az bir (en fazla 10) geçerli tür seçin.' };
  if (year.error) return { error: 'Yıl 1880 ile 2100 arasında olmalı.' };
  if (runtime.error) return { error: 'Süre 1 ile 1000 dakika arasında olmalı.' };
  if (!isImageUrl(posterUrl) || !isImageUrl(backdropUrl)) {
    return { error: 'Görsel adresleri http:// veya https:// ile başlamalı.' };
  }
  if (trailerUrl && !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(trailerUrl)) {
    return { error: 'Fragman adresi bir YouTube bağlantısı olmalı.' };
  }

  return {
    values: [
      title,
      type,
      runtime.value,
      director,
      JSON.stringify(genreIds.map((id) => ({ id }))),
      posterUrl,
      year.value,
      overview,
      backdropUrl,
      trailerUrl,
      vote,
    ],
  };
}

async function listMedia(req, res) {
  try {
    const result = await pool.query(
      `SELECT ${MEDIA_COLUMNS} FROM movies_cache WHERE is_custom
       ORDER BY created_at DESC NULLS LAST, tmdb_id DESC`
    );
    return res.json({ media: result.rows });
  } catch (err) {
    return handleError(res, 'yapim listesi', err);
  }
}

async function createMedia(req, res) {
  const parsed = parseMediaBody(req.body);
  if (parsed.error) return fail(res, 400, parsed.error);
  try {
    const result = await pool.query(
      `INSERT INTO movies_cache
         (tmdb_id, title, type, runtime, director, genres, poster_path, release_year,
          overview, backdrop_path, trailer_url, vote_average, is_custom, created_at, updated_at)
       VALUES (nextval('custom_media_id_seq'), $1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11,
               true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING ${MEDIA_COLUMNS}`,
      parsed.values
    );
    return res.status(201).json({ media: result.rows[0] });
  } catch (err) {
    return handleError(res, 'yapim ekleme', err);
  }
}

async function updateMedia(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz yapım.');
  const parsed = parseMediaBody(req.body);
  if (parsed.error) return fail(res, 400, parsed.error);
  try {
    const result = await pool.query(
      `UPDATE movies_cache SET
         title = $1, type = $2, runtime = $3, director = $4, genres = $5::jsonb, poster_path = $6,
         release_year = $7, overview = $8, backdrop_path = $9, trailer_url = $10, vote_average = $11,
         updated_at = CURRENT_TIMESTAMP
       WHERE tmdb_id = $12 AND is_custom
       RETURNING ${MEDIA_COLUMNS}`,
      [...parsed.values, id]
    );
    if (!result.rowCount) return fail(res, 404, 'Yapım bulunamadı.');
    return res.json({ media: result.rows[0] });
  } catch (err) {
    return handleError(res, 'yapim guncelleme', err);
  }
}

async function deleteMedia(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Geçersiz yapım.');
  try {
    // İlgili favori, geçmiş, puan ve yorumlar ON DELETE CASCADE ile silinir
    const result = await pool.query(
      'DELETE FROM movies_cache WHERE tmdb_id = $1 AND is_custom RETURNING tmdb_id',
      [id]
    );
    if (!result.rowCount) return fail(res, 404, 'Yapım bulunamadı.');
    return res.json({ deleted: true });
  } catch (err) {
    return handleError(res, 'yapim silme', err);
  }
}

module.exports = {
  getStats,
  listUsers,
  updateUser,
  deleteUser,
  listComments,
  deleteComment,
  listMoods,
  saveMood,
  deleteMood,
  listMedia,
  createMedia,
  updateMedia,
  deleteMedia,
};
