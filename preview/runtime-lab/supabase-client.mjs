// User-scoped HTTP adapter. Administrative credentials stay outside this module.
export function localSupabase(url, publishableKey, fetchImpl = fetch) {
  const origin = new URL(url);
  const loopback = origin.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname);
  const hosted = origin.protocol === 'https:' && !origin.port && /^[a-z0-9]+\.supabase\.co$/.test(origin.hostname);
  if ((!loopback && !hosted) ||
      origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new TypeError('A bare loopback or hosted Supabase origin is required.');
  }
  if (!publishableKey || (hosted && !publishableKey.startsWith('sb_publishable_'))) {
    throw new TypeError('A Supabase publishable key is required.');
  }
  async function api(path, { token, method = 'GET', value, prefer } = {}) {
    const headers = { apikey: publishableKey, ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(value ? { 'Content-Type': 'application/json' } : {}), ...(prefer ? { Prefer: prefer } : {}) };
    const response = await fetchImpl(new URL(path, origin), {
      method, headers, redirect: 'error', signal: AbortSignal.timeout(10000),
      body: value ? JSON.stringify(value) : undefined
    });
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : null };
  }
  const table = '/rest/v1/tovenza_demo_records';
  return {
    settings: () => api('/auth/v1/settings'),
    passwordSignIn: (email, password) => api('/auth/v1/token?grant_type=password', { method: 'POST', value: { email, password } }),
    user: (token) => api('/auth/v1/user', { token }),
    signOut: (token) => api('/auth/v1/logout', { token, method: 'POST' }),
    list: (token) => api(table + '?select=kind,payload,updated_at&order=kind', { token }),
    insert: (token, kind, payload) => api(table, { token, method: 'POST', value: { kind, payload } }),
    update: (token, kind, payload) => api(table + '?kind=eq.' + encodeURIComponent(kind),
      { token, method: 'PATCH', value: { payload }, prefer: 'return=representation' }),
    delete: (token, kind) => api(table + '?kind=eq.' + encodeURIComponent(kind), { token, method: 'DELETE', prefer: 'return=representation' }),
    deleteAll: (token, owner) => api(table + '?owner_id=eq.' + encodeURIComponent(owner), { token, method: 'DELETE' })
  };
}
