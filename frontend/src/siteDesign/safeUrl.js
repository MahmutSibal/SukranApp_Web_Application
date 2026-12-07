/** Tasarımdaki bağlantı ve görsellerin güvenli olduğu sunucuda doğrulanır; ön yüz de tekrar süzer. */
export function isSafeLink(link) {
  if (typeof link !== 'string' || link.length === 0) return false;
  if (link.startsWith('//')) return false;
  if (link.startsWith('/') || link.startsWith('#')) return true;
  return /^(https:\/\/|mailto:|tel:)/i.test(link);
}

export function isSafeImage(src) {
  if (typeof src !== 'string' || src.length === 0) return false;
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  return /^https:\/\//i.test(src) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(src);
}
