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
  if (u.includes('/drives/D1/root:/') && !u.includes('state.json')) return J({ webUrl: 'https://sp/item', '@microsoft.graph.downloadUrl': 'https://dl/file' });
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
r = await call('state', 'sara@org.sa', { etag: 'e' + ver }); ok(r.j.same === true, 'same etag short-circuits');
r = await call('state', 'board@org.sa'); ok(r.j.data && !r.j.data.audit && !r.j.data.reqs && r.j.data.users.every(u => u.id === 'u_b1' || !u.email), 'board view hides audit/reqs and others emails');
r = await call('state', 'sara@org.sa'); ok(r.j.data.audit && r.j.data.users.some(u => u.email), 'staff view is full');

const st = () => JSON.parse(file);
ok((st().attendance || []).some(a => a.uid === 'u_fin_1' && a.first), 'login records attendance on the server');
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
r = await call('save', 'board@org.sa', { ops: [up('decisions', [{ id: 'BD1', by: 'u_b1', text: 'قرار', status: 'pending_exec', emps: [] }], { new: ['BD1'] }), up('tasks', [{ id: 'T60', src: 'board', dept: 'fin', asg: 'u_fin_1', status: 'open' }, { ...st().tasks[0], status: 'open' }], { new: ['T60'] })] });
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


// ---- المرحلة 1: فتح الشواهد حسب الصلاحية، والتصعيد، ونسخ الشواهد ----
{
  const d0 = st();
  d0.acts = [{ id: 'A1', dept: 'fin', title: 'نشاط مالي' }, { id: 'A2', dept: 'vol', title: 'نشاط تطوع' }];
  d0.tasks[0].files = [{ name: 'a.pdf', sp: 'شواهد/المالية/a.pdf' }];
  d0.ev = [{ id: 'E1', act: 'A2', q: 4, status: 'submitted', ver: 1, at: new Date(Date.now() - 80 * 36e5).toISOString(), by: 'x', sp: 'شواهد/التطوع/e1.pdf' },
           { id: 'E2', act: 'A1', q: 4, status: 'submitted', ver: 1, at: new Date().toISOString(), by: 'x' }];
  d0.reports = { '2026-11': { status: 'draft' } };
  await call('importState', 'boss@org.sa', { data: d0, force: true });
}
r = await call('evidenceDownload', 'sara@org.sa', { path: 'شواهد/المالية/a.pdf' }); ok(r.s === 200 && r.j.url === 'https://dl/file', 'member downloads evidence of own task');
r = await call('evidenceDownload', 'sara@org.sa', { path: 'شواهد/التطوع/e1.pdf' }); ok(r.s === 403, 'member cannot open other department evidence');
r = await call('evidenceDownload', 'finh@org.sa', { path: 'شواهد/المالية/a.pdf' }); ok(r.s === 200, 'head opens department evidence');
r = await call('evidenceDownload', 'finh@org.sa', { path: 'شواهد/التطوع/e1.pdf' }); ok(r.s === 403, 'head cannot open another department evidence');
r = await call('evidenceDownload', 'aud@org.sa', { path: 'شواهد/التطوع/e1.pdf' }); ok(r.s === 200, 'auditor opens any evidence');
r = await call('evidenceDownload', 'board@org.sa', { path: 'شواهد/المالية/a.pdf' }); ok(r.s === 403, 'board cannot open evidence files');
r = await call('evidenceDownload', 'aud@org.sa', { path: 'nothing.pdf' }); ok(r.s === 404, 'unknown file refused');
// المراجع يقرر في شاهد تجاوز 72 ساعة فقط
const e1 = st().ev[0], e2 = st().ev[1];
await call('save', 'aud@org.sa', { ops: [up('ev', [{ ...e1, status: 'accepted', accQty: 1, decidedAt: new Date().toISOString() }, { ...e2, status: 'accepted' }])] });
ok(st().ev[0].status === 'accepted' && st().ev[1].status === 'submitted', 'auditor decides overdue evidence only');
await call('save', 'aud@org.sa', { ops: [up('ev', [{ ...st().ev[0], qty: 99 }])] }); ok(st().ev[0].qty === undefined, 'auditor cannot change other evidence fields');
// تسجيل التصعيد من أي موظف، وإحلال نسخة جديدة من مسؤول الإدارة
await call('save', 'sara@org.sa', { ops: [up('ev', [{ ...st().ev[1], esc: 'x' }, { ...st().ev[1], status: 'accepted' }].slice(0, 1))] }); ok(st().ev[1].esc === 'x', 'staff can record escalation flag');
await call('save', 'sara@org.sa', { ops: [up('ev', [{ ...st().ev[1], status: 'accepted' }])] }); ok(st().ev[1].status === 'submitted', 'member cannot decide evidence');
await call('save', 'finh@org.sa', { ops: [up('ev', [{ ...st().ev[1], status: 'replaced', superseded: true }, { id: 'E3', act: 'A1', q: 4, status: 'submitted', ver: 2, at: new Date().toISOString(), by: 'رئيس المالية' }], { new: ['E3'] })] });
ok(st().ev[1].status === 'replaced' && st().ev[1].superseded && st().ev.some(e => e.id === 'E3'), 'head replaces department evidence with a new version');
// التقارير الشهرية كائن: يحفظه المشرف والتنفيذية
const supSeed = { ...st() }; supSeed.users = [...supSeed.users, { id: 'u_sup', name: 'مشرف', role: 'sup', email: 'sup@org.sa' }];
await call('importState', 'boss@org.sa', { data: supSeed, force: true });
await call('save', 'sup@org.sa', { ops: [{ k: 'reports', set: { '2026-11': { status: 'pending' } } }] }); ok(st().reports['2026-11'].status === 'pending', 'supervisor saves monthly report');
await call('save', 'sara@org.sa', { ops: [{ k: 'reports', set: { '2026-11': { status: 'approved' } } }] }); ok(st().reports['2026-11'].status === 'pending', 'member cannot change reports');
// التصعيد الدوري
{ const d1 = st(); d1.ev.push({ id: 'E9', act: 'A1', q: 4, status: 'submitted', ver: 1, at: new Date(Date.now() - 100 * 36e5).toISOString(), by: 'x' }); await call('importState', 'boss@org.sa', { data: d1, force: true }); }
mails.length = 0; const before = st().notifs.length;
r = await W._test.escalate(env);
const add = st().notifs.slice(before).map(n => n.to).sort().join(',');
ok(r.sent === 3 && add === 'aud,exec,sup' && st().ev.find(e => e.id === 'E9').esc, 'cron escalation notifies exec, sup and auditor once: ' + add);
ok(mails.length >= 2, 'escalation emails sent: ' + mails.length);
r = await W._test.escalate(env); ok(r.sent === 0, 'escalation not repeated');

