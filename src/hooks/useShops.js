import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function useShops(scope = 'public') {
  const { user } = useAuth();
  const [state, setState] = useState({ shops: [], categories: [], loading: true, error: null, connection: supabase ? 'connecting' : 'demo' });
  const alive = useRef(false); const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    try {
      const [shops, categories] = await Promise.all([api.getShops(scope), api.getCategories()]);
      if (alive.current && current === generation.current) setState(prev => ({ ...prev, shops: shops.map(shop => ({ ...shop, category: categories.find(c => c.id === shop.category_id)?.name || 'Other' })), categories, loading: false, error: null }));
    } catch (error) { if (alive.current && current === generation.current) setState(prev => ({ ...prev, loading: false, error })); }
  }, [scope, user?.id]);
  useEffect(() => {
    alive.current = true; setState(prev => ({ ...prev, loading: true })); refresh();
    let debounce;
    const invalidate = () => { clearTimeout(debounce); debounce = setTimeout(refresh, 80); };
    const storage = event => { if (event.key === 'shopnear:data:v1') invalidate(); };
    const focus = () => { if (!document.hidden) invalidate(); };
    window.addEventListener('shopnear:changed', invalidate); window.addEventListener('storage', storage);
    window.addEventListener('focus', focus); document.addEventListener('visibilitychange', focus);
    // Revalidation also catches changes while offline and RLS-hidden visibility transitions.
    const interval = setInterval(focus, 30000);
    let channel; let broadcast;
    if (supabase) {
      channel = supabase.channel(`shops:${scope}:${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shops' }, invalidate)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, invalidate)
        .subscribe(status => { if (alive.current) setState(prev => ({ ...prev, connection: status === 'SUBSCRIBED' ? 'live' : 'reconnecting' })); if (status === 'SUBSCRIBED') invalidate(); });
      broadcast = supabase.channel('shops:public').on('broadcast', { event: 'shops_changed' }, invalidate).subscribe();
    }
    return () => {
      alive.current = false; generation.current++; clearTimeout(debounce); clearInterval(interval);
      window.removeEventListener('shopnear:changed', invalidate); window.removeEventListener('storage', storage); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', focus);
      if (channel) supabase.removeChannel(channel); if (broadcast) supabase.removeChannel(broadcast);
    };
  }, [refresh, scope]);
  return { ...state, refresh };
}
