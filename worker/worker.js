/* خادم منصة مَسار على Cloudflare Workers (الخطة المجانية):
   رفع الشواهد إلى SharePoint، وإشعارات البريد عبر Microsoft 365، وإعادة تعيين كلمات المرور.
   ملف واحد بلا مكتبات، يمكن لصقه في محرر Cloudflare مباشرة.
   المتغيرات (Settings ← Variables): FB_PROJECT, MS_TENANT_ID, MS_CLIENT_ID, SP_SITE_URL, SP_LIBRARY, MAIL_SENDER, APP_URL, ALLOWED_ORIGIN
   الأسرار (Secret): MS_CLIENT_SECRET، واختياريًا GOOGLE_SA (مفتاح حساب خدمة Firebase بصيغة JSON لإعادة تعيين كلمات المرور). */

const UPLOADERS = ['admin', 'exec', 'sup', 'head', 'member'];
const MAX_DIRECT = 4 * 1048576;
const MAX_SESSION = 250 * 1048576;

class ApiError extends Error { constructor(code, message, status) { super(message); this.code = code; this.status = status || 400; } }
const fail = (code, msg, st) => { throw new ApiError(code, msg, st); };

/* ---------- عام ---------- */
const enc = new TextEncoder();
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const b64urlEnc = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jparse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function sha(s) { return b64urlEnc(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

/* ---------- التحقق من دخول Firebase (رمز ID) ---------- */
let jwks = { keys: null, exp: 0 };
async function firebaseKeys() {
  if (jwks.keys && Date.now() < jwks.exp) return jwks.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!r.ok) fail('unavailable', 'تعذّر جلب مفاتيح Firebase.', 503);
  const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  jwks = { keys: (await r.json()).keys, exp: Date.now() + (m ? +m[1] : 3600) * 1000 };
  return jwks.keys;
}
async function verifyIdToken(tok, project) {
  const p = String(tok || '').split('.'); if (p.length !== 3) fail('unauthenticated', 'سجّل الدخول أولًا.', 401);
  const h = jparse(new TextDecoder().decode(b64url(p[0]))), c = jparse(new TextDecoder().decode(b64url(p[1])));
  if (!h || !c || h.alg !== 'RS256') fail('unauthenticated', 'رمز دخول غير صالح.', 401);
  const jwk = (await firebaseKeys()).find(k => k.kid === h.kid); if (!jwk) fail('unauthenticated', 'رمز دخول غير معروف.', 401);
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(p[2]), enc.encode(p[0] + '.' + p[1]));
  const now = Date.now() / 1000;
  if (!ok || c.aud !== project || c.iss !== 'https://securetoken.google.com/' + project || !(c.exp > now) || !(c.iat <= now + 300) || !c.email)
    fail('unauthenticated', 'انتهت الجلسة. ادخل مرة أخرى.', 401);
  return c;
}

/* ---------- Firestore (بصلاحية المستخدم نفسه، فتُطبَّق قواعد الأمان) ---------- */
const fsBase = env => `https://firestore.googleapis.com/v1/projects/${env.FB_PROJECT}/databases/(default)/documents/`;
const fsVal = v => v == null ? null : ('stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? +v.integerValue : null);
async function fsGet(env, idTok, path, fields) {
  const q = (fields || []).map(f => 'mask.fieldPaths=' + encodeURIComponent(f)).join('&');
  const r = await fetch(fsBase(env) + path + (q ? '?' + q : ''), { headers: { Authorization: 'Bearer ' + idTok } });
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) fail('unavailable', 'تعذّر الوصول إلى قاعدة البيانات (' + r.status + ').', 503);
  const d = await r.json(), o = {}; for (const k in (d.fields || {})) o[k] = fsVal(d.fields[k]); return o;
}
async function caller(req, env) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const claims = await verifyIdToken(tok, env.FB_PROJECT);
  const email = claims.email.toLowerCase();
  const m = await fsGet(env, tok, 'members/' + encodeURIComponent(email));
  if (!m || m.active === false) fail('permission-denied', 'الحساب غير مفعّل.', 403);
  return { tok, email, role: m.role, uid: m.uid };
}

