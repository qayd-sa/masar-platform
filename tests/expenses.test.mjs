// اختبار صلاحيات متابعة المصروفات على الخادم (الميزانيات والحركات وطلبات الصرف والفواتير)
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
  if (u.includes('/drives/D1/items/I1/preview') && o.method === 'POST') return J({ getUrl: 'https://sp/embed?x=1' });
  if (u.includes('/drives/D1/root:/') && !u.includes('state.json')) return J({ id: 'I1', name: u.endsWith('.png') ? 'p.png' : 'inv.pdf', file: { mimeType: u.endsWith('.png') ? 'image/png' : 'application/pdf' }, webUrl: 'https://sp/item', '@microsoft.graph.downloadUrl': 'https://dl/file' });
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
    { id: 'u_admin', name: 'مدير', role: 'admin', email: 'boss@org.sa' },
    { id: 'u_exec1', name: 'تنفيذي', role: 'exec', email: 'exec@org.sa' },
    { id: 'u_exec2', name: 'تنفيذي 2', role: 'exec', email: 'exec2@org.sa' },
    { id: 'u_fin_h', name: 'رئيس المالية', role: 'head', dept: 'fin', email: 'finh@org.sa' },
    { id: 'u_fin_1', name: 'محاسبة', role: 'member', dept: 'fin', manager: 'u_fin_h', email: 'acc@org.sa' },
    { id: 'u_prj_h', name: 'رئيس المشاريع', role: 'head', dept: 'prj', email: 'prjh@org.sa' },
    { id: 'u_prj_1', name: 'منسق', role: 'member', dept: 'prj', manager: 'u_prj_h', email: 'prj1@org.sa' },
    { id: 'u_vol_h', name: 'رئيس التطوع', role: 'head', dept: 'vol', email: 'volh@org.sa' },
    { id: 'u_sup', name: 'مشرف', role: 'sup', email: 'sup@org.sa' },
    { id: 'u_b1', name: 'المجلس', role: 'board', email: 'board@org.sa' },
    { id: 'u_aud1', name: 'مراجع', role: 'auditor', email: 'aud@org.sa' },
  ],
  tasks: [], reqs: [], decisions: [], surveys: [], reports: [], changes: [], notifs: [], audit: [], imports: [], settings: {}, tId: 1, qId: 1, dId: 1, nextId: 1,
  budgets: [{ id: 'BG1', name: 'سلة رمضان', dept: 'prj', owner: 'u_prj_1', amount: 1000, year: '2026', type: 'prog' }, { id: 'BG2', name: 'ملتقى', dept: 'vol', amount: 500, year: '2026', type: 'prog' }],
  fin: [{ id: 'FX1', bg: 'BG1', kind: 'out', amount: 200, status: 'pending', by: 'u_prj_1', at: now, files: [] },
        { id: 'FX2', bg: 'BG1', kind: 'out', amount: 300, status: 'pending', by: 'u_fin_h', at: now, files: [] },
        { id: 'FX4', bg: 'BG1', kind: 'out', amount: 900, status: 'pending', basis: 'extra', by: 'u_prj_h', at: now, files: [] },
        { id: 'FX3', bg: 'BG1', kind: 'out', amount: 100, status: 'paid', by: 'u_fin_1', at: now, files: [{ name: 'inv.pdf', sp: 'root/المصروفات والفواتير/x/FX3_inv.pdf' }] }],
};
let r = await call('importState', 'boss@org.sa', { data: seed }); ok(r.s === 200, 'seed imported');
const st = () => JSON.parse(file);
const up = (k, items, extra = {}) => ({ k, up: items, del: [], new: [], ...extra });
const fx = id => st().fin.find(x => x.id === id), bg = id => st().budgets.find(x => x.id === id);

// القراءة: المجلس والمانحون لا يرون المصروفات
r = await call('state', 'board@org.sa'); ok(r.j.data && !r.j.data.budgets && !r.j.data.fin, 'board does not see budgets/fin');
r = await call('state', 'aud@org.sa'); ok(r.j.data.budgets && r.j.data.fin, 'auditor reads budgets/fin');

