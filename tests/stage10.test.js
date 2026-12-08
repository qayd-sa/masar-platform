// المرحلة 10: التقرير الربعي الآلي
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const asId = id => E(id => setUser(id), id);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);

  // الدورات التوضيحية والمواعيد
  const d0 = await E(() => { const q3 = S.qreps.find(r => r.id === 'QR-2026-Q3'); return { q2: S.qreps.find(r => r.id === 'QR-2026-Q2').status, q3: q3.status, opens: q3.opens, due: q3.due, n: q3.depts.length } });
  ok(d0.q2 === 'published' && d0.q3 === 'open' && d0.opens === '2026-08-31' && d0.due === '2026-10-10' && d0.n === 8, 'cycle opens 30 days before quarter end, due 10 days after: ' + JSON.stringify(d0));

  // الفتح التلقائي والتذكير الأسبوعي والتنبيه عند التأخر (محليًا)
  const sc = await E(() => { const t = qrTpl(); S.qreps.push({ ...t, lead: 90 }); const n0 = S.notifs.length; qrScanLocal(); const q4 = S.qreps.find(r => r.id === 'QR-2026-Q4');
    const opened = !!q4 && q4.status === 'open' && S.notifs.slice(n0).some(n => n.to === 'dept:prj' && n.t.includes('الربع الرابع'));
    const n1 = S.notifs.length; q4.rem = {}; q4.openedAt = addD(TODAY_S, -8) + 'T08:00:00Z'; qrScanLocal(); const rem = S.notifs.slice(n1).filter(n => n.t.includes('تذكير أسبوعي')).length;
    const n2 = S.notifs.length; qrScanLocal(); const again = S.notifs.length - n2;
    q4.due = addD(TODAY_S, -1); const n3 = S.notifs.length; qrScanLocal(); const late = S.notifs.slice(n3).some(n => n.to === 'exec' && n.t.includes('تأخر')); const n4 = S.notifs.length; qrScanLocal();
    const lateAgain = S.notifs.length - n4;
    S.qreps = S.qreps.filter(r => r.id !== 'QR-2026-Q4' && r.id !== 'QR-TPL'); save(); return { opened, rem, again, late, lateAgain } });
  ok(sc.opened, 'cycle opens automatically and departments are notified');
  ok(sc.rem === 8 && sc.again === 0, 'weekly reminder once per week to pending departments: ' + JSON.stringify(sc));
  ok(sc.late && sc.lateAgain === 0, 'exec alerted once when overdue');

  // المشرف: المتابعة والإدارات المتبقية والتذكير
  await as('sup'); await go('qrep'); let t = await txt();
  ok(t.includes('الإدارات المتبقية') && t.includes('مكتب إدارة المشاريع') && t.includes('متابعة الإدارات'), 'supervisor sees remaining departments');
  ok(!(await p.$('[data-act=qr-open]')), 'no manual open button outside the window while a cycle is open');
  await p.click('[data-act=qr-remind]'); ok(await E(() => S.qreps.find(r => r.id === 'QR-2026-Q3').rem.pmo === TODAY_S && S.notifs.some(n => n.to === 'dept:pmo' && n.t.includes('تذكير من'))), 'manual reminder to remaining departments');

  // الموظف: مسودة لإدارته فقط ولا يرفع
  const mem = await E(() => S.users.find(u => u.role === 'member' && u.dept === 'pmo').id); await asId(mem); await go('qrep');
  ok(await E(() => qrSel.tab === 'mine'), 'member opens on own department inputs');
  ok(!(await p.$('[data-act=qr-submit]')) && (await txt()).includes('يرفعه مسؤول الإدارة'), 'member cannot submit, only draft');
  await p.fill('textarea[data-qr=r2]', 'تأخر اعتماد بعض الخطط، وعولج بجدول مراجعة أسبوعي.'); await p.waitForTimeout(700);
  ok(await E(() => { const s = S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo'); return s && s.status === 'draft' && s.ans.r2.includes('أسبوعي') }), 'member draft auto-saved');
  ok(await E(() => document.querySelector('[data-qrf=r2]').classList.contains('ok')), 'requirement marked complete as you type');

  // مسؤول الإدارة: التحقق من الإلزامي، الصور، الرفع
  const hd = await E(() => S.users.find(u => u.role === 'head' && uDepts(u).includes('pmo')).id); await asId(hd); await go('qrep');
  ok(await E(() => qrSel.tab === 'mine' && qrSel.dept === 'pmo'), 'head opens on department inputs');
  await p.click('[data-act=qr-submit]'); ok(await E(() => S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo').status === 'draft'), 'submission blocked until required items are complete');
  await p.fill('input[data-qr=r1][data-i="0"]', 'إطلاق لوحة متابعة المشاريع'); await p.click('[data-act=qr-li-add][data-qr=r1]'); await p.fill('input[data-qr=r1][data-i="1"]', 'مراجعة خطط ستة مشاريع');
  await p.fill('input[data-qr=r4][data-i="0"]', 'توحيد نماذج التقارير');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mNk+M9Qz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC', 'base64');
  await p.setInputFiles('input[data-qr=r3][data-k=img]', [{ name: 'a.png', mimeType: 'image/png', buffer: png }, { name: 'b.png', mimeType: 'image/png', buffer: png }]); await p.waitForTimeout(500);
  const im = await E(() => S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo').ans.r3); ok(im && im.length === 2 && /^data:image\/jpeg/.test(im[0].th), 'images added with stored thumbnails');
  await p.fill('input[data-qr=r3][data-k=cap][data-i="0"]', 'ورشة مديري المشاريع'); await p.waitForTimeout(600);
  ok(await E(() => S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo').ans.r3[0].cap === 'ورشة مديري المشاريع'), 'image caption saved');
  ok(await E(() => qrProg(qrCur(), 'pmo') === 1), 'all required items complete');
  await p.click('[data-act=qr-submit]');
  ok(await E(() => S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo').status === 'submitted' && S.notifs.some(n => n.to === 'sup' && n.t.includes('مكتب إدارة المشاريع'))), 'head submits and supervisor notified');
  ok(!(await p.$('textarea[data-qr]')), 'head cannot edit after submission');
  // شريط «يومي» لإدارة لم ترفع
  const hv = await E(() => S.users.find(u => u.role === 'head' && uDepts(u).includes('vol')).id); await asId(hv); await go('myday');
  ok(!!(await p.$('.qr-banner')), 'pending department head sees the banner on My Day');

  // المشرف: قبول وإعادة وتعديل المتطلبات والإرسال
  await as('sup'); await go('qrep');
  await p.click('[data-act=qr-dept][data-d=pmo]'); await p.click('[data-act=qr-accept]');
  ok(await E(() => S.qsubs.find(x => x.id === 'QR-2026-Q3|pmo').status === 'accepted' && S.notifs.some(n => n.to === 'dept:pmo' && n.t.includes('قُبلت'))), 'supervisor accepts inputs');
  await E(() => { qrSel.tab = 'track' }); await go('dash'); ok(!!(await p.$('.qr-banner')), 'supervisor sees submission progress on the dashboard'); await go('qrep');
  await p.click('[data-act=qr-dept][data-d=hr]'); await p.click('[data-act=qr-return]'); await p.fill('#qrRnote', 'أضف أرقام التدريب'); await p.click('[data-act=qr-return-save]');
  ok(await E(() => { const s = S.qsubs.find(x => x.id === 'QR-2026-Q3|hr'); return s.status === 'returned' && s.rnote === 'أضف أرقام التدريب' }), 'supervisor returns inputs with a note');
  await p.click('[data-act=qr-tpl]'); await p.click('[data-act=qr-tpl][data-target="QR-2026-Q3"]'); await p.click('[data-act=qr-row-add]');
  await p.fill('.qr-row:last-child [data-f=title]', 'قصة نجاح من الربع'); await p.selectOption('.qr-row:last-child [data-f=dept]', 'exc'); await p.click('[data-act=qr-tpl-save]');
  ok(await E(() => qrCur().reqs.some(x => x.title === 'قصة نجاح من الربع' && x.dept === 'exc') && S.notifs.some(n => n.to === 'dept:exc' && n.t.includes('تحدّثت'))), 'supervisor edits the open quarter requirements');
  await p.click('[data-act=qr-tpl]'); await p.click('[data-act=qr-tpl][data-target=tpl]'); await p.fill('#qrLead', '21'); await p.click('[data-act=qr-tpl-save]');
  ok(await E(() => qrTpl().lead === 21 && S.qreps.some(x => x.id === 'QR-TPL')), 'permanent template and window saved');
  await E(() => { qrSel.tab = 'report' }); await go('dash'); await go('qrep');
  t = await txt(); ok(t.includes('الملخص التنفيذي') && t.includes('أرقام الربع') && t.includes('الملاحق'), 'compiled report renders');
  await p.fill('textarea[data-qrr=summary]', 'ملخص الربع الثالث'); await p.waitForTimeout(600); ok(await E(() => qrCur().summary === 'ملخص الربع الثالث'), 'executive summary saved');
  ok((await txt()).includes('مكتب إدارة المشاريع') && (await txt()).includes('ورشة مديري المشاريع'), 'department content and figure captions compiled');
  await p.click('[data-act=qr-send]'); await p.click('[data-act=qr-send-ok]');
  ok(await E(() => { const r = qrCur(); return r.status === 'review' && S.qsubs.filter(s => s.q === r.id && s.status === 'submitted').length === 0 && S.notifs.some(n => n.to === 'exec' && n.t.includes('جاهز للاعتماد')) }), 'sent for approval; reviewed inputs accepted');
  ok(!(await p.$('[data-act=qr-approve]')), 'supervisor cannot approve');

  // التنفيذية: اعتماد ونشر للمجلس فقط
  await as('exec'); await go('qrep'); await E(() => { qrSel.id = 'QR-2026-Q3'; qrSel.tab = 'report' }); await go('dash'); await go('qrep');
  await p.click('[data-act=qr-approve]'); ok(await E(() => qrCur().status === 'approved'), 'exec approves');
  await p.uncheck('#qrShD'); await p.check('#qrShB'); await p.click('[data-act=qr-publish]');
  ok(await E(() => { const r = qrCur(); return r.status === 'published' && r.shared.board && !r.shared.donors && S.notifs.some(n => n.to === 'stk:board' && n.t.includes('الربع الثالث')) }), 'exec publishes to the board');
  await as('board'); await go('qrep'); ok(await E(() => qrList().filter(qrVisible).length === 2) && (await txt()).includes('التقرير الربعي'), 'board sees both published reports');
  ok(!(await p.$('[data-act=qr-tab]')) && !(await p.$('textarea')), 'board view is read-only report');
  await as('donor'); await go('qrep'); ok(await E(() => qrList().filter(qrVisible).map(r => r.id).join() === 'QR-2026-Q2'), 'donors see only reports shared with them');
  await as('auditor'); await go('qrep'); ok(await E(() => qrSel.tab === 'track') && !(await p.$('[data-act=qr-remind]')) && !(await p.$('[data-act=qr-accept]')), 'auditor reads without acting');

  // الجوال
  await as('head'); await p.setViewportSize({ width: 390, height: 844 }); await go('qrep'); ok(await E(() => document.documentElement.scrollWidth <= 392), 'quarterly report fits a phone');
  await as('sup'); await go('qrep'); await E(() => { qrSel.tab = 'report' }); await go('dash'); await go('qrep'); ok(await E(() => document.documentElement.scrollWidth <= 392), 'compiled report fits a phone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage10: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