// ---- المرحلة 2: الخطة والمؤشرات ----
{ const d2 = st(); d2.kpis = [{ id: 'K1', dept: 'fin', t: 'مؤشر مالي' }, { id: 'K2', dept: 'vol', t: 'مؤشر تطوع' }, { id: 'K3', dept: 'fin', t: 'مؤشر يملكه موظف', owner: 'u_fin_1' }]; d2.kpiVals = []; d2.strategy = { name: 'قديمة' };
  await call('importState', 'boss@org.sa', { data: d2, force: true }); }
const kv = (id, kpi, by, extra = {}) => ({ id, kpi, period: '2026-Q4', value: 5, files: [], by, at: new Date().toISOString(), status: 'submitted', ver: 1, ...extra });
await call('save', 'finh@org.sa', { ops: [up('kpiVals', [kv('V1', 'K1', 'u_fin_h'), kv('V2', 'K2', 'u_fin_h'), kv('V9', 'K1', 'u_other')], { new: ['V1', 'V2', 'V9'] })] });
ok(st().kpiVals.map(v => v.id).join() === 'V1', 'head enters values only for own department KPIs, in own name');
await call('save', 'sara@org.sa', { ops: [up('kpiVals', [kv('V3', 'K3', 'u_fin_1'), kv('V4', 'K1', 'u_fin_1')], { new: ['V3', 'V4'] })] });
ok(st().kpiVals.map(v => v.id).join() === 'V1,V3', 'member enters values only for KPIs they own');
await call('save', 'finh@org.sa', { ops: [up('kpiVals', [{ ...st().kpiVals[0], status: 'approved' }])] }); ok(st().kpiVals[0].status === 'submitted', 'owner cannot approve own value');
await call('save', 'aud@org.sa', { ops: [up('kpiVals', [{ ...st().kpiVals[0], status: 'approved', decidedBy: 'u_aud1', decidedAt: 'x' }])] }); ok(st().kpiVals[0].status === 'approved', 'auditor approves KPI value');
await call('save', 'aud@org.sa', { ops: [up('kpiVals', [{ ...st().kpiVals[1], value: 999, status: 'approved' }])] }); ok(st().kpiVals[1].value === 5, 'auditor cannot change the value');
await call('save', 'exec@org.sa', { ops: [up('kpiVals', [{ ...st().kpiVals[1], status: 'returned', reason: 'ناقص' }])] }); ok(st().kpiVals[1].status === 'returned', 'exec returns value');
await call('save', 'sara@org.sa', { ops: [up('kpiVals', [{ ...st().kpiVals[1], superseded: true }, kv('V5', 'K3', 'u_fin_1', { ver: 2 })], { new: ['V5'] })] });
ok(st().kpiVals[1].superseded && st().kpiVals.some(v => v.id === 'V5'), 'owner resubmits a new version');
await call('save', 'finh@org.sa', { ops: [up('kpis', [{ id: 'K1', dept: 'fin', t: 'معدّل' }]), { k: 'strategy', set: { name: 'عبث' } }] });
ok(st().kpis[0].t === 'مؤشر مالي' && st().strategy.name === 'قديمة', 'head cannot edit KPI definitions or strategy');
await call('save', 'sup@org.sa', { ops: [up('kpis', [{ id: 'K1', dept: 'fin', t: 'معدّل' }]), { k: 'strategy', set: { name: 'جديدة' } }] });
ok(st().kpis[0].t === 'معدّل' && st().strategy.name === 'جديدة', 'supervisor imports plan and KPI definitions');
r = await call('state', 'board@org.sa'); ok(Array.isArray(r.j.data.kpis) && r.j.data.strategy, 'board reads KPIs and strategy for the dashboard');
{ const d3 = st(); d3.kpiVals.push(kv('V8', 'K1', 'u_fin_h', { at: new Date(Date.now() - 90 * 36e5).toISOString() })); d3.ev.forEach(e => e.esc = e.esc || 'x'); await call('importState', 'boss@org.sa', { data: d3, force: true }); }
const nb = st().notifs.length; r = await W._test.escalate(env);
ok(st().notifs.slice(nb).filter(n => n.link && n.link.hash === 'kpis').map(n => n.to).sort().join() === 'aud,exec,sup', 'cron escalates overdue KPI values');

