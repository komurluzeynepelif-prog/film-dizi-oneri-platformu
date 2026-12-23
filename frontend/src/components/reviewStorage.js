import { getPersonalStorageKey, REVIEW_STORAGE_PREFIX } from '../lib/personalStorage';

function getStorageKey(userId, mediaKey) {
  return getPersonalStorageKey(REVIEW_STORAGE_PREFIX, userId, mediaKey);
}

export function readReviews(userId, mediaKey) {
  const storedReviews = window.localStorage.getItem(getStorageKey(userId, mediaKey));
  if (!storedReviews) return [];

  const reviews = JSON.parse(storedReviews);
  if (
    !Array.isArray(reviews) ||
    reviews.some(
      (review) =>
        !review ||
        typeof review.id !== 'string' ||
        typeof review.text !== 'string' ||
        typeof review.createdAt !== 'string',
    )
  ) {
    throw new Error('Kaydedilmiş yorumlar okunamadı; yorum verilerinin biçimi geçersiz.');
  }
  return reviews;
}

export function writeReviews(userId, mediaKey, reviews) {
  window.localStorage.setItem(getStorageKey(userId, mediaKey), JSON.stringify(reviews));
}

export function deleteReview(userId, mediaKey, reviewId) {
  const reviews = readReviews(userId, mediaKey);
  const updatedReviews = reviews.filter((review) => review.id !== reviewId);
  writeReviews(userId, mediaKey, updatedReviews);
  return updatedReviews;
}
