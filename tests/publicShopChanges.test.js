import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/lib/supabase', () => ({ supabase: null }));
import { createPublicShopChanges } from '../src/lib/publicShopChanges';

function realtimeClient() {
  const channels = [];
  const client = {
    getChannels: () => channels,
    channel: vi.fn(topic => {
      const existing = channels.find(channel => channel.topic === topic);
      if (existing) return existing;
      const channel = {
        topic,
        on: vi.fn(function (_type, _filter, callback) { this.broadcast = callback; return this; }),
        subscribe: vi.fn(function (callback) { this.status = callback; return this; }),
      };
      channels.push(channel);
      return channel;
    }),
    removeChannel: vi.fn(async channel => { client.forget(channel); return 'ok'; }),
    forget: channel => { const index = channels.indexOf(channel); if (index !== -1) channels.splice(index, 1); },
  };
  return client;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('shared public shop invalidation channel', () => {
  it('shares one channel, fans out invalidations, and cleans up only the last listener', async () => {
    const client = realtimeClient(); const subscribe = createPublicShopChanges(client);
    const first = vi.fn(); const second = vi.fn();
    const releaseFirst = subscribe(first); const releaseSecond = subscribe(second);
    const channel = client.getChannels()[0];
    expect(client.channel).toHaveBeenCalledTimes(1);
    channel.broadcast();
    expect(first).toHaveBeenCalledOnce(); expect(second).toHaveBeenCalledOnce();
    releaseFirst(); await vi.advanceTimersByTimeAsync(100);
    expect(client.removeChannel).not.toHaveBeenCalled();
    channel.broadcast();
    expect(first).toHaveBeenCalledTimes(1); expect(second).toHaveBeenCalledTimes(2);
    releaseSecond(); await vi.advanceTimersByTimeAsync(100);
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
    expect(client.getChannels()).toHaveLength(0);
  });

  it('reuses the active subscription through a StrictMode-style immediate remount', async () => {
    const client = realtimeClient(); const subscribe = createPublicShopChanges(client);
    subscribe(vi.fn())();
    const callback = vi.fn(); const release = subscribe(callback);
    await vi.advanceTimersByTimeAsync(100);
    expect(client.channel).toHaveBeenCalledTimes(1);
    expect(client.removeChannel).not.toHaveBeenCalled();
    client.getChannels()[0].status('SUBSCRIBED');
    expect(callback).toHaveBeenCalledOnce();
    release(); await vi.advanceTimersByTimeAsync(100);
  });

  it('waits for asynchronous retirement before subscribing to the same topic again', async () => {
    const client = realtimeClient(); const subscribe = createPublicShopChanges(client);
    let finishRemoval;
    client.removeChannel.mockImplementationOnce(channel => new Promise(resolve => {
      finishRemoval = () => { client.forget(channel); resolve('ok'); };
    }));
    subscribe(vi.fn())();
    await vi.advanceTimersByTimeAsync(100);
    const callback = vi.fn(); const release = subscribe(callback);
    expect(client.channel).toHaveBeenCalledTimes(1);
    finishRemoval(); await vi.advanceTimersByTimeAsync(0);
    expect(client.channel).toHaveBeenCalledTimes(2);
    client.getChannels()[0].broadcast();
    expect(callback).toHaveBeenCalledOnce();
    release(); await vi.advanceTimersByTimeAsync(100);
  });

  it('does not reuse a leaving channel when removal times out', async () => {
    const client = realtimeClient(); const subscribe = createPublicShopChanges(client);
    client.removeChannel.mockResolvedValueOnce('timed out');
    subscribe(vi.fn())();
    await vi.advanceTimersByTimeAsync(100);
    const release = subscribe(vi.fn());
    expect(client.channel).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.removeChannel).toHaveBeenCalledTimes(2);
    expect(client.channel).toHaveBeenCalledTimes(2);
    release(); await vi.advanceTimersByTimeAsync(100);
  });

  it('treats duplicate callback registrations as separate subscriptions and releases idempotently', async () => {
    const client = realtimeClient(); const subscribe = createPublicShopChanges(client);
    const callback = vi.fn();
    const releaseFirst = subscribe(callback); const releaseSecond = subscribe(callback);
    releaseFirst(); releaseFirst(); await vi.advanceTimersByTimeAsync(100);
    expect(client.removeChannel).not.toHaveBeenCalled();
    client.getChannels()[0].broadcast();
    expect(callback).toHaveBeenCalledOnce();
    releaseSecond(); await vi.advanceTimersByTimeAsync(100);
    expect(client.getChannels()).toHaveLength(0);
  });
});
