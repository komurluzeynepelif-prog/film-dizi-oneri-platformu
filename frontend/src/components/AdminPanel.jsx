import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/admin';
import { GENRE_NAMES } from '../lib/mediaMetadata';
import { MOODS } from '../lib/moods';
import { imageUrl } from '../lib/media';

const TABS = [
  { id: 'stats', label: 'Genel Bakış' },
  { id: 'users', label: 'Kullanıcılar' },
  { id: 'comments', label: 'Yorumlar' },
  { id: 'media', label: 'Film / Dizi' },
  { id: 'moods', label: 'Ruh Hâli' },
];

const GENRE_OPTIONS = Object.entries(GENRE_NAMES)
  .map(([id, label]) => ({ id: Number(id), label }))
  .sort((a, b) => a.label.localeCompare(b.label, 'tr'));

const MOOD_OPTIONS = MOODS.filter((mood) => mood.id !== 'tumu');

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function genreIdsOf(value) {
  if (!Array.isArray(value)) return [];
  return value.map((genre) => Number(genre?.id ?? genre)).filter(Number.isInteger);
}

function useAdminData(loader, deps) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      setState({ loading: false, error: '', data: await loader() });
    } catch (err) {
      setState({ loading: false, error: err.message || 'Veriler alınamadı.', data: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return [state, reload];
}

function Notice({ error, loading }) {
  if (loading) return <p className="admin-muted">Yükleniyor…</p>;
  if (error) return <p className="admin-error" role="alert">{error}</p>;
  return null;
}

function GenrePicker({ value, onChange }) {
  return (
    <div className="admin-genres" role="group" aria-label="Türler">
      {GENRE_OPTIONS.map((genre) => {
        const checked = value.includes(genre.id);
        return (
          <label key={genre.id} className="admin-chip" data-checked={checked}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() =>
                onChange(checked ? value.filter((id) => id !== genre.id) : [...value, genre.id])
              }
            />
            {genre.label}
          </label>
        );
      })}
    </div>
  );
}

// ---------- Genel bakış ----------

function StatsTab({ token }) {
  const [{ loading, error, data }, reload] = useAdminData(() => adminApi.stats(token), [token]);
  const counts = data?.counts || {};
  const cards = [
    ['Kullanıcı', counts.users],
    ['Son 7 günde katılan', counts.new_users_week],
    ['Engelli kullanıcı', counts.banned_users],
    ['Favori', counts.favorites],
    ['İzlenen', counts.watched],
    ['Yorum', counts.comments],
    ['Puan', counts.ratings],
    ['Eklenen yapım', counts.custom_media],
  ];

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <button type="button" className="btn btn-ghost" onClick={reload} disabled={loading}>
          Yenile
        </button>
      </div>
      <Notice loading={loading && !data} error={error} />
      {data && (
        <>
          <div className="admin-stats">
            {cards.map(([label, value]) => (
              <div className="admin-stat" key={label}>
                <strong>{value ?? 0}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="admin-columns">
            {[
              ['En çok favorilenen', data.topFavorites],
              ['En çok izlenen', data.topWatched],
            ].map(([heading, rows]) => (
              <section className="admin-card" key={heading}>
                <h3>{heading}</h3>
                {rows.length ? (
                  <ol className="admin-rank">
                    {rows.map((row) => (
                      <li key={`${row.media_type}-${row.tmdb_id}`}>
                        <span>{row.title || `#${row.tmdb_id}`}</span>
                        <b>{row.total}</b>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="admin-muted">Henüz veri yok.</p>
                )}
              </section>
            ))}
            <section className="admin-card">
              <h3>Son katılanlar</h3>
              <ul className="admin-rank">
                {data.recentUsers.map((user) => (
                  <li key={user.id}>
                    <span>{user.username}</span>
                    <small>{formatDate(user.created_at)}</small>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Kullanıcılar ----------

function UsersTab({ token, currentUserId }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [{ loading, error, data }, reload] = useAdminData(
    () => adminApi.users(token, search),
    [token, search]
  );
  const [actionError, setActionError] = useState('');

  async function run(action) {
    setActionError('');
    try {
      await action();
      await reload();
    } catch (err) {
      setActionError(err.message || 'İşlem yapılamadı.');
    }
  }

  return (
    <div className="admin-stack">
      <form
        className="admin-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(query.trim());
        }}
      >
        <input
          className="admin-input"
          type="search"
          placeholder="Kullanıcı adı veya e-posta ara"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className="btn btn-gold">Ara</button>
      </form>
      <Notice loading={loading && !data} error={error || actionError} />
      {data && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kullanıcı</th>
                <th>Katılım</th>
                <th>Favori / İzlenen / Yorum</th>
                <th>Durum</th>
                <th aria-label="İşlemler" />
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => {
                const self = user.id === currentUserId;
                return (
                  <tr key={user.id} data-banned={user.is_banned}>
                    <td>
                      <strong>{user.username}</strong>
                      <small>{user.email}</small>
                    </td>
                    <td>{formatDate(user.created_at)}</td>
                    <td>
                      {user.favorites} / {user.watched} / {user.comments}
                    </td>
                    <td>
                      {user.role === 'admin' && <span className="admin-badge">Admin</span>}
                      {user.is_banned && <span className="admin-badge admin-badge--red">Engelli</span>}
                      {user.role !== 'admin' && !user.is_banned && (
                        <span className="admin-muted">Aktif</span>
                      )}
                    </td>
                    <td className="admin-actions">
                      {self ? (
                        <span className="admin-muted">Sen</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() =>
                              run(() =>
                                adminApi.updateUser(token, user.id, { is_banned: !user.is_banned })
                              )
                            }
                          >
                            {user.is_banned ? 'Engeli kaldır' : 'Engelle'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => {
                              const makeAdmin = user.role !== 'admin';
                              if (
                                window.confirm(
                                  makeAdmin
                                    ? `${user.username} admin yapılsın mı? Tüm yönetim yetkilerine sahip olur.`
                                    : `${user.username} kullanıcısının admin yetkisi alınsın mı?`
                                )
                              ) {
                                run(() =>
                                  adminApi.updateUser(token, user.id, {
                                    role: makeAdmin ? 'admin' : 'user',
                                  })
                                );
                              }
                            }}
                          >
                            {user.role === 'admin' ? 'Yetkiyi al' : 'Admin yap'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost admin-danger"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `${user.username} kalıcı olarak silinsin mi? Favorileri, izleme geçmişi, puanları ve yorumları da silinir.`
                                )
                              ) {
                                run(() => adminApi.deleteUser(token, user.id));
                              }
                            }}
                          >
                            Sil
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.users.length && <p className="admin-muted">Kullanıcı bulunamadı.</p>}
        </div>
      )}
    </div>
  );
}

// ---------- Yorumlar ----------

function CommentsTab({ token }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [{ loading, error, data }, reload] = useAdminData(
    () => adminApi.comments(token, search),
    [token, search]
  );
  const [actionError, setActionError] = useState('');

  async function remove(comment) {
    if (!window.confirm('Bu yorum silinsin mi?')) return;
    setActionError('');
    try {
      await adminApi.deleteComment(token, comment.id);
      await reload();
    } catch (err) {
      setActionError(err.message || 'Yorum silinemedi.');
    }
  }

  return (
    <div className="admin-stack">
      <form
        className="admin-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(query.trim());
        }}
      >
        <input
          className="admin-input"
          type="search"
          placeholder="Yorum, kullanıcı veya yapım ara"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" className="btn btn-gold">Ara</button>
      </form>
      <Notice loading={loading && !data} error={error || actionError} />
      {data && (
        <ul className="admin-list">
          {data.comments.map((comment) => (
            <li key={comment.id} className="admin-card">
              <div className="admin-row">
                <div>
                  <strong>{comment.username || 'Silinmiş kullanıcı'}</strong>
                  <small>
                    {comment.title || `#${comment.tmdb_id}`} ·{' '}
                    {comment.media_type === 'tv' ? 'Dizi' : 'Film'} · {formatDate(comment.created_at)}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost admin-danger"
                  onClick={() => remove(comment)}
                >
                  Sil
                </button>
              </div>
              <p>{comment.text}</p>
            </li>
          ))}
          {!data.comments.length && <p className="admin-muted">Yorum bulunamadı.</p>}
        </ul>
      )}
    </div>
  );
}

// ---------- Film / Dizi ----------

const EMPTY_MEDIA = {
  title: '',
  type: 'movie',
  release_year: '',
  runtime: '',
  director: '',
  vote_average: '',
  overview: '',
  poster_path: '',
  backdrop_path: '',
  trailer_url: '',
  genre_ids: [],
};

function MediaTab({ token }) {
  const [{ loading, error, data }, reload] = useAdminData(() => adminApi.media(token), [token]);
  const [form, setForm] = useState(EMPTY_MEDIA);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  function edit(media) {
    setEditingId(media.tmdb_id);
    setForm({
      title: media.title || '',
      type: media.type === 'tv' ? 'tv' : 'movie',
      release_year: media.release_year ?? '',
      runtime: media.runtime ?? '',
      director: media.director || '',
      vote_average: media.vote_average ?? '',
      overview: media.overview || '',
      poster_path: media.poster_path || '',
      backdrop_path: media.backdrop_path || '',
      trailer_url: media.trailer_url || '',
      genre_ids: genreIdsOf(media.genres),
    });
    setFormError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY_MEDIA);
    setFormError('');
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    setMessage('');
    try {
      await adminApi.saveMedia(token, editingId, form);
      setMessage(editingId ? 'Yapım güncellendi.' : 'Yapım eklendi. Ana sayfada en başta görünecek.');
      reset();
      await reload();
    } catch (err) {
      setFormError(err.message || 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(media) {
    if (!window.confirm(`"${media.title}" silinsin mi? İlgili favori, yorum ve puanlar da silinir.`)) {
      return;
    }
    try {
      await adminApi.deleteMedia(token, media.tmdb_id);
      if (editingId === media.tmdb_id) reset();
      await reload();
    } catch (err) {
      setFormError(err.message || 'Silinemedi.');
    }
  }

  return (
    <div className="admin-stack">
      <form className="admin-card admin-form" onSubmit={submit}>
        <h3>{editingId ? 'Yapımı düzenle' : 'Yeni film / dizi ekle'}</h3>
        <div className="admin-grid">
          <label>
            Başlık *
            <input className="admin-input" value={form.title} onChange={set('title')} required maxLength={255} />
          </label>
          <label>
            Tür *
            <select className="admin-input" value={form.type} onChange={set('type')}>
              <option value="movie">Film</option>
              <option value="tv">Dizi</option>
            </select>
          </label>
          <label>
            Yıl
            <input className="admin-input" type="number" min="1880" max="2100" value={form.release_year} onChange={set('release_year')} />
          </label>
          <label>
            Süre (dk)
            <input className="admin-input" type="number" min="1" max="1000" value={form.runtime} onChange={set('runtime')} />
          </label>
          <label>
            Yönetmen
            <input className="admin-input" value={form.director} onChange={set('director')} maxLength={150} />
          </label>
          <label>
            Puan (0–10)
            <input className="admin-input" type="number" min="0" max="10" step="0.1" value={form.vote_average} onChange={set('vote_average')} />
          </label>
          <label className="admin-span">
            Afiş görseli adresi
            <input className="admin-input" type="url" placeholder="https://…" value={form.poster_path} onChange={set('poster_path')} />
          </label>
          <label className="admin-span">
            Arka plan görseli adresi
            <input className="admin-input" type="url" placeholder="https://…" value={form.backdrop_path} onChange={set('backdrop_path')} />
          </label>
          <label className="admin-span">
            YouTube fragman bağlantısı
            <input className="admin-input" type="url" placeholder="https://www.youtube.com/watch?v=…" value={form.trailer_url} onChange={set('trailer_url')} />
          </label>
          <label className="admin-span">
            Konu
            <textarea className="admin-input" rows={4} maxLength={2000} value={form.overview} onChange={set('overview')} />
          </label>
        </div>
        <fieldset className="admin-fieldset">
          <legend>Türler * (ruh hâli önerileri bunlara göre yapılır)</legend>
          <GenrePicker
            value={form.genre_ids}
            onChange={(genreIds) => setForm((current) => ({ ...current, genre_ids: genreIds }))}
          />
        </fieldset>
        {formError && <p className="admin-error" role="alert">{formError}</p>}
        {message && <p className="admin-success" role="status">{message}</p>}
        <div className="admin-toolbar">
          <button type="submit" className="btn btn-gold" disabled={busy}>
            {editingId ? 'Kaydet' : 'Ekle'}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Vazgeç
            </button>
          )}
        </div>
      </form>

      <Notice loading={loading && !data} error={error} />
      {data && (
        <ul className="admin-media">
          {data.media.map((media) => (
            <li key={media.tmdb_id} className="admin-card admin-media-item">
              {media.poster_path ? (
                <img src={imageUrl(media.poster_path)} alt="" loading="lazy" />
              ) : (
                <div className="admin-media-placeholder" aria-hidden="true">🎬</div>
              )}
              <div>
                <strong>{media.title}</strong>
                <small>
                  {media.type === 'tv' ? 'Dizi' : 'Film'}
                  {media.release_year ? ` · ${media.release_year}` : ''}
                </small>
                <small>
                  {genreIdsOf(media.genres)
                    .map((id) => GENRE_NAMES[id])
                    .filter(Boolean)
                    .join(', ')}
                </small>
                <div className="admin-toolbar">
                  <button type="button" className="btn btn-ghost" onClick={() => edit(media)}>
                    Düzenle
                  </button>
                  <button type="button" className="btn btn-ghost admin-danger" onClick={() => remove(media)}>
                    Sil
                  </button>
                </div>
              </div>
            </li>
          ))}
          {!data.media.length && (
            <p className="admin-muted">Henüz eklenmiş yapım yok. Yukarıdaki formdan ekleyebilirsin.</p>
          )}
        </ul>
      )}
    </div>
  );
}

// ---------- Ruh hâli eşleşmeleri ----------

const EMPTY_MOOD = { keyword: '', mood_id: MOOD_OPTIONS[0]?.id || '', genre_ids: [] };

function MoodsTab({ token }) {
  const [{ loading, error, data }, reload] = useAdminData(() => adminApi.moods(token), [token]);
  const [form, setForm] = useState(EMPTY_MOOD);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const moodLabel = (id) => MOOD_OPTIONS.find((mood) => mood.id === id)?.label;

  function reset() {
    setEditingId(null);
    setForm(EMPTY_MOOD);
    setFormError('');
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi.saveMood(token, editingId, {
        ...form,
        mood_label: moodLabel(form.mood_id) || form.mood_id,
      });
      reset();
      await reload();
    } catch (err) {
      setFormError(err.message || 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row) {
    if (!window.confirm(`"${row.keyword}" eşleşmesi silinsin mi?`)) return;
    try {
      await adminApi.deleteMood(token, row.id);
      if (editingId === row.id) reset();
      await reload();
    } catch (err) {
      setFormError(err.message || 'Silinemedi.');
    }
  }

  return (
    <div className="admin-stack">
      <form className="admin-card admin-form" onSubmit={submit}>
        <h3>{editingId ? 'Eşleşmeyi düzenle' : 'Yeni ruh hâli eşleşmesi'}</h3>
        <p className="admin-muted">
          Seçtiğin ruh hâlinde öneriler hazırlanırken buradaki türler ve anahtar kelime (konu
          metninde geçiyorsa) ek puan kazandırır.
        </p>
        <div className="admin-grid">
          <label>
            Anahtar kelime *
            <input
              className="admin-input"
              value={form.keyword}
              maxLength={100}
              required
              onChange={(event) => setForm((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
          <label>
            Ruh hâli *
            <select
              className="admin-input"
              value={form.mood_id}
              onChange={(event) => setForm((current) => ({ ...current, mood_id: event.target.value }))}
            >
              {MOOD_OPTIONS.map((mood) => (
                <option key={mood.id} value={mood.id}>
                  {mood.emoji} {mood.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="admin-fieldset">
          <legend>Türler *</legend>
          <GenrePicker
            value={form.genre_ids}
            onChange={(genreIds) => setForm((current) => ({ ...current, genre_ids: genreIds }))}
          />
        </fieldset>
        {formError && <p className="admin-error" role="alert">{formError}</p>}
        <div className="admin-toolbar">
          <button type="submit" className="btn btn-gold" disabled={busy}>
            {editingId ? 'Kaydet' : 'Ekle'}
          </button>
          {editingId && (
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Vazgeç
            </button>
          )}
        </div>
      </form>

      <Notice loading={loading && !data} error={error} />
      {data && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Anahtar kelime</th>
                <th>Ruh hâli</th>
                <th>Türler</th>
                <th aria-label="İşlemler" />
              </tr>
            </thead>
            <tbody>
              {data.moods.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.keyword}</strong></td>
                  <td>{moodLabel(row.mood_id) || row.mood_label}</td>
                  <td>
                    {genreIdsOf(row.genre_ids)
                      .map((id) => GENRE_NAMES[id] || id)
                      .join(', ')}
                  </td>
                  <td className="admin-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setEditingId(row.id);
                        setForm({
                          keyword: row.keyword,
                          mood_id: row.mood_id || MOOD_OPTIONS[0]?.id || '',
                          genre_ids: genreIdsOf(row.genre_ids),
                        });
                        setFormError('');
                      }}
                    >
                      Düzenle
                    </button>
                    <button type="button" className="btn btn-ghost admin-danger" onClick={() => remove(row)}>
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.moods.length && <p className="admin-muted">Henüz eşleşme yok.</p>}
        </div>
      )}
    </div>
  );
}

// ---------- Panel ----------

export default function AdminPanel({ user, token, authLoading, onRequireAuth }) {
  const [tab, setTab] = useState('stats');

  if (authLoading) {
    return (
      <div className="wrap flow admin-page">
        <p className="admin-muted">Oturum kontrol ediliyor…</p>
      </div>
    );
  }

  if (!user || !token || user.role !== 'admin') {
    return (
      <div className="wrap flow admin-page">
        <div className="auth-prompt">
          <h2>Bu sayfa yalnızca yöneticiler içindir.</h2>
          <p>Admin hesabıyla giriş yaptığında yönetim paneli burada açılır.</p>
          {!user && (
            <button type="button" className="btn btn-red" onClick={onRequireAuth}>
              Giriş yap
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="wrap flow admin-page">
      <div className="section-head">
        <div>
          <p className="kicker">Yönetim</p>
          <h1>Admin Paneli</h1>
        </div>
        <span className="count">{user.username}</span>
      </div>
      <div className="admin-tabs" role="tablist" aria-label="Admin bölümleri">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="admin-tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'stats' && <StatsTab token={token} />}
        {tab === 'users' && <UsersTab token={token} currentUserId={user.id} />}
        {tab === 'comments' && <CommentsTab token={token} />}
        {tab === 'media' && <MediaTab token={token} />}
        {tab === 'moods' && <MoodsTab token={token} />}
      </div>
    </div>
  );
}
