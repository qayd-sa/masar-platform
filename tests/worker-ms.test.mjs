// اختبار وضع Microsoft في الخادم: دخول Entra ID، البيانات على SharePoint، والصلاحيات (بلا شبكة)
import { webcrypto as C } from 'node:crypto';
const W = (await import('../worker/worker.js')).default;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const TEN = '11111111-2222-3333-4444-555555555555', CID = 'spa-client-id';
const kp = await C.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await C.subtle.exportKey('jwk', kp.publicKey)), kid: 'm1' };
const b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function tok(email, over = {}) {
  const now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'RS256', kid: 'm1' }), c = b({ iss: `https://login.microsoftonline.com/${TEN}/v2.0`, aud: CID, tid: TEN, iat: now, nbf: now, exp: now + 3600, preferred_username: email, ...over });
  return h + '.' + c + '.' + Buffer.from(await C.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(h + '.' + c))).toString('base64url');
}
// SharePoint وهمي: ملف واحد مع eTag
let file = null, ver = 0, puts = 0, conflictOnce = false; const mails = [];
globalThis.fetch = async (u, o = {}) => {
  u = String(u); const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
  if (u.includes('/discovery/v2.0/keys')) return J({ keys: [jwk] });
  if (u.includes('login.microsoftonline.com') && u.includes('/token')) return J({ access_token: 'g', expires_in: 3600 });
  if (u.includes('/sites/org.sharepoint.com:/sites/masar')) return J({ id: 'S1', displayName: 'Masar' });
  if (u.endsWith('/sites/S1/drive')) return J({ id: 'D1' });
  if (u.includes('state.json:/content') && o.method === 'PUT') {
    puts++; const h = o.headers || {};
    if (conflictOnce) { conflictOnce = false; const d = JSON.parse(file); d.surveys = [...(d.surveys || []), { id: 'SVX', by: 'u_d1' }]; file = JSON.stringify(d); ver++; return J({}, 412); }
    if (h['If-Match'] && h['If-Match'] !== 'e' + ver) return J({}, 412);
    if (h['If-None-Match'] === '*' && file) return J({}, 412);
    file = o.body; ver++; return J({ eTag: 'e' + ver });
  }
  if (u.includes('state.json')) return file ? J({ eTag: 'e' + ver, '@microsoft.graph.downloadUrl': 'https://dl/state?v=' + ver }) : J({}, 404);
  if (u.startsWith('https://dl/state')) return new Response(file);
  if (u.includes('/sendMail')) { mails.push(JSON.parse(o.body)); return new Response(null, { status: 202 }); }
  return J({ error: { message: 'unexpected ' + u } }, 500);
};
const env = { MS_TENANT_ID: TEN, MS_CLIENT_ID: 'app-id', MS_SPA_CLIENT_ID: CID, MS_CLIENT_SECRET: 's', SP_SITE_URL: 'https://org.sharepoint.com/sites/masar', ADMIN_EMAILS: 'boss@org.sa', MAIL_SENDER: 'noreply@org.sa' };
const call = async (op, email, body, over) => {
  const r = await W.fetch(new Request('https://w/' + op, { method: 'POST', headers: { Authorization: 'Bearer ' + await tok(email, over), 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }), env);
  return { s: r.status, j: await r.json() };
};
const now = new Date().toISOString();
const seed = {
  users: [
    { id: 'u_admin', name: 'مدير', role: 'admin', email: '' },
    { id: 'u_exec1', name: 'تنفيذي', role: 'exec', email: 'exec@org.sa' },
    { id: 'u_fin_h', name: 'رئيس المالية', role: 'head', dept: 'fin', email: 'finh@org.sa' },
    { id: 'u_fin_1', name: 'سارة', role: 'member', dept: 'fin', manager: 'u_fin_h', email: 'sara@org.sa' },
    { id: 'u_fin_2', name: 'منيرة', role: 'member', dept: 'fin', manager: 'u_fin_h', email: 'mun@org.sa' },
    { id: 'u_b1', name: 'المجلس', role: 'board', email: 'board@org.sa' },
    { id: 'u_d1', name: 'مانح', role: 'donor', email: 'donor@org.sa' },
    { id: 'u_aud1', name: 'مراجع', role: 'auditor', email: 'aud@org.sa' },
    { id: 'u_off', name: 'موقوف', role: 'member', dept: 'fin', email: 'off@org.sa', active: false },
  ],
  tasks: [
    { id: 'T1', title: 'مهمة سارة', dept: 'fin', asg: 'u_fin_1', due: '2026-12-10', status: 'open', notes: [] },
    { id: 'T2', title: 'مهمة منيرة', dept: 'fin', asg: 'u_fin_2', due: '2026-12-10', status: 'open' },
    { id: 'T3', title: 'مهمة إدارة أخرى', dept: 'vol', asg: 'u_vol_1', due: '2026-12-10', status: 'open' },
  ],
  reqs: [], decisions: [], surveys: [], reports: [{ id: 'R1' }], changes: [], notifs: [{ to: 'u:u_fin_1', t: 'قديم', at: now, readBy: [], link: null, by: 'u_exec1' }],
  audit: [{ at: now, action: 'أول' }], imports: [], settings: { x: 1 }, tId: 4, qId: 1, dId: 1, nextId: 1,
};

// الجلسة والتهيئة
let r = await call('session', 'stranger@org.sa'); ok(r.s === 403, 'unknown email denied');
r = await call('session', 'boss@org.sa'); ok(r.s === 200 && r.j.role === 'admin' && r.j.empty === true, 'ADMIN_EMAILS bootstrap on empty data');
r = await call('session', 'exec@org.sa', {}, { aud: 'other-app' }); ok(r.s === 401, 'wrong audience rejected');
r = await call('session', 'exec@org.sa', {}, { tid: 'other-tenant' }); ok(r.s === 401, 'other tenant rejected');
r = await call('importState', 'boss@org.sa', { data: seed }); ok(r.s === 400, 'import needs caller email on an admin user');
seed.users[0].email = 'boss@org.sa';
r = await call('importState', 'exec@org.sa', { data: seed }); ok(r.s === 403, 'only admin imports');
r = await call('importState', 'boss@org.sa', { data: seed }); ok(r.s === 200 && r.j.etag === 'e1', 'admin imports');
r = await call('importState', 'boss@org.sa', { data: seed }); ok(r.s === 409, 'no second import without force');
r = await call('session', 'off@org.sa'); ok(r.s === 403, 'inactive user denied');
r = await call('session', 'SARA@org.sa'); ok(r.s === 200 && r.j.uid === 'u_fin_1' && r.j.role === 'member', 'email match is case-insensitive');

// القراءة
r = await call('state', 'sara@org.sa', { etag: 'e1' }); ok(r.j.same === true, 'same etag short-circuits');
r = await call('state', 'board@org.sa'); ok(r.j.data && !r.j.data.audit && !r.j.data.reqs && r.j.data.users.every(u => u.id === 'u_b1' || !u.email), 'board view hides audit/reqs and others emails');
r = await call('state', 'sara@org.sa'); ok(r.j.data.audit && r.j.data.users.some(u => u.email), 'staff view is full');

const st = () => JSON.parse(file);
const up = (k, items, extra = {}) => ({ k, up: items, del: [], new: [], ...extra });

// الموظف
r = await call('save', 'sara@org.sa', { ops: [{ k: 'users', up: [{ ...seed.users[3], role: 'admin' }], del: [], new: [] }] });
ok(r.j.ignored.includes('users') && st().users[3].role === 'member', 'member cannot change users/roles');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'settings', set: { x: 2 } }] }); ok(st().settings.x === 1, 'member cannot change settings');
r = await call('save', 'sara@org.sa', { ops: [up('tasks', [{ ...seed.tasks[0], status: 'done' }, { ...seed.tasks[1], status: 'done' }])] });
ok(st().tasks[0].status === 'done' && st().tasks[1].status === 'open' && r.j.ignored.includes('tasks:T2'), 'member edits own task only');
r = await call('save', 'sara@org.sa', { ops: [up('tasks', [{ ...st().tasks[0], asg: 'u_fin_2' }])] }); ok(st().tasks[0].asg === 'u_fin_1', 'member cannot reassign');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'tasks', up: [], del: ['T1'] }] }); ok(st().tasks.some(t => t.id === 'T1'), 'member cannot delete tasks');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'audit', add: [{ at: now, action: 'جديد' }], rm: [{ at: now, action: 'أول' }] }] });
ok(st().audit.length === 2 && st().audit[0].action === 'أول', 'audit is append-only for non-admins');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'reports', up: [{ id: 'R1', x: 1 }], del: [], new: [] }] }); ok(r.j.ignored.includes('reports'), 'member cannot write reports');
r = await call('save', 'sara@org.sa', { ops: [up('reqs', [{ id: 'Q1', type: 'ext', task: 'T1', by: 'u_fin_1', status: 'pending', appr: 'u_fin_h' }], { new: ['Q1'] }), up('reqs', [{ id: 'Q2', by: 'u_fin_2', status: 'pending' }], { new: ['Q2'] })] });
ok(st().reqs.length === 1 && st().reqs[0].id === 'Q1', 'member creates requests only in own name');
// الإشعارات: كاتبها صاحب الطلب، والتعليم كمقروء يضيفه هو فقط
const old = st().notifs[0];
r = await call('save', 'sara@org.sa', { ops: [{ k: 'notifs', add: [{ to: 'u:u_fin_h', t: 'طلب تمديد', at: now, readBy: [], link: null, by: 'u_exec1' }, { ...old, readBy: ['u_fin_1', 'u_fin_2'] }], rm: [old] }] });
const ns = st().notifs; ok(ns.length === 2 && ns[1].by === 'u_fin_1', 'new notification is attributed to the caller');
ok(JSON.stringify(ns[0].readBy) === '["u_fin_1"]' && ns[0].by === 'u_exec1', 'mark-read adds only the caller');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'notifs', add: [], rm: [ns[0]] }] }); ok(st().notifs.length === 2, 'member cannot delete notifications');

