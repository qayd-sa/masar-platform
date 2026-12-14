// المرحلة 18 في الخادم: سجل تصدير التقارير، وخطة المراجع الداخلي ومسؤول الالتزام وتقاريره للمجلس
const W = (await import('../worker/worker.js')).default;
const { applyOps, readView, KEYS } = W._test;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const users = [{ id: 'u_admin', role: 'admin' }, { id: 'u_ex', role: 'exec' }, { id: 'u_sup', role: 'sup' }, { id: 'u_aud', role: 'auditor' },
  { id: 'u_m', role: 'member', dept: 'prj' }, { id: 'u_b1', role: 'board' }, { id: 'u_d1', role: 'donor' }];
const me = id => ({ uid: id, role: users.find(x => x.id === id).role });
const base = () => ({ users,
  exports: [{ id: 'EX-a1-u_m', uid: 'u_m', title: 'قائمة المهام', kind: 'csv', at: '2026-10-01T08:00:00Z' }, { id: 'EX-a2-u_ex', uid: 'u_ex', title: 'لوحة', kind: 'pdf', at: '2026-10-02T08:00:00Z' }],
  ia: [{ id: 'IA1', kind: 'task', t: 'مراجعة', q: '2026-Q4', status: 'planned' }, { id: 'IAR-2026-Q3', kind: 'rep', q: '2026-Q3', status: 'sent', opinion: 'رأي' }, { id: 'IAR-2026-Q4', kind: 'rep', q: '2026-Q4', status: 'draft' }] });
const run = (id, k, up, extra) => applyOps(me(id), base(), [{ k, up, ...(extra || {}) }]).data;
const get = (d, k, id) => (d[k] || []).find(x => x.id === id);

ok(['exports', 'ia'].every(k => KEYS.includes(k)), 'new keys stored on the server');
// سجل التصدير
let d = run('u_m', 'exports', [{ id: 'EX-b1-u_m', uid: 'u_m', title: 'x', kind: 'pdf', at: '2026-10-03T08:00:00Z' }], { new: ['EX-b1-u_m'] }); ok(get(d, 'exports', 'EX-b1-u_m'), 'member logs own export');
d = run('u_m', 'exports', [{ id: 'EX-b1-u_ex', uid: 'u_ex', title: 'x', kind: 'pdf', at: '2026-10-03T08:00:00Z' }], { new: ['EX-b1-u_ex'] }); ok(!get(d, 'exports', 'EX-b1-u_ex'), 'cannot log an export in someone else\'s name');
d = run('u_b1', 'exports', [{ id: 'EX-b2-u_b1', uid: 'u_b1', title: 'x', kind: 'pdf', at: '2026-10-03T08:00:00Z' }], { new: ['EX-b2-u_b1'] }); ok(get(d, 'exports', 'EX-b2-u_b1'), 'board member logs own print');
d = run('u_m', 'exports', [{ ...base().exports[0], title: 'غيّرته' }]); ok(get(d, 'exports', 'EX-a1-u_m').title === 'قائمة المهام', 'log entries cannot be edited');
d = run('u_ex', 'exports', null, { del: ['EX-a1-u_m'] }); ok(get(d, 'exports', 'EX-a1-u_m'), 'log entries cannot be deleted (exec)');
ok(readView(me('u_m'), base()).exports.every(x => x.uid === 'u_m'), 'staff see only their own exports');
ok(readView(me('u_aud'), base()).exports.length === 2 && readView(me('u_ex'), base()).exports.length === 2, 'auditor and exec see the full log');
// المراجعة الداخلية
d = run('u_aud', 'ia', [{ id: 'IA2', kind: 'task', t: 'جديدة', q: '2026-Q4', status: 'planned' }], { new: ['IA2'] }); ok(get(d, 'ia', 'IA2'), 'auditor adds a plan task');
d = run('u_ex', 'ia', [{ id: 'IA3', kind: 'task', t: 'x', q: '2026-Q4' }], { new: ['IA3'] }); ok(!get(d, 'ia', 'IA3'), 'exec cannot write the audit plan');
d = run('u_aud', 'ia', [{ ...base().ia[2], status: 'sent', opinion: 'رأي', snap: {} }]); ok(get(d, 'ia', 'IAR-2026-Q4').status === 'sent', 'auditor sends the report');
d = run('u_aud', 'ia', [{ ...base().ia[1], opinion: 'معدل' }]); ok(get(d, 'ia', 'IAR-2026-Q3').opinion === 'رأي', 'sent report is frozen');
d = run('u_aud', 'ia', null, { del: ['IAR-2026-Q3'] }); ok(get(d, 'ia', 'IAR-2026-Q3'), 'sent report cannot be deleted');
d = run('u_aud', 'ia', null, { del: ['IA1'] }); ok(!get(d, 'ia', 'IA1'), 'auditor deletes a plan task');
const bv = readView(me('u_b1'), base()).ia; ok(bv.length === 1 && bv[0].id === 'IAR-2026-Q3', 'board receives sent reports only');
ok(!('ia' in readView(me('u_d1'), base())), 'donor does not see internal audit');
console.log(`stage18-worker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
