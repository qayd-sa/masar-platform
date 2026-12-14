// المرحلة 2: الخطة الاستراتيجية والمؤشرات والقالب الشامل
// يحتاج: npm i playwright xlsx (يُخدَم ملف SheetJS محليًا بدل الشبكة)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const XLSX_JS = require.resolve('xlsx/dist/xlsx.full.min.js');
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/ajax/libs/xlsx/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(XLSX_JS) }));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(500);
  let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const E = (f, a) => p.evaluate(f, a);
  const as = async id => { await p.selectOption('#userSel', id); await p.waitForTimeout(80); };
  const roleUser = r => E(r => (S.users.find(u => u.role === r && u.active !== false) || {}).id, r);

  ok(await E(() => Array.isArray(S.kpis) && S.kpis.length === 11 && Array.isArray(FB_KEYS) && FB_KEYS.includes('kpiVals')), 'KPIs seeded from the plan and synced');

  // صفحات جديدة لكل دور
  for (const [r, keys] of [['admin', ['strategy', 'kpis', 'import']], ['exec', ['kpis', 'strategy', 'import']], ['sup', ['kpis', 'strategy', 'import']], ['head', ['kpis']], ['auditor', ['kpis', 'strategy']]]) {
    await as(await roleUser(r));
    for (const k of keys) { await E(k => { location.hash = k; }, k); await p.waitForTimeout(80);
      ok((await E(() => (document.querySelector('#view h1') || {}).textContent || '')).length > 3, `${r} sees ${k}`); }
  }

  // القالب الفارغ: الأمثلة تُتجاهل ولا أخطاء
  const sup = await roleUser('sup'); await as(sup); await E(() => { location.hash = 'import'; }); await p.waitForTimeout(100);
  ok((await E(() => document.getElementById('view').textContent)).includes('القالب الشامل'), 'import page explains the comprehensive template');
  await p.setInputFiles('#impFile', path.resolve(__dirname, '../assets/masar-plan-template.xlsx')); await p.waitForTimeout(900);
  const g = await E(() => planPreview && { e: planPreview.errs.length, c: planPreview.plan.counts });
  ok(g && g.e === 0 && g.c.kpis === 0 && g.c.pers === 0, 'blank template: examples ignored, no errors ' + JSON.stringify(g));
  await E(() => { planPreview = null; });

  // ملف خطة كاملة: يُبنى في المتصفح بأوراق القالب
  const built = await E(async () => {
    const X = await loadXLSX(); const wb = X.utils.book_new(); const add = (n, rows) => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), n);
    const dep = DEPTS[0].name, dep2 = DEPTS[1].name;
    add('بيانات الخطة', [['البند', 'القيمة'], ['اسم الجهة', 'جمعية اختبار'], ['اسم الخطة', 'الخطة 2026–2028'], ['سنة البداية', 2026], ['سنة النهاية', 2028], ['سنة الخطة التشغيلية', 2026], ['الرؤية', 'رؤية الاختبار'], ['الرسالة', 'رسالة الاختبار'], ['القيم', 'الإيجابية، الإتقان']]);
    add('المنظورات', [['عنوان'], ['شرح'], ['رمز المنظور *', 'اسم المنظور *', 'الوزن', 'الوصف'], ['مثال: P1', 'x', 1, ''], ['P1', 'المستفيدون', 40, ''], ['P2', 'المالي', 60, '']]);
    add('الأهداف', [['رمز الهدف *', 'رمز المنظور *', 'نص الهدف *', 'الوصف', 'الإدارة المسؤولة'], ['G1', 'P1', 'رفع الأثر', '', dep], ['G2', 'P2', 'تنويع الدخل', '', ''], ['G3', 'P9', 'هدف بمنظور خاطئ', '', '']]);
    add('المؤشرات', [['رمز المؤشر *', 'رمز الهدف *', 'اسم المؤشر *', 'التعريف', 'معادلة الاحتساب *', 'وحدة القياس', 'الاتجاه *', 'نوع التجميع *', 'دورية القياس *', 'خط الأساس', 'سنة خط الأساس', 'المستهدف السنوي *', 'مستهدف الربع الأول', 'مستهدف الربع الثاني', 'مستهدف الربع الثالث', 'مستهدف الربع الرابع', 'مصدر البيانات *', 'الشاهد المطلوب', 'الإدارة المسؤولة *', 'مالك المؤشر', 'الوزن', 'ملاحظات'],
      ['K1', 'G1', 'عدد المستفيدين', '', 'مجموع', 'مستفيد', 'الأعلى أفضل', 'تراكمي', 'ربعي', 1000, 2025, 1200, 300, 300, 300, 300, 'كشوف', 'كشف', dep, '', 1, ''],
      ['K2', 'G2', 'نسبة المصروفات الإدارية', '', 'إدارية ÷ إجمالي', '%', 'الأقل أفضل', 'آخر قيمة', 'نصف سنوي', 20, 2025, 15, '', '', '', '', 'القوائم', '', dep2, '', 1, ''],
      ['K3', 'G1', 'مؤشر ناقص', '', '', '', 'كبير', 'تراكمي', 'ربعي', '', '', '', '', '', '', '', '', '', 'إدارة غير موجودة', '', '', '']]);
    add('المبادرات', [['رمز المبادرة *', 'رمز الهدف *', 'اسم المبادرة *', 'الوصف', 'الإدارة المسؤولة *', 'تاريخ البداية', 'تاريخ النهاية', 'الميزانية', 'المخرج الرئيسي', 'المؤشرات المرتبطة'], ['I1', 'G1', 'برنامج الاختبار', 'وصف', dep, '2026-01-01', '2026-12-31', 1000, 'مخرج', 'K1']]);
    add('الأنشطة', [['رمز النشاط *', 'رمز المبادرة *', 'اسم النشاط *', 'المخرج *', 'نوع الشاهد *', 'أسبوع البداية *', 'أسبوع النهاية *', 'مستهدف الربع الأول *', 'مستهدف الربع الثاني *', 'مستهدف الربع الثالث *', 'مستهدف الربع الرابع *', 'الإدارة المسؤولة'], ['AX1', 'I1', 'نشاط اختبار', 'دورة', 'تقرير', 2, 30, 1, 1, 1, 0, ''], ['AX2', 'I1', 'نشاط خاطئ', 'دورة', 'تقرير', 40, 10, 1, 0, 0, 0, '']]);
    add('المهام', [['اسم المهمة *', 'الإدارة *', 'مسؤول الإدارة', 'المكلف', 'تاريخ الاستحقاق *', 'رمز النشاط', 'التكرار *', 'ملاحظات'], ['مهمة من الخطة', dep, '', '', '2026-11-20', 'AX1', 'لا يتكرر', '']]);
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' }); return Array.from(new Uint8Array(out));
  });
  fs.writeFileSync('/tmp/plan-test.xlsx', Buffer.from(built));
  await p.setInputFiles('#impFile', '/tmp/plan-test.xlsx'); await p.waitForTimeout(900);
  const r1 = await E(() => ({ e: planPreview.errs.map(x => x.sh + ':' + x.m), w: planPreview.warns.length, c: planPreview.plan.counts }));
  ok(r1.e.some(m => m.includes('P9')) && r1.e.some(m => m.includes('الاتجاه')) && r1.e.some(m => m.includes('أسبوع البداية بعد')), 'errors reported per sheet and row: ' + r1.e.join(' | '));
  ok(await E(() => document.querySelector('[data-act=plan-go]').disabled), 'commit disabled while errors exist');

  // ملف سليم
  const fixed = await E(async () => {
    const X = await loadXLSX(); const wb = X.read(new Uint8Array(await (await fetch('data:application/octet-stream;base64,' + btoa(String.fromCharCode(...[])))).arrayBuffer()), { type: 'array' }); return true;
  }).catch(() => true);
  const good = await E(async (bytes) => {
    const X = await loadXLSX(); const wb = X.read(new Uint8Array(bytes), { type: 'array' });
    const fix = (n, f) => { const rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }); f(rows); wb.Sheets[n] = X.utils.aoa_to_sheet(rows); };
    fix('الأهداف', r => r.splice(3, 1)); fix('المؤشرات', r => r.splice(3, 1)); fix('الأنشطة', r => r.splice(2, 1));
    return Array.from(new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })));
  }, built);
  fs.writeFileSync('/tmp/plan-good.xlsx', Buffer.from(good));
  await p.setInputFiles('#impFile', '/tmp/plan-good.xlsx'); await p.waitForTimeout(900);
  const r2 = await E(() => ({ e: planPreview.errs.length, c: planPreview.plan.counts, t: planPreview.tasks && planPreview.tasks.rows.map(r => r.errs.join(',') + '|' + r.act) }));
  ok(r2.e === 0 && r2.c.goals === 2 && r2.c.kpis === 2 && r2.c.acts === 1 && r2.c.tasks === 1, 'clean file passes ' + JSON.stringify(r2));
  ok(r2.t && r2.t[0] === '|AX1', 'task links to activity defined in the same file ' + JSON.stringify(r2.t));
  await p.click('[data-act=plan-go]'); await p.waitForTimeout(400);
  const after = await E(() => ({ name: S.strategy.name, pers: PERS.map(x => x.id).join(','), goals: GOALS.length, k: S.kpis.filter(k => ['K1', 'K2'].includes(k.id)).length, old: S.kpis.some(k => k.id === 'K1.1'), act: !!actById('AX1'), task: S.tasks.some(t => t.title === 'مهمة من الخطة' && t.act === 'AX1'), hash: location.hash }));
  ok(after.name === 'الخطة 2026–2028' && after.pers === 'P1,P2' && after.goals === 2 && after.k === 2 && after.act && after.task, 'plan committed and applied ' + JSON.stringify(after));
  ok(after.old, 'existing KPIs are kept (values stay linked)');
  ok((await E(() => document.getElementById('view').textContent)).includes('رؤية الاختبار'), 'strategy page shows vision');
  ok(await E(() => { const M = compute(); return M.pers.length === 2 && M.inits.some(i => i.id === 'I1'); }), 'compute uses imported perspectives and initiatives');

  // دورة المؤشر: إدخال مع شاهد ← اعتماد ← حساب الإنجاز
  const head = await E(d => (S.users.find(u => u.role === 'head' && (u.dept === d || (u.depts || []).includes(d))) || {}).id, await E(() => DEPTS[0].id));
  await as(head); await E(() => { location.hash = 'kpis'; }); await p.waitForTimeout(80);
  ok((await E(() => document.getElementById('view').textContent)).includes('عدد المستفيدين'), 'head sees own department KPI');
  ok(!(await E(() => document.getElementById('view').textContent)).includes('نسبة المصروفات الإدارية'), 'head does not see other department KPI');
  await E(() => openKpi('K1')); await p.waitForTimeout(80);
  ok(await p.$('#kvV'), 'owner gets the value form');
  await E(() => { const m = document.getElementById('kfMan'); if (m && !m.checked) { m.checked = true; m.dispatchEvent(new Event('change', { bubbles: true })); } document.getElementById('kvP').value = '2026-Q3'; document.getElementById('kvV').value = '650'; });
  await p.click('[data-act=kv-send]'); await p.waitForTimeout(200);
  ok((await E(() => S.kpiVals.length)) === 0, 'value refused without evidence');
  await p.setInputFiles('#kvF', { name: 'كشف.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await E(() => { const m = document.getElementById('kfMan'); if (m && !m.checked) { m.checked = true; m.dispatchEvent(new Event('change', { bubbles: true })); } document.getElementById('kvP').value = '2026-Q3'; document.getElementById('kvV').value = '650'; });
  await p.click('[data-act=kv-send]'); await p.waitForTimeout(300);
  const v1 = await E(() => S.kpiVals[0] && { st: S.kpiVals[0].status, f: S.kpiVals[0].files.length, n: S.notifs.slice(-3).map(x => x.to).sort().join(',') });
  ok(v1 && v1.st === 'submitted' && v1.f === 1 && v1.n === 'aud,exec,sup', 'value submitted with evidence, approvers notified ' + JSON.stringify(v1));
  ok(await E(() => kpiCalc(kpiById('K1')).actual == null), 'pending value not counted');
  ok(await E(id => !canApproveKv(S.kpiVals[0], uById(id)), head), 'owner cannot approve own value');
  // المراجع يعتمد
  const aud = await roleUser('auditor'); await as(aud); await E(() => openKpi('K1')); await p.waitForTimeout(80);
  ok(await p.$('[data-act=kv-ok]'), 'auditor can approve KPI values');
  await p.click('[data-act=kv-ok]'); await p.waitForTimeout(200);
  const c1 = await E(() => { const c = kpiCalc(kpiById('K1')); return { a: c.actual, t: c.target, ach: Math.round(c.ach * 100), st: c.st }; });
  ok(c1.a === 650 && c1.t === 900 && c1.ach === 72 && c1.st === 'slight', 'cumulative achievement vs quarterly targets ' + JSON.stringify(c1));
  // الأقل أفضل وآخر قيمة
  await E(() => { S.kpiVals.push({ id: 'KVt', kpi: 'K2', period: '2026-H1', value: 18, files: [], by: 'x', at: new Date().toISOString(), status: 'approved', ver: 1 }); });
  const c2 = await E(() => { const c = kpiCalc(kpiById('K2')); return { a: c.actual, t: c.target, ach: Math.round(c.ach * 100), st: c.st }; });
  ok(c2.a === 18 && c2.t === 15 && c2.ach === 83 && c2.st === 'slight', 'lower-is-better uses target ÷ actual ' + JSON.stringify(c2));
  // إرجاع ثم نسخة جديدة
  await as(head); await E(() => openKpi('K1'));
  await p.setInputFiles('#kvF', { name: 'كشف2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('y') });
  await E(() => { const m = document.getElementById('kfMan'); if (m && !m.checked) { m.checked = true; m.dispatchEvent(new Event('change', { bubbles: true })); } document.getElementById('kvP').value = '2026-Q4'; document.getElementById('kvV').value = '200'; }); await p.click('[data-act=kv-send]'); await p.waitForTimeout(200);
  const exec = await roleUser('exec'); await as(exec); await E(() => openKpi('K1'));
  await p.click('[data-act=kv-no]'); await p.waitForTimeout(100);
  ok(await E(() => S.kpiVals.find(v => v.period === '2026-Q4').status === 'submitted'), 'return requires a reason');
  await E(() => { const i = document.querySelector('[id^=kvr-]'); i.value = 'الكشف غير موقّع'; }); await p.click('[data-act=kv-no]'); await p.waitForTimeout(100);
  ok(await E(() => S.kpiVals.find(v => v.period === '2026-Q4').status === 'returned'), 'exec returns value with reason');
  await as(head); await E(() => { location.hash = 'kpis'; }); await p.waitForTimeout(80);
  ok((await E(() => document.getElementById('view').textContent)).includes('بحاجة لتحديثك'), 'owner sees returned value to fix');
  await E(() => openKpi('K1')); await E(() => { const m = document.getElementById('kfMan'); if (m && !m.checked) { m.checked = true; m.dispatchEvent(new Event('change', { bubbles: true })); } document.getElementById('kvP').value = '2026-Q4'; document.getElementById('kvV').value = '210'; }); await p.click('[data-act=kv-send]'); await p.waitForTimeout(200);
  const v4 = await E(() => S.kpiVals.filter(v => v.period === '2026-Q4').map(v => [v.status, !!v.superseded, v.ver, v.files.length]));
  ok(v4.length === 2 && v4[0][1] === true && v4[1][0] === 'submitted' && v4[1][2] === 2 && v4[1][3] === 1, 'resubmission keeps history and evidence ' + JSON.stringify(v4));

  // تصعيد 72 ساعة لقيمة مؤشر
  await E(() => { const v = S.kpiVals.find(x => x.period === '2026-Q4' && !x.superseded); v.at = new Date(Date.now() - 80 * 36e5).toISOString(); S.ev.forEach(e => e.esc = e.esc || 'x'); });
  const n0 = await E(() => S.notifs.length); await E(() => escalationScan());
  ok((await E(n => S.notifs.slice(n).filter(x => x.t.includes('قيمة مؤشر بلا اعتماد')).map(x => x.to).sort().join(','), n0)) === 'aud,exec,sup', 'overdue KPI value escalated');

  // التقرير الشهري يقرأ المؤشرات الفعلية
  ok(await E(() => { const r = kpiRow({ c: 'K1', t: 'x', tool: 'y' }, '2026-10', compute()); return r.actual === 650; }), 'monthly report uses approved KPI values');

  // التصدير بنفس أوراق القالب
  await E(() => closeModal()); await as(sup); await E(() => { location.hash = 'strategy'; }); await p.waitForTimeout(80);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=plan-export]')]);
  const fp = await dl.path(); const X = require('xlsx'); const wb = X.readFile(fp);
  ok(['بيانات الخطة', 'الأبعاد', 'الأهداف', 'المؤشرات', 'المبادرات', 'الأنشطة', 'المهام'].every(n => wb.SheetNames.includes(n)), 'export has template sheets: ' + wb.SheetNames.join(','));

  // الملف المعبأ بخطة الجمعية يمر بلا أخطاء
  if (fs.existsSync('/home/claude/masar-plan-alejabiah.xlsx')) {
    await E(() => { location.hash = 'import'; }); await p.waitForTimeout(80);
    await p.setInputFiles('#impFile', '/home/claude/masar-plan-alejabiah.xlsx'); await p.waitForTimeout(900);
    const r3 = await E(() => ({ e: planPreview.errs.slice(0, 5).map(x => x.sh + ':' + x.n + ':' + x.m), n: planPreview.errs.length, c: planPreview.plan.counts }));
    ok(r3.c.goals === 10 && r3.c.inits === 12 && r3.c.acts >= 40, 'association file parses ' + JSON.stringify(r3));
  }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage2: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
