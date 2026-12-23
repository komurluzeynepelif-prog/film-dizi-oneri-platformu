// Kişisel puan, not ve yorumlar tarayıcıda saklanır. Anahtara kullanıcı kimliği
// eklenir; böylece aynı tarayıcıyı kullanan farklı hesaplar birbirinin verisini görmez.
export const NOTE_STORAGE_PREFIX = 'moodflix_personal_note_v2_';
export const RATING_STORAGE_PREFIX = 'moodflix_personal_rating_v2_';
export const REVIEW_STORAGE_PREFIX = 'moodflix_reviews_v2_';

export function getPersonalStorageKey(prefix, userId, mediaKey) {
  if (userId === null || userId === undefined || String(userId).trim() === '') {
    throw new Error('Kişisel veriler için oturum açmış bir kullanıcı gerekli.');
  }
  if (mediaKey === null || mediaKey === undefined || String(mediaKey).trim() === '') {
    throw new Error('Kişisel veriler için geçerli bir içerik kimliği gerekli.');
  }
  return `${prefix}u${encodeURIComponent(String(userId))}_${mediaKey}`;
}
