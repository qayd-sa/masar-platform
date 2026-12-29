// المرحلة 36: مساعد التنفيذ داخل المهمة، و«ابدأ بهذه»، و«أحتاج دعمًا»، والتذكير والتصعيد
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = []; const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(900);
  const E = (f, a) => p.evaluate(f, a), as = async id => { await E(id => setUser(id), id); await p.waitForTimeout(200); }, go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(250); };
  const act = async (a, x = '') => { await p.click(`[data-act="${a}"]${x}`); await p.waitForTimeout(150); }, open = async id => { await E(id => openTask(id), id); await p.waitForTimeout(100); };
  await as('u_admin'); await E(() => { S.jobs.filter(j => (j.users || []).length && j.status !== 'active').forEach(j => { j.status = 'active'; jbSync(j); }); save(); });
  const find = (uid, re) => E(([uid, re]) => (S.tasks.filter(t => t.status === 'open' && t.asg === uid && new RegExp(re).test(t.title)).sort((a, b) => a.due.localeCompare(b.due))[0] || {}).id, [uid, re]);

  // التقرير يأتي جاهزًا
  await as('u_prj_h'); const rp = await find('u_prj_h', 'التقرير التشغيلي الأسبوعي'); await open(rp);
  const tx = await p.inputValue('#fxR');
  ok(/أُنجزت \d+ من \d+ مهمة/.test(tx) && /البرامج\n- مهارات الشباب/.test(tx) && /ملاحظات وما يحتاج قرارًا/.test(tx), 'weekly report drafted from live data');
  ok(!/undefined|NaN|null/.test(tx), 'draft has no broken values');
  ok(await E(() => document.querySelectorAll('.dlg .btn.pri').length === 1 && !document.querySelector('.dlg [data-act="t-done"]')), 'one clear primary action in the task window');
  await p.fill('#fxR', tx + 'نحتاج اعتماد المقر.'); await act('f5-save'); await open(rp); ok((await p.inputValue('#fxR')).endsWith('نحتاج اعتماد المقر.'), 'draft kept between visits');
  await act('f5-finish'); ok(await E(id => { const t = taskById(id); return t.status === 'done' && /نحتاج اعتماد المقر/.test(t.res.x) && !t.draft && S.notifs.some(n => n.to === 'exec' && /التقرير جاهز للاطلاع/.test(n.t)); }, rp), 'approving stores the report and tells the executive');
  await as('u_exec1'); await open(rp); ok(await E(() => /نحتاج اعتماد المقر/.test(document.querySelector('.f5').textContent)), 'manager reads the result inside the task');
  ok(await E(() => { const t = { title: 'تقرير', due: '2026-10-04', dept: 'fin' }; const m = fPeriod({ ...t, title: 'التقرير الشهري' }), q = fPeriod({ ...t, title: 'التقرير الربعي', due: '2027-01-10' }), q2 = fPeriod({ ...t, title: 'التقرير الربعي', due: '2026-12-10' }); return m.from === '2026-09-01' && m.to === '2026-09-30' && q.from === '2026-10-01' && q2.from === '2026-10-01' && q2.to === '2026-12-10'; }), 'report period follows the frequency');

  // القائمة الحية بدل نموذج فارغ
  await as('u_exc_h'); const rk = await find('u_exc_h', 'مراجعة سجل المخاطر'); await open(rk);
  ok(await E(() => document.querySelector('.f5').dataset.flow === 'list' && /يحتاج نظرك الآن|لا شيء معلق الآن/.test(document.querySelector('.f5 h3').textContent)), 'review task lists what needs attention now');

  // الاجتماع: مخرجاته تصبح مهام
  await as('u_prj_h'); const mt = await find('u_prj_h', 'اجتماع فريق البرامج') || await E(() => { const r = S.recur.find(x => x.job && /اجتماع فريق/.test(x.title)); const t = { id: 'T' + (S.tId++), title: r.title, dept: 'prj', asg: r.asg, owner: '', act: '', due: TODAY_S, status: 'open', src: 'recurring', rk: r.id + '@x', rec: r.id, files: [], collab: [], sup: [], hist: [] }; S.tasks.push(t); return t.id; });
  await open(mt); const n0 = await E(() => S.tasks.length);
  await p.fill('#fxM .f5-m:nth-child(1) input', 'حجز القاعة'); await act('f5-finish'); ok(await E(n => S.tasks.length === n && /اختر المكلّف/.test(document.querySelector('.toast').textContent), n0), 'an outcome needs an owner');
  await p.selectOption('#fxM .f5-m:nth-child(1) select', 'u_prj_2'); await act('f5-finish');
  ok(await E(([n, id]) => S.tasks.length === n + 1 && S.tasks.some(t => t.title === 'حجز القاعة' && t.asg === 'u_prj_2' && t.from === id) && taskById(id).status === 'done', [n0, mt]), 'meeting outcomes become tasks');

  // مهمة البرنامج تعرض سياقها
  const ps = await E(() => (S.tasks.find(t => t.src === 'program' && t.status === 'open' && /\|s\|/.test(t.rk)) || {}).id); await as('u_exec1'); await E(id => { taskById(id).asg = 'u_prj_1'; }, ps); await as('u_prj_1'); await open(ps);
  ok(await E(() => document.querySelector('.f5').dataset.flow === 'prog' && /الخطوة التالية بعدك/.test(document.querySelector('.f5').textContent)), 'program task shows the program and who comes next');

  // أحتاج دعمًا
  ok(await E(() => document.querySelector('.f5-help').hidden && document.querySelectorAll('.f5-help .btn').length === 4), 'four request types behind one button');
  await act('f5-help'); await act('t-pane', '[data-p="inq"]'); ok((await p.inputValue('#pWhy')).startsWith('بخصوص «'), 'request arrives with the task context');
  await p.fill('#pWhy', 'نحتاج قرارًا بشأن المقر'); await act('t-send'); ok(await E(id => S.reqs.some(q => q.task === id && q.by === 'u_prj_1' && q.status === 'pending'), ps), 'support request sent');

  // ابدأ بهذه
  await go('myday'); ok(await E(() => { const l = document.querySelectorAll('[data-focus] li'); return l.length >= 1 && l.length <= 3; }), 'My Day opens with at most three priorities');
  await as('u_exec1'); ok(await E(() => fFocus().some(x => x.go === 'inbox')), 'waiting decisions come up for the decision maker');
  ok(await E(() => { const u = uById('u_prj_1'), mk = (d, x) => ({ id: 'Z' + d, title: 't' + d, asg: u.id, dept: 'prj', due: addD(TODAY_S, d), status: 'open', files: [], collab: [], sup: [], hist: [], ...x }); const keep = S.tasks; S.tasks = [mk(2), mk(-6), mk(0), mk(9), mk(1)]; const r = fFocus(u).map(x => x.t && x.t.id).filter(Boolean).slice(0, 3).join(); S.tasks = keep; return r === 'Z-6,Z0,Z1'; }), 'late first, then today, then the nearest');

  // الروتين الآلي
  await as('u_fin_h'); ok(await E(() => { const i = { t: 'البت في طلبات الصرف', go: 'expenses' }, w = JB_LIVE.expenses; JB_LIVE.expenses = () => 0; const a = fAuto(i); JB_LIVE.expenses = () => 2; const b = fAuto(i); JB_LIVE.expenses = w; return a && !b && !fAuto({ t: 'تسجيل القيود', go: 'expenses' }) && !fAuto({ t: 'x', go: '' }); }), 'routine item counts itself done only when nothing is waiting');

  // التذكير والتصعيد
  ok(await E(() => { const u = 'u_vol_1'; S.uid = u; const mk = (id, d) => ({ id, title: id, asg: u, dept: 'vol', due: addD(TODAY_S, d), status: 'open', src: 'manual', files: [], collab: [], sup: [], hist: [] }); S.tasks.push(mk('W1', 1), mk('W0', 0), mk('WL', -3), mk('W5', 5)); const a = S.notifs.length; fRemind(); const N = S.notifs.slice(a), c = S.notifs.length; fRemind(); return N.some(n => n.to === 'u:u_vol_1' && /غدًا موعد «W1»/.test(n.t)) && N.some(n => /اليوم موعد «W0»/.test(n.t)) && N.some(n => n.to !== 'u:u_vol_1' && /«WL» متأخرة 3 أيام/.test(n.t)) && !N.some(n => /W5/.test(n.t)) && S.notifs.length === c; }), 'reminder the day before and on the day, escalation after two days, never twice');
  await as('u_aud1'); await open(ps); ok(await E(() => !document.querySelector('.f5 .btn.pri') && !document.querySelector('[data-act="f5-help"]')), 'auditor sees the task without actions');
  { const fs = require('fs'), cr = require('crypto'), h = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8'), v = f => cr.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname, '../assets/' + f))).digest('hex').slice(0, 10);
    ok(['masar-shell.js', 'masar-shell.css'].every(f => h.includes(`"assets/${f}?v=${v(f)}"`)), 'asset links carry the version of the built files, so browsers never keep an old one'); }
  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`stage36: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
