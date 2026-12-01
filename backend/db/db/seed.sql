INSERT INTO mood_map (keyword, genre_ids, mood_label)
VALUES
  ('aglamak', '[18]', 'Duygusal / Dram'),
  ('ağlamak', '[18]', 'Duygusal / Dram'),
  ('gulmek', '[35]', 'Eglenceli / Komedi'),
  ('gülmek', '[35]', 'Eglenceli / Komedi'),
  ('heyecan', '[28, 53]', 'Aksiyon & Gerilim')
ON CONFLICT (keyword) DO NOTHING;

INSERT INTO movies_cache (tmdb_id, title, type, runtime, director, genres, poster_path, release_year)
VALUES
  (550, 'Fight Club', 'movie', 139, 'David Fincher', '[{"id":18,"name":"Drama"}]', '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg', 1999),
  (278, 'The Shawshank Redemption', 'movie', 142, 'Frank Darabont', '[{"id":18,"name":"Drama"}]', '/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg', 1994)
ON CONFLICT (tmdb_id) DO NOTHING;