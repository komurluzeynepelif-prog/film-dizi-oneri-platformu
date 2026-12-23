# Kod inceleme sonrası yapılan düzeltmeler

Bu dosya, projenin genel kontrolünden sonra yapılan değişiklikleri özetler. İnceledikten sonra silebilirsiniz.

## Backend

- **`.env` dosyasının yeri netleştirildi.** `.env.example` kök klasörden `backend/.env.example`'a taşındı. Sunucu artık `.env` dosyasını hangi klasörden başlatılırsa başlatılsın `backend/.env`'den okuyor (yedek olarak kök klasördeki `.env` de okunuyor). Yeni dosya: `backend/src/config/env.js`.
- `.gitignore` ve `.env.example` dosyalarının başındaki görünmez karakter (BOM) temizlendi. Bazı editör ve araçlarda sorun çıkarabiliyordu.
- **JSON hata yanıtları eklendi.** Tanımsız adresler, bozuk JSON gövdeleri ve beklenmeyen hatalar artık Express'in HTML hata sayfası yerine frontend'in okuyabileceği JSON mesajı döndürüyor.
- **`JWT_SECRET` eksikse açık bir hata mesajı veriliyor.** Daha önce giriş/kayıt anlamsız bir 500 hatasıyla düşüyordu.
- **Veritabanı bağlantısı koptuğunda sunucu artık kapanmıyor.** `pool.on('error')` içindeki `process.exit(-1)` kaldırıldı. Supabase boştaki bir bağlantıyı kapattığında tüm backend kapanabiliyordu.
- **Kayıt ve profil güncellemede doğrulama eklendi.** Kullanıcı adı en fazla 50 karakter, e-posta en fazla 120 karakter ve geçerli formatta olmalı. Şifre en fazla 72 bayt olabilir (bcrypt sınırı). Daha önce uzun değerler veritabanı hatasına (500) yol açıyordu. Gövdesiz `PUT /api/auth/me` isteği 500 hatası veriyordu, düzeltildi. Aynı anda gelen çift kayıtlar 409 dönüyor.
- **Film önbelleği artık veritabanını kullanıyor.** `movies_cache` tablosu vardı ama önbellek yalnızca geçici hafızadaydı. Sunucu her yeniden başladığında siliniyordu. Artık veritabanı varsa oraya yazılıyor, yoksa hafızaya düşüyor.
- **Film/dizi ID çakışması düzeltildi (detay ekranı).** TMDB'de aynı ID bir filme ve bir diziye ait olabiliyor. Önbellek türü kontrol etmediği için bir dizi açıldığında aynı ID'li filmin bilgileri gelebiliyordu.
- **Listeye eklenen yapımların detayları tamamlanıyor.** Favori/izleme listesinden gelen önbellek kayıtlarında süre ve yönetmen boş kalıyordu; artık TMDB'den tamamlanıyor.
- **TMDB istekleri için 8 saniyelik zaman aşımı eklendi.** TMDB yanıt vermezse sayfa takılı kalmak yerine yedek katalog gösteriliyor. `popular` uç noktasına da yedek eklendi.
- **Yapım bulunamadığında 500 yerine 404 dönüyor.** TMDB'ye ulaşılamazsa 502 ve anlaşılır bir mesaj dönüyor.
- **Arama parametresi sağlamlaştırıldı.** `?q=a&q=b` gibi isteklerde 500 hatası dönüyordu. Sayfa numarası 500 ile sınırlandı (TMDB sınırı).
- `seed.sql` yanlışlıkla `backend/db/db/` içindeydi; `backend/db/seed.sql`'e taşındı.

## Frontend

- **Kişisel veriler kullanıcıya özel hale getirildi.** Puanlar, notlar ve yorumlar tarayıcıda kullanıcı ayrımı olmadan saklanıyordu. Aynı tarayıcıda başka bir hesapla giriş yapan kişi öncekinin notlarını görüyordu. Artık her hesap kendi verisini görüyor. Yeni dosya: `src/lib/personalStorage.js`.
  - Not: Eski (kullanıcısız) kayıtlar yeni sürümde görünmez.
- **Aylık özetteki puan hatası düzeltildi.** Detay panelinde verilen puanlar `movie:550`, aylık özette ise `movie-550` anahtarıyla aranıyordu. Bu yüzden özet hiçbir puanı bulamıyordu. Artık tek bir anahtar biçimi kullanılıyor.
- **Yorumlarda film/dizi karışması düzeltildi.** Yorumlar yalnızca ID ile saklandığı için aynı ID'li film ve dizi aynı yorumları paylaşıyordu.
- **Backend adresi ayarlanabilir hale geldi.** `http://localhost:5000` dört ayrı dosyaya sabit yazılmıştı. Artık `frontend/.env` içindeki `VITE_API_URL` ile değiştirilebiliyor. Yeni dosya: `src/lib/config.js`.
- Kullanılmayan Vite şablon dosyaları silindi (`react.svg`, `vite.svg`, `hero.png`, `public/icons.svg`). Şablon README'nin yerine proje README'si yazıldı.

## Genel

- Kök klasöre kurulum adımlarını, ortam değişkenlerini ve API uç noktalarını anlatan `README.md` eklendi.
- Kontroller: frontend `npm run build` ve `npm run lint` hatasız. Backend, gerçek bir PostgreSQL veritabanıyla kayıt, giriş, profil, favoriler, izleme geçmişi, arama ve katalog uç noktaları üzerinden test edildi.

## Bilinçli olarak değiştirilmeyenler (ekip kararı gerektirir)

- **`movies_cache` tablosunun birincil anahtarı yalnızca `tmdb_id`.** Aynı ID'li bir film ve dizi aynı anda favorilere eklenirse ikincisi yanlış türde görünebilir. Kalıcı çözüm için tabloya `(tmdb_id, type)` birleşik anahtarı ve `list_items`'a tür sütunu eklemek gerekir. Bu, mevcut Supabase verisini etkileyen bir değişiklik olduğu için yapılmadı.
- **`ratings` ve `comments` tabloları kullanılmıyor.** Puan ve yorumlar tarayıcıda saklanıyor. Ayrıca tablodaki puan aralığı 1–5, arayüzdeki ise 1–10.
- **Tarayıcıdan TMDB anahtarı kullanılıyor.** `VITE_TMDB_API_KEY` tarayıcıya gönderildiği için herkes görebilir. Daha güvenli seçenek, oyuncu ve fragman isteklerini de backend üzerinden yapmak.
- **CORS tüm adreslere açık.** Geliştirme için sorun değil; yayına alırken yalnızca frontend adresine izin verilmeli.