// الميزانيات: مسؤول الإدارة المالية (ومدير النظام) فقط
r = await call('save', 'exec@org.sa', { ops: [up('budgets', [{ ...seed.budgets[0], amount: 9 }])] }); ok(bg('BG1').amount === 1000, 'exec cannot edit budget (finance uploads it)');
r = await call('save', 'prjh@org.sa', { ops: [up('budgets', [{ ...seed.budgets[0], amount: 5000 }])] }); ok(bg('BG1').amount === 1000, 'other head cannot edit budget');
r = await call('save', 'acc@org.sa', { ops: [up('budgets', [{ id: 'BG9', name: 'x', dept: 'fin', amount: 1 }], { new: ['BG9'] })] }); ok(!bg('BG9'), 'finance member cannot create budget');
r = await call('save', 'sup@org.sa', { ops: [up('budgets', [{ ...seed.budgets[0], amount: 7 }])] }); ok(bg('BG1').amount === 1000, 'supervisor cannot edit budget');
r = await call('save', 'finh@org.sa', { ops: [up('budgets', [{ ...seed.budgets[0], amount: 1200, hist: [{ old: 1000, neu: 1200, why: 'زيادة' }] }])] }); ok(bg('BG1').amount === 1200, 'finance head edits budget');
r = await call('save', 'finh@org.sa', { ops: [{ k: 'budgets', up: [], del: ['BG2'] }] }); ok(!!bg('BG2'), 'finance head cannot delete budget');
r = await call('save', 'aud@org.sa', { ops: [up('budgets', [{ ...seed.budgets[1], amount: 1 }])] }); ok(bg('BG2').amount === 500, 'auditor cannot edit budget');

// طلب الصرف: مالك الميزانية ومسؤول إدارتها فقط
r = await call('save', 'volh@org.sa', { ops: [up('fin', [{ id: 'FXA', bg: 'BG1', kind: 'out', amount: 50, status: 'pending', by: 'u_vol_h' }], { new: ['FXA'] })] }); ok(!fx('FXA'), 'head of other dept cannot request on BG1');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ id: 'FXB', bg: 'BG1', kind: 'out', amount: 50, status: 'pending', by: 'u_prj_h' }], { new: ['FXB'] })] }); ok(!!fx('FXB'), 'dept head requests on own dept budget');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ id: 'FXC', bg: 'BG1', kind: 'out', amount: 50, status: 'paid', by: 'u_prj_1' }], { new: ['FXC'] })] }); ok(!fx('FXC'), 'owner cannot record a paid expense');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ id: 'FXD', bg: 'BG1', kind: 'in', amount: 50, status: 'rec', by: 'u_prj_1' }], { new: ['FXD'] })] }); ok(!fx('FXD'), 'owner cannot record income');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ id: 'FXE', bg: 'BG1', kind: 'out', amount: 50, status: 'pending', by: 'u_prj_1' }], { new: ['FXE'] })] }); ok(!!fx('FXE'), 'budget owner submits request');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ ...fx('FXE'), status: 'approved' }])] }); ok(fx('FXE').status === 'pending', 'requester cannot approve');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ ...fx('FXE'), status: 'cancelled' }])] }); ok(fx('FXE').status === 'cancelled', 'requester cancels own pending');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ ...fx('FXB'), status: 'cancelled' }])] }); ok(fx('FXB').status === 'pending', 'cannot cancel others request');

// الاعتماد: مسؤول الإدارة المالية، والتنفيذية لطلبات مسؤول المالية والصرف الاستثنائي. لا يعتمد أحد طلبه
r = await call('save', 'exec@org.sa', { ops: [up('fin', [{ ...fx('FX1'), status: 'approved', decidedBy: 'u_exec1' }])] }); ok(fx('FX1').status === 'pending', 'exec cannot approve regular request');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FX1'), status: 'approved', decidedBy: 'u_fin_1' }])] }); ok(fx('FX1').status === 'pending', 'finance member cannot approve');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FX1'), status: 'approved', decidedBy: 'u_fin_h' }])] }); ok(fx('FX1').status === 'approved', 'finance head approves');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FX2'), status: 'approved', decidedBy: 'u_fin_h' }])] }); ok(fx('FX2').status === 'pending', 'finance head cannot approve own request');
r = await call('save', 'exec2@org.sa', { ops: [up('fin', [{ ...fx('FX2'), status: 'approved', decidedBy: 'u_exec2' }])] }); ok(fx('FX2').status === 'approved', 'exec approves finance head request');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FX4'), status: 'approved' }])] }); ok(fx('FX4').status === 'pending', 'extra spend cannot be fully approved by finance');
r = await call('save', 'exec@org.sa', { ops: [up('fin', [{ ...fx('FX4'), status: 'approved' }])] }); ok(fx('FX4').status === 'pending', 'exec cannot skip finance on extra spend');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FX4'), status: 'escal', finBy: 'u_fin_h' }])] }); ok(fx('FX4').status === 'escal', 'finance forwards extra spend to exec');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FX4'), status: 'approved' }])] }); ok(fx('FX4').status === 'escal', 'finance cannot finalise escalated');
r = await call('save', 'exec@org.sa', { ops: [up('fin', [{ ...fx('FX4'), status: 'approved', decidedBy: 'u_exec1' }])] }); ok(fx('FX4').status === 'approved', 'exec finalises extra spend');

