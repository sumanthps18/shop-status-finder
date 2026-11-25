export function relativeTime(date, language = 'en', now = Date.now()) {
  if (date === null || date === undefined || date === '') return '—';
  const seconds = Math.max(0, Math.floor((now - new Date(date).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 60) return language === 'kn' ? 'ಇದೀಗ' : 'just now';
  const formatter = new Intl.RelativeTimeFormat(language === 'kn' ? 'kn-IN' : 'en', { numeric: 'auto' });
  const units = [[86400 * 365, 'year'], [86400 * 30, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  const [size, unit] = units.find(([size]) => seconds >= size);
  return formatter.format(-Math.floor(seconds / size), unit);
}

export function formatTime(value, language = 'en') {
  if (!value) return '—';
  const [hours, minutes] = value.split(':');
  const date = new Date(2000, 0, 1, Number(hours), Number(minutes));
  return new Intl.DateTimeFormat(language === 'kn' ? 'kn-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function filterShops(shops, filters = {}) {
  const query = (filters.q || '').trim().toLocaleLowerCase();
  const digits = query.replace(/[\s()+-]/g, '');
  const filtered = shops.filter(shop => {
    if (shop.approval_status !== 'APPROVED' || !shop.is_active) return false;
    if (query && ![shop.shop_name, shop.village, shop.district, shop.taluk, shop.full_address].some(value => value?.toLocaleLowerCase().includes(query)) && !(digits && shop.mobile_number?.replace(/[\s()+-]/g, '').includes(digits))) return false;
    return ['category_id', 'state', 'district', 'taluk', 'village', 'status'].every(key => !filters[key] || shop[key] === filters[key]);
  });
  const relevance = shop => query && shop.shop_name.toLocaleLowerCase().startsWith(query) ? 1 : 0;
  return filtered.sort((a, b) => Number(b.status === 'OPEN') - Number(a.status === 'OPEN') || relevance(b) - relevance(a) || new Date(b.status_updated_at) - new Date(a.status_updated_at) || a.shop_name.localeCompare(b.shop_name));
}

export function directionsUrl(shop) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${shop.latitude},${shop.longitude}`)}`;
}

export function validateImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be smaller than 5 MB.');
}

export function safeImageUrl(value) {
  if (typeof value !== 'string' || !value) return '/images/shop-placeholder.svg';
  if (value.startsWith('/images/') || /^data:image\/(jpeg|png|webp);base64,/i.test(value)) return value;
  try { const url = new URL(value); return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) ? value : '/images/shop-placeholder.svg'; } catch { return '/images/shop-placeholder.svg'; }
}