// مهلة التصعيد من الإعدادات
{ const d4 = st(); d4.settings = { ...(d4.settings || {}), slaHours: 120 }; d4.kpiVals.forEach(v => v.esc = v.esc || 'x');
  d4.ev.push({ id: 'E10', act: 'A1', q: 4, status: 'submitted', ver: 1, at: new Date(Date.now() - 100 * 36e5).toISOString(), by: 'x' }); await call('importState', 'boss@org.sa', { data: d4, force: true }); }
r = await W._test.escalate(env); ok(r.sent === 0 && !st().ev.find(e => e.id === 'E10').esc, 'escalation waits for the configured 120 hours');
{ const d5 = st(); d5.settings.slaHours = 96; await call('importState', 'boss@org.sa', { data: d5, force: true }); }
r = await W._test.escalate(env); ok(r.sent === 3 && /96 ساعة/.test(st().notifs.at(-1).t), 'escalation uses the configured hours in the alert');

// البيانات الشخصية («يومي»): كل مستخدم يقرأ ويكتب سجله فقط
r = await call('save', 'sara@org.sa', { ops: [{ k: 'planner', up: [{ id: 'u_fin_1', items: [{ id: 'p1', x: 'خاص' }] }, { id: 'u_fin_h', items: [] }], del: [], new: ['u_fin_1', 'u_fin_h'] }] });
ok((st().planner || []).length === 1 && st().planner[0].id === 'u_fin_1' && r.j.ignored.includes('planner:u_fin_h'), 'member writes only own planner record');
r = await call('save', 'finh@org.sa', { ops: [{ k: 'planner', up: [{ id: 'u_fin_h', items: [] }], del: ['u_fin_1'], new: ['u_fin_h'] }] });
ok(st().planner.some(x => x.id === 'u_fin_1') && st().planner.some(x => x.id === 'u_fin_h'), 'cannot delete another user planner');
r = await call('state', 'finh@org.sa', {}); ok(r.j.data.planner.length === 1 && r.j.data.planner[0].id === 'u_fin_h', 'reading returns only own planner');
r = await call('state', 'boss@org.sa', {}); ok(!r.j.data.planner.some(x => x.id === 'u_fin_1'), 'admin does not read personal planners');
r = await call('save', 'sara@org.sa', { ops: [{ k: 'planner', up: [{ id: 'u_fin_1', items: [{ id: 'p2', x: 'جهاز آخر' }] }], del: [], new: ['u_fin_1'] }] });
ok(st().planner.filter(x => x.id === 'u_fin_1').length === 1 && st().planner.find(x => x.id === 'u_fin_1').items[0].id === 'p2', 'second device updates the same record (no duplicate id)');

