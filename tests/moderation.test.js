import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const live = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('../src/lib/supabase', () => ({ supabase: live, isConfigured: true }));
import { api, STALE_SHOP_MESSAGE } from '../src/lib/api';

let request;
const reviewedVersion = '2026-11-26T12:34:56.123456+00:00';
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { dispatchEvent: vi.fn() });
  request = {
    update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(), maybeSingle: vi.fn(),
  };
  live.from.mockReturnValue(request);
});
afterEach(() => vi.unstubAllGlobals());

describe('live moderation concurrency', () => {
  it('atomically matches the reviewed database timestamp without rounding it', async () => {
    request.maybeSingle.mockResolvedValue({ data: { id: 'shop-id' }, error: null });
    await api.moderateShop('shop-id', 'APPROVED', null, reviewedVersion);
    expect(live.from).toHaveBeenCalledWith('shops');
    expect(request.eq.mock.calls).toEqual([['id', 'shop-id'], ['updated_at', reviewedVersion]]);
    expect(request.update).toHaveBeenCalledWith({ approval_status: 'APPROVED', rejection_reason: null });
    expect(window.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'shopnear:changed' }));
  });
  it('rejects zero-row stale approvals without claiming a successful change', async () => {
    request.maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(api.moderateShop('shop-id', 'APPROVED', null, reviewedVersion)).rejects.toThrow(STALE_SHOP_MESSAGE);
    expect(window.dispatchEvent).not.toHaveBeenCalled();
  });
  it('requires a review version rather than silently issuing an unconditional update', async () => {
    await expect(api.moderateShop('shop-id', 'REJECTED', 'Incomplete address.')).rejects.toThrow(STALE_SHOP_MESSAGE);
    expect(live.from).not.toHaveBeenCalled();
  });
  it('preserves database authorization failures', async () => {
    const error = { code: '42501', message: 'Permission denied.' };
    request.maybeSingle.mockResolvedValue({ data: null, error });
    await expect(api.moderateShop('shop-id', 'REJECTED', 'Incomplete address.', reviewedVersion)).rejects.toEqual(error);
    expect(window.dispatchEvent).not.toHaveBeenCalled();
  });
});
