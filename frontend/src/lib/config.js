// Backend adresi frontend/.env dosyasındaki VITE_API_URL ile değiştirilebilir.
// Tanımlı değilse geliştirmede yerel adres, canlıda (build) aynı sunucudaki /api kullanılır.
const DEFAULT_API_URL = import.meta.env?.PROD ? '/api' : 'http://localhost:5000/api';

export const API_BASE_URL = (import.meta.env?.VITE_API_URL?.trim() || DEFAULT_API_URL).replace(
  /\/+$/,
  ''
);
