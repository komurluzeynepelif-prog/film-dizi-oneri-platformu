CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(120) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS movies_cache (
  tmdb_id INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('movie', 'tv')),
  runtime INTEGER,
  director VARCHAR(150),
  genres JSONB,
  poster_path TEXT,
  release_year INTEGER,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (tmdb_id, type)
);

CREATE TABLE IF NOT EXISTS ratings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL,
  media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('movie', 'tv')),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 10),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, tmdb_id, media_type),
  FOREIGN KEY (tmdb_id, media_type)
    REFERENCES movies_cache(tmdb_id, type) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL,
  media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('movie', 'tv')),
  text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tmdb_id, media_type)
    REFERENCES movies_cache(tmdb_id, type) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS list_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tmdb_id INTEGER NOT NULL,
  list_type VARCHAR(20) NOT NULL CHECK (list_type IN ('watched', 'favorite', 'watchlist')),
  watched_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  media_type VARCHAR(20) NOT NULL DEFAULT 'movie'
    CHECK (media_type IN ('movie', 'tv')),
  UNIQUE (user_id, tmdb_id, list_type, media_type),
  FOREIGN KEY (tmdb_id, media_type)
    REFERENCES movies_cache(tmdb_id, type) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS comments_user_media_idx
  ON comments (user_id, tmdb_id, media_type, created_at DESC);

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