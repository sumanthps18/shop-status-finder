import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => { const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1)]; }));
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Configure .env.local before checking Supabase.');
for (const table of ['categories', 'shops', 'profiles']) {
  const response = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, { headers: { apikey: key, Prefer: 'count=exact' } });
  const body = await response.json();
  console.log(JSON.stringify({ table, status: response.status, count: response.headers.get('content-range'), ...(response.ok ? {} : { code: body.code, message: body.message }) }));
}
const auth = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
const settings = await auth.json();
console.log(JSON.stringify({ auth: auth.status, emailEnabled: settings.external?.email, disableSignup: settings.disable_signup }));