/* ---------- Microsoft Graph ---------- */
let gtok = { v: null, exp: 0 }, site = { drive: null, name: null, key: '' };
async function graphToken(env) {
  if (gtok.v && Date.now() < gtok.exp) return gtok.v;
  if (!env.MS_TENANT_ID || !env.MS_CLIENT_ID || !env.MS_CLIENT_SECRET) fail('failed-precondition', 'إعدادات Microsoft 365 ناقصة في الخادم.', 500);
  const body = new URLSearchParams({ client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' });
  const r = await fetch(`https://login.microsoftonline.com/${env.MS_TENANT_ID}/oauth2/v2.0/token`, { method: 'POST', body });
  const j = await r.json(); if (!r.ok) fail('internal', 'Graph token: ' + (j.error_description || r.status), 502);
  gtok = { v: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 }; return gtok.v;
}
async function graph(env, path, opt = {}) {
  const r = await fetch(path.startsWith('http') ? path : 'https://graph.microsoft.com/v1.0' + path, { ...opt, headers: { Authorization: 'Bearer ' + await graphToken(env), ...(opt.headers || {}) } });
  if (r.status === 202 || r.status === 204) return {};
  const t = await r.text(); const j = jparse(t) || {};
  if (!r.ok) fail(r.status === 404 ? 'not-found' : 'internal', `Graph ${r.status}: ${(j.error && j.error.message) || t.slice(0, 200)}`, 502);
  return j;
}
async function spDrive(env) {
  const key = env.SP_SITE_URL + '|' + (env.SP_LIBRARY || '');
  if (site.drive && site.key === key) return site;
  if (!env.SP_SITE_URL) fail('failed-precondition', 'رابط موقع SharePoint غير مضبوط.', 500);
  const u = new URL(env.SP_SITE_URL); const s = await graph(env, `/sites/${u.hostname}:${u.pathname.replace(/\/$/, '')}`);
  let d;
  if (env.SP_LIBRARY) { const ds = await graph(env, `/sites/${s.id}/drives`); d = ds.value.find(x => x.name === env.SP_LIBRARY); if (!d) fail('not-found', 'مكتبة غير موجودة: ' + env.SP_LIBRARY, 500); }
  else d = await graph(env, `/sites/${s.id}/drive`);
  site = { drive: d.id, name: s.displayName, key }; return site;
}
const clean = x => String(x || '').replace(/["*:<>?\/\\|#%]/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 120) || '_';
const spPath = (parts, name) => [...(parts || []).map(clean), clean(name)].map(encodeURIComponent).join('/');
const session = (env, s, path) => graph(env, `/drives/${s.drive}/root:/${path}:/createUploadSession`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }) });

/* ---------- حساب خدمة Google (اختياري) لإعادة تعيين كلمات المرور ---------- */
let gsa = { v: null, exp: 0 };
async function googleToken(env) {
  if (gsa.v && Date.now() < gsa.exp) return gsa.v;
  const sa = jparse(env.GOOGLE_SA || ''); if (!sa || !sa.private_key) fail('unavailable', 'إعادة التعيين تحتاج مفتاح حساب الخدمة في الخادم (GOOGLE_SA).', 501);
  const now = Math.floor(Date.now() / 1000);
  const head = b64urlEnc(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const body = b64urlEnc(enc.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = b64urlEnc(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + body)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + body + '.' + sig }) });
  const j = await r.json(); if (!r.ok) fail('internal', 'Google token: ' + (j.error_description || r.status), 502);
  gsa = { v: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 }; return gsa.v;
}

/* ---------- مستلمو الإشعار ---------- */
function recipients(key, users) {
  const act = users.filter(u => u.active !== false);
  if (key.startsWith('u:')) return act.filter(u => u.id === key.slice(2));
  if (key.startsWith('dept:')) return act.filter(u => u.role === 'head' && u.dept === key.slice(5));
  if (key === 'stk') return act.filter(u => u.role === 'board' || u.role === 'donor');
  if (key === 'stk:board') return act.filter(u => u.role === 'board');
  if (key === 'stk:donors') return act.filter(u => u.role === 'donor');
  if (key === 'aud') return act.filter(u => u.role === 'auditor');
  return act.filter(u => u.role === key);
}

