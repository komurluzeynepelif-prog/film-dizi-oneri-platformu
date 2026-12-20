BEGIN;

ALTER TABLE movies_cache
  DROP CONSTRAINT IF EXISTS movies_cache_type_check;

UPDATE movies_cache
SET type = CASE lower(type)
  WHEN 'film' THEN 'movie'
  WHEN 'dizi' THEN 'tv'
  ELSE lower(type)
END;

ALTER TABLE list_items
  ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

UPDATE list_items li
SET media_type = CASE
  WHEN lower(coalesce(m.type, '')) IN ('tv', 'dizi') THEN 'tv'
  ELSE 'movie'
END
FROM movies_cache m
WHERE li.tmdb_id = m.tmdb_id
  AND (li.media_type IS NULL OR lower(li.media_type) NOT IN ('movie', 'tv'));

UPDATE list_items
SET media_type = CASE lower(media_type)
  WHEN 'film' THEN 'movie'
  WHEN 'dizi' THEN 'tv'
  ELSE coalesce(media_type, 'movie')
END;

ALTER TABLE ratings
  ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

UPDATE ratings r
SET media_type = m.type
FROM movies_cache m
WHERE r.tmdb_id = m.tmdb_id;

UPDATE ratings
SET media_type = 'movie'
WHERE media_type IS NULL;

ALTER TABLE comments
  ADD COLUMN IF NOT EXISTS media_type VARCHAR(20);

UPDATE comments c
SET media_type = m.type
FROM movies_cache m
WHERE c.tmdb_id = m.tmdb_id;

UPDATE comments
SET media_type = 'movie'
WHERE media_type IS NULL;

ALTER TABLE list_items
  ALTER COLUMN media_type SET NOT NULL;
ALTER TABLE ratings
  ALTER COLUMN media_type SET NOT NULL;
ALTER TABLE ratings
  ALTER COLUMN media_type DROP DEFAULT;
ALTER TABLE comments
  ALTER COLUMN media_type SET NOT NULL;
ALTER TABLE comments
  ALTER COLUMN media_type DROP DEFAULT;

ALTER TABLE list_items
  DROP CONSTRAINT IF EXISTS list_items_tmdb_id_fkey;
ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_tmdb_id_fkey;
ALTER TABLE comments
  DROP CONSTRAINT IF EXISTS comments_tmdb_id_fkey;

ALTER TABLE list_items
  DROP CONSTRAINT IF EXISTS list_items_user_id_tmdb_id_list_type_key;
ALTER TABLE list_items
  DROP CONSTRAINT IF EXISTS list_items_user_media_list_key;
ALTER TABLE list_items
  DROP CONSTRAINT IF EXISTS list_items_user_id_tmdb_id_list_type_media_type_key;

ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_user_id_tmdb_id_key;
ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_user_media_unique;
ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_user_id_tmdb_id_media_type_key;

ALTER TABLE list_items
  DROP CONSTRAINT IF EXISTS list_items_media_type_check;
ALTER TABLE list_items
  ADD CONSTRAINT list_items_media_type_check
  CHECK (media_type IN ('movie', 'tv'));

ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_media_type_check;
ALTER TABLE ratings
  ADD CONSTRAINT ratings_media_type_check
  CHECK (media_type IN ('movie', 'tv'));

ALTER TABLE comments
  DROP CONSTRAINT IF EXISTS comments_media_type_check;
ALTER TABLE comments
  ADD CONSTRAINT comments_media_type_check
  CHECK (media_type IN ('movie', 'tv'));

ALTER TABLE ratings
  DROP CONSTRAINT IF EXISTS ratings_stars_check;
UPDATE ratings SET stars = stars * 2 WHERE stars BETWEEN 1 AND 5;
ALTER TABLE ratings
  ADD CONSTRAINT ratings_stars_check CHECK (stars BETWEEN 1 AND 10);

ALTER TABLE movies_cache
  DROP CONSTRAINT IF EXISTS movies_cache_pkey;

INSERT INTO movies_cache (
  tmdb_id, title, type, runtime, director, genres, poster_path, release_year, updated_at
)
SELECT DISTINCT ON (m.tmdb_id, li.media_type)
  m.tmdb_id, m.title, li.media_type, m.runtime, m.director, m.genres,
  m.poster_path, m.release_year, m.updated_at
FROM movies_cache m
JOIN list_items li ON li.tmdb_id = m.tmdb_id
WHERE m.type <> li.media_type
ORDER BY m.tmdb_id, li.media_type, li.id;

ALTER TABLE movies_cache
  ADD CONSTRAINT movies_cache_type_check CHECK (type IN ('movie', 'tv'));
ALTER TABLE movies_cache
  ADD CONSTRAINT movies_cache_pkey PRIMARY KEY (tmdb_id, type);

ALTER TABLE list_items
  ADD CONSTRAINT list_items_user_id_tmdb_id_list_type_media_type_key
  UNIQUE (user_id, tmdb_id, list_type, media_type);
ALTER TABLE ratings
  ADD CONSTRAINT ratings_user_id_tmdb_id_media_type_key
  UNIQUE (user_id, tmdb_id, media_type);

ALTER TABLE list_items
  ADD CONSTRAINT list_items_tmdb_media_type_fkey
  FOREIGN KEY (tmdb_id, media_type)
  REFERENCES movies_cache (tmdb_id, type) ON DELETE CASCADE;
ALTER TABLE ratings
  ADD CONSTRAINT ratings_tmdb_media_type_fkey
  FOREIGN KEY (tmdb_id, media_type)
  REFERENCES movies_cache (tmdb_id, type) ON DELETE CASCADE;
ALTER TABLE comments
  ADD CONSTRAINT comments_tmdb_media_type_fkey
  FOREIGN KEY (tmdb_id, media_type)
  REFERENCES movies_cache (tmdb_id, type) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS comments_user_media_idx
  ON comments (user_id, tmdb_id, media_type, created_at DESC);

COMMIT;
