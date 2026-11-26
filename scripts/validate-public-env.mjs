// Runs in Vite's Node build process, before any environment value is bundled.
// Errors identify the variable only, never its value.
function jwtRole(value) {
  try { return JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString('utf8')).role; }
  catch { return null; }
}

export function validatePublicEnvironment(env, { requireConfigured = false } = {}) {
  for (const [name, raw] of Object.entries(env)) {
    if (!name.startsWith('VITE_') || !raw) continue;
    const value = String(raw).trim();
    if (/PASSWORD|SERVICE_ROLE|PRIVATE_KEY|SECRET/.test(name) || value.startsWith('sb_secret_') || jwtRole(value) === 'service_role') {
      throw new Error(`${name} contains or names a privileged credential. VITE_ variables are public browser configuration; remove this variable.`);
    }
  }
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  const demo = env.VITE_DEMO_MODE === 'true';
  if (!demo && Boolean(url) !== Boolean(key)) throw new Error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  if (!demo && requireConfigured && (!url || !key)) throw new Error('Live hosting requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Configure them before deploying.');
  if (key && !key.startsWith('sb_publishable_') && jwtRole(key) !== 'anon') {
    throw new Error('VITE_SUPABASE_ANON_KEY must be a Supabase publishable key or a legacy anon key.');
  }
  if (url) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error('VITE_SUPABASE_URL must be a valid project URL.'); }
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
      throw new Error('VITE_SUPABASE_URL must use HTTPS except for a local Supabase stack.');
    }
  }
}