// الصرف: الإدارة المالية بعد الاعتماد فقط
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FX1'), status: 'paid' }])] }); ok(fx('FX1').status === 'approved', 'dept head cannot mark paid');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXB'), status: 'paid' }])] }); ok(fx('FXB').status === 'pending', 'cannot pay a pending request');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FX1'), status: 'paid', ref: 'ص-1', paidBy: 'u_fin_1' }])] }); ok(fx('FX1').status === 'paid', 'finance pays approved');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ id: 'FXF', bg: 'BG2', kind: 'in', amount: 70, src: 'r', status: 'rec', by: 'u_fin_1' }, { id: 'FXG', bg: 'BG2', kind: 'out', amount: 30, status: 'paid', by: 'u_fin_1' }], { new: ['FXF', 'FXG'] })] }); ok(fx('FXF') && fx('FXG'), 'finance records income and direct expense');
// تغذية الحساب: مسؤول الإدارة يرفع طلبًا معلّقًا ببنود تفصيلية على بند إدارته، ويحدّثه ما دام معلّقًا، ولا يرفعه على بند إدارة أخرى
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ id: 'FXM', bg: 'BG1', kind: 'out', amount: 40, status: 'pending', basis: 'plan', by: 'u_prj_h', reqAt: now, feed: '2026-11_2026-12', cat: 'تغذية الحساب', items: [{ item: 'جوائز', total: 40 }] }], { new: ['FXM'] })] }); ok(fx('FXM') && fx('FXM').feed === '2026-11_2026-12', 'dept head submits account feed request');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), amount: 55, items: [{ item: 'جوائز', total: 55 }] }])] }); ok(fx('FXM').amount === 55, 'dept head updates pending feed on re-upload');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ id: 'FXN', bg: 'BG2', kind: 'out', amount: 10, status: 'pending', by: 'u_prj_h', feed: '2026-11_2026-12' }], { new: ['FXN'] })] }); ok(!fx('FXN'), 'dept head cannot feed another department budget');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), status: 'approved' }])] }); ok(fx('FXM').status === 'pending', 'requester cannot approve own feed');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ id: 'FXH', bg: 'BG2', kind: 'out', amount: 30, status: 'approved', by: 'u_fin_1' }], { new: ['FXH'] })] }); ok(!fx('FXH'), 'finance cannot create pre-approved request');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ ...fx('FX1'), files: [{ name: 'فاتورة.pdf', sp: 'p/FX1_f.pdf' }] }])] }); ok(fx('FX1').files.length === 1, 'requester attaches invoice to own request');
r = await call('save', 'prj1@org.sa', { ops: [up('fin', [{ ...fx('FX1'), amount: 1 }])] }); ok(fx('FX1').amount === 200, 'requester cannot change a paid amount');
// المرحلة 37: أمر الصرف المعتمد لا يُعدّل، ولا يُصرف أكثر منه، والتغذية تُسوّى بفواتيرها
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ id: 'FXQ', bg: 'BG1', kind: 'out', amount: 20, party: 'مورد', iban: 'SA1', status: 'pending', basis: 'plan', by: 'u_fin_1' }], { new: ['FXQ'] })] });
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FXQ'), status: 'approved', decidedBy: 'u_fin_h' }])] }); ok(fx('FXQ').status === 'approved', 'order approved');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXQ'), iban: 'SA2' }])] }); ok(fx('FXQ').iban === 'SA1', 'approved IBAN cannot be changed');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXQ'), status: 'paid', amount: 25 }])] }); ok(fx('FXQ').status === 'approved', 'cannot pay above the approved amount');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXQ'), status: 'paid', iban: 'SA2' }])] }); ok(fx('FXQ').status === 'approved', 'cannot pay a different IBAN');
r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXQ'), status: 'pending', iban: 'SA2', decidedBy: undefined }])] }); ok(fx('FXQ').status === 'pending' && fx('FXQ').iban === 'SA2', 'returned for approval, then editable');
r = await call('save', 'finh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), status: 'approved', decidedBy: 'u_fin_h' }])] }); r = await call('save', 'acc@org.sa', { ops: [up('fin', [{ ...fx('FXM'), status: 'paid', ref: 'ح-1', paidBy: 'u_fin_1' }])] }); ok(fx('FXM').status === 'paid', 'feed transferred');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), use: [{ id: 'U1', amount: 10, party: 'م' }] }])] }); ok((fx('FXM').use || []).length === 1, 'department documents its feed');
r = await call('save', 'volh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), use: [] }])] }); ok(fx('FXM').use.length === 1, 'another department cannot');
r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), stl: { at: now, by: 'u_prj_h', left: 45 } }])] }); r = await call('save', 'prjh@org.sa', { ops: [up('fin', [{ ...fx('FXM'), use: [] }])] }); ok(fx('FXM').stl && fx('FXM').use.length === 1, 'closed settlement is locked');
r = await call('save', 'acc@org.sa', { ops: [{ k: 'fin', up: [], del: ['FX3'] }] }); ok(!!fx('FX3'), 'finance cannot delete');
r = await call('save', 'exec@org.sa', { ops: [{ k: 'fin', up: [], del: ['FXG'] }] }); ok(!!fx('FXG'), 'exec cannot delete budget entries');
r = await call('save', 'boss@org.sa', { ops: [{ k: 'fin', up: [], del: ['FXG'] }] }); ok(!fx('FXG'), 'admin deletes');
r = await call('save', 'sup@org.sa', { ops: [up('fin', [{ id: 'FXS', bg: 'BG2', kind: 'in', amount: 1, status: 'rec', by: 'u_sup' }], { new: ['FXS'] })] }); ok(!fx('FXS'), 'supervisor read-only');
r = await call('save', 'board@org.sa', { ops: [up('fin', [{ id: 'FXZ', bg: 'BG2', kind: 'in', amount: 1, status: 'rec', by: 'u_b1' }], { new: ['FXZ'] })] }); ok(!fx('FXZ'), 'board cannot write fin');

