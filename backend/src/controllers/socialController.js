const pool = require('../config/db');

// POST /api/social/requests -> { targetUserId veya username }
exports.sendRequest = async (req, res) => {
  try {
    const requesterId = req.user.id;
    let targetId = Number(req.body.targetUserId ?? req.body.friendId ?? req.body.friend_id);

    if ((!targetId || !Number.isInteger(targetId)) && req.body.username) {
      const userRes = await pool.query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER($1)',
        [String(req.body.username).trim()]
      );
      targetId = userRes.rows[0]?.id;
    }

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir kullanıcı seçilmelidir.' });
    }
    if (targetId === requesterId) {
      return res.status(400).json({ message: 'Kendinize arkadaşlık isteği gönderemezsiniz.' });
    }

    const exists = await pool.query('SELECT id FROM users WHERE id = $1', [targetId]);
    if (exists.rows.length === 0) {
      return res.status(404).json({ message: 'Kullanıcı bulunamadı.' });
    }

    const existingRel = await pool.query(
      `SELECT id, user_id, friend_id, status
       FROM friendships
       WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [requesterId, targetId]
    );

    if (existingRel.rows.length > 0) {
      const rel = existingRel.rows[0];
      if (rel.status === 'accepted') {
        return res.status(409).json({ message: 'Zaten arkadaşsınız.' });
      }
      if (rel.status === 'pending') {
        return res.status(409).json({ message: 'Bekleyen bir arkadaşlık isteği zaten mevcut.' });
      }
      const updated = await pool.query(
        `UPDATE friendships
         SET user_id = $1, friend_id = $2, status = 'pending', created_at = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING *`,
        [requesterId, targetId, rel.id]
      );
      return res.status(200).json({ request: updated.rows[0] });
    }

    const created = await pool.query(
      `INSERT INTO friendships (user_id, friend_id, status)
       VALUES ($1, $2, 'pending')
       RETURNING *`,
      [requesterId, targetId]
    );

    return res.status(201).json({ request: created.rows[0] });
  } catch (err) {
    console.error('sendRequest error:', err);
    return res.status(500).json({ message: 'Arkadaşlık isteği gönderilemedi.' });
  }
};

// GET /api/social/requests/incoming
exports.getIncomingRequests = async (req, res) => {
  try {
    const myId = req.user.id;
    const result = await pool.query(
      `SELECT f.id, f.user_id AS sender_id, f.status, f.created_at, u.username, u.email
       FROM friendships f
       JOIN users u ON u.id = f.user_id
       WHERE f.friend_id = $1 AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [myId]
    );
    return res.status(200).json({ requests: result.rows });
  } catch (err) {
    console.error('getIncomingRequests error:', err);
    return res.status(500).json({ message: 'Gelen istekler alınamadı.' });
  }
};

// PATCH /api/social/requests/:requestId -> { action: 'accept' | 'reject' }
exports.respondRequest = async (req, res) => {
  try {
    const myId = req.user.id;
    const requestId = Number(req.params.requestId);
    const action = req.body.action;

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir istek ID gönderilmelidir.' });
    }
    if (action !== 'accept' && action !== 'reject') {
      return res.status(400).json({ message: 'action alanı accept veya reject olmalıdır.' });
    }

    const newStatus = action === 'accept' ? 'accepted' : 'rejected';
    const updated = await pool.query(
      `UPDATE friendships
       SET status = $1
       WHERE id = $2 AND friend_id = $3 AND status = 'pending'
       RETURNING *`,
      [newStatus, requestId, myId]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ message: 'Bekleyen istek bulunamadı.' });
    }

    return res.status(200).json({ request: updated.rows[0] });
  } catch (err) {
    console.error('respondRequest error:', err);
    return res.status(500).json({ message: 'İstek güncellenemedi.' });
  }
};

// GET /api/social/friends
exports.getFriends = async (req, res) => {
  try {
    const myId = req.user.id;
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, f.created_at AS friends_since
       FROM friendships f
       JOIN users u
         ON u.id = CASE WHEN f.user_id = $1 THEN f.friend_id ELSE f.user_id END
       WHERE (f.user_id = $1 OR f.friend_id = $1)
         AND f.status = 'accepted'
       ORDER BY u.username ASC`,
      [myId]
    );
    return res.status(200).json({ friends: result.rows });
  } catch (err) {
    console.error('getFriends error:', err);
    return res.status(500).json({ message: 'Arkadaş listesi alınamadı.' });
  }
};

// GET /api/social/common-movies/:friendId
exports.getCommonMovies = async (req, res) => {
  try {
    const myId = req.user.id;
    const friendId = Number(req.params.friendId);

    if (!Number.isInteger(friendId) || friendId <= 0) {
      return res.status(400).json({ message: 'Geçerli bir arkadaş ID gönderilmelidir.' });
    }

    const result = await pool.query(
      `SELECT DISTINCT m.tmdb_id, m.title, m.type, m.poster_path, m.release_year
       FROM list_items li1
       JOIN list_items li2 ON li1.tmdb_id = li2.tmdb_id
       JOIN movies_cache m ON m.tmdb_id = li1.tmdb_id
       WHERE li1.user_id = $1
         AND li2.user_id = $2
         AND li1.list_type = 'watched'
         AND li2.list_type = 'watched'
       ORDER BY m.title ASC`,
      [myId, friendId]
    );

    return res.status(200).json({ common_movies: result.rows });
  } catch (err) {
    console.error('getCommonMovies error:', err);
    return res.status(500).json({ message: 'Ortak filmler getirilemedi.' });
  }
};

// GET /api/social/badge
exports.getUserBadge = async (req, res) => {
  try {
    const myId = req.user.id;
    const counts = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE list_type = 'watched')::int AS watched_count,
         COUNT(*) FILTER (WHERE list_type = 'favorite')::int AS favorite_count,
         COUNT(*) FILTER (WHERE list_type = 'watchlist')::int AS watchlist_count
       FROM list_items
       WHERE user_id = $1`,
      [myId]
    );

    const commentCountRes = await pool.query(
      'SELECT COUNT(*)::int AS comment_count FROM comments WHERE user_id = $1',
      [myId]
    );

    const watchedCount = counts.rows[0]?.watched_count ?? 0;
    const commentCount = commentCountRes.rows[0]?.comment_count ?? 0;

    let badge = 'Yeni İzleyici';
    if (watchedCount >= 25 || commentCount >= 15) {
      badge = 'Usta Sinefil';
    } else if (watchedCount >= 10 || commentCount >= 5) {
      badge = 'Aktif Sinefil';
    } else if (watchedCount >= 3) {
      badge = 'Keşif Yolcusu';
    }

    return res.status(200).json({
      badge,
      stats: {
        watched_count: watchedCount,
        favorite_count: counts.rows[0]?.favorite_count ?? 0,
        watchlist_count: counts.rows[0]?.watchlist_count ?? 0,
        comment_count: commentCount,
      },
    });
  } catch (err) {
    console.error('getUserBadge error:', err);
    return res.status(500).json({ message: 'Rozet bilgisi hesaplanamadı.' });
  }
};