// المرحلة 7: قرار المجلس عبر التنفيذية، والدعم الفني، ومركز التدريب، وزر المساعدة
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
  const E = (f, a) => p.evaluate(f, a);

  // 1) قرار المجلس
  await as('board'); await go('board');
  await p.click('[data-act=dec-new]'); ok(!(await p.$('#dEmps')), 'board form has no employee picker');
  await p.fill('#dText', 'تسريع حملة التطوع'); await p.selectOption('#dPrio', 'urgent'); await p.click('[data-act=dec-issue]');
  const d = await E(() => S.decisions.find(x => x.text === 'تسريع حملة التطوع'));
  ok(d && d.status === 'pending_exec' && !d.emps.length && d.prio === 'urgent', 'decision pending for exec');
  ok(await E(id => !S.tasks.some(t => t.dec === id), d.id), 'no tasks before assignment');
  ok(await E(() => S.notifs.some(n => n.to === 'exec' && n.t.includes('بانتظار الإسناد'))), 'exec notified');
  await go('decisions'); ok((await txt()).includes('بانتظار الإسناد') && !(await p.$('[data-act=dec-assign]')), 'board sees pending status, cannot assign');
  await as('exec'); await go('decisions'); ok(!!(await p.$(`[data-act=dec-assign][data-id="${d.id}"]`)), 'exec sees assign button');
  await p.click(`[data-act=dec-assign][data-id="${d.id}"]`);
  const dep = await E(() => DEPTS[1].id); await p.selectOption('#daDept', dep); await p.waitForTimeout(80);
  const emps = await E(() => [...document.querySelectorAll('#daEmps input')].map(i => i.value));
  await E(() => document.querySelectorAll('#daEmps input').forEach((i, k) => { i.checked = k < 2 }));
  const due = await E(() => addD(TODAY_S, 30)); await p.fill('#daDue', due); await p.fill('#daNote', 'تقرير أسبوعي للمجلس');
  await p.click('[data-act=dec-assign-save]');
  const d2 = await E(id => S.decisions.find(x => x.id === id), d.id);
  ok(d2.status === 'assigned' && d2.dept === dep && d2.emps.length === Math.min(2, emps.length) && d2.due === due && d2.assignedBy, 'exec assigned and scheduled');
  ok(await E(id => S.tasks.filter(t => t.dec === id && t.src === 'board').length, d.id) === d2.emps.length, 'tasks created per employee');
  ok(await E(() => S.notifs.some(n => n.to === 'stk:board' && n.t.includes('أُسند قراركم'))), 'board informed of assignment');
  ok((await txt()).includes('تسريع حملة التطوع'), 'assigned decision listed');

  // 2) الدعم الفني
  await as('member'); await go('support'); ok((await txt()).includes('الدعم الفني'), 'support page for member');
  await p.click('[data-act=tk-new]'); await p.selectOption('#tkType', 'idea'); await p.fill('#tkTitle', 'إضافة تصدير مهامي إلى Excel'); await p.fill('#tkDesc', 'أحتاج تصدير القائمة'); await p.click('[data-act=tk-save]');
  const tk = await E(() => S.tickets.find(t => t.title === 'إضافة تصدير مهامي إلى Excel'));
  ok(tk && tk.status === 'new' && tk.type === 'idea' && /^TK\d+$/.test(tk.id), 'ticket created');
  ok(await E(() => S.notifs.some(n => n.to === 'admin' && n.t.includes('طلب دعم جديد'))), 'support notified');
  ok((await txt()).includes('إضافة تصدير مهامي'), 'ticket listed for owner');
  await as('head'); await go('support'); ok(!(await txt()).includes('إضافة تصدير مهامي'), 'other users do not see the ticket');
  await as('admin'); await go('support'); ok((await txt()).includes('إضافة تصدير مهامي') && (await txt()).includes('جديدة بلا رد'), 'admin sees the queue');
  await p.click(`[data-act=tk-open][data-id="${tk.id}"]`); await p.fill('#tkReply', 'سنضيفه في التحديث القادم'); await p.selectOption('#tkSt', 'planned'); await p.click('[data-act=tk-reply]');
  const tk2 = await E(id => S.tickets.find(t => t.id === id), tk.id);
  ok(tk2.status === 'planned' && tk2.thread.length === 1 && tk2.thread[0].st === 'planned', 'support replies and changes status');
  ok(await E(id => S.notifs.some(n => n.to.startsWith('u:') && n.t.includes(id)), tk.id), 'owner notified of reply');
  await E(() => closeModal());
  // فريق الدعم
  await p.click('[data-act=tk-team]'); const hid = await E(() => S.users.find(u => u.role === 'head').id);
  await p.check(`#tkTeam input[value="${hid}"]`); await p.click('[data-act=tk-team-save]');
  ok(await E(id => S.settings.support.includes(id), hid), 'support team saved');
  await as('head'); await go('support'); ok((await txt()).includes('إضافة تصدير مهامي'), 'support team member sees all tickets');
  // المالك يقيّم بعد الإكمال
  await E(id => { const t = S.tickets.find(x => x.id === id); t.status = 'done'; save() }, tk.id);
  await as('member'); await go('support'); await p.selectOption('#tkFst', 'all'); await p.click(`[data-act=tk-open][data-id="${tk.id}"]`);
  await p.click(`[data-act=tk-rate][data-v="5"]`); ok(await E(id => S.tickets.find(t => t.id === id).rating === 5, tk.id), 'owner rates the resolution');
  await E(() => closeModal());

  // 3) زر المساعدة ومركز التدريب
  await go('mywork'); ok(!!(await p.$('#helpBtn')), 'help button in top bar');
  await p.click('#helpBtn'); const ht = await E(() => document.querySelector('.dlg').innerText);
  ok(ht.includes('مهامي') && ht.includes('ارفع الشواهد'), 'contextual help for the page');
  await p.click('.dlg [data-act=tk-new]'); ok(await E(() => document.querySelector('[data-act=tk-save]').dataset.page === 'مهامي'), 'ticket from help carries the page');
  await E(() => closeModal());
  await go('training'); const tt = await txt();
  ok(tt.includes('مركز التدريب') && tt.includes('مسار تعلمك') && tt.includes('يومي') && tt.includes('مهامي'), 'training path lists role pages');
  await p.click('details.tr-l[open] [data-act=tr-done]'); ok(await E(() => Object.keys(plGet().train || {}).length === 1), 'lesson marked done');
  await p.fill('#trQ', 'تمديد'); await p.waitForTimeout(400); ok((await txt()).includes('طلباتي') || (await txt()).includes('مهامي'), 'training search');
  for (const r of ['admin', 'exec', 'sup', 'auditor', 'head', 'board', 'donor']) { await as(r); const k = await E(() => navItems().map(x => x[0])); ok(k.includes('support') && k.includes('training'), r + ' has support and training'); }
  await as('board'); await go('training'); ok((await txt()).includes('التقرير الشهري'), 'board training covers its pages');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage7: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
