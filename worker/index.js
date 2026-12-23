import { createClient } from '@supabase/supabase-js';

const json = (status, body) => Response.json(body, { status });

async function createUser(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return json(500, { error: 'Server environment is incomplete' });

  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Sign in required' });

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await admin.auth.getUser(token);
  if (authError || !user) return json(401, { error: 'Invalid session' });

  const { data: caller } = await admin.from('profiles').select('role').eq('id', user.id).single();
  if (caller?.role !== 'admin') return json(403, { error: 'Administrator access required' });

  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Invalid JSON' }); }
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'Enter a valid email' });
  if (password.length < 12) return json(400, { error: 'Password must be at least 12 characters' });

  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { display_name: email.split('@')[0] },
  });
  if (error) return json(400, { error: error.message });
  return json(200, { user: { id: data.user.id, email: data.user.email } });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/create-user') return createUser(request, env);
    return json(404, { error: 'Not found' });
  },
};
