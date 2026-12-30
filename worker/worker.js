/* خادم منصة مَسار على Cloudflare Workers (الخطة المجانية):
   رفع الشواهد إلى SharePoint، وإشعارات البريد عبر Microsoft 365، وإعادة تعيين كلمات المرور.
   ملف واحد بلا مكتبات، يمكن لصقه في محرر Cloudflare مباشرة.
   وضعان للدخول والبيانات:
   - Microsoft (الأساسي): الدخول بحساب Microsoft 365 (Entra ID)، والبيانات في ملف على SharePoint، والصلاحيات يفرضها هذا الخادم.
   - Firebase (السابق): يبقى مدعومًا حتى يكتمل الانتقال.
   المتغيرات (Settings ← Variables): MS_TENANT_ID, MS_CLIENT_ID, MS_SPA_CLIENT_ID (اختياري), SP_SITE_URL, SP_LIBRARY, DATA_FOLDER (اختياري),
     ADMIN_EMAILS, MAIL_SENDER, APP_URL, ALLOWED_ORIGIN, FB_PROJECT (لوضع Firebase فقط)
   الأسرار (Secret): MS_CLIENT_SECRET، واختياريًا GOOGLE_SA (لوضع Firebase فقط). */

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
  const pre = jparse(new TextDecoder().decode(b64url(String(tok).split('.')[1] || ''))) || {};
  if (!/^https:\/\/securetoken\.google\.com\//.test(String(pre.iss || ''))) return msCaller(tok, env);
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

/* ---------- وضع Microsoft: التحقق من دخول Entra ID ---------- */
let msKeys = { keys: null, exp: 0, tenant: '' };
async function entraKeys(env) {
  if (msKeys.keys && msKeys.tenant === env.MS_TENANT_ID && Date.now() < msKeys.exp) return msKeys.keys;
  const r = await fetch(`https://login.microsoftonline.com/${env.MS_TENANT_ID}/discovery/v2.0/keys`);
  if (!r.ok) fail('unavailable', 'تعذّر جلب مفاتيح Microsoft.', 503);
  msKeys = { keys: (await r.json()).keys, exp: Date.now() + 3600 * 1000, tenant: env.MS_TENANT_ID };
  return msKeys.keys;
}
async function verifyMsToken(tok, env) {
  if (!env.MS_TENANT_ID) fail('failed-precondition', 'إعدادات Microsoft ناقصة في الخادم.', 500);
  const p = String(tok || '').split('.'); if (p.length !== 3) fail('unauthenticated', 'سجّل الدخول أولًا.', 401);
  const h = jparse(new TextDecoder().decode(b64url(p[0]))), c = jparse(new TextDecoder().decode(b64url(p[1])));
  if (!h || !c || h.alg !== 'RS256') fail('unauthenticated', 'رمز دخول غير صالح.', 401);
  const jwk = (await entraKeys(env)).find(k => k.kid === h.kid); if (!jwk) fail('unauthenticated', 'رمز دخول غير معروف.', 401);
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(p[2]), enc.encode(p[0] + '.' + p[1]));
  const now = Date.now() / 1000, aud = env.MS_SPA_CLIENT_ID || env.MS_CLIENT_ID;
  const email = String(c.email || c.preferred_username || c.upn || '').toLowerCase();
  if (!ok || c.aud !== aud || c.tid !== env.MS_TENANT_ID || c.iss !== `https://login.microsoftonline.com/${env.MS_TENANT_ID}/v2.0`
      || !(c.exp > now) || !(c.nbf === undefined || c.nbf <= now + 300) || !email.includes('@'))
    fail('unauthenticated', 'انتهت الجلسة. ادخل مرة أخرى.', 401);
  return { ...c, email };
}

/* ---------- وضع Microsoft: البيانات في ملف على SharePoint ---------- */
const KEYS = ['users', 'acts', 'ev', 'tasks', 'recur', 'reqs', 'decisions', 'surveys', 'reports', 'changes', 'notifs', 'audit', 'snapshots', 'settings', 'imports', 'nextId', 'tId', 'rId', 'qId', 'dId', 'strategy', 'kpis', 'kpiVals', 'planner', 'tickets', 'budgets', 'fin', 'attendance', 'activity', 'leaves', 'awards', 'qreps', 'qsubs', 'gov', 'risks', 'meetings', 'coi', 'grants', 'impact', 'annual', 'noms', 'planVers', 'exports', 'ia', 'profiles', 'checkins', 'programs', 'donors', 'apps', 'clubs', 'social', 'jobs', 'dayck'];
// يكتبها الخادم وحده: الحضور عند الدخول، وسجل النشاط عند كل حفظ
const SERVER_ONLY = ['attendance', 'activity'];
// بيانات شخصية: كل مستخدم يقرأ ويكتب سجله فقط (معرّف السجل = معرّف المستخدم)
const PERSONAL = ['planner'];
// ملكية شخصية يراها الآخرون: الملف الشخصي (يقرؤه الجميع) والتحضير اليومي (يقرؤه من يرى الحضور). كلٌّ يكتب سجله فقط
const OWN = ['profiles', 'checkins'];
// معرّفات ثابتة يحددها المحتوى (دورة الربع وإدارتها): الإنشاء المتزامن يُدمج ولا يُكرّر
const FIXED_ID = ['qreps', 'qsubs', 'coi', 'noms', 'annual', 'dayck'];
// المرحلة 35: البرامج والمانحون والأندية والاستثمار الاجتماعي وبطاقات الوصف الوظيفي والروتين اليومي
const P35 = ['programs', 'donors', 'apps', 'clubs', 'social', 'jobs', 'dayck'];
const dataPath = env => [env.DATA_FOLDER || '_masar-data', 'state.json'].map(encodeURIComponent).join('/');
let stCache = { etag: null, data: null };
async function loadState(env) {
  const s = await spDrive(env);
  const r = await fetch(`https://graph.microsoft.com/v1.0/drives/${s.drive}/root:/${dataPath(env)}`, { headers: { Authorization: 'Bearer ' + await graphToken(env) } });
  if (r.status === 404) return { etag: null, data: null };
  if (!r.ok) fail('unavailable', 'تعذّر قراءة البيانات من SharePoint (' + r.status + ').', 503);
  const meta = await r.json();
  if (stCache.etag !== meta.eTag) {
    const c = await fetch(meta['@microsoft.graph.downloadUrl']);
    if (!c.ok) fail('unavailable', 'تعذّر تنزيل البيانات من SharePoint.', 503);
    stCache = { etag: meta.eTag, data: jparse(await c.text()) || {} };
  }
  return { etag: stCache.etag, data: stCache.data };
}
// يكتب الملف بشرط أنه لم يتغير منذ قراءته (If-Match)، فلا تضيع تعديلات مستخدم آخر
async function storeState(env, data, etag) {
  const s = await spDrive(env), body = JSON.stringify(data);
  const r = await fetch(`https://graph.microsoft.com/v1.0/drives/${s.drive}/root:/${dataPath(env)}:/content`, { method: 'PUT',
    headers: { Authorization: 'Bearer ' + await graphToken(env), 'Content-Type': 'application/json', ...(etag ? { 'If-Match': etag } : { 'If-None-Match': '*' }) }, body });
  if (r.status === 412 || r.status === 409) return null;
  if (!r.ok) fail('unavailable', 'تعذّر حفظ البيانات في SharePoint (' + r.status + ').', 503);
  const j = await r.json(); stCache = { etag: j.eTag, data }; return j.eTag;
}
async function msCaller(tok, env) {
  const claims = await verifyMsToken(tok, env), email = claims.email;
  const st = await loadState(env), users = (st.data && st.data.users) || [];
  let u = users.find(x => x && x.active !== false && String(x.email || '').toLowerCase() === email);
  const admins = String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
  if (!u && admins.includes(email)) u = users.find(x => x && x.role === 'admin' && x.active !== false) || { id: 'u_admin', role: 'admin', name: email };
  if (!u) fail('permission-denied', 'لا يوجد حساب في المنصة مرتبط بهذا البريد. تواصل مع مدير النظام.', 403);
  return { ms: true, tok, email, role: u.role, uid: u.id, name: u.name, st };
}

