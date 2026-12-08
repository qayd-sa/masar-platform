// المرحلة 12: شرح المبادرات في القالب، المهام المشتركة بين الإدارات، واستعراض الخطة
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/ajax/libs/xlsx/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(require.resolve('xlsx/dist/xlsx.full.min.js')) }));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);

  // القالب الفارغ: الأعمدة الجديدة موجودة والأمثلة تُتجاهل
  await as('sup'); await go('import');
  await p.setInputFiles('#impFile', path.resolve(__dirname, '../assets/masar-plan-template.xlsx')); await p.waitForTimeout(900);
  ok(await E(() => planPreview && planPreview.errs.length === 0 && planPreview.plan.counts.inits === 0), 'blank template still imports cleanly');
  ok(await E(() => ['المبررات والهدف', 'مراحل التنفيذ', 'معايير النجاح', 'المخاطر والمعالجة', 'الإدارات الشريكة', 'أدوار الإدارات الشريكة'].every(l => PLAN_SHEETS.inits.cols.some(c => c[1] === l)) && PLAN_SHEETS.acts.cols.some(c => c[1] === 'الإدارات المشاركة')), 'template columns for full initiative explanation and partners');
  await E(() => { planPreview = null });

  // ملف خطة بشرح متكامل ومهام مشتركة
  const built = await E(async () => {
    const X = await loadXLSX(); const wb = X.utils.book_new(); const add = (n, rows) => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), n);
    const dn = id => deptName(id);
    add('الأهداف', [['رمز الهدف *', 'رمز المنظور *', 'نص الهدف *'], ['G1', PERS[0].id, 'رفع الأثر']]);
    add('المبادرات', [['رمز المبادرة *', 'رمز الهدف *', 'اسم المبادرة *', 'الوصف', 'الإدارة المسؤولة *', 'تاريخ البداية', 'تاريخ النهاية', 'الميزانية', 'المخرج الرئيسي', 'المؤشرات المرتبطة', 'قائد المبادرة', 'المبررات والهدف', 'الفئة المستهدفة', 'النطاق', 'مراحل التنفيذ', 'معايير النجاح', 'المخاطر والمعالجة', 'الموارد المطلوبة', 'الإدارات الشريكة', 'أدوار الإدارات الشريكة'],
      ['IX1', 'G1', 'مبادرة الاختبار', 'وصف', dn('prj'), '2026-01-01', '2026-12-31', 50000, 'مخرج', '', 'مدير البرامج', 'سد احتياج الشباب', 'الشباب', 'الرياض', '1) تخطيط 2) تنفيذ 3) قياس', '300 مستفيد', 'التأخر: جدولة', 'مدربون', dn('com') + '، ' + dn('vol') + '، إدارة وهمية', 'الاتصال: تغطية']]);
    add('الأنشطة', [['رمز النشاط *', 'رمز المبادرة *', 'اسم النشاط *', 'المخرج *', 'نوع الشاهد *', 'أسبوع البداية *', 'أسبوع النهاية *', 'مستهدف الربع الأول *', 'مستهدف الربع الثاني *', 'مستهدف الربع الثالث *', 'مستهدف الربع الرابع *', 'الإدارة المسؤولة', 'الإدارات المشاركة', 'دور الإدارات المشاركة'],
      ['AX1', 'IX1', 'نشاط مشترك', 'مخرج', 'تقرير', 5, 30, 1, 1, 0, 0, '', dn('vol'), 'تشغيل المتطوعين']]);
    add('المهام', [['اسم المهمة *', 'الإدارة *', 'مسؤول الإدارة', 'المكلف', 'تاريخ الاستحقاق *', 'رمز النشاط', 'التكرار *', 'ملاحظات', 'الإدارات المشاركة', 'دور الإدارات المشاركة'], ['فعالية مشتركة', dn('prj'), '', '', '2026-11-20', '', 'لا يتكرر', '', dn('com') + '، ' + dn('vol'), 'التغطية والتنظيم']]);
    return Array.from(new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })));
  });
  fs.writeFileSync('/tmp/plan-s12.xlsx', Buffer.from(built));
  await p.setInputFiles('#impFile', '/tmp/plan-s12.xlsx'); await p.waitForTimeout(900);
  const pv = await E(() => { const i = planPreview.plan.inits[0], a = planPreview.plan.acts[0], t = planPreview.tasks.rows[0]; return { e: planPreview.errs, why: i.why, steps: i.steps, partners: i.partners, roles: i.roles, warn: planPreview.warns.some(w => w.m.includes('إدارة وهمية')), ap: a.partners, apr: a.proles, tp: t.partners, tpr: t.prole } });
  ok(!pv.e.length && pv.why === 'سد احتياج الشباب' && pv.steps.startsWith('1)') && pv.roles === 'الاتصال: تغطية', 'initiative explanation parsed: ' + JSON.stringify(pv.e));
  ok(JSON.stringify(pv.partners) === '["com","vol"]' && pv.warn, 'partner departments matched, unknown one warned');
  ok(JSON.stringify(pv.ap) === '["vol"]' && pv.apr === 'تشغيل المتطوعين' && JSON.stringify(pv.tp) === '["com","vol"]' && pv.tpr === 'التغطية والتنظيم', 'activity and task partners parsed');
  await p.click('[data-act=plan-go]'); await p.waitForTimeout(300);
  const cm = await E(() => { const i = INITS.find(x => x.id === 'IX1'), t = S.tasks.find(x => x.title === 'فعالية مشتركة'), sh = S.tasks.filter(x => x.src === 'shared' && x.lead === (t || {}).id);
    return { why: i && i.why, part: i && i.partners, persisted: (S.strategy.inits.find(x => x.id === 'IX1') || {}).succ, t: !!t, tp: t && t.partners, sh: sh.map(x => [x.dept, x.role, x.asg]), n: S.notifs.some(n => n.to === 'dept:com' && n.t.includes('مهمة مشتركة')), act: (S.acts.find(a => a.id === 'AX1') || {}).partners } });
  ok(cm.why === 'سد احتياج الشباب' && JSON.stringify(cm.part) === '["com","vol"]' && cm.persisted === '300 مستفيد', 'initiative explanation stored and applied');
  ok(cm.t && JSON.stringify(cm.tp) === '["com","vol"]' && cm.sh.length === 2 && cm.sh.every(x => x[1] === 'التغطية والتنظيم' && x[2] === 'u_' + x[0] + '_h'), 'imported shared task creates linked partner tasks: ' + JSON.stringify(cm.sh));
  ok(cm.n, 'partner departments notified');
  ok(JSON.stringify(cm.act) === '["vol"]', 'activity partners stored');

  // استعراض الخطة
  await go('planview'); let t = await txt(); ok(t.includes('خريطة الخطة') && t.includes('دليل المؤشرات') && t.includes('ملفات الخطة'), 'plan viewer tabs');
  await p.click('[data-act=pv-tab][data-t=inits]'); await p.click('[data-act=pv-init][data-id=IX1]');
  const md = await E(() => document.getElementById('layer').innerText);
  ok(['المبررات والهدف', 'سد احتياج الشباب', 'مراحل التنفيذ', 'معايير النجاح', 'المخاطر والمعالجة', 'الإدارات الشريكة وأدوارها', 'نشاط مشترك'].every(x => md.includes(x)), 'initiative card shows the full explanation, partners and activities');
  ok(await E(() => document.querySelectorAll('#layer .pv-steps li').length === 3), 'implementation steps listed in order');
  await E(() => closeModal()); await p.fill('#pvQ', 'الاختبار'); await p.waitForTimeout(400); ok(await E(() => document.querySelectorAll('.pv-init').length === 1), 'initiative search');
  await p.click('[data-act=pv-tab][data-t=kpis]'); ok((await txt()).includes('معادلة الاحتساب'), 'KPI guide with definition cards');
  await p.click('[data-act=pv-tab][data-t=docs]'); await p.click('[data-act=pv-doc-add]'); await p.fill('#pvDT', 'وثيقة الخطة'); await p.fill('#pvDU', 'https://example.org/plan.pdf'); await p.click('[data-act=pv-doc-save]');
  ok(await E(() => (S.strategy.docs || []).some(d => d.title === 'وثيقة الخطة' && d.url)) && (await txt()).includes('وثيقة الخطة'), 'supervisor adds a plan document');
  await as('member'); await go('planview'); await p.click('[data-act=pv-tab][data-t=docs]'); ok(!(await p.$('[data-act=pv-doc-add]')) && (await txt()).includes('وثيقة الخطة'), 'staff read plan documents');
  await as('board'); ok(await E(() => navItems().some(x => x[0] === 'planview')), 'board can browse the plan');
  await as('donor'); ok(await E(() => !navItems().some(x => x[0] === 'planview')), 'donors do not see the internal plan');

  // إشراك إدارة من داخل المهمة
  const hp = await E(() => S.users.find(u => u.role === 'head' && uDepts(u).includes('prj')).id); await E(id => setUser(id), hp); await go('tasks');
  const tid = await E(() => { const t = S.tasks.find(x => x.dept === 'prj' && x.status === 'open' && x.src !== 'shared' && !(x.partners || []).length); return t.id });
  await E(id => openTask(id), tid); await p.waitForTimeout(150); ok(!!(await p.$('[data-act=sh-open]')), 'head can share own department task');
  await p.click('[data-act=sh-open]'); await p.check('.gv-off input[value=fin]'); await p.fill('#shRole', 'إعداد الموازنة'); await p.click('[data-act=sh-save]');
  const sh = await E(id => { const t = taskById(id), x = S.tasks.find(y => y.lead === id && y.dept === 'fin'); return { p: t.partners, x: !!x && x.role === 'إعداد الموازنة' && x.title.startsWith('مشاركة:'), box: document.getElementById('layer').innerText.includes('مهمة مشتركة بين الإدارات') } }, tid);
  ok(sh.x && JSON.stringify(sh.p) === '["fin"]' && sh.box, 'partner task created and status box shown');
  const hf = await E(() => S.users.find(u => u.role === 'head' && uDepts(u).includes('fin')).id); await E(id => setUser(id), hf);
  const ptid = await E(id => S.tasks.find(y => y.lead === id && y.dept === 'fin').id, tid); await E(id => openTask(id), ptid); await p.waitForTimeout(150);
  ok((await E(() => document.getElementById('layer').innerText)).includes('القائدة: إدارة المشاريع'), 'partner head sees the shared status with the lead department');
  ok(!(await p.$('[data-act=sh-open]')), 'partner task cannot be re-shared');

  await as('exec'); await p.setViewportSize({ width: 390, height: 844 });
  for (const tb of ['map', 'inits', 'kpis', 'docs']) { await go('planview'); await E(tb => { pvSel.tab = tb; render(true) }, tb); await p.waitForTimeout(100); ok(await E(() => document.documentElement.scrollWidth <= 392), 'plan viewer fits a phone: ' + tb); }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage12: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