// قرارات المجلس: المجلس يصدر بلا إسناد، والتنفيذية تُسند دون تغيير النص
r = await call('save', 'board@org.sa', { ops: [up('decisions', [{ id: 'BD7', by: 'u_b1', text: 'قرار مباشر', status: 'assigned', emps: ['u_fin_1'] }], { new: ['BD7'] })] });
ok(!st().decisions.some(d => d.text === 'قرار مباشر'), 'board cannot assign employees directly');
r = await call('save', 'board@org.sa', { ops: [up('decisions', [{ id: 'BD7', by: 'u_b1', text: 'قرار للتنفيذية', status: 'pending_exec', emps: [], at: '2026-12-01', act: 'A1' }], { new: ['BD7'] })] });
const bd = st().decisions.find(d => d.text === 'قرار للتنفيذية'); ok(bd && bd.status === 'pending_exec', 'board issues a pending decision');
r = await call('save', 'exec@org.sa', { ops: [up('decisions', [{ ...bd, text: 'نص معدل', status: 'assigned', emps: ['u_fin_1'] }])] });
ok(st().decisions.find(d => d.id === bd.id).text === 'قرار للتنفيذية', 'exec cannot change the board text');
r = await call('save', 'exec@org.sa', { ops: [up('decisions', [{ ...bd, status: 'assigned', emps: ['u_fin_1'], due: '2026-12-30', assignedBy: 'u_exec1' }])] });
ok(st().decisions.find(d => d.id === bd.id).status === 'assigned', 'exec assigns and schedules the decision');
r = await call('save', 'board@org.sa', { ops: [up('decisions', [{ ...st().decisions.find(d => d.id === bd.id), status: 'pending_exec', emps: [] }])] });
ok(st().decisions.find(d => d.id === bd.id).status === 'assigned', 'board cannot undo an assigned decision');
// الدعم الفني: الطلب لصاحبه وفريق الدعم
const tk = (id, by, extra = {}) => ({ id, by, at: now, up: now, type: 'change', prio: 'normal', title: 'طلب ' + id, desc: 'تفاصيل', status: 'new', thread: [], ...extra });
r = await call('save', 'sara@org.sa', { ops: [up('tickets', [tk('TK1', 'u_fin_1'), tk('TK2', 'u_fin_h')], { new: ['TK1', 'TK2'] })] });
ok(st().tickets.length === 1 && st().tickets[0].by === 'u_fin_1', 'member files only own tickets');
r = await call('save', 'finh@org.sa', { ops: [up('tickets', [tk('TK2', 'u_fin_h')], { new: ['TK2'] })] });
r = await call('state', 'sara@org.sa', {}); ok(r.j.data.tickets.length === 1 && r.j.data.tickets[0].by === 'u_fin_1', 'member reads only own tickets');
r = await call('state', 'boss@org.sa', {}); ok(r.j.data.tickets.length === 2, 'admin (support) reads all tickets');
r = await call('save', 'sara@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], status: 'done' }])] });
ok(st().tickets[0].status === 'new', 'owner cannot close the ticket');
r = await call('save', 'sara@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], thread: [{ by: 'u_fin_1', at: now, t: 'إضافة' }] }])] });
ok(st().tickets[0].thread.length === 1, 'owner adds a message');
r = await call('save', 'sara@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], thread: [...st().tickets[0].thread, { by: 'u_admin', at: now, t: 'منتحل' }] }])] });
ok(st().tickets[0].thread.length === 1, 'owner cannot write a message as support');
r = await call('save', 'exec@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], status: 'done' }])] });
ok(st().tickets[0].status === 'new', 'non-support cannot handle tickets');
{ const d6 = st(); d6.settings = { ...d6.settings, support: ['u_exec1'] }; await call('importState', 'boss@org.sa', { data: d6, force: true }); }
r = await call('save', 'exec@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], status: 'done', thread: [...st().tickets[0].thread, { by: 'u_exec1', at: now, t: 'تم', st: 'done' }] }])] });
ok(st().tickets[0].status === 'done', 'support team member handles tickets');
r = await call('save', 'sara@org.sa', { ops: [up('tickets', [{ ...st().tickets[0], status: 'review' }])] });
ok(st().tickets[0].status === 'review', 'owner can reopen a closed ticket');

// الحضور وسجل النشاط والتنبيه بعد 24 ساعة عمل
r = await call('save', 'exec@org.sa', { ops: [{ k: 'attendance', up: [{ id: 'x', uid: 'u_fin_1', d: '2026-01-01' }], del: [], new: ['x'] }] });
ok(!st().attendance.some(a => a.id === 'x') && r.j.ignored.includes('attendance'), 'clients cannot write attendance');
const actN = (st().activity || []).length;
await call('save', 'sara@org.sa', { ops: [up('tasks', [{ ...st().tasks.find(t => t.asg === 'u_fin_1'), note: 'نشاط' }])] });
ok((st().activity || []).length === actN + 1 && st().activity.at(-1).uid === 'u_fin_1' && st().activity.at(-1).k.includes('tasks'), 'save writes the activity log');
await call('session', 'finh@org.sa'); await call('session', 'exec@org.sa');
r = await call('state', 'sara@org.sa', {}); ok(r.j.data.attendance.every(a => a.uid === 'u_fin_1') && r.j.data.activity.every(a => a.uid === 'u_fin_1'), 'member sees own attendance only');
r = await call('state', 'finh@org.sa', {}); ok(r.j.data.attendance.some(a => a.uid === 'u_fin_1') && !r.j.data.attendance.some(a => a.uid === 'u_exec1'), 'head sees the team, not others');
r = await call('state', 'exec@org.sa', {}); ok(r.j.data.attendance.some(a => a.uid === 'u_exec1') && r.j.data.attendance.some(a => a.uid === 'u_fin_1'), 'exec sees everyone');
{ const wh = W._test.workHoursSince;
  const cfg = { hours: 24, weekend: [5, 6], holidays: [] }, thu = Date.parse('2026-12-03T06:00:00Z');   // الخميس 9 صباحًا بتوقيت الرياض
  ok(wh({}, 'u', thu, Date.parse('2026-12-06T05:00:00Z'), cfg) === 23 && wh({}, 'u', thu, Date.parse('2026-12-06T06:00:00Z'), cfg) === 24, 'Friday and Saturday not counted (Thu 9am to Sun 9am = 24h)');
  ok(wh({ leaves: [{ uid: 'u', from: '2026-12-06', to: '2026-12-07' }] }, 'u', thu, Date.parse('2026-12-08T06:00:00Z'), cfg) === 24, 'leave days not counted');
  ok(wh({}, 'u', thu, Date.parse('2026-12-06T06:00:00Z'), { ...cfg, holidays: ['2026-12-06'] }) < 24, 'official holidays not counted'); }
{ const d7 = st(); const old = new Date(Date.now() - 6 * 864e5).toISOString(); d7.attendance = d7.attendance.filter(a => a.uid !== 'u_fin_1').concat([{ id: 'u_fin_1|old', uid: 'u_fin_1', d: old.slice(0, 10), first: old, last: old }]);
  d7.settings = { ...d7.settings, att: { roles: ['member'] } }; await call('importState', 'boss@org.sa', { data: d7, force: true }); }
mails.length = 0; const nb2 = st().notifs.length; r = await W._test.attendanceScan(env);
const an = st().notifs.slice(nb2);
ok(r.mails === 1 && an.some(n => n.to === 'exec') && an.some(n => n.to === 'admin') && an.some(n => n.to === 'dept:fin') && an.every(n => n.t.includes('سارة')), 'absence alerts exec, admin, head and emails the employee: ' + an.map(n => n.to));
ok(mails.length >= 2, 'alert emails sent: ' + mails.length);
r = await W._test.attendanceScan(env); ok(r.sent === 0, 'absence alert not repeated for the same gap');
r = await call('save', 'exec@org.sa', { ops: [up('leaves', [{ id: 'LV1', uid: 'u_fin_1', from: '2026-12-01', to: '2026-12-03', type: 'سنوية' }], { new: ['LV1'] })] }); ok(st().leaves.length === 1, 'exec records a leave');
r = await call('save', 'finh@org.sa', { ops: [up('leaves', [{ id: 'LV2', uid: 'u_fin_1', from: '2026-12-05', to: '2026-12-06' }], { new: ['LV2'] })] }); ok(st().leaves.length === 1, 'head cannot record leaves');

// التكريم: الإدارة التنفيذية وحدها تعلن
r = await call('save', 'finh@org.sa', { ops: [up('awards', [{ id: 'AW1', type: 'emp', period: '2026-11', uid: 'u_fin_h' }], { new: ['AW1'] })] }); ok(!(st().awards || []).length, 'head cannot announce awards');
r = await call('save', 'exec@org.sa', { ops: [up('awards', [{ id: 'AW1', type: 'emp', period: '2026-11', uid: 'u_fin_1' }], { new: ['AW1'] })] }); ok(st().awards.length === 1, 'exec announces awards');
r = await call('state', 'board@org.sa', {}); ok(r.j.data.awards.length === 1, 'everyone reads announced awards');

// التقرير الربعي
const QR = (o = {}) => ({ id: 'QR-2026-Q4', q: '2026-Q4', status: 'open', opens: '2026-12-01', due: '2027-01-10', reqs: [{ id: 'r1', dept: '*', kind: 'text', title: 'إنجازات', req: true }], depts: ['fin', 'hr'], rem: {}, shared: { board: false, donors: false }, ...o });
const QS = (o = {}) => ({ id: 'QR-2026-Q4|fin', q: 'QR-2026-Q4', dept: 'fin', status: 'draft', ans: { r1: 'نص الإنجازات للربع' }, ...o });
const qsOf = () => (st().qsubs || []).find(x => x.id === 'QR-2026-Q4|fin');
r = await call('save', 'finh@org.sa', { ops: [up('qreps', [QR()], { new: ['QR-2026-Q4'] })] }); ok(!(st().qreps || []).length, 'head cannot open a quarterly cycle');
r = await call('save', 'exec@org.sa', { ops: [up('qreps', [QR()], { new: ['QR-2026-Q4'] })] }); ok(st().qreps.length === 1, 'exec opens the quarterly cycle');
r = await call('save', 'exec@org.sa', { ops: [up('qreps', [QR({ summary: 'ملخص' })], { new: ['QR-2026-Q4'] })] }); ok(st().qreps.length === 1 && st().qreps[0].summary === 'ملخص', 'fixed ids merge instead of duplicating');
r = await call('save', 'sara@org.sa', { ops: [up('qsubs', [QS()], { new: ['QR-2026-Q4|fin'] })] }); ok(qsOf() && qsOf().status === 'draft', 'member writes a draft for own department');
r = await call('save', 'sara@org.sa', { ops: [up('qsubs', [QS({ status: 'submitted' })])] }); ok(qsOf().status === 'draft', 'member cannot submit');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ id: 'QR-2026-Q4|hr', dept: 'hr' })], { new: ['QR-2026-Q4|hr'] })] }); ok(!st().qsubs.some(x => x.dept === 'hr'), 'head cannot fill another department');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ status: 'accepted' })])] }); ok(qsOf().status === 'draft', 'head cannot accept own inputs');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ status: 'submitted', rnote: 'x' })])] }); ok(qsOf().status === 'draft', 'head cannot write reviewer fields');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ status: 'submitted' })])] }); ok(qsOf().status === 'submitted', 'head submits department inputs');
r = await call('save', 'sara@org.sa', { ops: [up('qsubs', [QS({ ans: { r1: 'تعديل بعد الرفع من الموظف' } })])] }); ok(qsOf().ans.r1 === 'نص الإنجازات للربع', 'member cannot edit after submission');
r = await call('save', 'aud@org.sa', { ops: [up('qsubs', [QS({ status: 'accepted' })])] }); ok(qsOf().status === 'submitted', 'auditor is read-only');
r = await call('save', 'exec@org.sa', { ops: [up('qsubs', [QS({ status: 'accepted', decBy: 'u_exec1' })])] }); ok(qsOf().status === 'accepted', 'exec accepts inputs');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ status: 'submitted', decBy: 'u_exec1', ans: { r1: 'تغيير بعد القبول' } })])] }); ok(qsOf().ans.r1 === 'نص الإنجازات للربع', 'accepted inputs are locked');
r = await call('state', 'board@org.sa', {}); ok(!(r.j.data.qreps || []).length && !(r.j.data.qsubs || []).length, 'board does not see an unpublished report');
r = await call('save', 'exec@org.sa', { ops: [up('qreps', [QR({ status: 'published', shared: { board: true, donors: false } })])] }); ok(st().qreps[0].status === 'published', 'exec approves and publishes');
r = await call('save', 'finh@org.sa', { ops: [up('qsubs', [QS({ id: 'QR-2026-Q4|hr', dept: 'hr' })], { new: ['QR-2026-Q4|hr'] })] }); ok(!st().qsubs.some(x => x.dept === 'hr'), 'no inputs after the cycle closes');
r = await call('state', 'board@org.sa', {}); ok(r.j.data.qreps.length === 1 && r.j.data.qsubs.length === 1, 'board reads the published report');
r = await call('state', 'donor@org.sa', {}); ok(!(r.j.data.qreps || []).length, 'donors see it only when shared with them');
{ const d8 = st(); d8.qsubs[0].ans.r2 = [{ name: 'صورة.jpg', sp: 'شواهد/التقارير الربعية/fin/a.jpg' }]; await call('importState', 'boss@org.sa', { data: d8, force: true }); }
r = await call('evidenceDownload', 'board@org.sa', { path: 'شواهد/التقارير الربعية/fin/a.jpg' }); ok(r.s === 200 && r.j.url, 'board opens images of a published report');
r = await call('evidenceDownload', 'donor@org.sa', { path: 'شواهد/التقارير الربعية/fin/a.jpg' }); ok(r.s === 403, 'donor cannot open images of an unshared report');
r = await call('evidenceDownload', 'sara@org.sa', { path: 'شواهد/التقارير الربعية/fin/a.jpg' }); ok(r.s === 200, 'department staff open their report images');
// الفحص المجدول: فتح الدورة قبل نهاية الربع وتذكير أسبوعي
{ const d9 = st(); d9.qreps = []; d9.qsubs = []; await call('importState', 'boss@org.sa', { data: d9, force: true }); }
r = await W._test.qrepScan(env, Date.parse('2026-11-20T08:00:00Z')); ok(r.sent === 0 && !(st().qreps || []).length, 'cycle does not open before the window');
mails.length = 0; r = await W._test.qrepScan(env, Date.parse('2026-12-01T08:00:00Z'));
{ const q = st().qreps.find(x => x.id === 'QR-2026-Q4'); ok(q && q.status === 'open' && q.due === '2027-01-10' && q.depts.includes('fin') && q.reqs.length === 5, 'cycle opens 30 days before quarter end: ' + JSON.stringify(q && [q.due, q.depts]));
  ok(st().notifs.some(n => n.to === 'dept:fin' && n.t.includes('الربع الرابع 2026')) && mails.length >= 1, 'departments notified and emailed on opening'); }