/* ---------- الصلاحيات على الخادم ---------- */
const STAFF = ['admin', 'exec', 'sup', 'head', 'member'];
const WRITE = {
  admin: KEYS,
  exec: KEYS.filter(k => !['users', 'settings'].includes(k)),
  sup: KEYS.filter(k => !['users', 'settings'].includes(k)),
  head: KEYS.filter(k => !['users', 'settings', 'reports', 'snapshots', 'imports', 'strategy', 'kpis'].includes(k)),
  member: ['tasks', 'reqs', 'ev', 'kpiVals', 'fin', 'tickets', 'qsubs', 'gov', 'risks', 'coi', 'noms', 'impact', 'grants', 'notifs', 'audit', 'nextId', 'tId', 'qId', 'exports', 'programs', 'donors', 'apps', 'clubs', 'social', 'dayck', ...PERSONAL, ...OWN],
  board: ['decisions', 'tasks', 'tickets', 'meetings', 'coi', 'notifs', 'audit', 'nextId', 'tId', 'dId', 'exports', ...PERSONAL, ...OWN],
  donor: ['surveys', 'tickets', 'notifs', 'audit', 'nextId', 'exports', ...PERSONAL, ...OWN],
  auditor: ['tasks', 'ev', 'kpiVals', 'fin', 'tickets', 'coi', 'notifs', 'audit', 'exports', 'ia', ...PERSONAL, ...OWN],
};
// ما لا تراه الأدوار الخارجية (المجلس والمانحون)
const HIDE = { board: ['audit', 'imports', 'reqs', 'changes', 'budgets', 'fin', 'noms', 'donors', 'apps', 'social', 'jobs', 'dayck'], donor: ['audit', 'imports', 'reqs', 'changes', 'budgets', 'fin', 'gov', 'risks', 'meetings', 'coi', 'noms', 'planVers', 'annual', 'ia', ...P35] };
function readView(me, data) {
  const out = {}; const hide = HIDE[me.role] || [];
  for (const k of KEYS) if (data && data[k] !== undefined && !hide.includes(k)) out[k] = data[k];
  for (const k of PERSONAL) if (Array.isArray(out[k])) out[k] = out[k].filter(x => x && x.id === me.uid);
  if (Array.isArray(out.tickets) && !isSupport(me, data)) out.tickets = out.tickets.filter(t => t && t.by === me.uid);   // طلب الدعم لصاحبه وفريق الدعم فقط
  // الحضور والنشاط والإجازات: الإدارة التنفيذية ومدير النظام والمراجع للكل، ومسؤول الإدارة لفريقه، وغيرهم لأنفسهم
  if (!['admin', 'exec', 'auditor'].includes(me.role)) {
    const users = (data && data.users) || [], u = users.find(x => x && x.id === me.uid);
    const team = me.role === 'head' ? new Set([me.uid, ...users.filter(x => x && (uDepts(u).includes(x.dept) || subTree(users, me.uid).includes(x.id))).map(x => x.id)]) : new Set([me.uid]);
    for (const k of ['attendance', 'activity', 'leaves', 'checkins', ...(me.role === 'sup' || hrHead(u) ? [] : ['dayck'])]) if (Array.isArray(out[k])) out[k] = out[k].filter(x => x && team.has(x.uid));
  }
  // المانحون والاستثمار الاجتماعي: فريق تنمية الموارد والإدارة والمراجع. وبطاقة الوظيفة لشاغلها ومن يديرها
  if (['head', 'member'].includes(me.role)) {
    const u = ((data && data.users) || []).find(x => x && x.id === me.uid);
    if (!uDepts(u).includes(GR_DEPT)) for (const k of ['donors', 'apps', 'social']) delete out[k];
    if (Array.isArray(out.jobs) && !hrHead(u)) out.jobs = out.jobs.filter(j => j && ((j.users || []).includes(me.uid) || (me.role === 'head' && uDepts(u).includes(j.dept))));
  }
  if (['board', 'donor'].includes(me.role)) {   // التقرير الربعي: المنشور لهم فقط
    const sh = me.role === 'board' ? 'board' : 'donors';
    out.qreps = (out.qreps || []).filter(x => x && x.status === 'published' && (x.shared || {})[sh]);
    const ok = new Set(out.qreps.map(x => x.id)); out.qsubs = (out.qsubs || []).filter(x => x && ok.has(x.q) && ['submitted', 'accepted'].includes(x.status));
  }
  // إقرارات تعارض المصالح: كل شخص يرى إقراره، والمتابعون يرون الكل
  if (Array.isArray(out.coi) && !['admin', 'exec', 'sup', 'auditor'].includes(me.role)) out.coi = out.coi.filter(x => x && (x.kind === 'camp' || x.uid === me.uid));
  // ترشيح الزملاء سري: لا يظهر المرشِّح وسببه إلا لصاحبه والإدارة التنفيذية
  if (Array.isArray(out.noms) && !['admin', 'exec'].includes(me.role)) out.noms = out.noms.map((x, i) => x && x.by === me.uid ? x : { id: 'NM-hidden-' + i, period: x && x.period, to: x && x.to });
  if (me.role === 'donor') {   // المانح: منحته فقط، والقصص المعتمدة ومؤشرات الأثر
    out.grants = (out.grants || []).filter(g => g && g.donor === me.uid);
    out.impact = (out.impact || []).filter(x => x && (x.kind === 'ind' || x.status === 'approved'));
  }
  // الملف الشخصي للمجلس والمانحين: الاسم والصورة والنبذة فقط، دون الجوال والتحويلة
  if (['board', 'donor'].includes(me.role) && Array.isArray(out.profiles)) out.profiles = out.profiles.map(p => p && p.id === me.uid ? p : p && { id: p.id, photo: p.photo, bio: p.bio, title: p.title });
  if (me.role === 'board') out.annual = (out.annual || []).filter(x => x && x.status === 'approved');
  // المراجعة الداخلية: المجلس يستلم التقارير المرسلة فقط، والخطة ومسوداتها للمراجع والإدارة
  if (me.role === 'board') out.ia = (out.ia || []).filter(x => x && x.kind === 'rep' && x.status === 'sent');
  // سجل التصدير: كامل لمدير النظام والتنفيذية والمشرف والمراجع، ولغيرهم سجلهم فقط
  if (Array.isArray(out.exports) && !['admin', 'exec', 'sup', 'auditor'].includes(me.role)) out.exports = out.exports.filter(x => x && x.uid === me.uid);
  if (hide.length && Array.isArray(out.users))
    out.users = out.users.map(u => u && u.id === me.uid ? u : { id: u.id, name: u.name, title: u.title, role: u.role, dept: u.dept, depts: u.depts, manager: u.manager, active: u.active });
  return out;
}
const hrHead = u => !!u && u.active !== false && u.role === 'head' && uDepts(u).includes('hr');
// فريق الدعم الفني: مدير النظام ومن يكلّفه في الإعدادات
const isSupport = (me, data) => me.role === 'admin' || (((data && data.settings) || {}).support || []).includes(me.uid);
const uDepts = u => u ? [u.dept, ...(u.depts || [])].filter(Boolean) : [];
function subTree(users, id) { const out = []; const walk = m => users.filter(u => u.manager === m && u.active !== false).forEach(u => { if (!out.includes(u.id)) { out.push(u.id); walk(u.id); } }); walk(id); return out; }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const without = (o, ks) => { const c = { ...o }; ks.forEach(k => delete c[k]); return c; };
function headScope(me, users, t) { const u = users.find(x => x.id === me.uid); return !!t && (uDepts(u).includes(t.dept) || t.asg === me.uid || subTree(users, me.uid).includes(t.asg)); }
const ownTask = (me, t) => !!t && (t.asg === me.uid || (t.collab || []).includes(me.uid) || (t.sup || []).includes(me.uid));
// الملف الشخصي: صورة مصغّرة (≤ 60 ألف حرف) ونصوص قصيرة، فلا يتضخم ملف البيانات
const profileOk = p => { if (p.photo != null && (typeof p.photo !== 'string' || p.photo.length > 60000 || (p.photo && !/^data:image\/(jpeg|png|webp);base64,/.test(p.photo)))) return false;
  return JSON.stringify(without(p, ['photo'])).length <= 8000; };
// التحضير: سجل واحد لكل يوم باسم صاحبه، يُنشأ اليوم نفسه بوقت الحضور الآن، ويُضاف إليه الانصراف مرة واحدة الآن. لا حذف ولا تعديل للأوقات السابقة
const CHK_SKEW = 15 * 60000;
function checkinOk(me, old, it, now) {
  if (!it || it.uid !== me.uid || it.id !== me.uid + '|' + it.d || it.d !== rDate(now)) return false;
  const near = iso => typeof iso === 'string' && Math.abs(Date.parse(iso) - now) <= CHK_SKEW;
  if (JSON.stringify(it).length > 1500) return false;
  if (!old) return near(it.in) && (it.out == null || (near(it.out) && it.out >= it.in));
  if (old.uid !== me.uid || old.in !== it.in || old.d !== it.d) return false;
  if (old.out) return old.out === it.out;
  return it.out == null || (near(it.out) && it.out >= it.in);
}
const EV_DECISION = ['status', 'accQty', 'reason', 'note', 'decidedAt', 'decidedBy', 'esc'];
const KV_DECISION = ['status', 'reason', 'decidedAt', 'decidedBy', 'esc'];
// متابعة المصروفات: الإدارة المالية ترفع الموازنة وتسجّل وتصرف، ومسؤولها يعتمد طلبات الصرف.
// الإدارة التنفيذية تعتمد طلبات مسؤول المالية نفسه والصرف الاستثنائي بعد موافقة المالية. لا يعتمد أحد طلبه
const FIN_DEPT = 'fin';
const PO_LOCK = ['amount', 'bg', 'party', 'iban', 'pm', 'by', 'decidedBy', 'decidedAt'], FD_USE = ['files', 'use', 'stl'];
const finTeam = (me, users, headOnly) => { if (!['head', 'member'].includes(me.role) || (headOnly && me.role !== 'head')) return false;
  const u = users.find(x => x && x.id === me.uid); return !!u && u.active !== false && uDepts(u).includes(FIN_DEPT); };
