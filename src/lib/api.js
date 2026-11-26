import { supabase, isConfigured } from './supabase';
import { getDemoData, saveDemoData, DEMO_KEY } from './demo';
import { validateImage } from './utils';

const editable = ['shop_name', 'owner_name', 'category_id', 'description', 'mobile_number', 'shop_image_url', 'shop_image_path', 'state', 'district', 'taluk', 'village', 'full_address', 'latitude', 'longitude', 'opening_time', 'closing_time'];
const emit = () => window.dispatchEvent(new Event('shopnear:changed'));
const checked = ({ data, error }) => { if (error) throw error; return data; };
export const STALE_SHOP_MESSAGE = 'Shop information changed. Review it before continuing.';
const nextDemoTimestamp = previous => new Date(Math.max(Date.now(), (Date.parse(previous) || 0) + 1)).toISOString();
const demoSession = () => { try { return JSON.parse(localStorage.getItem('shopnear:session')); } catch { return null; } };
async function currentUser() {
  if (!isConfigured) {
    const session = demoSession();
    if (!session?.user?.id) throw new Error('Please sign in to continue.');
    return session.user;
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error || new Error('Please sign in to continue.');
  return data.user;
}
async function demoActor(data, shop = null, adminOnly = false) {
  const user = await currentUser();
  const profile = data.profiles.find(p => p.id === user.id);
  if (!profile || (adminOnly && profile.role !== 'admin') || (shop && shop.owner_id !== user.id && profile.role !== 'admin')) throw new Error('You do not have permission to do that.');
  return profile;
}
async function paged(table, scope) {
  const all = [];
  for (let start = 0; ; start += 500) {
    let request = supabase.from(table).select('*').order('created_at', { ascending: false }).order('id').range(start, start + 499);
    if (table === 'shops' && scope === 'public') request = request.eq('approval_status', 'APPROVED').eq('is_active', true);
    if (table === 'shops' && scope === 'owner') request = request.eq('owner_id', (await currentUser()).id);
    const rows = checked(await request);
    all.push(...rows);
    if (rows.length < 500) return all;
  }
}

export const api = {
  async getShops(scope = 'public') {
    if (isConfigured) return paged('shops', scope);
    const data = getDemoData();
    if (scope === 'public') return data.shops.filter(s => s.approval_status === 'APPROVED' && s.is_active);
    const actor = await demoActor(data, null, scope === 'admin');
    if (scope === 'owner') return data.shops.filter(s => s.owner_id === actor.id);
    if (scope === 'accessible') return data.shops.filter(s => actor.role === 'admin' || s.owner_id === actor.id || (s.approval_status === 'APPROVED' && s.is_active));
    return data.shops;
  },
  async getCategories() {
    return isConfigured ? checked(await supabase.from('categories').select('*').order('name')) : getDemoData().categories;
  },
  async getProfile(id) {
    return isConfigured ? checked(await supabase.from('profiles').select('*').eq('id', id).single()) : getDemoData().profiles.find(p => p.id === id);
  },
  async getProfiles() {
    if (isConfigured) return paged('profiles');
    const data = getDemoData(); await demoActor(data, null, true); return data.profiles;
  },
  async updateProfile(payload) {
    const user = await currentUser();
    const values = { full_name: payload.full_name.trim(), mobile_number: payload.mobile_number?.trim() || '' };
    if (isConfigured) return checked(await supabase.from('profiles').update(values).eq('id', user.id).select().single());
    const data = getDemoData(); const profile = data.profiles.find(p => p.id === user.id); Object.assign(profile, values); saveDemoData(data); return profile;
  },
  async saveShop(shop) {
    const user = await currentUser();
    const values = Object.fromEntries(editable.filter(key => shop[key] !== undefined).map(key => [key, typeof shop[key] === 'string' ? shop[key].trim() : shop[key]]));
    ['shop_image_url', 'shop_image_path'].forEach(key => { if (values[key] === '') values[key] = null; });
    ['latitude', 'longitude'].forEach(key => { if (key in values) values[key] = Number(values[key]); });
    let result;
    if (isConfigured) {
      const query = shop.id ? supabase.from('shops').update(values).eq('id', shop.id) : supabase.from('shops').insert({ ...values, owner_id: user.id });
      result = checked(await query.select().single());
    } else {
      const data = getDemoData(); const existing = data.shops.find(s => s.id === shop.id); const actor = await demoActor(data, existing);
      const now = new Date().toISOString();
      if (existing) {
        const changed = editable.some(key => key in values && values[key] !== existing[key]);
        Object.assign(existing, values, { updated_at: nextDemoTimestamp(existing.updated_at) });
        if (changed && actor.role !== 'admin') Object.assign(existing, { approval_status: 'PENDING', rejection_reason: null });
        result = existing;
      } else {
        result = { ...values, id: crypto.randomUUID(), owner_id: user.id, status: 'CLOSED', approval_status: 'PENDING', rejection_reason: null, is_active: true, status_updated_at: now, created_at: now, updated_at: now }; data.shops.push(result);
      }
      saveDemoData(data);
    }
    emit(); return result;
  },
  async setStatus(id, status) {
    if (!['OPEN', 'CLOSED'].includes(status)) throw new Error('Invalid status.');
    if (isConfigured) checked(await supabase.from('shops').update({ status }).eq('id', id).select().single());
    else { const data = getDemoData(); const shop = data.shops.find(s => s.id === id); if (!shop) throw new Error('Shop not found.'); await demoActor(data, shop); const updated_at = nextDemoTimestamp(shop.updated_at); if (shop.status !== status) Object.assign(shop, { status, status_updated_at: new Date().toISOString() }); shop.updated_at = updated_at; saveDemoData(data); }
    emit();
  },
  async moderateShop(id, approval_status, rejection_reason = null, expectedUpdatedAt) {
    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(approval_status)) throw new Error('Invalid approval status.');
    if (!expectedUpdatedAt) throw new Error(STALE_SHOP_MESSAGE);
    const values = { approval_status, rejection_reason: approval_status === 'REJECTED' ? rejection_reason || null : null };
    if (isConfigured) {
      const updated = checked(await supabase.from('shops').update(values).eq('id', id).eq('updated_at', expectedUpdatedAt).select('id').maybeSingle());
      if (!updated) throw new Error(STALE_SHOP_MESSAGE);
    } else {
      const data = getDemoData(); await demoActor(data, null, true);
      const shop = data.shops.find(s => s.id === id);
      if (!shop || shop.updated_at !== expectedUpdatedAt) throw new Error(STALE_SHOP_MESSAGE);
      Object.assign(shop, values, { updated_at: nextDemoTimestamp(shop.updated_at) });
      saveDemoData(data);
    }
    emit();
  },
  async setShopActive(id, is_active) {
    if (isConfigured) checked(await supabase.from('shops').update({ is_active }).eq('id', id).select().single());
    else { const data = getDemoData(); await demoActor(data, null, true); const shop = data.shops.find(s => s.id === id); if (!shop) throw new Error('Shop not found.'); Object.assign(shop, { is_active, updated_at: nextDemoTimestamp(shop.updated_at) }); saveDemoData(data); }
    emit();
  },
  async deleteShop(id) {
    if (isConfigured) checked(await supabase.from('shops').delete().eq('id', id).select().single());
    else { const data = getDemoData(); await demoActor(data, null, true); data.shops = data.shops.filter(s => s.id !== id); saveDemoData(data); }
    emit();
  },
  async saveCategory(category) {
    if (isConfigured) checked(await (category.id ? supabase.from('categories').update({ name: category.name.trim() }).eq('id', category.id) : supabase.from('categories').insert({ name: category.name.trim() })).select().single());
    else { const data = getDemoData(); await demoActor(data, null, true); if (data.categories.some(c => c.name.toLowerCase() === category.name.trim().toLowerCase() && c.id !== category.id)) throw new Error('This category already exists.'); if (category.id) Object.assign(data.categories.find(c => c.id === category.id), { name: category.name.trim() }); else data.categories.push({ id: crypto.randomUUID(), name: category.name.trim() }); saveDemoData(data); }
    emit();
  },
  async deleteCategory(id) {
    if (isConfigured) checked(await supabase.from('categories').delete().eq('id', id).select().single());
    else { const data = getDemoData(); await demoActor(data, null, true); if (data.shops.some(s => s.category_id === id)) throw new Error('Move shops to another category before deleting this one.'); data.categories = data.categories.filter(c => c.id !== id); saveDemoData(data); }
    emit();
  },
  async uploadImage(file, ownerId) {
    validateImage(file); const user = await currentUser();
    const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
    const path = `${ownerId || user.id}/${crypto.randomUUID()}.${extension}`;
    if (isConfigured) {
      checked(await supabase.storage.from('shop-images').upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type }));
      return { path, url: supabase.storage.from('shop-images').getPublicUrl(path).data.publicUrl };
    }
    const url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
    return { path, url };
  },
  async deleteImage(path) { if (path && isConfigured) checked(await supabase.storage.from('shop-images').remove([path])); },
  resetDemo() { if (!isConfigured) { localStorage.removeItem(DEMO_KEY); getDemoData(); emit(); } },
};
