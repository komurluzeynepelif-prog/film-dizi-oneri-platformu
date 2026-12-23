const path = require('path');
const dotenv = require('dotenv');

// .env dosyası backend klasöründe (backend/.env) aranır. Eski kurulumlarla uyum
// için proje kök klasöründeki .env de yedek olarak okunur. Böylece sunucu hangi
// klasörden başlatılırsa başlatılsın aynı ayarlar yüklenir.
dotenv.config({
  path: [
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../../../.env'),
  ],
  quiet: true,
});

const jwtSecret = process.env.JWT_SECRET?.trim() || '';

if (!jwtSecret) {
  console.error(
    'JWT_SECRET tanımlı değil. Giriş ve kayıt işlemleri için backend/.env dosyasına JWT_SECRET ekleyin.'
  );
}

module.exports = {
  jwtSecret,
};