const slaH = data => { const h = +(data && data.settings && data.settings.slaHours); return h >= 12 && h <= 240 ? h : 72; }; // مهلة التصعيد بالساعات من إعدادات المنصة
const evOverdue = (e, data) => !!e.esc || (Date.now() - Date.parse(e.at)) / 36e5 >= slaH(data);
const evDept = (e, data) => ((data && data.acts) || []).find(a => a && a.id === e.act)?.dept;
function canItem(me, users, k, old, it, data) {
  if (PERSONAL.includes(k)) return (!old || old.id === me.uid) && (!it || it.id === me.uid);
  if (k === 'profiles') return me.role === 'admin' ? true : (!old || old.id === me.uid) && !!it && it.id === me.uid && profileOk(it);
  if (k === 'checkins') return me.role === 'admin' ? true : checkinOk(me, old, it, Date.now());
  if (k === 'dayck') return me.role === 'admin' || dayckOk(me, old, it, Date.now());
  const r = me.role; if (r === 'admin') return true;
  const create = !old, del = !it;
  if (k === 'tickets') {
    if (isSupport(me, data)) return !!it || r === 'admin';
    if (!old) return !!it && it.by === me.uid && it.status === 'new' && (it.thread || []).every(m => m && m.by === me.uid);
    if (!it || old.by !== me.uid) return false;
    const T = ['thread', 'status', 'rating', 'up'];
    if (!same(without(old, T), without(it, T)) || !same((it.thread || []).slice(0, (old.thread || []).length), old.thread || [])) return false;
    if (!(it.thread || []).slice((old.thread || []).length).every(m => m && m.by === me.uid)) return false;
    return it.status === old.status || (it.status === 'cancelled' && !['done', 'rejected'].includes(old.status)) || (it.status === 'review' && ['done', 'rejected'].includes(old.status));
  }
  if (k === 'qreps' || k === 'qsubs') return qrCan(me, users, k, old, it, data);
  if (k === 'gov') {   // الحوكمة: التنفيذية والمشرف يديرون الخطة، ومسؤولو الحوكمة المكلّفون يجيبون عن التقييم الذاتي فقط
    if (['exec', 'sup'].includes(r)) return true;
    if (!it || it.kind !== 'sa' || it.id !== 'GS-' + it.year || (old && old.id !== it.id)) return false;
    const pl = (data.gov || []).find(x => x && x.id === 'GP-' + it.year);
    if (!pl || !(pl.officers || []).includes(me.uid)) return false;
    const F = ['ans', 'fin', 'at', 'by']; return !old || same(without(old, F), without(it, F));
  }
  if (['risks', 'meetings', 'coi', 'grants', 'impact', 'annual', 'noms'].includes(k)) return govCan(me, users, k, old, it, data);
  if (P35.includes(k)) return p35Can(me, users, k, old, it, data);
  // سجل التصدير: إضافة فقط، وكل شخص يسجّل عملياته هو
  if (k === 'exports') return create && !!it && it.uid === me.uid && /^EX-[a-z0-9]+-/.test(String(it.id)) && String(it.id).endsWith('-' + me.uid) && typeof it.at === 'string';
  // المراجعة الداخلية والالتزام: يكتبها المراجع وحده، والتقرير المرسل للمجلس لا يُعدّل ولا يُحذف
  if (k === 'ia') { if (r !== 'auditor') return false; if (old && old.kind === 'rep' && old.status === 'sent') return false;
    if (del) return old.kind === 'task'; return ['task', 'rep'].includes(it.kind) && (!old || old.kind === it.kind) && (it.kind !== 'rep' || it.id === 'IAR-' + it.q); }
  if (del && k === 'leaves') return r === 'exec';
  if (del) return ['exec'].includes(r) && !['decisions', 'surveys', 'budgets', 'fin'].includes(k) || (r === 'sup' && ['acts', 'snapshots', 'reports', 'kpis'].includes(k));
  switch (k) {
    case 'tasks':
      if (r === 'exec' || r === 'sup') return true;
      // المهمة المشتركة: مسؤول الإدارة القائدة يُنشئ مهمة مشاركة غير مسندة في الإدارة الشريكة، ويتولاها مسؤولها
      if (r === 'head' && create && it.src === 'shared') { const lead = (data.tasks || []).find(x => x && x.id === it.lead); return !!lead && lead.src !== 'shared' && headScope(me, users, lead) && lead.dept !== it.dept && (!it.asg || users.some(x => x && x.id === it.asg && x.role === 'head' && uDepts(x).includes(it.dept))); }
      if (create && autoTask(me, users, it, data)) return true;
      if (r === 'head' && !create && old.prog && progTeam(me, users, (data.programs || []).find(p => p && p.id === old.prog)) && it.prog === old.prog && it.rk === old.rk) return true;
      if (r === 'head') return create ? headScope(me, users, it) : headScope(me, users, old) && headScope(me, users, it);
      if (r === 'member' && !create && old.rk && autoTask(me, users, old, data) && same(without(old, AUTO_F), without(it, AUTO_F))) return true;
      if (r === 'member') return !create && ownTask(me, old) && ['asg', 'dept', 'due', 'src', 'rec', 'rk'].every(f => same(old[f], it[f]));
      if (r === 'board') return create && it.src === 'board';
      if (r === 'auditor') return !create && same(without(old, ['notes', 'hist']), without(it, ['notes', 'hist']))
        && same((it.notes || []).slice(0, (old.notes || []).length), old.notes || []) && (it.notes || []).slice((old.notes || []).length).every(n => n && n.by === me.uid);
      return false;
    case 'reqs':
      if (r === 'exec') return true;
      if (create) return STAFF.includes(r) && (r === 'sup' || it.by === me.uid);
      if (r === 'head') return old.by === me.uid || old.appr === me.uid || old.appr === 'self' && headScope(me, users, { dept: '', asg: old.by });
      if (r === 'member') return old.by === me.uid && old.status === it.status;
      return false;
    case 'decisions': {   // المجلس يصدر القرار، والتنفيذية تُسنده وتُزمّنه دون تغيير نصه
      const D = ['text', 'by', 'at', 'act'], pick = o => D.map(f => o && o[f]);
      if (r === 'board') return it.by === me.uid && it.status === 'pending_exec' && !(it.emps || []).length && (create || (old.by === me.uid && old.status === 'pending_exec'));
      if (r === 'exec') return !create && same(pick(old), pick(it));
      return false;
    }
    case 'surveys': return r === 'donor' && it.by === me.uid && (create || old.by === me.uid);
    case 'ev': {
      if (['exec', 'sup'].includes(r)) return true;
      if (create) return ['head', 'member'].includes(r);
      const onlyEsc = same(without(old, ['esc']), without(it, ['esc']));
      if (STAFF.includes(r) && onlyEsc) return true;                                   // تسجيل التصعيد بعد 72 ساعة
      const u = users.find(x => x.id === me.uid);
      if (r === 'head' && it.superseded && uDepts(u).includes(evDept(old, data)) &&         // إحلال نسخة جديدة
          same(without(old, ['superseded', 'status', 'decidedAt']), without(it, ['superseded', 'status', 'decidedAt'])) && ['submitted', 'returned', 'replaced'].includes(it.status)) return true;
      if (r === 'auditor') return old.status === 'submitted' && !old.superseded && evOverdue(old, data)
        && same(without(old, EV_DECISION), without(it, EV_DECISION));
      return false;
    }
    case 'acts': case 'changes': case 'recur': {
      if (['exec', 'sup'].includes(r)) return true;
      const u = users.find(x => x.id === me.uid);
      if (k === 'recur' && hrHead(u) && it.job && (create || old.job === it.job)) return (data.jobs || []).some(j => j && j.id === it.job) || create;   // تفعيل بطاقة وظيفية من الموارد البشرية
      return r === 'head' && uDepts(u).includes((it || old).dept) && (create || uDepts(u).includes(old.dept)) && (k !== 'changes' || create || same(old.status, it.status));
    }
    case 'reports': case 'snapshots': case 'kpis': return ['exec', 'sup'].includes(r);
    case 'budgets': return finTeam(me, users, true);
    case 'fin': {
      const byFinHead = o => { const u = users.find(x => x && x.id === (o && o.by)); return !!u && u.role === 'head' && uDepts(u).includes(FIN_DEPT); };
      const isFH = finTeam(me, users, true), isFT = finTeam(me, users);
      if (create) {
        if (isFT) return it.by === me.uid && (it.kind === 'in' ? it.status === 'rec' : ['pending', 'paid'].includes(it.status));
      } else if (old.status !== it.status && ['pending', 'escal'].includes(old.status)) {
        if (it.status === 'cancelled') return old.by === me.uid || isFT;
        if (old.by === me.uid || !['approved', 'rejected', 'escal'].includes(it.status)) return false;            // لا يعتمد أحد طلبه
        if (old.status === 'escal') return r === 'exec' && it.status !== 'escal';                              // الصرف الاستثنائي: الاعتماد النهائي للتنفيذية
        if (byFinHead(old)) return r === 'exec' && it.status !== 'escal';                                      // طلب مسؤول المالية نفسه
        if (!isFH) return false;
        return old.basis === 'extra' ? it.status !== 'approved' : it.status !== 'escal';                       // الاستثنائي يُحال للتنفيذية بعد موافقة المالية
      } else if (old.status !== it.status) {
        if (!isFT || old.status !== 'approved') return false;
        if (it.status === 'pending') return it.by === old.by;                                                  // إعادة أمر الصرف للاعتماد قبل صرفه
        return it.status === 'paid' && PO_LOCK.every(f => f === 'amount' || same(old[f], it[f])) && (+it.amount || 0) <= (+old.amount || 0) + 0.001;   // لا يُصرف أكثر من المعتمد ولا لمستفيد آخر
      } else if (isFT) return old.status !== 'approved' || PO_LOCK.every(f => same(old[f], it[f]));            // أمر الصرف المعتمد لا يُعدّل إلا بإعادته للاعتماد
      if (r === 'exec') return false;
      if (!['head', 'member'].includes(r)) return false;
      const u = users.find(x => x && x.id === me.uid), b = ((data && data.budgets) || []).find(x => x && x.id === (it || old).bg);
      const mine = !!b && !b.closed && (b.owner === me.uid || (r === 'head' && uDepts(u).includes(b.dept)));
      if (create) return mine && it.by === me.uid && it.kind === 'out' && it.status === 'pending';
      if (old.feed && old.status === 'paid' && (mine || old.by === me.uid) && same(without(old, FD_USE), without(it, FD_USE)))   // تسوية التغذية بفواتيرها، ولا تُعدَّل بعد إقفالها
        return !old.stl || (same(old.use, it.use) && same(without(old.stl, ['k']), without(it.stl || {}, ['k'])));
      if (old.by !== me.uid) return false;
      if (same(without(old, ['files']), without(it, ['files']))) return true;                    // إرفاق فاتورة لطلبه
      return old.status === 'pending' && ['pending', 'cancelled'].includes(it.status) && it.by === me.uid && it.kind === 'out' && it.bg === old.bg && mine;
    }
    case 'leaves': case 'awards': return r === 'exec';
    case 'kpiVals': {
      const k = ((data && data.kpis) || []).find(x => x && x.id === (it || old).kpi), u = users.find(x => x.id === me.uid);
      const owner = !!k && ((r === 'head' && (uDepts(u).includes(k.dept) || k.owner === me.uid)) || (r === 'member' && k.owner === me.uid));
      if (['exec', 'sup'].includes(r)) return create ? it.by === me.uid : !(old.status === 'submitted' && it.status === 'approved' && old.by === me.uid);   // لا يعتمد قيمة أدخلها بنفسه
      if (create) return owner && it.by === me.uid && it.status === 'submitted';
      if (STAFF.includes(r) && same(without(old, ['esc']), without(it, ['esc']))) return true;
      if (owner && it.superseded && ['replaced', 'returned', 'submitted'].includes(it.status) && same(without(old, ['superseded', 'status', 'decidedAt']), without(it, ['superseded', 'status', 'decidedAt']))) return true;
      if (r === 'auditor') return old.status === 'submitted' && !old.superseded && old.by !== me.uid && ['approved', 'returned'].includes(it.status)
        && same(without(old, KV_DECISION), without(it, KV_DECISION));
      return false;
    }
    default: return ['exec', 'sup'].includes(r);
  }
}
// ---------- المرحلة 35 ----------
// الروتين اليومي: سجل واحد لكل شخص في الشهر، ويُعدّل يومه الحالي فقط
function dayckOk(me, old, it, now) {
  const today = rDate(now), m = today.slice(0, 7), dd = today.slice(8);
  if (!it || !['exec', 'sup', 'head', 'member'].includes(me.role) || it.uid !== me.uid || it.id !== me.uid + '|' + m || it.m !== m || !it.d || typeof it.d !== 'object') return false;
  if (!Array.isArray(it.d[dd] || []) || JSON.stringify(it).length > 12000) return false;
  return same(without((old && old.d) || {}, [dd]), without(it.d, [dd]));
}
const PG_FLOW = ['idea', 'charter', 'run', 'close', 'post', 'done'];
const PG_MAN = { idea: ['age', 'bud', 'imp'], charter: ['sign', 'part', 'base', 'adv'], run: [], close: ['inv', 'ast'], post: [] };   // بنود يؤكدها مدير البرنامج
const PG_GATE = ['stage', 'gates', 'hold', 'open', 'runAt', 'closeAt', 'postAt', 'by', 'at'];
const PG_PLAN = ['steps', 'start', 'end', 'budget'];
const AUTO_F = ['title', 'due', 'dept', 'asg', 'owner', 'status', 'doneAt', 'rej', 'hist'];
const isMgr = r => ['exec', 'sup'].includes(r);
const pmoHead = u => !!u && u.active !== false && u.role === 'head' && uDepts(u).includes('pmo');
function progTeam(me, users, p) {
  const u = users.find(x => x && x.id === me.uid); if (!p || !u || u.active === false) return false;
  return isMgr(me.role) || pmoHead(u) || (['head', 'member'].includes(me.role) && p.manager === me.uid) || (me.role === 'head' && uDepts(u).includes(p.dept));
}
// مهام تولّدها البرامج والأندية وطلبات الدعم والفرص: يُنشئها من يملك السجل المصدر فقط، ورمزها يبدأ برقم السجل
function autoTask(me, users, it, data) {
  const u = users.find(x => x && x.id === me.uid); if (!u || u.active === false || !['head', 'member'].includes(me.role)) return false;
  const from = String((it && it.rk) || '').split('|')[0]; if (!from || it.act) return false;
  if (it.asg && !users.some(x => x && x.id === it.asg && x.active !== false)) return false;
  if (it.src === 'program') return it.prog === from && progTeam(me, users, (data.programs || []).find(p => p && p.id === from));
  if (it.src === 'club') { const c = (data.clubs || []).find(x => x && x.id === from); return it.club === from && (c ? c.owner === me.uid || (me.role === 'head' && uDepts(u).includes('prj')) : me.role === 'head' && uDepts(u).includes('prj')) && it.dept === 'prj'; }
  if (it.src === 'app' || it.src === 'social') return it.dept === GR_DEPT && uDepts(u).includes(GR_DEPT) && (it.src === 'app' ? it.app : it.soc) === from;
  return false;
}
function p35Can(me, users, k, old, it, data) {
  const r = me.role, del = !it, u = users.find(x => x && x.id === me.uid), live = !!u && u.active !== false, mine = d => live && uDepts(u).includes(d);
  if (k === 'programs') {
    if (del) return r === 'exec' && ['idea', 'stopped'].includes(old.stage);
    const gate = isMgr(r) || pmoHead(u);
    if (!old) return it.stage === 'idea' && !(it.gates || []).length && (gate || (r === 'head' && mine(it.dept)));
    if (!progTeam(me, users, old)) return false;
    const a = PG_FLOW.indexOf(old.stage), b = PG_FLOW.indexOf(it.stage), hist = same((it.gates || []).slice(0, (old.gates || []).length), old.gates || []);
    if (!gate) {   // فريق البرنامج: لا يغيّر المرحلة ولا القرارات، ولا الخطة بعد اعتمادها
      if (!PG_GATE.every(f => same(old[f], it[f])) || (it.dept !== old.dept && !mine(it.dept))) return false;
      if ((it.chg || []).some(c => { const o = (old.chg || []).find(x => x.id === c.id); return o ? !same(o, c) : c.st !== 'pending'; }) || (it.chg || []).length < (old.chg || []).length) return false;
      if (['done', 'stopped'].includes(old.stage)) return false;
      const openPlan = a <= 1 || (old.open && old.open >= rDate(Date.now()));
      return openPlan || PG_PLAN.every(f => same(old[f], it[f]));
    }
    if (!hist) return false;
    if (it.stage === old.stage) return true;
    if ((it.gates || []).length !== (old.gates || []).length + 1) return false;
    if (it.stage === 'stopped') return true;
    const ck = (it.ck || {})[old.stage] || {};
    return a >= 0 && b === a + 1 && PG_MAN[old.stage].every(x => ck[x] === true) && (old.stage !== 'charter' || ((it.steps || []).length >= 3 && (it.risks || []).length > 0 && !!it.manager));
  }
  if (['donors', 'apps', 'social'].includes(k)) {
    if (k === 'donors' && it && it.cred && Object.keys(it.cred).some(f => !['acc', 'holder', 'chg', 'where'].includes(f))) return false;   // لا تُحفظ كلمات المرور في المنصة
    if (isMgr(r)) return !del || r === 'exec';
    return !del && ['head', 'member'].includes(r) && mine(GR_DEPT);
  }
  if (k === 'clubs') {
    if (isMgr(r)) return !del || r === 'exec';
    if (del) return false;
    return (r === 'head' && mine('prj')) || (!!old && live && ['head', 'member'].includes(r) && old.owner === me.uid && it.owner === old.owner);
  }
  if (k === 'jobs') { if (isMgr(r)) return !del || r === 'exec'; if (del) return false; return hrHead(u) || (r === 'head' && !!it.dept && mine(it.dept) && (!old || mine(old.dept))); }
  return false;
}
// المرحلة 15–17: سجل المخاطر، اجتماعات المجلس، تعارض المصالح، المنح، الأثر، التقرير السنوي، ترشيح الزملاء
const GR_DEPT = 'frd';
const riyadhMonth = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 7);
function govCan(me, users, k, old, it, data) {
  const r = me.role, del = !it, x = it || old, u = users.find(y => y && y.id === me.uid);
  const live = !!u && u.active !== false, mine = d => live && uDepts(u).includes(d);
  if (k === 'noms') {
    if (del) return r === 'exec';
    const to = users.find(y => y && y.id === it.to);
    return ['head', 'member'].includes(r) && live && it.by === me.uid && it.id === 'NM-' + it.period + '-' + me.uid && it.period === riyadhMonth()
      && !!to && to.id !== me.uid && to.active !== false && ['head', 'member'].includes(to.role) && (!old || old.by === me.uid);
  }
  if (k === 'coi') {
    if (del) return false;
    if (it.kind === 'camp') return ['exec', 'sup'].includes(r) && it.id === 'CC-' + it.year && (!old || old.kind === 'camp');
    const camp = (data.coi || []).find(c => c && c.id === 'CC-' + it.year && c.kind === 'camp');
    return it.kind === 'decl' && it.uid === me.uid && it.id === 'CI-' + it.year + '-' + me.uid && (!old || old.uid === me.uid) && !!camp && (camp.roles || []).includes(r);
  }
  if (['exec', 'sup'].includes(r) && k !== 'annual') return !del || r === 'exec';
  switch (k) {
    case 'risks': {
      if (del) return false;
      if (r === 'head' && mine(it.dept) && (!old || mine(old.dept))) return true;
      // مالك الخطر يسجّل المراجعة والتحديث فقط
      const F = ['rev', 'status', 'hist'];
      return !!old && old.owner === me.uid && same(without(old, F), without(it, F)) && it.status !== 'closed'
        && same((it.hist || []).slice(0, (old.hist || []).length), old.hist || []);
    }
    case 'meetings': {
      if (r !== 'board' || !old || del || !(old.members || []).includes(me.uid)) return false;
      const F = ['agenda', 'sign', 'status', 'approvedAt'];
      if (!same(without(old, F), without(it, F))) return false;
      const oa = old.agenda || [], na = it.agenda || [];
      if (!same(na.slice(0, oa.length), oa) || (na.length > oa.length && (old.status !== 'scheduled' || !na.slice(oa.length).every(a => a && a.by === me.uid)))) return false;
      const os = old.sign || {}, ns = it.sign || {};
      if (Object.keys(os).some(id => os[id] !== ns[id])) return false;
      const added = Object.keys(ns).filter(id => !(id in os));
      if (added.length && (old.status !== 'minutes' || added.some(id => id !== me.uid))) return false;
      if (it.status === old.status) return same(old.approvedAt, it.approvedAt);
      const need = Math.floor((old.members || []).length / 2) + 1, n = (old.members || []).filter(id => ns[id]).length;
      return old.status === 'minutes' && it.status === 'approved' && n >= need;
    }
    case 'grants':
      return !del && ['head', 'member'].includes(r) && mine(GR_DEPT);
    case 'impact':
      if (del || !['head', 'member'].includes(r) || !mine(it.dept) || (old && !mine(old.dept))) return false;
      return it.kind === 'ind' || (it.status === 'draft' && same(old && old.appBy, it.appBy));
    case 'annual':
      if (del) return false;
      if (r === 'exec') return true;
      return r === 'sup' && it.status !== 'approved' && (!old || old.status !== 'approved') && !it.appBy;
  }
  return false;
}
// تكرار المهام الآلية (المتكررة وتوزيع السنة) من أكثر من جهاز
// التقرير الربعي: المشرف والتنفيذية يديرون الدورة، والتنفيذية وحدها تعتمد وتنشر.
// مسؤول الإدارة يعبّئ مدخلات إداراته ويرفعها، والموظف يكتب مسودة إدارته فقط، ما دامت الدورة مفتوحة
const QR_REVIEW = ['decBy', 'decAt', 'rnote'];
function qrCan(me, users, k, old, it, data) {
  const r = me.role; if (r === 'admin') return true;
  if (k === 'qreps') {
    if (!['exec', 'sup'].includes(r)) return false;
    if (!it) return true;
    const st = it.status, was = old ? old.status : null;
    if (r === 'sup' && (['approved', 'published'].includes(st) && st !== was || ['approved', 'published'].includes(was) && !same(old, it))) return false;
    return true;
  }
  if (!it) return ['exec', 'sup'].includes(r);
  if (['exec', 'sup'].includes(r)) return true;
  if (!['head', 'member'].includes(r)) return false;
  const u = users.find(x => x && x.id === me.uid); if (!u || u.active === false) return false;
  const rep = (data.qreps || []).find(x => x && x.id === it.q);
  if (!rep || rep.status !== 'open' || it.id !== it.q + '|' + it.dept || !(rep.depts || []).includes(it.dept)) return false;
  if (!(r === 'head' ? uDepts(u) : [u.dept]).includes(it.dept)) return false;
  if (old && (old.dept !== it.dept || old.q !== it.q || ['accepted', 'submitted'].includes(old.status))) return false;
  if (!(r === 'head' ? ['draft', 'submitted', 'returned'] : ['draft', 'returned']).includes(it.status)) return false;
  if (it.status === 'returned' && (!old || old.status !== 'returned')) return false;
  return QR_REVIEW.every(f => same((old || {})[f], it[f]));
}
function duplicate(k, arr, it) {
  if (k !== 'tasks') return false;
  if (it.rk) return arr.some(t => t && t.rk === it.rk);
  if (it.src === 'dist') return arr.some(t => t && t.src === 'dist' && t.dept === it.dept && t.year === it.year);
  return false;
}
const COUNTER = { T: 'tId', Q: 'qId', BD: 'dId', E: 'nextId' };
function freshId(out, k, id) {
  const m = /^([A-Z]+)(\d+)$/.exec(id); if (!m) return id + '_' + Date.now().toString(36);
  const nums = (out[k] || []).map(x => (new RegExp('^' + m[1] + '(\\d+)$').exec(x && x.id || '') || [])[1]).filter(Boolean).map(Number);
  const n = Math.max(+m[2], ...nums) + 1; if (COUNTER[m[1]]) out[COUNTER[m[1]]] = Math.max(+out[COUNTER[m[1]]] || 0, n + 1);
  return m[1] + n;
}
const nKey = n => n && JSON.stringify([n.at, n.t, n.to]);
// يطبّق تعديلات المستخدم على أحدث نسخة من البيانات، ويتجاهل ما ليس من صلاحيته
function applyOps(me, data, ops) {
  const out = JSON.parse(JSON.stringify(data || {})), ignored = [], idMap = {}, W = WRITE[me.role] || [];
  const users = out.users || [];
  const list = (Array.isArray(ops) ? ops : []).filter(o => o && KEYS.includes(o.k)).sort((a, b) => KEYS.indexOf(a.k) - KEYS.indexOf(b.k));
  for (const op of list) {
    const k = op.k;
    if (SERVER_ONLY.includes(k) || !W.includes(k)) { ignored.push(k); continue; }
    if ('set' in op) {
      const cur = out[k];
      if (typeof op.set === 'number' && (typeof cur === 'number' || cur === undefined)) out[k] = Math.max(+cur || 0, op.set);
      else if (me.role === 'admin') out[k] = op.set;
      else if (['reports', 'strategy'].includes(k) && op.set && typeof op.set === 'object' && !Array.isArray(op.set)) out[k] = op.set;   // التقارير الشهرية وبيانات الخطة: المشرف والتنفيذية
      else ignored.push(k);
      continue;
    }
    const arr = Array.isArray(out[k]) ? out[k].slice() : [];
    if (op.up || op.del) {
      for (const id of op.del || []) {
        const i = arr.findIndex(x => x && x.id === id); if (i < 0) continue;
        if (canItem(me, users, k, arr[i], null, out)) arr.splice(i, 1); else ignored.push(k + ':' + id);
      }
      for (let it of op.up || []) {
        if (!it || typeof it !== 'object' || typeof it.id !== 'string') continue;
        let i = arr.findIndex(x => x && x.id === it.id);
        const isNew = (op.new || []).includes(it.id);
        if (isNew && duplicate(k, arr, it)) continue;
        if (isNew && i >= 0 && !PERSONAL.includes(k) && !OWN.includes(k) && !FIXED_ID.includes(k)) { const nid = freshId(out, k, it.id); idMap[it.id] = nid; it = { ...it, id: nid }; i = -1; }
        const old = i >= 0 ? arr[i] : null;
        if (canItem(me, users, k, old, it, out)) { if (old) arr[i] = it; else arr.push(it); } else ignored.push(k + ':' + it.id);
      }
      out[k] = arr; continue;
    }
    // مصفوفات بلا معرّف: الإشعارات وسجل التدقيق وسجل الاستيراد
    const add = (op.add || []).filter(x => x && typeof x === 'object'), rm = (op.rm || []).filter(x => x && typeof x === 'object');
    if (me.role === 'admin' && k !== 'notifs') {
      for (const x of rm) { const i = arr.findIndex(y => same(y, x)); if (i >= 0) arr.splice(i, 1); }
      arr.push(...add); out[k] = arr; continue;
    }
    if (k === 'notifs') {
      const used = new Set();
      for (const x of rm) {   // التعليم كمقروء: يضيف المستخدم نفسه إلى readBy فقط
        const y = add.find((a, j) => !used.has(j) && nKey(a) === nKey(x) && (used.add(j), true));
        if (!y) { if (me.role === 'admin') { const i = arr.findIndex(z => nKey(z) === nKey(x)); if (i >= 0) arr.splice(i, 1); } else ignored.push('notifs:rm'); continue; }
        const s = arr.find(z => nKey(z) === nKey(x)); if (!s) continue;
        if ((y.readBy || []).includes(me.uid) && !(s.readBy || []).includes(me.uid)) s.readBy = [...(s.readBy || []), me.uid];
      }
      add.forEach((x, j) => {
        if (used.has(j)) return;
        if (arr.some(z => nKey(z) === nKey(x))) return;
        const link = x.link && x.link.task && idMap[x.link.task] ? { ...x.link, task: idMap[x.link.task] } : x.link || null;
        arr.push({ to: String(x.to || ''), t: String(x.t || ''), at: String(x.at || ''), readBy: [], link, by: me.uid });
      });
      out[k] = arr.slice(-3000); continue;
    }
    if (rm.length && !['exec'].includes(me.role)) ignored.push(k + ':rm');
    else for (const x of rm) { const i = arr.findIndex(y => same(y, x)); if (i >= 0) arr.splice(i, 1); }
    arr.push(...add); out[k] = arr;
  }
  return { data: out, ignored, idMap };
}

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
  if (key.startsWith('dept:')) return act.filter(u => u.role === 'head' && (u.dept === key.slice(5) || (u.depts || []).includes(key.slice(5))));
  if (key === 'stk') return act.filter(u => u.role === 'board' || u.role === 'donor');
  if (key === 'stk:board') return act.filter(u => u.role === 'board');
  if (key === 'stk:donors') return act.filter(u => u.role === 'donor');
  if (key === 'aud') return act.filter(u => u.role === 'auditor');
  return act.filter(u => u.role === key);
}

