import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// These exercise the explicitly local portfolio demo. Supabase authorization is
// independently covered by supabase/tests/authorization.test.sql.
vi.mock('../src/lib/supabase', () => ({ supabase: null, isConfigured: false }));
import { api } from '../src/lib/api';
import { createDemoData, DEMO_KEY } from '../src/lib/demo';

const signIn = id => localStorage.setItem('shopnear:session', JSON.stringify({ user: { id } }));
const stored = () => JSON.parse(localStorage.getItem(DEMO_KEY));
const version = id => stored().shops.find(shop => shop.id === id).updated_at;

beforeEach(() => {
  const cache = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => cache.has(key) ? cache.get(key) : null,
    setItem: (key, value) => cache.set(key, String(value)),
    removeItem: key => cache.delete(key),
    clear: () => cache.clear(),
  });
  vi.stubGlobal('window', { dispatchEvent: vi.fn() });
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-24T12:00:00Z'));
  localStorage.setItem(DEMO_KEY, JSON.stringify(createDemoData()));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('demo browsing and owner boundaries', () => {
  it('lets signed-out visitors browse only approved active listings', async () => {
    const shops = await api.getShops('public');
    expect(shops).toHaveLength(6);
    expect(shops.every(shop => shop.approval_status === 'APPROVED' && shop.is_active)).toBe(true);
  });
  it('requires a session for owner pages and changes', async () => {
    await expect(api.getShops('owner')).rejects.toThrow('Please sign in');
    await expect(api.setStatus('shop-1', 'CLOSED')).rejects.toThrow('Please sign in');
  });
  it('returns all of an owner’s own shops including pending and rejected', async () => {
    signIn('demo-owner');
    const shops = await api.getShops('owner');
    expect(shops).toHaveLength(6);
    expect(shops.every(shop => shop.owner_id === 'demo-owner')).toBe(true);
    expect(shops.map(shop => shop.approval_status)).toContain('PENDING');
    expect(shops.map(shop => shop.approval_status)).toContain('REJECTED');
  });
  it('limits accessible detail records to public listings plus the signed-in owner’s shops', async () => {
    const data = stored();
    const foreign = data.shops.find(shop => shop.owner_id === 'demo-owner-2');
    data.shops.push({ ...foreign, id: 'foreign-pending', approval_status: 'PENDING' });
    data.shops.push({ ...foreign, id: 'foreign-disabled', is_active: false });
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
    signIn('demo-owner');
    const accessible = await api.getShops('accessible');
    expect(accessible.map(shop => shop.id)).toContain('shop-3');
    expect(accessible.map(shop => shop.id)).toContain('shop-7');
    expect(accessible.map(shop => shop.id)).toContain('shop-8');
    expect(accessible.map(shop => shop.id)).not.toContain('foreign-pending');
    expect(accessible.map(shop => shop.id)).not.toContain('foreign-disabled');
    expect(accessible.every(shop => shop.owner_id === 'demo-owner' || (shop.approval_status === 'APPROVED' && shop.is_active))).toBe(true);
    signIn('demo-admin');
    expect(await api.getShops('accessible')).toHaveLength(data.shops.length);
  });
  it('denies another owner’s status and content changes without modifying records', async () => {
    signIn('demo-owner');
    const original = stored().shops.find(shop => shop.id === 'shop-3');
    await expect(api.setStatus('shop-3', 'CLOSED')).rejects.toThrow('permission');
    await expect(api.saveShop({ id: 'shop-3', shop_name: 'Hijacked shop' })).rejects.toThrow('permission');
    expect(stored().shops.find(shop => shop.id === 'shop-3')).toEqual(original);
  });
  it('denies owner access to moderation, all registrations and category management', async () => {
    signIn('demo-owner');
    await expect(api.getShops('admin')).rejects.toThrow('permission');
    await expect(api.getProfiles()).rejects.toThrow('permission');
    await expect(api.moderateShop('shop-7', 'APPROVED', null, version('shop-7'))).rejects.toThrow('permission');
    await expect(api.setShopActive('shop-1', false)).rejects.toThrow('permission');
    await expect(api.deleteShop('shop-1')).rejects.toThrow('permission');
    await expect(api.saveCategory({ name: 'Unauthorized category' })).rejects.toThrow('permission');
  });
  it('uses a new timestamp on status change and leaves it unchanged on repeated status', async () => {
    signIn('demo-owner');
    await api.setStatus('shop-1', 'CLOSED');
    const changed = stored().shops.find(shop => shop.id === 'shop-1');
    expect(changed.status_updated_at).toBe('2026-11-24T12:00:00.000Z');
    expect(changed.approval_status).toBe('APPROVED');
    vi.setSystemTime(new Date('2026-11-24T12:05:00Z'));
    await api.setStatus('shop-1', 'CLOSED');
    expect(stored().shops.find(shop => shop.id === 'shop-1').status_updated_at).toBe(changed.status_updated_at);
    expect(window.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'shopnear:changed' }));
  });
  it('returns changed public content to pending and removes it from public results', async () => {
    signIn('demo-owner');
    const updated = await api.saveShop({ id: 'shop-1', shop_name: 'Sri Lakshmi Fresh Stores' });
    expect(updated.approval_status).toBe('PENDING');
    expect((await api.getShops('public')).some(shop => shop.id === 'shop-1')).toBe(false);
  });
  it('allows another shop per owner but strips injected approval, ownership and status', async () => {
    signIn('demo-owner');
    const original = stored().shops.find(shop => shop.id === 'shop-1');
    const inserted = await api.saveShop({ ...original, id: undefined, shop_name: 'Second Branch', owner_id: 'demo-owner-2', approval_status: 'APPROVED', status: 'OPEN' });
    expect(inserted.id).not.toBe(original.id);
    expect(inserted.owner_id).toBe('demo-owner');
    expect(inserted.approval_status).toBe('PENDING');
    expect(inserted.status).toBe('CLOSED');
    expect(await api.getShops('owner')).toHaveLength(7);
  });
  it('does not let a profile update inject an admin role', async () => {
    signIn('demo-owner');
    const profile = await api.updateProfile({ full_name: 'Updated Owner', mobile_number: '', role: 'admin' });
    expect(profile.role).toBe('shop_owner');
    expect(profile.full_name).toBe('Updated Owner');
    expect(profile.mobile_number).toBe('');
  });
});

