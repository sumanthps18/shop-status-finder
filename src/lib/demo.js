export const DEMO_KEY = 'shopnear:data:v1';
export const categoryNames = ['Grocery', 'Medical', 'Bakery', 'Restaurant', 'Electronics', 'Clothing', 'Hardware', 'Mobile Shop', 'Stationery', 'Other'];
export const demoProfiles = [
  { id: 'demo-owner', full_name: 'Ananya Rao', email: 'owner@example.com', mobile_number: '9000000001', role: 'shop_owner', created_at: '2026-01-10T08:00:00Z' },
  { id: 'demo-admin', full_name: 'ShopNear Admin', email: 'admin@example.com', mobile_number: '', role: 'admin', created_at: '2026-01-01T08:00:00Z' },
  { id: 'demo-owner-2', full_name: 'Ravi Kumar', email: 'ravi@example.com', mobile_number: '9000000002', role: 'shop_owner', created_at: '2026-02-10T08:00:00Z' },
];

export function createDemoData() {
  const categories = categoryNames.map((name, index) => ({ id: `category-${index + 1}`, name }));
  const items = [
    ['Sri Lakshmi Stores', 'Grocery', 'Fresh essentials, thoughtfully stocked. Your neighborhood stop for seasonal produce, pantry staples, and everyday groceries.', 'Gokulam', 'grocery', 'OPEN', 3],
    ['The Flour House', 'Bakery', 'Small batches. Big smiles. Freshly baked sourdough, buttery pastries, and cakes made with a little extra care.', 'Vani Vilas Mohalla', 'bakery', 'OPEN', 8],
    ['Green Leaf Pharmacy', 'Medical', 'Friendly service for your everyday wellness essentials. Visit our neighborhood pharmacy for personal assistance.', 'Jayalakshmipuram', 'pharmacy', 'OPEN', 12],
    ['Filter & Co.', 'Restaurant', 'A familiar corner for a good conversation. Enjoy fresh filter coffee, crisp dosas, and comforting local favorites.', 'Gokulam', 'cafe', 'OPEN', 21],
    ['Page & Pencil', 'Stationery', 'A space for new ideas. Discover notebooks, art materials, stationery, and thoughtful little gifts.', 'Kuvempunagar', 'stationery', 'CLOSED', 44],
    ['Everyday Electronics', 'Electronics', 'Helpful advice and everyday technology, from home essentials to useful accessories.', 'Vijayanagar', 'electronics', 'CLOSED', 62],
    ['Namma Fresh Market', 'Grocery', 'Locally sourced produce and household essentials for your family.', 'Hebbal', 'grocery', 'CLOSED', 16, 'PENDING'],
    ['Ravi Mobile Care', 'Mobile Shop', 'Mobile accessories and service from your local team.', 'Gokulam', 'electronics', 'CLOSED', 90, 'REJECTED'],
  ];
  const shops = items.map(([shop_name, category, description, village, photo, status, minutes, approval = 'APPROVED'], index) => ({
    id: `shop-${index + 1}`, owner_id: index === 2 || index === 5 ? 'demo-owner-2' : 'demo-owner', owner_name: index === 2 || index === 5 ? 'Ravi Kumar' : 'Ananya Rao', shop_name, category_id: categories.find(c => c.name === category).id,
    description, mobile_number: `900000100${index}`, shop_image_url: `/images/${photo}.jpg`, shop_image_path: null,
    state: 'Karnataka', district: 'Mysuru', taluk: 'Mysuru', village, full_address: `${21 + index * 7}, ${index + 1}st Main Road, ${village}, Mysuru, Karnataka 570002`,
    latitude: 12.328 + index * 0.002, longitude: 76.618 + index * 0.003,
    opening_time: index === 1 ? '07:00' : '09:00', closing_time: index === 3 ? '22:00' : '21:00', status,
    status_updated_at: new Date(Date.now() - minutes * 60000).toISOString(), approval_status: approval, is_active: true,
    rejection_reason: approval === 'REJECTED' ? 'Please add a complete address and a clear storefront image.' : null,
    created_at: new Date(Date.now() - (index + 2) * 86400000).toISOString(), updated_at: new Date().toISOString(),
  }));
  return { shops, categories, profiles: demoProfiles };
}

export function getDemoData() {
  try { const saved = JSON.parse(localStorage.getItem(DEMO_KEY)); if (saved?.shops && saved?.categories && saved?.profiles) return saved; } catch { /* Invalid demo cache is replaced. */ }
  const data = createDemoData();
  localStorage.setItem(DEMO_KEY, JSON.stringify(data));
  return data;
}

export function saveDemoData(data) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(data)); } catch { throw new Error('Demo storage is full. Use a smaller image or reset the demo.'); }
  window.dispatchEvent(new Event('shopnear:changed'));
}
