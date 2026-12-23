-- Örnek veriler. Tekrar çalıştırılabilir: zaten var olan kayıtlar atlanır.
-- (ON CONFLICT yerine NOT EXISTS kullanılır; böylece eski kurulumlarda
-- benzersiz kısıtlama olmasa da hata vermez.)

INSERT INTO mood_map (keyword, genre_ids, mood_label)
SELECT v.keyword, v.genre_ids::jsonb, v.mood_label
FROM (VALUES
  ('aglamak', '[18]', 'Duygusal / Dram'),
  ('ağlamak', '[18]', 'Duygusal / Dram'),
  ('gulmek', '[35]', 'Eglenceli / Komedi'),
  ('gülmek', '[35]', 'Eglenceli / Komedi'),
  ('heyecan', '[28, 53]', 'Aksiyon & Gerilim')
) AS v(keyword, genre_ids, mood_label)
WHERE NOT EXISTS (SELECT 1 FROM mood_map m WHERE m.keyword = v.keyword);

INSERT INTO movies_cache (tmdb_id, title, type, runtime, director, genres, poster_path, release_year)
SELECT v.tmdb_id, v.title, v.type, v.runtime, v.director, v.genres::jsonb, v.poster_path, v.release_year
FROM (VALUES
  (550, 'Fight Club', 'movie', 139, 'David Fincher', '[{"id":18,"name":"Drama"}]', '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg', 1999),
  (278, 'The Shawshank Redemption', 'movie', 142, 'Frank Darabont', '[{"id":18,"name":"Drama"}]', '/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg', 1994)
) AS v(tmdb_id, title, type, runtime, director, genres, poster_path, release_year)
WHERE NOT EXISTS (SELECT 1 FROM movies_cache m WHERE m.tmdb_id = v.tmdb_id);
