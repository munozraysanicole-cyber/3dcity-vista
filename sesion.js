/* Sesión por pestaña: no guarda contraseñas ni asigna privilegios en el navegador. */
window.CITY_AUTH = (() => {
  const base = 'https://unlqjwiambqjhposawrh.supabase.co';
  const key = 'sb_publishable_xPkU6T5_hTadQOXPr520zw_-IVwcbc8';
  const storageKey = '3dcity-sesion';
  function read() { try { const s = JSON.parse(sessionStorage.getItem(storageKey) || 'null'); return s && typeof s.token === 'string' && s.expires > Date.now() ? s : null; } catch (_) { return null; } }
  function clear() { try { sessionStorage.removeItem(storageKey); } catch (_) {} }
  function save(data) {
    if (!data.access_token || !Number.isFinite(Number(data.expires_in))) throw new Error('No se recibió una sesión válida.');
    const session = { token: data.access_token, expires: Date.now() + Number(data.expires_in) * 1000 };
    try { sessionStorage.setItem(storageKey, JSON.stringify(session)); } catch (_) { throw new Error('El navegador no permite guardar la sesión en esta pestaña.'); }
    return session;
  }
  async function request(path, options = {}, token = '') {
    const response = await fetch(base + path, { ...options, headers: { apikey: key, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...options.headers } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(data.error_description || data.msg || data.message || 'No se pudo completar la solicitud.'); error.status = response.status; throw error; }
    return data;
  }
  async function login(email, password) { return save(await request('/auth/v1/token?grant_type=password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })); }
  async function signup(email, password) { return request('/auth/v1/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); }
  async function user(session) { return request('/auth/v1/user', {}, session.token); }
  async function isAdmin(session) { return (await request('/rest/v1/rpc/es_admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }, session.token)) === true; }
  async function logout() { const session = read(); try { if (session) await request('/auth/v1/logout', { method: 'POST' }, session.token); } finally { clear(); } }
  return { read, clear, save, login, signup, user, isAdmin, logout };
})();
