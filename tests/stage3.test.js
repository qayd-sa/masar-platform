// المرحلة 3: لوحة المؤشرات حسب الدور
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.waitForTimeout(500);
  let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const E = (f, a) => p.evaluate(f, a); const as = async id => { await p.selectOption('#userSel', id); await p.waitForTimeout(80); };
  const roleUser = r => E(r => (S.users.find(u => u.role === r && u.active !== false) || {}).id, r);
  await E(() => { const t = [2000, null, 15, null, 10000, 8, null, 90, null, 4, 24], a = ['sum', 'last', 'last', 'last', 'sum', 'last', 'last', 'last', 'last', 'last', 'sum'], v = [1240, 0, 14, 0, 6800, 5.6, 0, 72, 0, 3.9, 16];
    S.kpis.forEach((k, i) => { k.target = t[i]; k.agg = a[i]; k.tq = [null, null, null, null]; if (t[i] != null) S.kpiVals.push({ id: 'KVd' + i, kpi: k.id, period: '2026-Q3', value: v[i], files: [], by: 'x', at: new Date().toISOString(), status: 'approved', ver: 1 }); }); save(); });
  for (const r of ['admin', 'exec', 'sup', 'head', 'member', 'auditor', 'board', 'donor']) {
    await as(await roleUser(r)); await E(() => { location.hash = ''; }); await p.waitForTimeout(100);
    ok(await E(r => route() === (['head', 'member'].includes(r) ? 'myday' : 'dash'), r), r + ' lands on the dashboard (My Day for staff)');
    const h = await E(() => document.querySelector('#view h1').textContent); ok(/لوحة المؤشرات|لوحتي|الخير|بالإنجاز/.test(h), r + ' dashboard renders: ' + h);
  }
  // الحساب
  const m = await E(() => { const D = dashModel({ p: 'all', dept: 'all' }); return { idx: D.idx, n: D.kp.length, ok: D.cnt.ontrack, late: D.cnt.late, nodef: D.cnt.nodef }; });
  ok(m.n === 11 && m.ok + m.late + m.nodef + 4 >= 11 && m.idx > 0 && m.idx <= 1, 'strategic index from approved KPI values ' + JSON.stringify(m));
  ok(await E(() => { const D = dashModel({ p: 'all', dept: 'all' }); const w = D.pers.filter(x => x.kAch != null); return Math.abs(D.idx - w.reduce((s, x) => s + x.kAch, 0) / w.length) < 1e-9; }), 'equal weights give the plain average of perspectives');
  // نطاق مسؤول الإدارة
  const head = await roleUser('head'); await as(head); await E(() => { location.hash = 'dash'; }); await p.waitForTimeout(100);
  const hs = await E(() => { const D = dashModel(dashScope()); const my = uDepts(curU()); return { k: D.kp.every(c => my.includes(c.k.dept) || c.k.owner === curU().id), d: D.dRows.every(r => my.includes(r.d)) }; });
  ok(hs.k && hs.d, 'head dashboard limited to own departments');
  // المجلس: بلا تفاصيل تشغيلية داخلية
  await as(await roleUser('board')); await E(() => { location.hash = 'dash'; }); await p.waitForTimeout(100);
  const bt = await E(() => document.getElementById('view').textContent);
  ok(!bt.includes('شواهد بانتظار المراجعة') && !bt.includes('يحتاج انتباهًا') && bt.includes('المنظورات'), 'board sees strategic summary without internal queues');
  // الفلاتر
  await as(await roleUser('exec')); await E(() => { location.hash = 'dash'; }); await p.waitForTimeout(80);
  await p.selectOption('#dfP', await E(() => PERS[2].id)); await p.waitForTimeout(80);
  ok(await E(() => { const D = dashModel(dashScope()); return D.kp.every(c => goalById(c.k.g).p === PERS[2].id); }), 'perspective filter narrows KPIs');
  await E(() => { dashF = { p: 'all', dept: 'all' }; });
  // الموظف
  await as(await roleUser('member')); await E(() => { location.hash = 'dash'; }); await p.waitForTimeout(80);
  ok((await E(() => document.getElementById('view').textContent)).includes('الأولويات'), 'member sees personal dashboard');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage3: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
