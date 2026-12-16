function getStorageKey(mediaId) {
  if (mediaId === null || mediaId === undefined || String(mediaId).trim() === '') {
    throw new Error('Yorumlar için geçerli bir içerik kimliği gerekli.');
  }
  return `moodflix_reviews_${mediaId}`;
}

export function readReviews(mediaId) {
  const storedReviews = window.localStorage.getItem(getStorageKey(mediaId));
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

export function writeReviews(mediaId, reviews) {
  window.localStorage.setItem(getStorageKey(mediaId), JSON.stringify(reviews));
}

export function deleteReview(mediaId, reviewId) {
  const reviews = readReviews(mediaId);
  const updatedReviews = reviews.filter((review) => review.id !== reviewId);
  writeReviews(mediaId, updatedReviews);
  return updatedReviews;
}