/* ---------- الحضور وسجل النشاط ---------- */
const RIYADH = 3 * 36e5;
const rDate = ms => new Date(ms + RIYADH).toISOString().slice(0, 10);
const attCfg = data => ({ roles: ['member', 'head'], hours: 24, weekend: [5, 6], holidays: [], alertTo: ['exec', 'admin', 'head'], email: true, ...(((data && data.settings) || {}).att || {}) });
// يسجّل الدخول اليومي وآخر ظهور (مرة كل 10 دقائق على الأكثر) داخل البيانات نفسها
function touch(data, me, ms) {
  if (!me || !me.uid || !data) return false;
  const d = rDate(ms), id = me.uid + '|' + d, at = new Date(ms).toISOString();
  const att = Array.isArray(data.attendance) ? data.attendance : (data.attendance = []);
  const r = att.find(x => x && x.id === id);
  if (r && ms - Date.parse(r.last) < 10 * 60000) return false;
  if (r) { r.last = at; r.n = (r.n || 1) + 1; } else att.push({ id, uid: me.uid, d, first: at, last: at, n: 1 });
  const cut = rDate(ms - 120 * 864e5); data.attendance = att.filter(x => x && (x.d || '9') >= cut || String(x.id).startsWith('alert|'));
  if (Array.isArray(data.checkins)) { const c2 = rDate(ms - 400 * 864e5); data.checkins = data.checkins.filter(x => x && (x.d || '9') >= c2); }
  return true;
}
function logActivity(data, me, ops, ms) {
  const keys = [...new Set((ops || []).map(o => o && o.k).filter(k => KEYS.includes(k) && !SERVER_ONLY.includes(k) && !['notifs', 'audit', 'nextId', 'tId', 'rId', 'qId', 'dId'].includes(k)))];
  if (!keys.length) return;
  const n = (ops || []).reduce((a, o) => a + ((o && (o.up || []).length) || 0) + ((o && (o.del || []).length) || 0) + ((o && o.set) ? 1 : 0), 0);
  const act = Array.isArray(data.activity) ? data.activity : [];
  act.push({ at: new Date(ms).toISOString(), uid: me.uid, k: keys, n });
  const cut = new Date(ms - 90 * 864e5).toISOString(); data.activity = act.filter(x => x && x.at >= cut).slice(-4000);
}
const onLeave = (data, uid, d) => (data.leaves || []).some(l => l && l.uid === uid && l.from <= d && d <= l.to);
// ساعات العمل منذ آخر دخول، دون أيام العطلة الأسبوعية والرسمية وإجازات الموظف
function workHoursSince(data, uid, lastMs, nowMs, cfg) {
  let h = 0; const lim = cfg.hours + 1;
  for (let t = lastMs; t + 36e5 <= nowMs && h < lim; t += 36e5) {
    const d = rDate(t), wd = new Date(t + RIYADH).getUTCDay();
    if (cfg.weekend.includes(wd) || cfg.holidays.includes(d) || onLeave(data, uid, d)) continue;
    h++;
  }
  return h;
}
async function attendanceScan(env) {
  if (!env.MS_TENANT_ID || !env.SP_SITE_URL) return { sent: 0 };
  for (let n = 0; n < 3; n++) {
    const st = await loadState(env); if (!st.data) return { sent: 0 };
    const d = JSON.parse(JSON.stringify(st.data)), cfg = attCfg(d), nowMs = Date.now(), now = new Date(nowMs).toISOString(), out = [], mails = [];
    if (cfg.off) return { sent: 0 };
    const att = d.attendance || (d.attendance = []);
    const since = Date.parse(cfg.since || '') || null;
    for (const u of d.users || []) {
      if (!u || u.active === false || !cfg.roles.includes(u.role)) continue;
      const recs = att.filter(x => x && x.uid === u.id && x.last && !String(x.id).startsWith('alert|'));
      const lastMs = recs.length ? Math.max(...recs.map(x => Date.parse(x.last))) : since;
      if (!lastMs) continue;
      const aid = 'alert|' + u.id, ar = att.find(x => x && x.id === aid), lastIso = new Date(lastMs).toISOString();
      if (ar && ar.last === lastIso) continue;                                        // نُبّه على هذا الغياب من قبل
      if (workHoursSince(d, u.id, lastMs, nowMs, cfg) < cfg.hours) continue;
      if (ar) { ar.last = lastIso; ar.at = now; } else att.push({ id: aid, uid: u.id, last: lastIso, at: now });
      const t = `لم يدخل ${u.name} إلى المنصة منذ ${cfg.hours} ساعة عمل (آخر دخول ${rDate(lastMs)}).`;
      for (const to of cfg.alertTo.map(r => r === 'head' ? (u.dept ? 'dept:' + u.dept : null) : r).filter(Boolean)) {
        if (to === 'dept:' + u.dept && u.role === 'head') continue;
        const nn = { to, t, at: now, readBy: [], link: { hash: 'attendance' }, by: 'system' }; (d.notifs = d.notifs || []).push(nn); out.push(nn);
      }
      if (cfg.email && u.email) mails.push(u);
    }
    if (!out.length && !mails.length) return { sent: 0 };
    if (await storeState(env, d, st.etag)) {
      if (env.MAIL_SENDER) {
        const send = (to, subject, html) => graph(env, `/users/${encodeURIComponent(env.MAIL_SENDER)}/sendMail`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saveToSentItems: false, message: { subject, body: { contentType: 'HTML', content: `<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px;line-height:1.8">${html}</div>` }, toRecipients: [{ emailAddress: { address: to } }] } }) }).catch(e => console.log('mail', e.message));
        for (const u of mails) await send(u.email, 'مَسار: نفتقد دخولك إلى المنصة', `مرحبًا ${escH(u.name || '')}،<br><br>لم نسجّل دخولك إلى منصة مَسار منذ ${cfg.hours} ساعة عمل. نرجو الدخول لمتابعة مهامك وتذكيراتك.<br><br><a href="${escH(env.APP_URL || '')}">افتح منصة مَسار</a><br><span style="color:#888;font-size:12px">إن كنت في إجازة فأبلغ مسؤولك لتسجيلها في المنصة.</span>`);
        for (const nn of out) for (const u of recipients(nn.to, d.users || [])) if (u.email) await send(u.email, 'مَسار: تنبيه حضور', `مرحبًا ${escH(u.name || '')}،<br><br>${escH(nn.t)}<br><br><a href="${escH(env.APP_URL || '')}#attendance">افتح صفحة الحضور</a>`);
      }
      return { sent: out.length, mails: mails.length };
    }
  }
  return { sent: 0 };
}

