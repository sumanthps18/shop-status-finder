import { describe, expect, it } from 'vitest';
import { validatePublicEnvironment } from '../scripts/validate-public-env.mjs';

const jwt = role => `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;
const publicEnv = { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_test', VITE_DEMO_MODE: 'false' };

describe('public environment validation', () => {
  it('accepts a configured publishable key', () => expect(() => validatePublicEnvironment(publicEnv, { requireConfigured: true })).not.toThrow());
  it('accepts a legacy anon key', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_ANON_KEY: jwt('anon') })).not.toThrow());
  it('accepts an explicit demo with no credentials', () => expect(() => validatePublicEnvironment({ VITE_DEMO_MODE: 'true' }, { requireConfigured: true })).not.toThrow());
  it('accepts localhost for local Supabase', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_URL: 'http://127.0.0.1:54321' })).not.toThrow());
  it('rejects an unconfigured hosted build', () => expect(() => validatePublicEnvironment({}, { requireConfigured: true })).toThrow('Live hosting requires'));
  it('rejects partially configured environments', () => expect(() => validatePublicEnvironment({ VITE_SUPABASE_URL: publicEnv.VITE_SUPABASE_URL })).toThrow('Set both'));
  it('rejects a secret key before it can be bundled', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_ANON_KEY: 'sb_secret_do_not_expose' })).toThrow('privileged credential'));
  it('rejects a legacy service-role JWT', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_ANON_KEY: jwt('service_role') })).toThrow('privileged credential'));
  it('rejects credentials in other VITE variables even in demo mode', () => expect(() => validatePublicEnvironment({ VITE_DEMO_MODE: 'true', VITE_OTHER: 'sb_secret_private' })).toThrow('privileged credential'));
  it('rejects frontend administrator passwords', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_ADMIN_PASSWORD: 'do-not-log-this' })).toThrow('privileged credential'));
  it('never echoes the rejected credential', () => {
    try { validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_ANON_KEY: 'sb_secret_private_value' }); }
    catch (error) { expect(error.message).not.toContain('sb_secret_private_value'); }
  });
  it('rejects insecure remote project URLs', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_URL: 'http://example.supabase.co' })).toThrow('HTTPS'));
  it('rejects arbitrary malformed client keys', () => expect(() => validatePublicEnvironment({ ...publicEnv, VITE_SUPABASE_ANON_KEY: 'not-a-key' })).toThrow('publishable key'));
});