// مسؤول الإدارة
r = await call('save', 'finh@org.sa', { ops: [up('tasks', [{ ...st().tasks[1], asg: 'u_fin_1' }, { ...seed.tasks[2], status: 'done' }]), up('tasks', [])] });
ok(st().tasks[1].asg === 'u_fin_1' && st().tasks[2].status === 'open', 'head edits tasks in own department only');
r = await call('save', 'finh@org.sa', { ops: [up('tasks', [{ id: 'T9', title: 'جديدة', dept: 'fin', asg: 'u_fin_2', due: '2026-12-20', status: 'open' }, { id: 'T10', title: 'لإدارة أخرى', dept: 'vol', asg: 'u_vol_1', status: 'open' }], { new: ['T9', 'T10'] })] });
ok(st().tasks.some(t => t.id === 'T9') && !st().tasks.some(t => t.id === 'T10'), 'head creates tasks for own team only');
r = await call('save', 'finh@org.sa', { ops: [up('reqs', [{ ...st().reqs[0], status: 'approved' }])] }); ok(st().reqs[0].status === 'approved', 'head decides requests addressed to him');

// تعارض المعرّفات والمهام الآلية المكررة
r = await call('save', 'exec@org.sa', { ops: [up('tasks', [{ id: 'T9', title: 'مهمة أخرى بنفس الرقم', dept: 'fin', asg: 'u_fin_1', status: 'open' }], { new: ['T9'] }),
  { k: 'notifs', add: [{ to: 'u:u_fin_1', t: 'أسندت', at: now, readBy: [], link: { task: 'T9' } }], rm: [] }] });