/* ---------- العمليات ---------- */
const OPS = {
  // رفع مباشر حتى 4 ميغابايت: جسم الطلب هو الملف نفسه، والمسار في الرابط. لا يُعاد رابط الملف.
  async uploadEvidence(req, env, me, url) {
    if (!UPLOADERS.includes(me.role)) fail('permission-denied', 'لا تملك صلاحية رفع الشواهد.', 403);
    const parts = jparse(url.searchParams.get('parts') || '[]') || [], name = url.searchParams.get('name');
    const size = +(req.headers.get('content-length') || 0);
    if (!name || !req.body) fail('invalid-argument', 'ملف غير صالح.');
    if (size > MAX_DIRECT) fail('invalid-argument', 'الملف أكبر من حد الرفع المباشر.');
    const s = await spDrive(env); const buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_DIRECT) fail('invalid-argument', 'الملف أكبر من حد الرفع المباشر.');
    await graph(env, `/drives/${s.drive}/root:/${spPath(parts, name)}:/content?@microsoft.graph.conflictBehavior=rename`, { method: 'PUT', headers: { 'Content-Type': req.headers.get('content-type') || 'application/octet-stream' }, body: buf });
    return { ok: true };
  },
  // الملفات الأكبر: جلسة رفع مؤقتة يرفع إليها المتصفح الأجزاء مباشرة
  async evidenceSession(req, env, me) {
    if (!UPLOADERS.includes(me.role)) fail('permission-denied', 'لا تملك صلاحية رفع الشواهد.', 403);
    const { parts, name, size } = await req.json();
    if (!name || !(size > 0) || size > MAX_SESSION) fail('invalid-argument', 'حجم الملف غير مسموح (الحد 250 ميغابايت).');
    const s = await spDrive(env); const sess = await session(env, s, spPath(parts, name));
    return { uploadUrl: sess.uploadUrl };
  },
  async evidenceLink(req, env, me) {
    if (me.role !== 'admin') fail('permission-denied', 'فتح الملفات من صلاحية مدير النظام.', 403);
    const p = String((await req.json()).path || '').split('/').filter(Boolean); const name = p.pop();
    const s = await spDrive(env); const it = await graph(env, `/drives/${s.drive}/root:/${spPath(p, name)}`);
    return { webUrl: it.webUrl };
  },
  async resetPassword(req, env, me) {
    if (me.role !== 'admin') fail('permission-denied', 'من صلاحية مدير النظام.', 403);
    const { login, password } = await req.json();
    if (!login || !password || password.length < 8) fail('invalid-argument', 'بيانات ناقصة.');
    const email = login.includes('@') ? login.toLowerCase() : `${login.toLowerCase()}@${env.FB_PROJECT}.firebaseapp.com`;
    const gt = await googleToken(env), it = `https://identitytoolkit.googleapis.com/v1/projects/${env.FB_PROJECT}/accounts`;
    const lr = await fetch(it + ':lookup', { method: 'POST', headers: { Authorization: 'Bearer ' + gt, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: [email] }) });
    const lj = await lr.json(); const uid = lj.users && lj.users[0] && lj.users[0].localId; if (!uid) fail('not-found', 'المستخدم غير موجود في Firebase.', 404);
    const ur = await fetch(it + ':update', { method: 'POST', headers: { Authorization: 'Bearer ' + gt, 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: uid, password }) });
    if (!ur.ok) fail('internal', 'تعذّر تحديث كلمة المرور.', 502);
    // يُطلب منه التغيير عند الدخول التالي (بصلاحية مدير النظام نفسه)
    await fetch(fsBase(env) + 'members/' + encodeURIComponent(email) + '?updateMask.fieldPaths=mustChange', { method: 'PATCH', headers: { Authorization: 'Bearer ' + me.tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { mustChange: { booleanValue: true } } }) });
    return { ok: true };
  },
  async health(req, env) {
    let s = null; try { s = (await spDrive(env)).name; } catch (e) { s = null; }
    return { site: s, mail: env.MAIL_SENDER || null, reset: !!env.GOOGLE_SA };
  },
  // يرسل المتصفح الإشعارات الجديدة بعد حفظها. يتحقق الخادم أن كل إشعار محفوظ فعلًا في قاعدة البيانات،
  // وأن كاتبه هو المستخدم نفسه صاحب الطلب، ويُذكر اسمه في الرسالة، فلا يمكن انتحال إشعار باسم غيره.
  async notify(req, env, me, url, ctx) {
    if (!env.MAIL_SENDER) return { sent: 0 };
    const list = ((await req.json()).items || []).slice(0, 50);
    if (!list.length) return { sent: 0 };
    const st = await fsGet(env, me.tok, 'masar/state', ['notifs', 'users']); if (!st) fail('permission-denied', 'لا وصول للبيانات.', 403);
    const saved = jparse(st.notifs || '[]'), users = jparse(st.users || '[]') || [], cache = typeof caches !== 'undefined' ? caches.default : null;
    const notifs = Array.isArray(saved) ? saved : [];
    const sender = users.find(u => u.id === me.uid);
    const jobs = [];
    for (const n of list) {
      if (!n || typeof n.t !== 'string' || typeof n.to !== 'string' || typeof n.at !== 'string') continue;
      if (Math.abs(Date.now() - Date.parse(n.at)) > 30 * 60000) continue;               // حديث فقط
      const rec = notifs.find(x => x && x.at === n.at && x.t === n.t && x.to === n.to);
      if (!rec || !me.uid || rec.by !== me.uid) continue;                                 // محفوظ فعلًا وبقلم صاحب الطلب
      for (const u of recipients(n.to, users)) {
        if (!u.email) continue;
        const dk = cache && new Request('https://dedupe.masar/' + await sha(n.at + '|' + n.t + '|' + u.email));
        if (dk && await cache.match(dk)) continue;
        jobs.push(graph(env, `/users/${encodeURIComponent(env.MAIL_SENDER)}/sendMail`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saveToSentItems: false, message: {
          subject: 'مَسار: ' + n.t.slice(0, 90),
          body: { contentType: 'HTML', content: `<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px;line-height:1.8">مرحبًا ${escH(u.name || '')}،<br><br>${escH(n.t)}<br><span style="color:#666;font-size:12px">من: ${escH(sender ? sender.name : me.email)}</span><br><br><a href="${escH(env.APP_URL || '')}">افتح منصة مَسار</a><br><span style="color:#888;font-size:12px">رسالة آلية من منصة مَسار، لا ترد عليها.</span></div>` },
          toRecipients: [{ emailAddress: { address: u.email } }] } }) })
          .then(() => dk && cache.put(dk, new Response('1', { headers: { 'cache-control': 'max-age=86400' } })))
          .then(() => 1, e => { console.log('mail', u.email, e.message); return 0; }));
      }
    }
    const r = await Promise.all(jobs); return { sent: r.reduce((a, b) => a + b, 0) };
  },
};

function cors(env, req) {
  const o = req.headers.get('origin') || '', allow = String(env.ALLOWED_ORIGIN || 'https://qayd-sa.github.io').split(',').map(s => s.trim());
  return { 'Access-Control-Allow-Origin': allow.includes(o) ? o : allow[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}

export default {
  async fetch(req, env, ctx) {
    const h = cors(env, req); const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'GET' && url.pathname === '/') return json({ service: 'masar', ok: true });
    const op = OPS[url.pathname.replace(/^\/+/, '')];
    if (req.method !== 'POST' || !op) return json({ error: { code: 'not-found', message: 'عملية غير معروفة.' } }, 404);
    try { const me = await caller(req, env); return json(await op(req, env, me, url, ctx)); }
    catch (e) { const ae = e instanceof ApiError; if (!ae) console.log(e && e.stack); return json({ error: { code: ae ? e.code : 'internal', message: ae ? e.message : 'خطأ داخلي في الخادم.' } }, ae ? e.status : 500); }
  },
};