r = await W._test.qrepScan(env, Date.parse('2026-12-04T08:00:00Z')); ok(r.sent === 0, 'no reminder within the week');
r = await W._test.qrepScan(env, Date.parse('2026-12-08T08:00:00Z')); ok(r.sent >= 2 && st().notifs.slice(-2).some(n => n.to === 'dept:fin' && n.t.includes('تذكير')), 'weekly reminder to departments that have not submitted');
r = await W._test.qrepScan(env, Date.parse('2027-01-12T08:00:00Z')); ok(st().notifs.some(n => n.to === 'exec' && n.t.includes('تأخر')), 'exec alerted when the report is overdue');

// الحوكمة: الخطة للتنفيذية والمشرف، والتقييم الذاتي لمسؤولي الحوكمة المكلّفين
const GP = (o = {}) => ({ id: 'GP-2027', kind: 'plan', year: 2027, acts: [{ id: 'g1', dept: 'fin', title: 'نشاط', due: '2027-01-14' }], officers: [], ...o });
const GS = (o = {}) => ({ id: 'GS-2027', kind: 'sa', year: 2027, ans: { 'comp:1': { a: 'yes' } }, fin: {}, ...o });
r = await call('save', 'finh@org.sa', { ops: [up('gov', [GP()], { new: ['GP-2027'] })] }); ok(!(st().gov || []).length, 'head cannot create the governance plan');
r = await call('save', 'exec@org.sa', { ops: [up('gov', [GP()], { new: ['GP-2027'] })] }); ok(st().gov.length === 1, 'exec creates the governance plan');
r = await call('save', 'sara@org.sa', { ops: [up('gov', [GS()], { new: ['GS-2027'] })] }); ok(!st().gov.some(x => x.id === 'GS-2027'), 'non-officer cannot answer the self-assessment');
r = await call('save', 'exec@org.sa', { ops: [up('gov', [GP({ officers: ['u_fin_1'] })])] }); ok(st().gov[0].officers[0] === 'u_fin_1', 'exec assigns a governance officer');
r = await call('save', 'sara@org.sa', { ops: [up('gov', [GS()], { new: ['GS-2027'] })] }); ok(st().gov.some(x => x.id === 'GS-2027'), 'officer answers the self-assessment');
r = await call('save', 'sara@org.sa', { ops: [up('gov', [GS({ year: 2028 })])] }); ok(st().gov.find(x => x.id === 'GS-2027').year === 2027, 'officer cannot change assessment identity');
r = await call('save', 'sara@org.sa', { ops: [up('gov', [GP({ officers: ['u_fin_1', 'u_fin_2'] })])] }); ok(st().gov.find(x => x.id === 'GP-2027').officers.length === 1, 'officer cannot edit the plan');
r = await call('state', 'donor@org.sa', {}); ok(r.j.data.gov === undefined, 'donors do not see governance');
r = await call('state', 'board@org.sa', {}); ok(r.j.data.gov.length === 2, 'board reads governance readiness');