const t9b = st().tasks.find(t => t.title === 'مهمة أخرى بنفس الرقم');
ok(t9b && t9b.id !== 'T9' && st().tasks.find(t => t.id === 'T9').title === 'جديدة' && r.j.idMap.T9 === t9b.id, 'colliding new id is renumbered');
ok(st().notifs.find(n => n.t === 'أسندت').link.task === t9b.id, 'notification link follows renumbered task');
await call('save', 'exec@org.sa', { ops: [up('tasks', [{ id: 'T50', rk: 'R1@2026-12-01', dept: 'fin', status: 'open' }], { new: ['T50'] })] });
await call('save', 'finh@org.sa', { ops: [up('tasks', [{ id: 'T51', rk: 'R1@2026-12-01', dept: 'fin', status: 'open' }], { new: ['T51'] })] });
ok(st().tasks.filter(t => t.rk === 'R1@2026-12-01').length === 1, 'recurring task generated twice is stored once');

// الأدوار الخارجية
r = await call('save', 'board@org.sa', { ops: [up('decisions', [{ id: 'BD1', by: 'u_b1', text: 'قرار' }], { new: ['BD1'] }), up('tasks', [{ id: 'T60', src: 'board', dept: 'fin', asg: 'u_fin_1', status: 'open' }, { ...st().tasks[0], status: 'open' }], { new: ['T60'] })] });
ok(st().decisions.length === 1 && st().tasks.some(t => t.id === 'T60') && st().tasks[0].status === 'done', 'board issues decisions and their tasks only');
r = await call('save', 'donor@org.sa', { ops: [up('surveys', [{ id: 'SV1', by: 'u_d1', a: [5] }, { id: 'SV2', by: 'u_d2', a: [1] }], { new: ['SV1', 'SV2'] }), up('tasks', [{ ...st().tasks[0], status: 'open' }])] });
ok(st().surveys.length === 1 && st().surveys[0].id === 'SV1' && st().tasks[0].status === 'done', 'donor writes own surveys only');
r = await call('save', 'aud@org.sa', { ops: [up('tasks', [{ ...st().tasks[0], notes: [{ by: 'u_aud1', text: 'ملاحظة' }], hist: [{ t: 'ملاحظة مراجعة' }] }])] });
ok(st().tasks[0].notes.length === 1, 'auditor adds review notes');
r = await call('save', 'aud@org.sa', { ops: [up('tasks', [{ ...st().tasks[0], status: 'open' }])] }); ok(st().tasks[0].status === 'done', 'auditor cannot change task fields');

