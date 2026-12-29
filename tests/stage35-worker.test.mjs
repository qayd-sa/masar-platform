// المرحلة 35 في الخادم: صلاحيات البرامج والمانحين والأندية والاستثمار الاجتماعي والبطاقات الوظيفية والروتين اليومي
const W = (await import('../worker/worker.js')).default;
const { applyOps, readView, KEYS, dayckOk } = W._test;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), mon = today.slice(0, 7), dd = today.slice(8);
const U = (id, role, dept) => ({ id, role, dept });
const users = [U('u_admin', 'admin'), U('u_ex', 'exec'), U('u_sup', 'sup'), U('u_aud', 'auditor'), U('u_prj_h', 'head', 'prj'), U('u_prj_m', 'member', 'prj'), U('u_prj_m2', 'member', 'prj'), U('u_pmo_h', 'head', 'pmo'), U('u_vol_h', 'head', 'vol'), U('u_vol_m', 'member', 'vol'), U('u_hr_h', 'head', 'hr'), U('u_frd_h', 'head', 'frd'), U('u_frd_m', 'member', 'frd'), U('u_b', 'board'), U('u_d', 'donor')];
const me = id => ({ uid: id, role: users.find(x => x.id === id).role });
const P = x => ({ id: 'PG1', name: 'ب', dept: 'prj', manager: 'u_prj_m', stage: 'run', gates: [{ stage: 'idea', dec: 'go' }, { stage: 'charter', dec: 'go' }], steps: [{ id: 's1', t: 'أ', due: '2027-01-10' }], start: '2027-01-01', end: '2027-03-01', budget: 5, chg: [{ id: 'c1', t: 'ت', st: 'pending' }], risks: [], outs: [], les: [], ck: {}, ...x });
const base = () => ({ users, recur: [], tasks: [{ id: 'T1', title: 'خطوة', dept: 'vol', asg: 'u_vol_h', due: '2027-01-10', status: 'open', src: 'program', prog: 'PG1', rk: 'PG1|x|vol1' }],
  programs: [P(), P({ id: 'PG2', stage: 'charter', gates: [{}], ck: { charter: { sign: true, part: true, base: true } }, steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }], risks: [{ id: 'r1' }] })],
  donors: [{ id: 'DN1', name: 'م', cred: { acc: 'a' } }], apps: [{ id: 'AP1', donor: 'DN1', t: 'ط' }], social: [{ id: 'SO1', t: 'ف' }], clubs: [{ id: 'CL1', name: 'ن', owner: 'u_prj_m', stage: 'found' }],
  jobs: [{ id: 'JB1', dept: 'vol', users: ['u_vol_m'], status: 'active', items: [] }, { id: 'JB2', dept: 'prj', users: ['u_prj_m'], items: [] }], dayck: [{ id: 'u_vol_m|' + mon, uid: 'u_vol_m', m: mon, d: { '00': ['x'] } }] });
const run = (id, k, up, nw) => { const r = applyOps(me(id), base(), [{ k, up, ...(nw ? { new: up.map(x => x.id) } : {}) }]); return { d: r.data, ign: r.ignored }; };
const put = (id, k, it, nw) => { const r = run(id, k, [it], nw); return !r.ign.length; };
const p1 = base().programs[0], p2 = base().programs[1];

