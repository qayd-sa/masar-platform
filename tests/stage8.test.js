// المرحلة 8: الحضور التلقائي وسجل النشاط وتنبيه الغياب والإجازات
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

  // التسجيل المحلي عند الدخول (في التشغيل الفعلي يسجله الخادم)
  await as('member'); const mid = await E(() => curU().id);
  ok(await E(id => S.attendance.some(a => a.uid === id && a.d === rDateC(attNow())), mid), 'login records attendance (local mode)');
  ok(await E(() => { const n = S.attendance.length; attTouchLocal(); return S.attendance.length === n }), 'no duplicate record for the same day');

  // حساب ساعات العمل: الجمعة والسبت والعطل والإجازات لا تُحتسب
  ok(await E(() => { const thu = Date.parse('2026-10-01T09:00:00+03:00'); return whSince('x', thu, Date.parse('2026-10-04T08:00:00+03:00')) === 23 && whSince('x', thu, Date.parse('2026-10-04T09:00:00+03:00')) === 24 }), 'weekend hours not counted');
  ok(await E(() => { S.leaves = [{ id: 'LVt', uid: 'x', from: '2026-10-04', to: '2026-10-04' }]; const r = whSince('x', Date.parse('2026-10-01T09:00:00+03:00'), Date.parse('2026-10-05T09:00:00+03:00')); S.leaves = []; return r === 24 }), 'leave days not counted');

  // صلاحيات العرض
  await go('attendance'); ok((await txt()).includes('نشاطي على المنصة') && !(await txt()).includes('مشمولون بالمتابعة'), 'member sees own attendance only');
  ok(await E(() => navItems().some(x => x[0] === 'attendance' && x[1] === 'نشاطي على المنصة')), 'member nav: نشاطي على المنصة');
  await as('head'); await go('attendance');
  const headRows = await E(() => attScope().map(u => u.dept)); const hd = await E(() => uDepts(curU()));
  ok((await txt()).includes('نشاط الفريق على المنصة') && headRows.every(d => hd.includes(d)), 'head sees own team only');
  ok(!(await p.$('[data-act=att-leave]')), 'head cannot record leaves');
  await as('exec'); await go('attendance'); ok((await txt()).includes('النشاط على المنصة') && (await E(() => attScope().length)) > 10, 'exec sees all tracked staff');
  await as('auditor'); ok(await E(() => navItems().some(x => x[0] === 'attendance')), 'auditor has attendance');
  await as('sup'); ok(await E(() => !navItems().some(x => x[0] === 'attendance')), 'supervisor has no attendance page');
  await as('board'); ok(await E(() => !navItems().some(x => x[0] === 'attendance')), 'board has no attendance page');

  // الإجازة من الإدارة التنفيذية
  await as('exec'); await go('attendance');
  await p.click('[data-act=att-leave]'); await p.selectOption('#lvU', mid); const tdy = await E(() => rDateC(attNow()));
  await p.fill('#lvF', tdy); await p.fill('#lvT', tdy); await p.click('[data-act=att-leave-save]');
  ok(await E(id => S.leaves.some(l => l.uid === id) && S.notifs.some(n => n.to === 'u:' + id && n.t.includes('سُجّلت لك')), mid), 'exec records a leave, employee notified');

  // تنبيه الغياب: مرة واحدة لكل غياب، للتنفيذية ومدير النظام ومسؤول الإدارة
  const r1 = await E(() => { const u = S.users.find(x => x.role === 'member' && x.dept && x.id !== curU().id); S.attendance = S.attendance.filter(a => a.uid !== u.id);
    const old = attNow() - 5 * 864e5; S.attendance.push({ id: u.id + '|old', uid: u.id, d: rDateC(old), first: new Date(old).toISOString(), last: new Date(old).toISOString(), n: 1 });
    const nb = S.notifs.length; const n1 = attScanLocal(); const add = S.notifs.slice(nb).filter(n => n.t.includes(u.name)).map(n => n.to); const n2 = attScanLocal();
    return { n1, n2, add, dept: u.dept } });
  ok(r1.n1 >= 1 && r1.n2 === 0 && r1.add.includes('exec') && r1.add.includes('admin') && r1.add.includes('dept:' + r1.dept), 'absence alert once to exec, admin, head ' + JSON.stringify(r1));
  // يعود الموظف فتنتهي حالة التنبيه
  await E(() => render(true)); ok((await txt()).includes('⚠'), 'absent staff flagged');

  // سجل الموظف: التقويم والنشاط
  await p.click(`[data-act=att-user][data-id="${mid}"]`); const mt = await E(() => document.querySelector('.dlg').innerText);
  ok(mt.includes('تقويم النشاط') && mt.includes('سجل النشاط') && mt.includes('دخول المنصة'), 'user detail shows calendar and activity');
  await E(() => closeModal());

  // الإعدادات لمدير النظام
  await as('admin'); await go('attendance'); await p.click('[data-act=att-settings]');
  await p.uncheck('#asRoles input[value=head]'); await p.fill('#asH', '48'); await p.fill('#asHol', '2026-12-02\nخطأ'); await p.click('[data-act=att-settings-save]');
  ok(await E(() => { const c = attCfg(); return c.hours === 48 && !c.roles.includes('head') && c.holidays.length === 1 && c.holidays[0] === '2026-12-02' }), 'settings saved and validated');
  ok((await txt()).includes('48'), 'threshold shown');

  // الهاتف
  await p.setViewportSize({ width: 390, height: 844 }); await go('attendance');
  ok(await E(() => document.documentElement.scrollWidth <= 392), 'attendance fits a phone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage8: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
