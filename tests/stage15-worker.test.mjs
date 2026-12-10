// المراحل 15–17 في الخادم: صلاحيات سجل المخاطر واجتماعات المجلس وتعارض المصالح والمنح والأثر والتقرير السنوي وترشيح الزملاء
const W = (await import('../worker/worker.js')).default;
const { applyOps, readView, KEYS } = W._test;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const month = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 7);
const users = [
  { id: 'u_admin', role: 'admin' }, { id: 'u_ex', role: 'exec' }, { id: 'u_sup', role: 'sup' }, { id: 'u_aud', role: 'auditor' },
  { id: 'u_fin_h', role: 'head', dept: 'fin' }, { id: 'u_fin_m', role: 'member', dept: 'fin' }, { id: 'u_prj_h', role: 'head', dept: 'prj' },
  { id: 'u_frd_m', role: 'member', dept: 'frd' }, { id: 'u_b1', role: 'board' }, { id: 'u_b2', role: 'board' }, { id: 'u_b3', role: 'board' }, { id: 'u_d1', role: 'donor' }, { id: 'u_d2', role: 'donor' }];
const me = id => { const u = users.find(x => x.id === id); return { uid: id, role: u.role }; };
const base = () => ({ users, decisions: [], dId: 1,
  risks: [{ id: 'RK1', t: 'خطر', dept: 'fin', owner: 'u_fin_m', p: 3, i: 4, status: 'open', hist: [] }],
  meetings: [{ id: 'MT1', title: 'اجتماع', members: ['u_b1', 'u_b2', 'u_b3'], status: 'scheduled', agenda: [{ id: 'a1', t: 'بند', by: 'u_ex' }], sign: {}, att: {} },
             { id: 'MT2', title: 'اجتماع 2', members: ['u_b1', 'u_b2', 'u_b3'], status: 'minutes', agenda: [], sign: { u_b1: '2026-10-01' }, att: {} }],
  coi: [{ id: 'CC-2026', kind: 'camp', year: 2026, roles: ['board', 'exec', 'sup', 'head', 'member', 'auditor'] }, { id: 'CI-2026-u_fin_h', kind: 'decl', year: 2026, uid: 'u_fin_h', has: true, items: [{ party: 'x' }] }],
  grants: [{ id: 'GR1', name: 'منحة 1', donor: 'u_d1' }, { id: 'GR2', name: 'منحة 2', donor: 'u_d2' }],
  impact: [{ id: 'ST1', kind: 'story', dept: 'prj', status: 'draft' }, { id: 'ST2', kind: 'story', dept: 'prj', status: 'approved' }, { id: 'IM1', kind: 'ind', dept: 'prj' }],
  annual: [{ id: 'AR-2026', year: 2026, status: 'draft' }],
  noms: [{ id: 'NM-' + month + '-u_fin_m', period: month, by: 'u_fin_m', to: 'u_prj_h', why: 'سبب' }] });
const run = (id, k, up, extra) => { const d = base(); const r = applyOps(me(id), d, [{ k, up, ...(extra || {}) }]); return { d: r.data, ign: r.ignored }; };
const get = (d, k, id) => (d[k] || []).find(x => x.id === id);

ok(['risks', 'meetings', 'coi', 'grants', 'impact', 'annual', 'noms', 'planVers'].every(k => KEYS.includes(k)), 'new keys stored on the server');

// سجل المخاطر
let r = run('u_fin_h', 'risks', [{ id: 'RK2', t: 'جديد', dept: 'fin', p: 2, i: 2, status: 'open' }], { new: ['RK2'] }); ok(get(r.d, 'risks', 'RK2'), 'head registers a risk for own department');
r = run('u_fin_h', 'risks', [{ id: 'RK3', t: 'جديد', dept: 'prj', p: 2, i: 2, status: 'open' }], { new: ['RK3'] }); ok(!get(r.d, 'risks', 'RK3'), 'head cannot register a risk for another department');
r = run('u_fin_m', 'risks', [{ ...base().risks[0], rev: '2026-10-06', status: 'treating', hist: [{ t: 'مراجعة' }] }]); ok(get(r.d, 'risks', 'RK1').status === 'treating', 'owner records a review');
r = run('u_fin_m', 'risks', [{ ...base().risks[0], p: 1 }]); ok(get(r.d, 'risks', 'RK1').p === 3, 'owner cannot rescore the risk');
r = run('u_prj_h', 'risks', [{ ...base().risks[0], status: 'closed' }]); ok(get(r.d, 'risks', 'RK1').status === 'open', 'other head cannot touch the risk');
r = run('u_aud', 'risks', [{ ...base().risks[0], status: 'closed' }]); ok(get(r.d, 'risks', 'RK1').status === 'open', 'auditor reads only');
ok(!('risks' in readView(me('u_d1'), base())), 'donor does not see the risk register');

