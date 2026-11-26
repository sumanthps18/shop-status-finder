import { supabase } from './supabase';

// Supabase reuses channels with the same topic. Keep one public invalidation
// subscription and wait for its asynchronous removal before opening another.
export function createPublicShopChanges(client, { idleDelay = 100, retryDelay = 1000 } = {}) {
  const listeners = new Set();
  let channel = null;
  let retiring = false;
  let idleTimer = null;
  let retryTimer = null;

  const notify = () => {
    for (const entry of listeners) entry.listener();
  };

  function ensureChannel() {
    if (!client || channel || retiring || !listeners.size) return;
    channel = client.channel('shops:public')
      .on('broadcast', { event: 'shops_changed' }, notify)
      .subscribe(status => { if (status === 'SUBSCRIBED') notify(); });
  }

  async function removeRetiredChannel(previous) {
    // removeChannel can time out without deleting the same-topic channel from
    // the client. Retry retirement instead of reusing a leaving subscription.
    let removed = false;
    try {
      await client.removeChannel(previous);
      removed = !client.getChannels().includes(previous);
    } catch { /* Focus/periodic revalidation remains active while reconnecting. */ }
    if (!removed) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void removeRetiredChannel(previous);
      }, retryDelay);
      return;
    }
    channel = null;
    retiring = false;
    ensureChannel();
  }

  return function subscribe(listener) {
    if (!client) return () => {};
    const entry = { listener };
    listeners.add(entry);
    clearTimeout(idleTimer);
    idleTimer = null;
    ensureChannel();
    let subscribed = true;
    return () => {
      if (!subscribed) return;
      subscribed = false;
      listeners.delete(entry);
      if (!listeners.size && channel && !retiring && retryTimer === null) {
        // StrictMode and route transitions can release/reacquire in one tick.
        idleTimer = setTimeout(() => {
          idleTimer = null;
          if (listeners.size || !channel || retiring) return;
          retiring = true;
          void removeRetiredChannel(channel);
        }, idleDelay);
      }
    };
  };
}

export const subscribePublicShopChanges = createPublicShopChanges(supabase);
