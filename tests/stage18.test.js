// المرحلة 18: «الأبعاد» بدل «المنظورات»، وهوية التقرير المطبوع، وسجل التصدير، والمراجع الداخلي ومسؤول الالتزام
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);

  // الأبعاد
  await as('exec'); await go('dash'); let t = await txt(); ok(t.includes('الأبعاد') && !t.includes('المنظور'), 'dashboard says الأبعاد');
  await go('strategy'); t = await txt(); ok(!t.includes('منظور'), 'strategy page has no منظور');
  for (const h of ['kpis', 'planview', 'midreview', 'import']) { await go(h); ok(!(await txt()).includes('منظور'), 'no منظور on ' + h); }
  ok(await E(() => PLAN_SHEETS.pers.name === 'الأبعاد' && legacyLbl('رمز البُعد') === 'رمز المنظور'), 'template sheet renamed with legacy alias');

  // الطباعة: ترويسة الهوية والاسم والتاريخ والوقت والرقم المرجعي، وتُسجَّل في سجل التصدير
  await go('dash'); const n0 = await E(() => S.exports.length);
  await p.emulateMedia({ media: 'print' }); await E(() => dispatchEvent(new Event('beforeprint')));
  const head = await E(() => { const h = document.querySelector('.pr-head'); return h && getComputedStyle(h).display !== 'none' ? h.innerText : '' });
  ok(head.includes('مَسار') && head.includes('عبدالله') && head.includes('تاريخ الطباعة') && head.includes('وقت الطباعة') && /MSR-\d{8}-\d{4}-/.test(head), 'print header carries identity, user, date, time and reference');
  ok(await E(() => !!document.querySelector('.pr-foot') && !!document.getElementById('prPage')), 'print footer and page margin boxes');
  ok(await E(() => [...document.getElementById('view').children].some(c => !c.classList.contains('pr-head') && getComputedStyle(c).display !== 'none' && c.innerText.includes('مؤشر الأداء'))), 'dashboard content is printed (no blank page)');
  ok(await E(n => S.exports.length === n + 1 && S.exports.at(-1).kind === 'pdf' && S.exports.at(-1).title === 'لوحة المؤشرات الاستراتيجية', n0), 'print logged with title');
  await E(() => dispatchEvent(new Event('afterprint'))); await p.emulateMedia({ media: 'screen' });
  ok(await E(() => !document.querySelector('.pr-head,.pr-foot,#prPage')), 'print header removed after printing');
  await E(() => dlFile('masar-tasks.csv', 'a,b')); ok(await E(() => S.exports.at(-1).kind === 'csv' && S.exports.at(-1).title === 'قائمة المهام'), 'CSV export logged');
  const n1 = await E(() => S.exports.length); await E(() => dlFile('masar-tasks-template.csv', 'a')); ok(await E(n => S.exports.length === n, n1), 'templates are not logged');

  // صفحة سجل التصدير
  await go('exports'); t = await txt(); ok(t.includes('سجل تصدير التقارير') && t.includes('حسب الشخص'), 'export log page');
  await p.selectOption('#exK', 'csv'); ok(await E(() => [...document.querySelectorAll('#view .ex-k')].every(x => x.textContent === 'CSV')), 'filter by type');
  await as('member'); ok(await E(() => !navItems().some(x => x[0] === 'exports')), 'members have no export log page');

  // المراجع الداخلي ومسؤول الالتزام
  await as('auditor'); ok(await E(() => ROLE7_NAME.auditor === 'المراجع الداخلي ومسؤول الالتزام' && navItems().some(x => x[0] === 'ia')), 'auditor role renamed and has its page');
  await E(() => { S.ia = [] }); await go('ia'); await p.click('[data-act="ia-gen"]');
  ok(await E(() => { const L = S.ia.filter(x => x.kind === 'task'); return L.length > 12 && [1, 2, 3, 4].every(i => L.some(x => x.type === 'report' && x.q.endsWith('Q' + i))) && L.some(x => x.type === 'audit' && x.dept) }), 'audit plan generated from the strategic plan');
  const id = await E(() => S.ia.find(x => x.type === 'audit').id);
  await p.selectOption(`select.ia-st[data-id="${id}"]`, 'done'); ok(await E(id => S.ia.find(x => x.id === id).status === 'done', id), 'task status updated');
  await p.click('[data-act="ia-tab"][data-t="reports"]'); const q = await E(() => qOf(TODAY_S));
  await p.click(`[data-act="ia-pick"][data-q="${q}"]`);
  ok((await txt()).includes('تقرير المراجعة الداخلية والالتزام'), 'report draft computed from platform data');
  await p.click('[data-act="ia-send"]'); ok(await E(q => !(S.ia.find(x => x.id === 'IAR-' + q) || {}).sentAt, q), 'cannot send without an opinion');
  await p.fill('textarea[data-ia="opinion"]', 'التنفيذ جيد مع ملاحظات'); await p.waitForTimeout(100);
  await p.click('[data-act="ia-send"]'); await p.click('[data-act="ia-send-ok"]');
  ok(await E(q => { const r = S.ia.find(x => x.id === 'IAR-' + q); return r.status === 'sent' && r.snap && r.snap.q === q && S.ia.some(x => x.type === 'report' && x.q === q && x.status === 'done') }, q), 'report sent, frozen and its task completed');
  ok(await E(() => S.notifs.some(x => x.to === 'stk:board' && /المراجعة الداخلية/.test(x.t))), 'board notified');
  await as('board'); ok(await E(() => navItems().some(x => x[0] === 'ia')), 'board sees internal audit reports');
  await go('ia'); t = await txt(); ok(t.includes('التنفيذ جيد مع ملاحظات') && !t.includes('مهام خطة المراجعة'), 'board reads the sent report only');
  await as('exec'); await go('ia'); ok(await E(() => !document.querySelector('[data-act="ia-gen"],[data-act="ia-new"],select.ia-st')), 'exec has read-only view');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage18: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