// مدير النظام
r = await call('save', 'boss@org.sa', { ops: [{ k: 'users', up: [{ ...seed.users[4], active: false }], del: [], new: [] }, { k: 'settings', set: { x: 3 } }, { k: 'audit', add: [], rm: [{ at: now, action: 'أول' }] }] });
ok(st().users[4].active === false && st().settings.x === 3 && st().audit.length === 1, 'admin manages users, settings and audit');
r = await call('session', 'mun@org.sa'); ok(r.s === 403, 'deactivated user is locked out immediately');

// تعديلات متزامنة: يعيد القراءة ويطبّق التعديل على أحدث نسخة
conflictOnce = true; puts = 0;
r = await call('save', 'exec@org.sa', { ops: [up('tasks', [{ ...st().tasks[2], status: 'done' }])] });
ok(r.s === 200 && puts === 2 && st().tasks[2].status === 'done' && st().surveys.some(s => s.id === 'SVX'), 'concurrent write retried without losing the other change');

// البريد في وضع Microsoft
const nn = { to: 'u:u_fin_1', t: 'تذكير مهم', at: new Date().toISOString(), readBy: [], link: null };
await call('save', 'finh@org.sa', { ops: [{ k: 'notifs', add: [nn], rm: [] }] });
r = await call('notify', 'finh@org.sa', { items: [nn] }); ok(r.j.sent === 1 && mails.length === 1 && mails[0].message.body.content.includes('من: رئيس المالية'), 'notify sends saved notification with sender');
r = await call('notify', 'sara@org.sa', { items: [nn] }); ok(r.j.sent === 0, 'cannot email a notification written by someone else');
r = await call('resetPassword', 'boss@org.sa', { login: 'x', password: 'abcdefg1' }); ok(r.s === 400, 'no password reset in Microsoft mode');

console.log(`worker-ms: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
