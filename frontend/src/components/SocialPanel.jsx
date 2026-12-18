import { useCallback, useEffect, useState } from 'react';
import {
  fetchCommonMovies,
  fetchFriends,
  fetchIncomingFriendRequests,
  fetchUserBadge,
  respondFriendRequest,
  sendFriendRequest,
} from '../api/userLists';
import { getTitle, itemKey } from '../lib/media';

export default function SocialPanel({ token, user, onRequireAuth }) {
  const [badgeInfo, setBadgeInfo] = useState(null);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [targetUsername, setTargetUsername] = useState('');
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [commonMovies, setCommonMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [commonLoading, setCommonLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadSocialData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [badgeRes, friendsRes, requestsRes] = await Promise.all([
        fetchUserBadge(token).catch(() => null),
        fetchFriends(token).catch(() => ({ friends: [] })),
        fetchIncomingFriendRequests(token).catch(() => ({ requests: [] })),
      ]);
      setBadgeInfo(badgeRes);
      setFriends(Array.isArray(friendsRes?.friends) ? friendsRes.friends : []);
      setIncoming(Array.isArray(requestsRes?.requests) ? requestsRes.requests : []);
    } catch (err) {
      setError(err?.message || 'Sosyal veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    void loadSocialData();
  }, [loadSocialData, token, user]);

  async function handleSendRequest(event) {
    event.preventDefault();
    if (!user || !token) {
      onRequireAuth?.();
      return;
    }
    const clean = targetUsername.trim();
    if (!clean) return;

    setFeedback('');
    setError('');
    try {
      await sendFriendRequest({ username: clean }, token);
      setTargetUsername('');
      setFeedback(`@${clean} kullanıcısına arkadaşlık isteği gönderildi.`);
    } catch (err) {
      setError(err?.message || 'İstek gönderilemedi.');
    }
  }

  async function handleRespond(requestId, action) {
    if (!token) return;
    setFeedback('');
    setError('');
    try {
      await respondFriendRequest(requestId, action, token);
      setFeedback(action === 'accept' ? 'Arkadaşlık isteği kabul edildi.' : 'İstek reddedildi.');
      await loadSocialData();
    } catch (err) {
      setError(err?.message || 'İstek yanıtlanamadı.');
    }
  }

  async function handleSelectFriend(friendId) {
    if (!token) return;
    setSelectedFriendId(friendId);
    setCommonLoading(true);
    setCommonMovies([]);
    try {
      const res = await fetchCommonMovies(friendId, token);
      const list = Array.isArray(res?.common_movies)
        ? res.common_movies
        : Array.isArray(res?.movies)
          ? res.movies
          : [];
      setCommonMovies(list);
    } catch (err) {
      setError(err?.message || 'Ortak filmler alınamadı.');
    } finally {
      setCommonLoading(false);
    }
  }

  if (!user) {
    return (
      <div className="auth-prompt">
        <h2>Sosyal alan ve rozetlerin hesabında görünür.</h2>
        <p>Arkadaş eklemek, ortak filmleri keşfetmek ve rozetini görmek için giriş yap.</p>
        <button type="button" className="btn btn-gold" onClick={() => onRequireAuth?.()}>
          Giriş yap veya hesap oluştur
        </button>
      </div>
    );
  }

  return (
    <section className="wrap flow history-page" aria-label="Sosyal ve Rozetler">
      <div className="section-head">
        <div>
          <p className="kicker">Topluluk ve profil</p>
          <h1>Sosyal &amp; Rozetler</h1>
        </div>
        {badgeInfo?.badge && <span className="badge badge-score">{badgeInfo.badge}</span>}
      </div>

      {badgeInfo?.stats && (
        <div className="meta-row">
          <span>İzlenen: {badgeInfo.stats.watched_count ?? 0}</span>
          <span>Favori: {badgeInfo.stats.favorite_count ?? 0}</span>
          <span>İzlenecek: {badgeInfo.stats.watchlist_count ?? 0}</span>
          <span>Yorum: {badgeInfo.stats.comment_count ?? 0}</span>
        </div>
      )}

      {feedback && (
        <p role="status" className="catalog-notice">
          {feedback}
        </p>
      )}
      {error && (
        <p role="alert" className="history-error">
          {error}
        </p>
      )}

      <form onSubmit={handleSendRequest} className="search">
        <label className="sr-only" htmlFor="friend-username-input">
          Kullanıcı adı ile arkadaş ekle
        </label>
        <input
          id="friend-username-input"
          type="text"
          placeholder="Arkadaş kullanıcı adı gir"
          value={targetUsername}
          onChange={(e) => setTargetUsername(e.target.value)}
        />
        <button type="submit" className="btn btn-gold">
          İstek Gönder
        </button>
      </form>

      {incoming.length > 0 && (
        <div className="section">
          <h3>Gelen Arkadaşlık İstekleri ({incoming.length})</h3>
          <ul className="comment-list">
            {incoming.map((reqItem) => (
              <li key={reqItem.id} className="comment-item">
                <strong>@{reqItem.username || reqItem.sender_id}</strong>
                <div className="meta-row">
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => handleRespond(reqItem.id, 'accept')}
                  >
                    Kabul Et
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleRespond(reqItem.id, 'reject')}
                  >
                    Reddet
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="section">
        <h3>Arkadaşlarım ({friends.length})</h3>
        {loading ? (
          <p className="muted">Arkadaşlar yükleniyor...</p>
        ) : friends.length === 0 ? (
          <p className="muted">Henüz ekli arkadaşın yok.</p>
        ) : (
          <div className="meta-row">
            {friends.map((friend) => (
              <button
                key={friend.id}
                type="button"
                className="btn btn-ghost"
                aria-pressed={selectedFriendId === friend.id}
                onClick={() => handleSelectFriend(friend.id)}
              >
                @{friend.username} — Ortak Filmler
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedFriendId && (
        <div className="section">
          <h3>Ortak İzlenen Filmler</h3>
          {commonLoading ? (
            <p className="muted">Ortak filmler getiriliyor...</p>
          ) : commonMovies.length === 0 ? (
            <p className="muted">Bu arkadaşla ortak izlenen film bulunamadı.</p>
          ) : (
            <ul className="comment-list">
              {commonMovies.map((movie, idx) => (
                <li key={itemKey(movie, idx)} className="comment-item">
                  <strong>{getTitle(movie)}</strong>
                  {movie.release_year && <span> ({movie.release_year})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}