// فتح الفواتير
const path = 'root/المصروفات والفواتير/x/FX3_inv.pdf';
r = await call('evidenceDownload', 'acc@org.sa', { path }); ok(r.s === 200 && r.j.url, 'finance opens invoice');
r = await call('evidenceDownload', 'prjh@org.sa', { path }); ok(r.s === 200, 'budget dept head opens invoice');
r = await call('evidenceDownload', 'volh@org.sa', { path }); ok(r.s === 403, 'other head cannot open invoice');
r = await call('evidenceDownload', 'prj1@org.sa', { path }); ok(r.s === 200, 'budget owner opens invoice');
r = await call('evidenceDownload', 'aud@org.sa', { path }); ok(r.s === 200, 'auditor opens invoice');
// معاينة الملف داخل المنصة: نفس صلاحيات التنزيل
r = await call('evidencePreview', 'acc@org.sa', { path }); ok(r.s === 200 && r.j.kind === 'embed' && r.j.embed === 'https://sp/embed?x=1' && !r.j.img, 'finance previews invoice via embedded viewer');
r = await call('evidencePreview', 'volh@org.sa', { path }); ok(r.s === 403, 'other head cannot preview invoice');
r = await call('evidencePreview', 'aud@org.sa', { path: 'root/x/unknown.pdf' }); ok(r.s === 404, 'unregistered file cannot be previewed');

// تنبيهات الموازنة المجدولة بالبريد
{ const d = st(); d.budgets.push({ id: 'BG5', name: 'بند ينتهي', dept: 'prj', amount: 1000, year: '2026', end: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) });
  d.fin.push({ id: 'FXQ', bg: 'BG2', kind: 'out', amount: 600, status: 'paid', by: 'u_fin_1' }); file = JSON.stringify(d); ver++;
  const before = mails.length; await W._test.escalate(env); const n = st().notifs;
  ok(n.some(x => x.to === 'exec' && x.t.includes('تجاوزت ميزانية «ملتقى»')), 'cron alerts overspend to exec');
  ok(n.some(x => x.to === 'dept:fin' && x.t.includes('تنتهي مدة بند')), 'cron alerts budget end to finance');
  ok(mails.length > before, 'budget alerts are emailed');
  const c = n.length; await W._test.escalate(env); ok(st().notifs.length === c, 'budget alerts sent once'); }
console.log(`expenses: ${pass} passed, ${fail} failed`); if (fail) process.exit(1);