// اجتماعات المجلس
const m1 = base().meetings[0], m2 = base().meetings[1];
r = run('u_b2', 'meetings', [{ ...m1, agenda: [...m1.agenda, { id: 'a2', t: 'مقترح', by: 'u_b2' }] }]); ok(get(r.d, 'meetings', 'MT1').agenda.length === 2, 'board member proposes an agenda item');
r = run('u_b2', 'meetings', [{ ...m1, agenda: [{ id: 'a1', t: 'معدّل', by: 'u_ex' }] }]); ok(get(r.d, 'meetings', 'MT1').agenda[0].t === 'بند', 'board member cannot rewrite the agenda');
r = run('u_b2', 'meetings', [{ ...m1, status: 'held' }]); ok(get(r.d, 'meetings', 'MT1').status === 'scheduled', 'board member cannot mark the meeting held');
r = run('u_b2', 'meetings', [{ ...m2, sign: { ...m2.sign, u_b2: '2026-10-02' }, status: 'approved' }]); ok(get(r.d, 'meetings', 'MT2').status === 'approved', 'second signature (majority) approves the minutes');
r = run('u_b2', 'meetings', [{ ...m2, sign: { u_b2: '2026-10-02' } }]); ok(get(r.d, 'meetings', 'MT2').sign.u_b1, 'cannot remove another member\'s signature');
r = run('u_b2', 'meetings', [{ ...m2, sign: { ...m2.sign, u_b3: '2026-10-02' } }]); ok(!get(r.d, 'meetings', 'MT2').sign.u_b3, 'cannot sign on behalf of another member');
r = run('u_b1', 'meetings', [{ ...m2, status: 'approved' }]); ok(get(r.d, 'meetings', 'MT2').status === 'minutes', 'cannot approve without a majority');
r = run('u_sup', 'meetings', [{ ...m1, status: 'held', att: { u_b1: 'present', u_b2: 'present' } }]); ok(get(r.d, 'meetings', 'MT1').status === 'held', 'secretary (supervisor) records the meeting');
r = run('u_b1', 'decisions', [{ id: 'BD1', act: '', mtg: 'MT2', text: 'قرار', by: 'u_b1', at: '2026-10-06', due: '2026-11-06', emps: [], status: 'pending_exec' }], { new: ['BD1'] }); ok(get(r.d, 'decisions', 'BD1'), 'decision from approved minutes enters the exec queue');

// تعارض المصالح
r = run('u_fin_m', 'coi', [{ id: 'CI-2026-u_fin_m', kind: 'decl', year: 2026, uid: 'u_fin_m', has: false, items: [] }], { new: ['CI-2026-u_fin_m'] }); ok(get(r.d, 'coi', 'CI-2026-u_fin_m'), 'employee signs own declaration');
r = run('u_fin_m', 'coi', [{ id: 'CI-2026-u_prj_h', kind: 'decl', year: 2026, uid: 'u_prj_h', has: false }], { new: ['CI-2026-u_prj_h'] }); ok(!get(r.d, 'coi', 'CI-2026-u_prj_h'), 'cannot sign for someone else');
r = run('u_ex', 'coi', [{ ...base().coi[1], has: false, items: [] }]); ok(get(r.d, 'coi', 'CI-2026-u_fin_h').has === true, 'exec cannot alter a declaration');
r = run('u_b1', 'coi', [{ id: 'CI-2026-u_b1', kind: 'decl', year: 2026, uid: 'u_b1', has: false }], { new: ['CI-2026-u_b1'] }); ok(get(r.d, 'coi', 'CI-2026-u_b1'), 'board member signs');
r = run('u_d1', 'coi', [{ id: 'CI-2026-u_d1', kind: 'decl', year: 2026, uid: 'u_d1', has: false }], { new: ['CI-2026-u_d1'] }); ok(!get(r.d, 'coi', 'CI-2026-u_d1'), 'donor is not in scope');
r = run('u_fin_m', 'coi', [{ id: 'CC-2027', kind: 'camp', year: 2027, roles: [] }], { new: ['CC-2027'] }); ok(!get(r.d, 'coi', 'CC-2027'), 'employee cannot open a campaign');
ok(readView(me('u_prj_h'), base()).coi.every(x => x.kind === 'camp' || x.uid === 'u_prj_h'), 'others\' declarations hidden from staff');
ok(readView(me('u_aud'), base()).coi.length === 2, 'auditor sees all declarations');

// المنح
r = run('u_frd_m', 'grants', [{ id: 'GR3', name: 'جديدة' }], { new: ['GR3'] }); ok(get(r.d, 'grants', 'GR3'), 'resource development team registers a grant');
r = run('u_fin_m', 'grants', [{ id: 'GR3', name: 'جديدة' }], { new: ['GR3'] }); ok(!get(r.d, 'grants', 'GR3'), 'other staff cannot');
ok(readView(me('u_d1'), base()).grants.map(g => g.id).join() === 'GR1', 'donor sees only own grant');