// المهمة المشتركة: مسؤول الإدارة القائدة يُشرك إدارة أخرى فقط من مهمة في نطاقه
r = await call('save', 'finh@org.sa', { ops: [up('tasks', [{ id: 'TS1', title: 'مشاركة: مهمة', dept: 'vol', asg: '', due: '2026-12-20', status: 'open', src: 'shared', lead: 'T3' }], { new: ['TS1'] })] }); ok(!st().tasks.some(x => x.id === 'TS1'), 'head cannot share a task outside own scope');
r = await call('save', 'finh@org.sa', { ops: [up('tasks', [{ id: 'TS2', title: 'مشاركة: مهمة سارة', dept: 'vol', asg: '', due: '2026-12-10', status: 'open', src: 'shared', lead: 'T1' }], { new: ['TS2'] })] }); ok(st().tasks.some(x => x.id === 'TS2' && x.dept === 'vol'), 'head shares own task with another department');
r = await call('save', 'finh@org.sa', { ops: [up('tasks', [{ id: 'TS3', title: 'مشاركة', dept: 'vol', asg: 'u_fin_1', due: '2026-12-10', status: 'open', src: 'shared', lead: 'T1' }], { new: ['TS3'] })] }); ok(!st().tasks.some(x => x.id === 'TS3'), 'shared task cannot be assigned to own staff in the other department');

console.log(`worker-ms: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
