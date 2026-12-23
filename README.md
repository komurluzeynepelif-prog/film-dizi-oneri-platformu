# MOODFLIX — Film ve Dizi Öneri Platformu

Ruh hâline göre film ve dizi önerileri sunan, favori ve izleme geçmişini hesapta saklayan bir web uygulaması.

- **Frontend:** React 19 + Vite (`frontend/`)
- **Backend:** Node.js + Express 5 + PostgreSQL/Supabase (`backend/`)
- **Veri kaynağı:** TMDB API (ulaşılamazsa küçük bir örnek katalog gösterilir)

## Gereksinimler

- Node.js 20 veya üzeri
- PostgreSQL veritabanı (Supabase veya yerel kurulum)
- TMDB API anahtarı: https://www.themoviedb.org/settings/api

## Kurulum

### 1. Veritabanı

Supabase'de **SQL Editor**'ü açın (veya yerel PostgreSQL'de `psql` kullanın) ve sırasıyla çalıştırın:

1. `backend/db/schema.sql` — tabloları oluşturur
2. `backend/db/seed.sql` — örnek verileri ekler (isteğe bağlı)

### 2. Backend

```bash
cd backend
cp .env.example .env      # Windows: copy .env.example .env
# .env dosyasını açıp DATABASE_URL, JWT_SECRET ve TMDB_API_KEY değerlerini doldurun
npm install
npm run dev               # http://localhost:5000
```

Çalıştığını kontrol etmek için: http://localhost:5000/api/health

### 3. Frontend

```bash
cd frontend
cp .env.example .env      # Windows: copy .env.example .env
# İsterseniz VITE_TMDB_API_KEY değerini doldurun (oyuncu kadrosu ve fragmanlar için)
npm install
npm run dev               # http://localhost:5173
```

## Ortam değişkenleri

| Dosya | Değişken | Açıklama |
| --- | --- | --- |
| `backend/.env` | `PORT` | Backend portu (varsayılan 5000) |
| `backend/.env` | `DATABASE_URL` | PostgreSQL/Supabase bağlantı adresi |
| `backend/.env` | `DATABASE_SSL` | İsteğe bağlı; `true`/`false` ile SSL'i zorlar |
| `backend/.env` | `JWT_SECRET` | Oturum tokenlarını imzalamak için gizli anahtar |
| `backend/.env` | `TMDB_API_KEY` | TMDB API anahtarı |
| `frontend/.env` | `VITE_API_URL` | Backend adresi (varsayılan `http://localhost:5000/api`) |
| `frontend/.env` | `VITE_TMDB_API_KEY` | Tarayıcıdan TMDB detayları için API anahtarı |

`.env` dosyaları `.gitignore`'dadır; gerçek şifreleri ve anahtarları GitHub'a yüklemeyin.

## API uç noktaları

| Yöntem | Adres | Açıklama |
| --- | --- | --- |
| GET | `/api/health` | Sunucu ve veritabanı durumu |
| POST | `/api/auth/register` | Kayıt (`username`, `email`, `password`) |
| POST | `/api/auth/login` | Giriş (`email`, `password`) |
| GET / PUT | `/api/auth/me` | Oturumdaki kullanıcı / kullanıcı adını güncelleme |
| GET | `/api/discovery/catalog?page=1` | Film + dizi kataloğu |
| GET | `/api/discovery/trending` | Haftalık trendler |
| GET | `/api/discovery/popular` | Popüler filmler |
| GET | `/api/discovery/search?q=...` | Film/dizi arama |
| GET | `/api/discovery/movies/:tmdbId?type=movie\|tv` | Yapım detayı (önbellekli) |
| GET / POST / DELETE | `/api/favorites` | Favoriler (giriş gerekir) |
| GET / POST / DELETE | `/api/watch-history` | İzleme geçmişi (giriş gerekir) |

## Admin paneli

Admin hesabıyla giriş yapınca menüde **Admin Paneli** görünür. Panelde:

- **Genel Bakış:** kullanıcı, favori, izleme, yorum sayıları; en çok favorilenen/izlenen yapımlar
- **Kullanıcılar:** arama, engelleme/engeli kaldırma, admin yapma, silme
- **Yorumlar:** tüm yorumları görme, arama ve silme
- **Film / Dizi:** TMDB'de olmayan yapımları ekleme, düzenleme, silme (ana sayfada en başta görünür)
- **Ruh Hâli:** anahtar kelime → tür eşleşmeleri (ruh hâline göre önerileri etkiler)

Admin hesabı oluşturmak veya şifresini sıfırlamak için (backend klasöründe):

```bash
node scripts/create-admin.js <kullanici_adi> <e-posta> <sifre>
```

E-posta zaten kayıtlıysa o hesap admin yapılır ve şifresi güncellenir.

## Notlar

- Yorumlar veritabanında saklanır ve herkese açıktır. Kişisel puanlar ve notlar tarayıcıda (localStorage) kullanıcıya özel saklanır.