// التقرير الربعي: فتح الدورة قبل نهاية الربع بالمدة المحددة، وتذكير أسبوعي للإدارات المتبقية، وتنبيه التنفيذية عند التأخر
const QR_DEF = [['*', 'list', 'أبرز الإنجازات خلال الربع'], ['*', 'text', 'التحديات والحلول المتخذة'], ['*', 'images', 'صور الأنشطة والفعاليات', { min: 2, max: 6 }], ['*', 'list', 'خطة الربع القادم'], ['*', 'file', 'مرفقات داعمة', { req: false, max: 5 }]]
  .map(([dept, kind, title, o], i) => ({ id: 'r' + (i + 1), dept, kind, title, req: true, ...(o || {}) }));
const qEnd = q => { const [y, n] = q.split('-Q').map(Number); return new Date(Date.UTC(y, n * 3, 0)).toISOString().slice(0, 10); };
const qLabel = q => { const [y, n] = q.split('-Q'); return 'الربع ' + ['الأول', 'الثاني', 'الثالث', 'الرابع'][n - 1] + ' ' + y; };
const dAdd = (s, k) => new Date(Date.parse(s + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
const dGap = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
async function qrepScan(env, nowMs) {
  if (!env.MS_TENANT_ID || !env.SP_SITE_URL) return { sent: 0 };
  for (let n = 0; n < 3; n++) {
    const st = await loadState(env); if (!st.data) return { sent: 0 };
    const d = JSON.parse(JSON.stringify(st.data)), ms = nowMs || Date.now(), today = rDate(ms), now = new Date(ms).toISOString(), out = [];
    const reps = d.qreps || (d.qreps = []), subs = d.qsubs || [];
    const tp = reps.find(x => x && x.id === 'QR-TPL') || {}, lead = +tp.lead || 30, grace = tp.grace == null ? 10 : +tp.grace, every = +tp.every || 7;
    const deptsAll = (tp.depts && tp.depts.length) ? tp.depts : [...new Set((d.users || []).filter(u => u && u.active !== false && ['head', 'member'].includes(u.role)).flatMap(u => uDepts(u)))];
    const say = (to, t) => { const nn = { to, t, at: now, readBy: [], link: { hash: 'qrep' }, by: 'system' }; (d.notifs = d.notifs || []).push(nn); out.push(nn); };
    const q = today.slice(0, 4) + '-Q' + Math.ceil(+today.slice(5, 7) / 3), id = 'QR-' + q, end = qEnd(q);
    if (tp.auto !== false && today >= dAdd(end, -lead) && !reps.some(x => x && x.id === id)) {
      const reqs = JSON.parse(JSON.stringify(tp.reqs && tp.reqs.length ? tp.reqs : QR_DEF));
      const depts = reqs.some(x => x.dept === '*') ? deptsAll.slice() : deptsAll.filter(x => reqs.some(y => y.dept === x));
      reps.push({ id, q, status: 'open', opens: dAdd(end, -lead), due: dAdd(end, grace), openedAt: now, by: 'system', reqs, depts, rem: {}, summary: '', recs: '', shared: { board: false, donors: false } });
      for (const x of depts) say('dept:' + x, `فُتح التقرير الربعي لـ${qLabel(q)}: المطلوب من إدارتك ${reqs.filter(y => y.dept === '*' || y.dept === x).length} متطلبات، والموعد ${dAdd(end, grace)}`);
      say('sup', `فُتحت دورة التقرير الربعي لـ${qLabel(q)} لـ${depts.length} إدارات`);
    }
    for (const r of reps) {
      if (!r || r.id === 'QR-TPL' || r.status !== 'open') continue;
      r.rem = r.rem || {};
      const pend = (r.depts || []).filter(x => { const s = subs.find(y => y && y.id === r.id + '|' + x); return !s || !['submitted', 'accepted'].includes(s.status); });
      let k = 0;
      for (const x of pend) { const last = r.rem[x] || String(r.openedAt || today).slice(0, 10); if (dGap(last, today) >= every) { r.rem[x] = today; k++; say('dept:' + x, `تذكير أسبوعي: مدخلات إدارتك في التقرير الربعي لـ${qLabel(r.q)} لم تُرفع بعد. الموعد ${r.due}`); } }
      if (k) say('sup', `تذكير التقرير الربعي لـ${qLabel(r.q)}: ${pend.length} إدارات لم ترفع بعد`);
      if (today > r.due && pend.length && (!r.remExec || dGap(r.remExec, today) >= every)) { r.remExec = today; say('exec', `تأخر التقرير الربعي لـ${qLabel(r.q)}: ${pend.length} إدارات لم ترفع حتى الآن`); }
    }
    if (!out.length) return { sent: 0 };
    if (await storeState(env, d, st.etag)) {
      if (env.MAIL_SENDER) for (const nn of out) for (const u of recipients(nn.to, d.users || [])) if (u.email)
        await graph(env, `/users/${encodeURIComponent(env.MAIL_SENDER)}/sendMail`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saveToSentItems: false, message: { subject: 'مَسار: التقرير الربعي', body: { contentType: 'HTML', content: `<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px;line-height:1.8">مرحبًا ${escH(u.name || '')}،<br><br>${escH(nn.t)}<br><br><a href="${escH(env.APP_URL || '')}#qrep">افتح التقرير الربعي</a></div>` }, toRecipients: [{ emailAddress: { address: u.email } }] } }) }).catch(e => console.log('mail', e.message));
      return { sent: out.length };
    }
  }
  return { sent: 0 };
}