describe('demo administration', () => {
  beforeEach(() => signIn('demo-admin'));
  it('approves a pending shop, then removes it from public results when disabled', async () => {
    await api.moderateShop('shop-7', 'APPROVED', null, version('shop-7'));
    expect((await api.getShops('public')).some(shop => shop.id === 'shop-7')).toBe(true);
    await api.setShopActive('shop-7', false);
    expect((await api.getShops('public')).some(shop => shop.id === 'shop-7')).toBe(false);
    expect((await api.getShops('admin')).find(shop => shop.id === 'shop-7').is_active).toBe(false);
  });
  it('stores a rejection reason and clears it on approval', async () => {
    await api.moderateShop('shop-7', 'REJECTED', 'Please provide a complete address.', version('shop-7'));
    expect(stored().shops.find(shop => shop.id === 'shop-7').rejection_reason).toBe('Please provide a complete address.');
    await api.moderateShop('shop-7', 'APPROVED', null, version('shop-7'));
    expect(stored().shops.find(shop => shop.id === 'shop-7').rejection_reason).toBeNull();
  });
  it('prevents deleting a category that still has shops', async () => {
    await expect(api.deleteCategory('category-1')).rejects.toThrow('Move shops to another category');
    expect(stored().categories.some(category => category.id === 'category-1')).toBe(true);
  });
  it('rejects an approval when the owner changed the reviewed content', async () => {
    const reviewedVersion = version('shop-7');
    signIn('demo-owner');
    await api.saveShop({ id: 'shop-7', description: 'Changed after the administrator opened the review.' });
    expect(version('shop-7')).not.toBe(reviewedVersion);
    signIn('demo-admin');
    await expect(api.moderateShop('shop-7', 'APPROVED', null, reviewedVersion)).rejects.toThrow('Shop information changed.');
    expect(stored().shops.find(shop => shop.id === 'shop-7').approval_status).toBe('PENDING');
    await api.moderateShop('shop-7', 'APPROVED', null, version('shop-7'));
    expect(stored().shops.find(shop => shop.id === 'shop-7').approval_status).toBe('APPROVED');
  });
  it('advances review versions for status, activation, and moderation writes', async () => {
    const before = version('shop-7');
    await api.setStatus('shop-7', 'OPEN');
    const afterStatus = version('shop-7');
    expect(afterStatus > before).toBe(true);
    await api.setShopActive('shop-7', false);
    const afterActive = version('shop-7');
    expect(afterActive > afterStatus).toBe(true);
    await api.moderateShop('shop-7', 'REJECTED', null, afterActive);
    expect(version('shop-7') > afterActive).toBe(true);
  });
});
