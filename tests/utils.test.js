import { describe, expect, it } from 'vitest';
import { directionsUrl, filterShops, relativeTime, safeImageUrl, validateImage } from '../src/lib/utils';

const now = Date.parse('2026-11-24T12:00:00Z');
const ago = seconds => new Date(now - seconds * 1000).toISOString();
const makeShop = (id, extra = {}) => ({
  id, shop_name: 'Sri Lakshmi Stores', village: 'Gokulam', full_address: '12 Main Road, Gokulam',
  mobile_number: '+91 (98765) 43210', category_id: 'grocery', state: 'Karnataka', district: 'Mysuru', taluk: 'Mysuru',
  approval_status: 'APPROVED', is_active: true, status: 'OPEN', status_updated_at: ago(600), ...extra,
});
const ids = shops => shops.map(shop => shop.id);

describe('shop discovery', () => {
  const shops = [
    makeShop('grocery'),
    makeShop('bakery', { shop_name: 'Krishna Bakery', category_id: 'bakery', village: 'Kuvempunagar', full_address: '8 Temple Road', mobile_number: '9000000000', status: 'CLOSED' }),
    makeShop('bengaluru', { shop_name: 'Town Pharmacy', district: 'Bengaluru', taluk: 'Anekal', village: 'Attibele', state: 'Karnataka', category_id: 'medical', mobile_number: '8000000000' }),
  ];

  it('matches partial names without case or surrounding whitespace sensitivity', () => {
    expect(ids(filterShops(shops, { q: '  LAKSHMI  ' }))).toEqual(['grocery']);
  });
  it('matches partial village names', () => {
    expect(ids(filterShops(shops, { q: 'kuvemp' }))).toEqual(['bakery']);
  });
  it('matches mobile fragments after removing spaces, parentheses, plus signs and hyphens', () => {
    expect(ids(filterShops(shops, { q: '98765-432' }))).toEqual(['grocery']);
    expect(ids(filterShops(shops, { q: '+91 (98765) 43210' }))).toEqual(['grocery']);
  });
  it('combines search, category, geographic filters and status using AND', () => {
    const filters = { q: 'lakshmi', category_id: 'grocery', state: 'Karnataka', district: 'Mysuru', taluk: 'Mysuru', village: 'Gokulam', status: 'OPEN' };
    expect(ids(filterShops(shops, filters))).toEqual(['grocery']);
    expect(filterShops(shops, { ...filters, status: 'CLOSED' })).toEqual([]);
    expect(filterShops(shops, { ...filters, taluk: 'Anekal' })).toEqual([]);
  });
  it('never returns pending, rejected or disabled listings even when they match', () => {
    const hidden = [
      makeShop('pending', { approval_status: 'PENDING' }),
      makeShop('rejected', { approval_status: 'REJECTED' }),
      makeShop('disabled', { is_active: false }),
      makeShop('approved'),
    ];
    expect(ids(filterShops(hidden, { q: 'Lakshmi' }))).toEqual(['approved']);
  });
  it('puts OPEN shops before newer and more relevant CLOSED shops', () => {
    const results = filterShops([
      makeShop('closed', { shop_name: 'Lakshmi Bakery', status: 'CLOSED', status_updated_at: ago(1) }),
      makeShop('open', { shop_name: 'Sri Lakshmi Stores', status_updated_at: ago(86400) }),
    ], { q: 'Lakshmi' });
    expect(ids(results)).toEqual(['open', 'closed']);
  });
  it('uses prefix relevance then recent updates within the same status', () => {
    const results = filterShops([
      makeShop('partial-new', { shop_name: 'Sri Krishna Stores', status_updated_at: ago(1) }),
      makeShop('prefix-old', { shop_name: 'Krishna Bakery', status_updated_at: ago(100) }),
      makeShop('prefix-new', { shop_name: 'Krishna Medicals', status_updated_at: ago(2) }),
    ], { q: 'Krishna' });
    expect(ids(results)).toEqual(['prefix-new', 'prefix-old', 'partial-new']);
  });
  it('does not mutate the original source array while sorting', () => {
    const input = [makeShop('closed', { status: 'CLOSED' }), makeShop('open')];
    filterShops(input);
    expect(ids(input)).toEqual(['closed', 'open']);
  });
  it('returns an empty result for a search with no matches', () => {
    expect(filterShops(shops, { q: 'no-such-shop' })).toEqual([]);
  });
});

describe('relative status timestamps', () => {
  it.each([
    [0, 'just now'], [59, 'just now'], [60, '1 minute ago'], [119, '1 minute ago'],
    [120, '2 minutes ago'], [3599, '59 minutes ago'], [3600, '1 hour ago'],
    [86399, '23 hours ago'], [86400, 'yesterday'], [172800, '2 days ago'],
  ])('formats %i seconds ago as %s', (seconds, expected) => {
    expect(relativeTime(ago(seconds), 'en', now)).toBe(expected);
  });
  it('handles a future server timestamp without negative elapsed time', () => {
    expect(relativeTime(ago(-600), 'en', now)).toBe('just now');
  });
  it.each(['not-a-date', '', null, undefined])('shows an unavailable marker for invalid or missing date %s', value => {
    expect(relativeTime(value, 'en', now)).toBe('—');
  });
  it('uses Kannada without runtime translation services', () => {
    expect(relativeTime(ago(0), 'kn', now)).toBe('ಇದೀಗ');
    expect(relativeTime(ago(120), 'kn', now)).toBe(new Intl.RelativeTimeFormat('kn-IN', { numeric: 'auto' }).format(-2, 'minute'));
  });
});

describe('shop image validation and URLs', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts an allowed %s image', type => {
    expect(() => validateImage({ type, size: 1024 })).not.toThrow();
  });
  it.each(['image/svg+xml', 'image/gif', 'text/html', 'application/octet-stream'])('rejects unsupported MIME type %s', type => {
    expect(() => validateImage({ type, size: 1024 })).toThrow('Choose a JPG, PNG, or WebP image.');
  });
  it('accepts the bucket limit and rejects a file one byte over it', () => {
    expect(() => validateImage({ type: 'image/jpeg', size: 5 * 1024 * 1024 })).not.toThrow();
    expect(() => validateImage({ type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 })).toThrow('Image must be smaller than 5 MB.');
  });
  it.each([
    'https://example.com/store.jpg', '/images/grocery.jpg', 'http://localhost:54321/storage/v1/object/public/shop-images/test.jpg',
    'http://127.0.0.1:54321/storage/v1/object/public/shop-images/test.jpg', 'data:image/png;base64,aGVsbG8=',
  ])('allows supported image URL %s', value => {
    expect(safeImageUrl(value)).toBe(value);
  });
  it.each([
    'javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'data:image/svg+xml,<svg></svg>',
    'http://example.com/store.jpg', 'http://localhost.evil.example/image.jpg', '//evil.example/store.jpg',
    'file:///C:/secret.png', '', null, undefined, 123,
  ])('falls back safely for %s', value => {
    expect(safeImageUrl(value)).toBe('/images/shop-placeholder.svg');
  });
});

describe('directions', () => {
  it('opens Google Maps directions with encoded shop coordinates', () => {
    const url = new URL(directionsUrl({ latitude: 12.328, longitude: 76.618 }));
    expect(url.origin).toBe('https://www.google.com');
    expect(url.pathname).toBe('/maps/dir/');
    expect(url.searchParams.get('api')).toBe('1');
    expect(url.searchParams.get('destination')).toBe('12.328,76.618');
  });
});