// تسجيل الحضور عند فتح الجلسة وعند المزامنة (يكتب فقط إذا تغيّر شيء)
async function presence(env, me) {
  if (!me.st || !me.st.data) return false;
  for (let n = 0; n < 3; n++) {
    const st = n ? await loadState(env) : me.st, d = JSON.parse(JSON.stringify(st.data || {}));
    if (!touch(d, me, Date.now())) return false;
    if (await storeState(env, d, st.etag)) return true;
  }
  return false;
}

// يتحقق من صلاحية الوصول إلى ملف مسجّل في المنصة ويعيد عنصر SharePoint (للتنزيل والمعاينة)
async function evItem(env, me, path) {
    let d;
    if (me.ms) d = (await loadState(env)).data || {};
    else { const st = await fsGet(env, me.tok, 'masar/state', ['tasks', 'ev', 'acts', 'users', 'qreps', 'qsubs', 'strategy']); if (!st) fail('permission-denied', 'لا وصول للبيانات.', 403);
      d = { tasks: jparse(st.tasks || '[]'), ev: jparse(st.ev || '[]'), acts: jparse(st.acts || '[]'), users: jparse(st.users || '[]'), qreps: jparse(st.qreps || '[]'), qsubs: jparse(st.qsubs || '[]'), strategy: jparse(st.strategy || '{}') }; }
    const users = d.users || [], u = users.find(x => x && x.id === me.uid) || { role: me.role };
    let task = null, dept = null;
    for (const t of d.tasks || []) if ((t.files || []).some(f => f && f.sp === path)) { task = t; dept = t.dept; break; }
    if (!task) { const e = (d.ev || []).find(x => x && x.sp === path); if (e) dept = evDept(e, d); }
    let fx = null, bg = null;   // فواتير المصروفات
    if (!task && !dept) { fx = (d.fin || []).find(x => x && (x.files || []).some(f => f && f.sp === path)); bg = fx && (d.budgets || []).find(b => b && b.id === fx.bg); if (bg) dept = bg.dept; }
    const pdoc = !task && !dept && ((d.strategy || {}).docs || []).find(x => x && x.sp === path);   // مكتبة ملفات الخطة
    if (pdoc) { if (!['admin', 'exec', 'sup', 'auditor', 'head', 'member', 'board'].includes(me.role)) fail('permission-denied', 'لا تملك صلاحية فتح هذا الملف.', 403);
      const p = path.split('/').filter(Boolean); const name = p.pop(); const s = await spDrive(env); return graph(env, `/drives/${s.drive}/root:/${spPath(p, name)}`); }
    let qs = null, qpub = false;   // صور التقرير الربعي ومرفقاته
    if (!task && !dept) { qs = (d.qsubs || []).find(x => x && Object.values(x.ans || {}).some(v => Array.isArray(v) && v.some(f => f && f.sp === path)));
      if (qs) { dept = qs.dept; const rp = (d.qreps || []).find(x => x && x.id === qs.q); qpub = !!rp && rp.status === 'published' && !!(rp.shared || {})[me.role === 'board' ? 'board' : 'donors'] && ['submitted', 'accepted'].includes(qs.status); } }
    if (!task && !dept) fail('not-found', 'الملف غير مسجّل في المنصة.', 404);
    const r = me.role;
    const ok = ['admin', 'exec', 'sup', 'auditor'].includes(r)
      || (fx && (finTeam(me, users) || fx.by === me.uid || (bg && bg.owner === me.uid)))
      || (r === 'head' && (uDepts(u).includes(dept) || (task && [task.asg, ...(task.collab || [])].some(id => id === me.uid || subTree(users, me.uid).includes(id)))))
      || (r === 'member' && task && [task.asg, ...(task.collab || []), ...(task.sup || [])].includes(me.uid))
      || (qs && ((['head', 'member'].includes(r) && uDepts(u).includes(qs.dept)) || (['board', 'donor'].includes(r) && qpub)));
    if (!ok) fail('permission-denied', 'لا تملك صلاحية فتح هذا الملف.', 403);
    const p = path.split('/').filter(Boolean); const name = p.pop();
    const s = await spDrive(env); const it = await graph(env, `/drives/${s.drive}/root:/${spPath(p, name)}`);
    return it;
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
  // صياغة رد بريد بفهم محتوى الرسالة (اختياري): يعمل فقط إذا أضاف مدير النظام السر ANTHROPIC_API_KEY في Cloudflare.
  // لا يُخزَّن نص الرسالة في المنصة؛ يُرسل إلى Claude لصياغة المسودة فقط، ويراجعها الموظف قبل الإرسال.
  async draftReply(req, env, me) {
    if (!STAFF.includes(me.role) && me.role !== 'board' && me.role !== 'auditor') fail('permission-denied', 'غير مسموح.', 403);
    if (!env.ANTHROPIC_API_KEY) return { text: '', off: true };
    const j = await req.json(), cut = (v, n) => String(v || '').slice(0, n);
    const prompt = `اكتب مسودة رد بريد إلكتروني بالعربية الفصحى السهلة باسم ${cut(me.name, 80) || 'الموظف'} في جمعية التنمية الإيجابية.\n`
      + 'أجب عن كل سؤال أو طلب ورد في الرسالة بجملة قصيرة، وإن احتاجت الإجابة معلومة لا تعرفها فاكتب مكانها [ ... ] ليكملها الموظف. '
      + 'لا تعد بشيء لم يُطلب، ولا تضف معلومات من عندك. ابدأ بالتحية باسم المرسل، واختم بـ«مع التحية» واسم الموظف. أعد نص الرد فقط.\n\n'
      + `المرسل: ${cut(j.from, 120)}\nالموضوع: ${cut(j.subject, 300)}\n\nنص الرسالة:\n${cut(j.body, 6000)}`;
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'server-side-fallback-2026-07-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-opus-5-5', max_tokens: 2000, output_config: { effort: 'low' }, fallbacks: 'default', messages: [{ role: 'user', content: prompt }] }) });
    if (!r.ok) return { text: '', err: r.status };
    const d = await r.json();
    if (d.stop_reason === 'refusal') return { text: '' };
    return { text: (d.content || []).filter(c => c && c.type === 'text').map(c => c.text).join('').trim() };
  },
  async evidenceLink(req, env, me) {
    if (me.role !== 'admin') fail('permission-denied', 'فتح الملفات من صلاحية مدير النظام.', 403);
    const p = String((await req.json()).path || '').split('/').filter(Boolean); const name = p.pop();
    const s = await spDrive(env); const it = await graph(env, `/drives/${s.drive}/root:/${spPath(p, name)}`);
    return { webUrl: it.webUrl };
  },
  // تنزيل شاهد لمن يملك الوصول إليه: الأدوار الرقابية كلها، ومسؤول الإدارة شواهد إداراته، والموظف شواهد مهامه
  async evidenceDownload(req, env, me) {
    const it = await evItem(env, me, String((await req.json()).path || ''));
    return { url: it['@microsoft.graph.downloadUrl'] || it.webUrl };
  },
  // معاينة الشاهد داخل المنصة دون تنزيله، بنفس صلاحيات التنزيل: الصور تُعرض مباشرة، وPDF وملفات Office عبر عارض SharePoint المضمَّن
  async evidencePreview(req, env, me) {
    const it = await evItem(env, me, String((await req.json()).path || ''));
    const mime = ((it.file || {}).mimeType) || '', name = it.name || '';
    const img = /^image\//.test(mime) || /\.(png|jpe?g|gif|webp|bmp)$/i.test(name);
    let embed = '';
    if (!img) { const s = await spDrive(env); const pv = await graph(env, `/drives/${s.drive}/items/${it.id}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => ({})); embed = pv.getUrl || ''; }
    return { name, mime, size: it.size || 0, kind: img ? 'image' : (embed ? 'embed' : 'none'), embed, img: img ? (it['@microsoft.graph.downloadUrl'] || '') : '' };
  },
  async resetPassword(req, env, me) {
    if (me.role !== 'admin') fail('permission-denied', 'من صلاحية مدير النظام.', 403);
    if (me.ms) fail('failed-precondition', 'الدخول بحساب Microsoft: كلمة المرور تُدار من Microsoft 365.', 400);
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
  async health(req, env, me) {
    let s = null; try { s = (await spDrive(env)).name; } catch (e) { s = null; }
    return { site: s, mail: env.MAIL_SENDER || null, reset: !!env.GOOGLE_SA && !me.ms, mode: me.ms ? 'microsoft' : 'firebase' };
  },
  /* --- وضع Microsoft: الجلسة والبيانات --- */
  async session(req, env, me) {
    if (!me.ms) fail('failed-precondition', 'هذه العملية لوضع Microsoft.', 400);
    await presence(env, me);
    return { email: me.email, role: me.role, uid: me.uid, name: me.name, empty: !me.st.data };
  },
  async state(req, env, me) {
    if (!me.ms) fail('failed-precondition', 'هذه العملية لوضع Microsoft.', 400);
    if (await presence(env, me)) me.st = await loadState(env);
    const { etag } = await req.json().catch(() => ({}));
    if (etag && etag === me.st.etag) return { same: true, etag };
    return { etag: me.st.etag, data: me.st.data ? readView(me, me.st.data) : null };
  },
  async save(req, env, me) {
    if (!me.ms) fail('failed-precondition', 'هذه العملية لوضع Microsoft.', 400);
    const { ops } = await req.json();
    for (let n = 0; n < 4; n++) {
      const st = n ? await loadState(env) : me.st;
      if (!st.data) fail('failed-precondition', 'لم تُهيّأ البيانات بعد. يدخل مدير النظام أولًا.', 409);
      const r = applyOps(me, st.data, ops), ms = Date.now();
      if (!same(r.data, st.data)) { logActivity(r.data, me, ops, ms); touch(r.data, me, ms); }
      if (same(r.data, st.data)) return { etag: st.etag, ignored: r.ignored, idMap: r.idMap, data: readView(me, st.data) };
      const etag = await storeState(env, r.data, st.etag);
      if (etag) return { etag, ignored: r.ignored, idMap: r.idMap, data: readView(me, r.data) };
    }
    fail('aborted', 'تعارض مع تعديلات متزامنة. أعد المحاولة.', 409);
  },
  // نقل البيانات أول مرة (مثلًا من نسخة Firebase المحفوظة في متصفح مدير النظام)
  async importState(req, env, me) {
    if (!me.ms || me.role !== 'admin') fail('permission-denied', 'من صلاحية مدير النظام.', 403);
    const { data, force } = await req.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.users)) fail('invalid-argument', 'بيانات غير صالحة.');
    if (me.st.data && !force) fail('already-exists', 'البيانات موجودة على SharePoint.', 409);
    const clean = {}; for (const k of KEYS) if (data[k] !== undefined) clean[k] = data[k];
    if (!clean.users.some(u => u && u.role === 'admin' && String(u.email || '').toLowerCase() === me.email))
      fail('invalid-argument', 'يجب أن يكون بريدك مسجّلًا لمستخدم بدور مدير النظام في البيانات قبل نقلها.');
    const etag = await storeState(env, clean, me.st.data ? me.st.etag : null);
    if (!etag) fail('aborted', 'تغيّرت البيانات أثناء النقل. أعد المحاولة.', 409);
    return { etag, data: readView(me, clean) };
  },
  // يرسل المتصفح الإشعارات الجديدة بعد حفظها. يتحقق الخادم أن كل إشعار محفوظ فعلًا في قاعدة البيانات،
  // وأن كاتبه هو المستخدم نفسه صاحب الطلب، ويُذكر اسمه في الرسالة، فلا يمكن انتحال إشعار باسم غيره.
  async notify(req, env, me, url, ctx) {
    if (!env.MAIL_SENDER) return { sent: 0 };
    const list = ((await req.json()).items || []).slice(0, 50);
    if (!list.length) return { sent: 0 };
    let saved, users;
    if (me.ms) { const d = (await loadState(env)).data || {}; saved = d.notifs; users = d.users || []; }
    else { const st = await fsGet(env, me.tok, 'masar/state', ['notifs', 'users']); if (!st) fail('permission-denied', 'لا وصول للبيانات.', 403);
      saved = jparse(st.notifs || '[]'); users = jparse(st.users || '[]') || []; }
    const cache = typeof caches !== 'undefined' ? caches.default : null;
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

// تصعيد دوري (Cron) في وضع Microsoft: شاهد بلا مراجعة 72 ساعة ← تنبيه الإدارة التنفيذية والمشرف والمراجع، داخل المنصة وبالبريد
async function escalate(env) {
  if (!env.MS_TENANT_ID || !env.SP_SITE_URL) return { sent: 0 };
  for (let n = 0; n < 3; n++) {
    const st = await loadState(env); if (!st.data) return { sent: 0 };
    const d = JSON.parse(JSON.stringify(st.data)), now = new Date().toISOString(), out = [], H = slaH(d);
    for (const e of d.ev || []) {
      if (!e || e.status !== 'submitted' || e.superseded || e.esc || (Date.now() - Date.parse(e.at)) / 36e5 < H) continue;
      e.esc = now; const a = (d.acts || []).find(x => x && x.id === e.act) || { title: e.act };
      const t = `شاهد بلا مراجعة منذ أكثر من ${H} ساعة: «${a.title}» (الربع ${e.q}). يحق لك اعتماده أو تقييمه الآن.`;
      for (const to of ['exec', 'sup', 'aud']) { const nn = { to, t, at: now, readBy: [], link: { hash: 'review' }, by: 'system' }; (d.notifs = d.notifs || []).push(nn); out.push(nn); }
    }
    for (const v of d.kpiVals || []) {
      if (!v || v.status !== 'submitted' || v.superseded || v.esc || (Date.now() - Date.parse(v.at)) / 36e5 < H) continue;
      v.esc = now; const k = (d.kpis || []).find(x => x && x.id === v.kpi) || { t: v.kpi };
      const t = `قيمة مؤشر بلا اعتماد منذ أكثر من ${H} ساعة: «${k.t}» (${v.period}). يحق لك اعتمادها أو إرجاعها.`;
      for (const to of ['exec', 'sup', 'aud']) { const nn = { to, t, at: now, readBy: [], link: { hash: 'kpis' }, by: 'system' }; (d.notifs = d.notifs || []).push(nn); out.push(nn); }
    }
    // الموازنات: تنبيه مرة واحدة عند بلوغ حد التنبيه أو التجاوز، وقبل انتهاء مدة البند بأسبوعين وفيه متبقٍ
    const W = (() => { const w = +(d.settings && d.settings.finWarn); return w >= 50 && w <= 100 ? w : 90; })(), today = now.slice(0, 10);
    for (const b of d.budgets || []) {
      if (!b || b.closed) continue; const xs = (d.fin || []).filter(x => x && x.bg === b.id && x.kind === 'out');
      const paid = xs.filter(x => x.status === 'paid').reduce((s, x) => s + (+x.amount || 0), 0), com = xs.filter(x => x.status === 'approved').reduce((s, x) => s + (+x.amount || 0), 0), bud = +b.amount || 0;
      const al = b.alerts = b.alerts || {}, fmt = v => Math.round(v).toLocaleString('en-US'); const msgs = [];
      if (bud > 0 && paid > bud && !al.over) { al.over = now; msgs.push(`تجاوزت ميزانية «${b.name}» المبلغ المعتمد: المصروف ${fmt(paid)} من ${fmt(bud)} ر.س`); }
      else if (bud > 0 && (paid + com) / bud * 100 >= W && !al.near && !al.over) { al.near = now; msgs.push(`قاربت ميزانية «${b.name}» على النفاد: ${Math.round((paid + com) / bud * 100)}% من ${fmt(bud)} ر.س مصروف أو معتمد`); }
      if (b.end && b.end >= today && (Date.parse(b.end) - Date.parse(today)) / 864e5 <= 14 && bud - paid - com > bud * 0.1 && !al.end) { al.end = now; msgs.push(`تنتهي مدة بند «${b.name}» في ${b.end} وما زال فيه ${fmt(bud - paid - com)} ر.س غير مصروف`); }
      for (const t of msgs) for (const to of ['dept:fin', 'dept:' + b.dept, ...(b.owner ? ['u:' + b.owner] : []), ...(/تجاوز/.test(t) ? ['exec'] : [])].filter((v, i, a) => a.indexOf(v) === i)) {
        const nn = { to, t, at: now, readBy: [], link: { hash: 'expenses' }, by: 'system', subj: 'مَسار: تنبيه الموازنة' }; (d.notifs = d.notifs || []).push(nn); out.push(nn); }
    }
    if (!out.length) return { sent: 0 };
    if (await storeState(env, d, st.etag)) {
      if (env.MAIL_SENDER) for (const nn of out) for (const u of recipients(nn.to, d.users || [])) if (u.email)
        await graph(env, `/users/${encodeURIComponent(env.MAIL_SENDER)}/sendMail`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ saveToSentItems: false, message: {
          subject: nn.subj || 'مَسار: شاهد بانتظار المراجعة', body: { contentType: 'HTML', content: `<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px;line-height:1.8">مرحبًا ${escH(u.name || '')}،<br><br>${escH(nn.t)}<br><br><a href="${escH(env.APP_URL || '')}#review">افتح طابور المراجعة</a></div>` },
          toRecipients: [{ emailAddress: { address: u.email } }] } }) }).catch(e => console.log('mail', e.message));
      return { sent: out.length };
    }
  }
  return { sent: 0 };
}

export default {
  _test: { dayckOk, checkinOk, profileOk, applyOps, readView, canItem, WRITE, escalate, KEYS, attendanceScan, workHoursSince, touch, qrepScan, qrCan, OPS },
  async scheduled(event, env, ctx) { ctx.waitUntil(escalate(env).then(() => attendanceScan(env)).then(() => qrepScan(env))); },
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
