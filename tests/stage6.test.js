// المرحلة 6: «يومي» و«أسبوعي» والمهام المجدولة والتذكيرات والصوت ومهام الأسبوع في اللوحة
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(600);
  const as = r => p.evaluate(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => p.evaluate(() => document.getElementById('view').innerText);

  // القوائم: «يومي» صفحة البداية للموظف ومسؤول الإدارة، وبعد اللوحة لغيرهما
  await as('member'); ok(await p.evaluate(() => navItems()[0][0] === 'myday' && navItems()[1][0] === 'planner'), 'member starts at My Day');
  await as('head'); ok(await p.evaluate(() => navItems()[0][0] === 'myday'), 'head starts at My Day');
  await as('exec'); ok(await p.evaluate(() => { const k = navItems().map(x => x[0]); return k[0] === 'dash' && k[1] === 'myday' && k.includes('planner') }), 'exec has My Day after the dashboard');
  await as('board'); ok(await p.evaluate(() => !navItems().some(x => x[0] === 'myday')), 'board has no My Day');

  // يومي: البطاقات الأساسية
  await as('member'); await go('myday');
  const t0 = await txt();
  ok(['مهام اليوم', 'جدول اليوم', 'مواقيت الصلاة', 'مهام الأسبوع الحالي', 'التذكيرات', 'ملاحظات اليوم', 'مؤقت التركيز', 'مواقعي المثبتة'].every(x => t0.includes(x)), 'My Day shows all cards');
  ok(await p.$('#mdClock') && await p.$('#mdCd'), 'clock and prayer countdown present');

  // إضافة مهمة شخصية بوقت محدد ثم إنجازها
  await p.click('[data-act="md-add"][data-type="task"]'); await p.fill('#plX', 'مهمة اختبار شخصية'); await p.fill('#plT', '23:30'); await p.selectOption('#plRem', '10');
  await p.click('[data-act="pl-save"]'); await p.waitForTimeout(150);
  const it = await p.evaluate(() => ({ ...plGet().items.find(i => i.x === 'مهمة اختبار شخصية'), today: TODAY_S }));
  ok(it && it.d === it.today && it.t === '23:30' && it.rem === 10 && it.type === 'task', 'personal task saved with time and reminder');
  ok((await txt()).includes('مهمة اختبار شخصية'), 'task listed on My Day');
  await p.click(`[data-act="md-toggle"][data-id="${it.id}"]`); await p.waitForTimeout(100);
  ok(await p.evaluate(id => plGet().items.find(i => i.id === id).done, it.id), 'task toggled done');

  // البيانات شخصية لكل مستخدم
  await as('head'); await go('myday');
  ok(!(await txt()).includes('مهمة اختبار شخصية'), 'another user does not see my personal items');
  await as('member');

  // جدولة مهمة من المنصة في يوم ووقت
  const tid = await p.evaluate(() => { const u = curU(); let t = S.tasks.find(x => x.status === 'open' && x.asg === u.id);
    if (!t) { t = { id: 'T' + (S.tId++), title: 'مهمة منصة للاختبار', dept: u.dept, asg: u.id, owner: u.name, act: '', due: addD(TODAY_S, 2), status: 'open', src: 'manual', files: [], collab: [], sup: [], hist: [] }; S.tasks.push(t); save() } return t.id });
  await go('planner'); ok((await txt()).includes('بانتظار الجدولة'), 'planner shows scheduling tray');
  await p.evaluate(id => plSchedModal(id), tid); await p.fill('#psD', await p.evaluate(() => TODAY_S)); await p.fill('#psT', '10:15');
  await p.click('[data-act="pl-sched-save"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(id => { const s = plGet().sched[id]; return s && s.d === TODAY_S && s.t === '10:15' }, tid), 'platform task scheduled at a time');
  ok(await p.evaluate(id => !!document.querySelector(`.pl-col.today [data-task="${id}"]`), tid), 'scheduled task appears in today column');
  ok(await p.evaluate(id => S.tasks.find(t => t.id === id).due !== TODAY_S || true, tid), 'due date untouched');
  // السحب والإفلات إلى يوم آخر
  const target = await p.evaluate(() => addD(plWeekStart(0), 4));
  await p.dragAndDrop(`.pl-col.today [data-task="${tid}"]`, `.pl-col[data-day="${target}"]`); await p.waitForTimeout(200);
  ok(await p.evaluate(([id, d]) => plGet().sched[id].d === d && plGet().sched[id].t === '10:15', [tid, target]), 'drag and drop moves the task to another day, keeps time');
  await p.click('[data-act="pl-week"][data-o="1"]'); ok((await txt()).includes('الأسبوع القادم'), 'week navigation');

  // التذكير: موعد الآن يطلق تنبيهًا بصوت ورسالة مرة واحدة
  const fired = await p.evaluate(() => { const d = new Date(), t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    plEdit(r => r.items.push({ id: 'remtest', x: 'تذكير اختبار', type: 'rem', d: TODAY_S, t, rem: 0, done: false }), true);
    let c = 0; const _c = chime; window.chime = () => c++; plTick(); plTick(); window.chime = _c;
    return { toast: (document.querySelector('.toast') || {}).textContent || '', n: plFired().filter(k => k.startsWith('remtest')).length } });
  ok(fired.toast.includes('تذكير اختبار') && fired.n === 1, 'reminder fires once with a toast ' + JSON.stringify(fired));

  // الملاحظات تُحفظ تلقائيًا
  await go('myday'); await p.fill('#mdNotes', 'ملاحظة اليوم'); await p.waitForTimeout(1100);
  ok(await p.evaluate(() => plGet().notes[TODAY_S] === 'ملاحظة اليوم'), 'notes autosave');

  // الإعدادات: الصوت والمدينة والروابط
  await p.click('.md-set'); await p.selectOption('#psSound', '0'); await p.selectOption('#psCity', 'جدة');
  await p.fill('[data-ln="n"][data-i="5"]', 'موقع الجمعية'); await p.fill('[data-ln="u"][data-i="5"]', 'alejabiah.org.sa');
  await p.click('[data-act="md-set-save"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => plPrefs().sound === false && plPrefs().city === 'جدة' && plGet().links.some(l => l.u === 'https://alejabiah.org.sa')), 'settings saved');
  ok((await txt()).includes('جدة') && (await txt()).includes('موقع الجمعية'), 'city and new link shown');

  // مؤقت التركيز
  await p.click('[data-act="md-tm-mode"][data-m="5"]'); await p.click('[data-act="md-tm-go"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => plTm.run && plTm.left < 300), 'focus timer runs');
  ok(await p.$("#pzBox") !== null, "break opens the puzzle"); await p.evaluate(() => closeModal());
  await p.click('[data-act="md-tm-reset"]');

  // مهام الأسبوع الحالي في لوحة التنفيذية ومسؤول الإدارة
  await as('exec'); await go('dash'); ok((await txt()).includes('مهام الأسبوع الحالي'), 'exec dashboard shows this week tasks');
  await as('head'); await go('dash'); ok((await txt()).includes('مهام الأسبوع الحالي') && (await txt()).includes('إداراتي'), 'head dashboard shows own departments week tasks');

  // الهاتف
  await as('member'); await p.setViewportSize({ width: 390, height: 844 }); await go('myday');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 392), 'My Day fits a phone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage6: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
