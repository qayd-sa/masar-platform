// المرحلة 9: الموظف المثالي والإدارة المثالية
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(600);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);

  // المعادلة: بيانات مضبوطة لموظفين في إدارة واحدة
  const fx = await E(() => { const d = DEPTS[0].id, us = S.users.filter(u => u.role === 'member' && u.dept === d).slice(0, 2); const p = '2026-09';
    S.tasks = S.tasks.filter(t => !(t.due >= '2026-09-01' && t.due <= '2026-09-30'));
    const T = (u, due, done, late, file) => S.tasks.push({ id: 'T' + (S.tId++), title: 'م', dept: d, asg: u.id, due, status: done ? 'done' : 'open', doneAt: done ? (late ? '2026-09-29' : due) : undefined, files: file ? [{ name: 'f.pdf' }] : [], collab: [], sup: [], hist: [] });
    ['2026-09-05', '2026-09-10', '2026-09-15', '2026-09-20'].forEach(d2 => T(us[0], d2, true, false, true));       // الأول: 4 مهام في موعدها بشواهد
    ['2026-09-05', '2026-09-10', '2026-09-15', '2026-09-20'].forEach((d2, i) => T(us[1], d2, i < 2, i === 1, false)); // الثاني: اثنتان منجزتان (واحدة متأخرة)
    save(); const a = awEmp(us[0], p), c = awEmp(us[1], p); return { a: a.c, at: a.total, c: c.c, ct: c.total, ok: a.ok, ids: us.map(u => u.id), d } });
  ok(fx.a.ontime === 1 && fx.a.done === 1 && fx.a.quality === 1, 'perfect on-time, completion and evidence: ' + JSON.stringify(fx.a));
  ok(fx.c.ontime === 0.25 && fx.c.done === 0.5 && fx.c.quality === 0, 'partial performance measured: ' + JSON.stringify(fx.c));
  ok(fx.at > fx.ct && fx.ok, 'better performer scores higher');
  ok(await E(() => awRange('2026-Q3').from === '2026-07-01' && awRange('2026-Q3').to === '2026-09-30' && awRange('2026').to === '2026-12-31' && awRange('2026-02').to === '2026-02-28'), 'period ranges');
  ok(await E(() => { const w = { a: 50, b: 50 }; return awTotal({ a: 1, b: null }, w) === 1 && awTotal({ a: 1, b: 0 }, w) === 0.5 }), 'missing components are not counted');

  // الإدارة التنفيذية تعتمد وتعلن
  await as('exec'); await go('awards'); await p.selectOption('#awP', '2026-09'); await p.waitForTimeout(150);
  ok((await txt()).includes('المرشحون للموظف المثالي') && (await txt()).includes('المرشحات للإدارة المثالية'), 'exec sees both rankings');
  await p.click(`[data-act=aw-pick][data-type=emp][data-id="${fx.ids[0]}"]`); await p.fill('#awNote', 'لالتزامه'); await p.click('[data-act=aw-save]');
  const aw = await E(() => S.awards.find(a => a.type === 'emp' && a.period === '2026-09'));
  ok(aw && aw.uid === fx.ids[0] && aw.note === 'لالتزامه' && aw.score > 0, 'employee of the month announced');
  ok(await E(id => S.notifs.some(n => n.to === 'u:' + id && n.t.includes('مبارك')), fx.ids[0]), 'winner notified');
  await p.click(`[data-act=aw-pick][data-type=emp][data-id="${fx.ids[1]}"]`); await p.click('[data-act=aw-save]');
  ok(await E(() => S.awards.filter(a => a.type === 'emp' && a.period === '2026-09').length === 1), 'one employee award per period (replaced)');
  const dp = await E(() => document.querySelector('[data-act=aw-pick][data-type=dept]').dataset.id); await p.click(`[data-act=aw-pick][data-type=dept][data-id="${dp}"]`); await p.click('[data-act=aw-save]');
  ok(await E(() => S.awards.some(a => a.type === 'dept' && a.period === '2026-09')), 'department of the month announced');

  // الظهور حسب الدور
  await as('member'); await go('awards'); const mt = await txt();
  ok(mt.includes('نتيجتي') && !mt.includes('المرشحون للموظف المثالي') && mt.includes('لوحة الشرف'), 'member sees own score and winners only');
  await go('myday'); ok(!!(await p.$('.aw-banner')), 'banner on My Day');
  await as('head'); await go('awards'); const ht = await txt(); ok(ht.includes('إداراتي') && ht.includes('ترتيب إدارتك'), 'head sees own departments and rank');
  ok(!(await p.$('[data-act=aw-pick]')), 'head cannot announce');
  await as('board'); await go('awards'); const bt = await txt(); ok(bt.includes('الموظف المثالي') && !bt.includes('المرشحون') && !bt.includes('المعادلة'), 'board sees announced winners only');
  await go('dash'); ok(!!(await p.$('.aw-banner')), 'banner on the board dashboard');
  await as('sup'); await go('awards'); ok((await txt()).includes('المرشحون') && !(await p.$('[data-act=aw-pick]')), 'supervisor sees rankings without approval');

  // الأوزان لمدير النظام
  await as('admin'); await go('awards'); await p.click('[data-act=aw-weights]'); await p.fill('[data-aw=emp][data-k=att]', '0'); await p.click('[data-act=aw-weights-save]');
  ok(await E(() => awW('emp').att === 0), 'weights saved');
  await p.setViewportSize({ width: 390, height: 844 }); await go('awards'); ok(await E(() => document.documentElement.scrollWidth <= 392), 'awards page fits a phone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage9: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
