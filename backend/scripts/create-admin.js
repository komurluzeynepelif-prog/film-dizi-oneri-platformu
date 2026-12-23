// Admin hesabı oluşturur veya var olan bir hesabı admin yapar.
// Kullanım (backend klasöründe):
//   node scripts/create-admin.js <kullanici_adi> <e-posta> <sifre>
// Hesap zaten varsa (e-posta ile), şifresi güncellenir ve admin yapılır.
require('../src/config/env');
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

async function main() {
  const [username, email, password] = process.argv.slice(2);
  if (!username || !email || !password) {
    console.error('Kullanim: node scripts/create-admin.js <kullanici_adi> <e-posta> <sifre>');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Admin sifresi en az 8 karakter olmali.');
    process.exit(1);
  }
  if (!pool.databaseConfigured) {
    console.error('DATABASE_URL tanimli degil (backend/.env).');
    process.exit(1);
  }

  await pool.ensureAdminSchema();
  const cleanEmail = email.trim().toLowerCase();
  const hash = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `INSERT INTO users (username, email, password_hash, role, is_banned)
     VALUES ($1, $2, $3, 'admin', false)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       role = 'admin',
       is_banned = false
     RETURNING id, username, email, role`,
    [username.trim(), cleanEmail, hash]
  );
  const user = result.rows[0];
  console.log(`Admin hazir: #${user.id} ${user.username} <${user.email}>`);
}

main()
  .catch((err) => {
    console.error('Admin olusturulamadi:', err.code || '', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