// الأثر
r = run('u_prj_h', 'impact', [{ id: 'ST1', kind: 'story', dept: 'prj', status: 'approved', appBy: 'u_prj_h' }]); ok(get(r.d, 'impact', 'ST1').status === 'draft', 'department cannot approve its own story');
r = run('u_sup', 'impact', [{ id: 'ST1', kind: 'story', dept: 'prj', status: 'approved', appBy: 'u_sup' }]); ok(get(r.d, 'impact', 'ST1').status === 'approved', 'supervisor approves the story');
r = run('u_prj_h', 'impact', [{ id: 'IM1', kind: 'ind', dept: 'prj', pre: 40, post: 60 }]); ok(get(r.d, 'impact', 'IM1').post === 60, 'department records post measurement');
ok(readView(me('u_d1'), base()).impact.every(x => x.kind === 'ind' || x.status === 'approved'), 'donor sees approved stories only');

// التقرير السنوي
r = run('u_sup', 'annual', [{ id: 'AR-2026', year: 2026, status: 'approved', appBy: 'u_sup' }]); ok(get(r.d, 'annual', 'AR-2026').status === 'draft', 'supervisor cannot approve the annual report');
r = run('u_sup', 'annual', [{ id: 'AR-2026', year: 2026, status: 'draft', summary: 'ملخص' }]); ok(get(r.d, 'annual', 'AR-2026').summary === 'ملخص', 'supervisor drafts the annual report');
r = run('u_ex', 'annual', [{ id: 'AR-2026', year: 2026, status: 'approved', appBy: 'u_ex' }]); ok(get(r.d, 'annual', 'AR-2026').status === 'approved', 'exec approves');
ok(readView(me('u_b1'), base()).annual.length === 0, 'board sees the annual report only after approval');

// ترشيح الزملاء
r = run('u_prj_h', 'noms', [{ id: 'NM-' + month + '-u_prj_h', period: month, by: 'u_prj_h', to: 'u_fin_m', why: 'تعاون' }], { new: ['NM-' + month + '-u_prj_h'] }); ok(get(r.d, 'noms', 'NM-' + month + '-u_prj_h'), 'staff nominates a colleague');
r = run('u_prj_h', 'noms', [{ id: 'NM-' + month + '-u_prj_h', period: month, by: 'u_prj_h', to: 'u_prj_h', why: 'أنا' }], { new: ['NM-' + month + '-u_prj_h'] }); ok(!get(r.d, 'noms', 'NM-' + month + '-u_prj_h'), 'no self-nomination');
r = run('u_prj_h', 'noms', [{ id: 'NM-2020-01-u_prj_h', period: '2020-01', by: 'u_prj_h', to: 'u_fin_m', why: 'قديم' }], { new: ['NM-2020-01-u_prj_h'] }); ok(!get(r.d, 'noms', 'NM-2020-01-u_prj_h'), 'only the current month');
r = run('u_prj_h', 'noms', [{ id: 'NM-' + month + '-u_fin_m', period: month, by: 'u_fin_m', to: 'u_aud', why: 'تزوير' }]); ok(get(r.d, 'noms', 'NM-' + month + '-u_fin_m').to === 'u_prj_h', 'cannot change another person\'s nomination');
const nv = readView(me('u_prj_h'), base()).noms; ok(nv.length === 1 && !nv[0].by && !nv[0].why && nv[0].to === 'u_prj_h', 'nominations are anonymous to staff');
ok(readView(me('u_ex'), base()).noms[0].by === 'u_fin_m', 'exec sees who nominated');

// صياغة الرد بالذكاء الاصطناعي: معطلة دون مفتاح، وتعيد النص عند وجوده
const { OPS } = W._test, rq = o => ({ json: async () => o });
let rr = await OPS.draftReply(rq({ subject: 'س', body: 'هل؟' }), {}, { role: 'member', name: 'سارة' }); ok(rr.off && rr.text === '', 'draftReply off without a key');
let sent = null; globalThis.fetch = async (u, o) => { sent = { u, o: JSON.parse(o.body), h: o.headers }; return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'أهلًا أحمد،' }] })); };
rr = await OPS.draftReply(rq({ subject: 'موعد', from: 'أحمد', body: 'هل الموعد مناسب؟' }), { ANTHROPIC_API_KEY: 'k' }, { role: 'member', name: 'سارة' });
ok(rr.text === 'أهلًا أحمد،' && sent.u.includes('api.anthropic.com/v1/messages') && sent.o.model === 'claude-opus-5-5' && sent.h['x-api-key'] === 'k' && /هل الموعد مناسب/.test(sent.o.messages[0].content), 'draftReply calls Claude with the message');
let denied = false; try { await OPS.draftReply(rq({}), { ANTHROPIC_API_KEY: 'k' }, { role: 'donor' }) } catch (e) { denied = true } ok(denied, 'donor cannot use draftReply');

console.log(`stage15-worker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
