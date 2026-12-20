# Supabase veritabanı güncellemesi

Mevcut Supabase projesini yeni film/dizi kimliği, puan ve yorum yapısına taşımak için:

1. Supabase Dashboard > **SQL Editor** > **New query** sayfasını açın.
2. Önce veritabanınızın yedeğini alın.
3. `backend/db/migrations/20261220_media_identity_and_interactions.sql` dosyasının tamamını SQL Editor'e yapıştırıp bir kez çalıştırın.
4. Sorgu hatasız tamamlandıktan sonra backend ve frontend uygulamalarını yeniden başlatın.
5. Uygulamada bir film ve bir dizi için ayrı ayrı puan, yorum, favori ve izleme kaydı ekleyip kontrol edin.

Bu migration mevcut `movies_cache`, `list_items`, `ratings` ve `comments` verilerini koruyarak TMDB kimliğini `(tmdb_id, type)` olarak değiştirir. `ratings` ve `comments` kayıtlarına medya türü ekler; eski 1-5 arası puanları 1-10 aralığına dönüştürür.

Migration dosyasını mevcut veritabanında tekrar çalıştırmayın. Temiz bir veritabanı kurulumunda bunun yerine `backend/db/schema.sql` dosyasını kullanın. Tarayıcıdaki eski localStorage puan ve yorumları Supabase'e otomatik taşınmaz; migration yalnızca zaten veritabanında bulunan kayıtları taşır.