ok(['programs', 'donors', 'apps', 'clubs', 'social', 'jobs', 'dayck'].every(k => KEYS.includes(k)), 'new keys stored');
// البرامج
ok(put('u_prj_h', 'programs', { id: 'PG9', name: 'ج', dept: 'prj', stage: 'idea', gates: [] }, 1), 'head creates in own department');
ok(!put('u_prj_h', 'programs', { id: 'PG9', name: 'ج', dept: 'vol', stage: 'idea', gates: [] }, 1), 'not in another department');
ok(!put('u_prj_h', 'programs', { id: 'PG9', name: 'ج', dept: 'prj', stage: 'run', gates: [] }, 1), 'cannot start beyond the idea stage');
ok(!put('u_prj_m2', 'programs', { ...p1, wk: [{ d: 'x' }] }), 'other member cannot edit');
ok(put('u_prj_m', 'programs', { ...p1, wk: [{ d: 'x' }], ben: { uniq: 3 }, les: [{ id: 'l1' }] }), 'manager records update, measurement and lessons');
ok(!put('u_prj_m', 'programs', { ...p1, steps: [] }) && !put('u_prj_m', 'programs', { ...p1, budget: 9 }) && !put('u_prj_h', 'programs', { ...p1, end: '2027-09-01' }), 'locked plan: steps, budget and dates');
ok(put('u_prj_m', 'programs', { ...p1, chg: [...p1.chg, { id: 'c2', t: 'جديد', st: 'pending' }] }), 'manager files a change request');
ok(!put('u_prj_m', 'programs', { ...p1, chg: [{ ...p1.chg[0], st: 'approved' }] }) && !put('u_prj_m', 'programs', { ...p1, open: today }), 'manager cannot approve it or reopen the plan');
ok(put('u_pmo_h', 'programs', { ...p1, chg: [{ ...p1.chg[0], st: 'approved' }], open: today }), 'PMO approves the change');
{ const d = base(); d.programs[0].open = today; const r = applyOps(me('u_prj_m'), d, [{ k: 'programs', up: [{ ...d.programs[0], steps: [] }] }]); ok(!r.ignored.length, 'plan editable while open'); }
const go = (p, st, x) => ({ ...p, stage: st, gates: [...p.gates, { stage: p.stage, dec: 'go' }], ...x });
ok(!put('u_prj_h', 'programs', go(p2, 'run', { ck: { charter: { sign: true, part: true, base: true, adv: true } } })), 'department head cannot decide the gate');
ok(!put('u_pmo_h', 'programs', go(p2, 'run')), 'gate refused while a checklist item is missing');
ok(put('u_pmo_h', 'programs', go(p2, 'run', { ck: { charter: { sign: true, part: true, base: true, adv: true } } })), 'gate accepted when complete');
ok(!put('u_ex', 'programs', go(p2, 'close', { ck: { charter: { sign: true, part: true, base: true, adv: true } } })), 'no stage can be skipped');
ok(!put('u_ex', 'programs', { ...p1, gates: [] }), 'decision log cannot be erased');
ok(put('u_ex', 'programs', go(p1, 'stopped')), 'executive stops a program');
// مهام البرنامج للإدارات الأخرى
const tk = x => ({ id: 'T9', title: 'م', dept: 'vol', asg: 'u_vol_h', due: '2027-01-10', status: 'open', src: 'program', prog: 'PG1', rk: 'PG1|s|s1', act: '', ...x });
ok(put('u_prj_m', 'tasks', tk(), 1) && put('u_pmo_h', 'tasks', tk(), 1), 'program manager and PMO create program tasks in other departments');
ok(!put('u_vol_m', 'tasks', tk(), 1) && !put('u_prj_m', 'tasks', tk({ rk: 'PG2|s|s1' }), 1) && !put('u_prj_m', 'tasks', tk({ src: 'manual' }), 1), 'not by outsiders, with a wrong code, or as an ordinary task');
{ const r = run('u_prj_m', 'tasks', [tk({ rk: 'PG1|x|vol1' })], 1); ok(r.d.tasks.length === 1, 'same code is never duplicated'); }
ok(put('u_frd_m', 'tasks', tk({ src: 'app', prog: undefined, app: 'AP1', rk: 'AP1|n|l1', dept: 'frd', asg: 'u_frd_m' }), 1) && !put('u_vol_m', 'tasks', tk({ src: 'app', prog: undefined, app: 'AP1', rk: 'AP1|n|l1', dept: 'frd' }), 1), 'follow-up tasks by the resources team only');
// المانحون
ok(put('u_frd_m', 'donors', { id: 'DN2', name: 'ج', cred: { acc: 'a', holder: 'u_frd_m', chg: '', where: 'خزنة' } }, 1), 'team adds a donor');
ok(!put('u_frd_m', 'donors', { id: 'DN2', name: 'ج', cred: { pass: 'x' } }, 1) && !put('u_ex', 'donors', { id: 'DN2', name: 'ج', cred: { password: 'x' } }, 1), 'a password field is refused for everyone');
ok(!put('u_vol_h', 'apps', { id: 'AP1', t: 'x' }) && !put('u_prj_h', 'social', { id: 'SO1', t: 'x' }) && put('u_frd_h', 'social', { id: 'SO1', t: 'x' }), 'requests and opportunities by the team only');
const rv = id => readView(me(id), base());
ok(!('donors' in rv('u_vol_h')) && !('apps' in rv('u_prj_m')) && !('social' in rv('u_vol_m')) && 'donors' in rv('u_frd_m') && 'donors' in rv('u_aud'), 'donor data hidden from other departments');
ok(!['donors', 'apps', 'social', 'jobs', 'dayck'].some(k => k in rv('u_b')) && 'programs' in rv('u_b') && !['programs', 'clubs', 'donors', 'apps', 'social', 'jobs', 'dayck'].some(k => k in rv('u_d')), 'board reads programs and clubs; donor reads none');
// الأندية
ok(put('u_prj_m', 'clubs', { id: 'CL1', name: 'ن', owner: 'u_prj_m', stage: 'active' }) && !put('u_prj_m2', 'clubs', { id: 'CL1', name: 'ن', owner: 'u_prj_m2', stage: 'active' }) && !put('u_vol_h', 'clubs', { id: 'CL2', name: 'ن' }, 1), 'club by its coordinator and the programs head');
// البطاقات والروتين
ok(put('u_hr_h', 'jobs', { id: 'JB9', dept: 'vol', users: [] }, 1) && put('u_vol_h', 'jobs', { ...base().jobs[0], purpose: 'x' }) && !put('u_vol_h', 'jobs', { ...base().jobs[1], purpose: 'x' }) && !put('u_vol_m', 'jobs', { ...base().jobs[0], users: [] }), 'cards by HR, or the head for own department');
ok(put('u_hr_h', 'recur', { id: 'R1', dept: 'vol', job: 'JB1', jk: 'a', title: 'م' }, 1) && !put('u_hr_h', 'recur', { id: 'R1', dept: 'vol', title: 'م' }, 1), 'HR schedules card tasks only');
ok(rv('u_vol_m').jobs.length === 1 && rv('u_prj_h').jobs.length === 1 && rv('u_hr_h').jobs.length === 2, 'each sees own card, head the department, HR all');
const dk = x => ({ id: 'u_vol_m|' + mon, uid: 'u_vol_m', m: mon, d: { '00': ['x'], [dd]: ['JB1.i1'] }, ...x });
ok(put('u_vol_m', 'dayck', dk()), 'employee ticks today');
ok(!put('u_vol_m', 'dayck', dk({ d: { '00': ['x', 'y'], [dd]: [] } })) && !put('u_vol_m', 'dayck', dk({ d: { [dd]: ['a'] } })), 'other days cannot be changed or removed');
ok(!put('u_vol_h', 'dayck', dk()) && !dayckOk(me('u_vol_m'), null, { ...dk(), uid: 'u_vol_h' }, Date.now()), 'nobody ticks for someone else');
ok(rv('u_vol_h').dayck.length === 1 && rv('u_prj_h').dayck.length === 0 && rv('u_prj_m').dayck.length === 0 && rv('u_hr_h').dayck.length === 1, 'routine seen by the person, the head and HR');
console.log(`stage35-worker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
