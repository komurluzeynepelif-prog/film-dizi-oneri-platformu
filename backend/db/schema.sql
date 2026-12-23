CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(120) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS movies_cache (
  tmdb_id INTEGER PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('movie', 'tv', 'film', 'dizi')),
  runtime INTEGER,
  director VARCHAR(150),
  genres JSONB,
  poster_path TEXT,
  release_year INTEGER,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ratings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL REFERENCES movies_cache(tmdb_id) ON DELETE CASCADE,
  media_type VARCHAR(20) NOT NULL DEFAULT 'movie'
    CHECK (media_type IN ('movie', 'tv')),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, tmdb_id, media_type)
);

CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL REFERENCES movies_cache(tmdb_id) ON DELETE CASCADE,
  media_type VARCHAR(20) NOT NULL DEFAULT 'movie'
    CHECK (media_type IN ('movie', 'tv')),
  text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS list_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL REFERENCES movies_cache(tmdb_id) ON DELETE CASCADE,
  list_type VARCHAR(20) NOT NULL CHECK (list_type IN ('watched', 'favorite', 'watchlist')),
  watched_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  media_type VARCHAR(20) NOT NULL DEFAULT 'movie'
    CHECK (media_type IN ('movie', 'tv')),
  UNIQUE (user_id, tmdb_id, list_type, media_type)
);

CREATE TABLE IF NOT EXISTS friendships (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, friend_id),
  CHECK (user_id <> friend_id)
);

CREATE TABLE IF NOT EXISTS mood_map (
  id SERIAL PRIMARY KEY,
  keyword VARCHAR(100) UNIQUE NOT NULL,
  genre_ids JSONB NOT NULL,
  mood_label VARCHAR(100) NOT NULL
);

-- Admin paneli (sunucu açılışta da otomatik ekler; burada yeni kurulumlar için)
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS overview TEXT;
ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS backdrop_path TEXT;
ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS trailer_url TEXT;
ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS vote_average NUMERIC(3,1);
ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE movies_cache ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Admin'in eklediği yapımlar TMDB kimlikleriyle çakışmasın diye 2 milyardan başlar
CREATE SEQUENCE IF NOT EXISTS custom_media_id_seq START WITH 2000000001;

ALTER TABLE mood_map ADD COLUMN IF NOT EXISTS mood_id VARCHAR(30);
