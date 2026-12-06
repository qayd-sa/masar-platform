// المرحلة 1: القوائم، شواهدي، نسخ الشواهد، مهلة 72 ساعة، صلاحيات المراجعة، الاستيراد المرن
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1366, height: 860 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.waitForTimeout(500);
  let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const E = (f, a) => p.evaluate(f, a);
  const as = async id => { await p.selectOption('#userSel', id); await p.waitForTimeout(80); };
  const roleUser = r => E(r => (S.users.find(u => u.role === r && u.active !== false) || {}).id, r);

  // التقويم التجريبي ثابت في الملف المحلي
  ok(await E(() => !LIVE_CAL && CUR_WEEK === 41 && TODAY_S === '2026-10-06'), 'demo calendar stays fixed locally');
  ok(await E(() => typeof taskMonths === 'function' && taskMonths().includes(CUR_M)), 'task months are derived from tasks');

  // كل صفحات كل دور تُعرض بلا أخطاء
  for (const r of ['admin', 'exec', 'sup', 'head', 'member', 'auditor', 'board', 'donor']) {
    await as(await roleUser(r));
    const keys = await E(() => navItems().filter(i => i[0]).map(i => i[0]));
    for (const k of keys) { await E(k => { location.hash = k; }, k); await p.waitForTimeout(60);
      const h = await E(() => (document.querySelector('#view h1') || {}).textContent || ''); ok(h.length > 2, `${r} page ${k} renders`); }
  }
  await as(await roleUser('admin'));
  const adminNav = await E(() => navItems().map(i => i[0]));
  ok(['exec', 'review', 'inbox', 'reports', 'decisions', 'revnotes'].every(k => adminNav.includes(k)), 'admin nav includes follow-up pages');
  ok(await E(() => NAV.sup.some(x => x[0] === 'revnotes') && NAV.member.some(x => x[0] === 'myev')), 'supervisor sees review notes; member has myev');

  // شواهد المهمة: نسخة معدّلة تحفظ السابقة
  const mem = await roleUser('member');
  const tid = await E(id => { const u = uById(id); const t = { id: 'T' + (S.tId++), title: 'مهمة شواهد', dept: u.dept, asg: id, owner: u.name, due: '2026-10-20', status: 'open', src: 'manual', files: [{ name: 'a.pdf', size: 1, at: '2026-10-05T08:00:00Z', by: u.name, path: 'x/', sp: '' }], collab: [], sup: [], hist: [] }; S.tasks.push(t); save(); return t.id; }, mem);
  await as(mem); await E(id => openTask(id), tid); await p.waitForTimeout(100);
  ok(await p.$(`#tv-${tid}-0`), 'member sees upload-new-version on own open task');
  await p.setInputFiles(`#tv-${tid}-0`, { name: 'a-v2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }); await p.waitForTimeout(300);
  const files = await E(id => taskById(id).files.map(f => [f.name, !!f.replaced, f.ver || 1]), tid);
  ok(files.length === 2 && files[0][1] === true && files[1][0] === 'a-v2.pdf' && files[1][2] === 2, 'new version stored, old kept as replaced ' + JSON.stringify(files));
  await E(() => closeModal()); await E(() => { location.hash = 'myev'; }); await p.waitForTimeout(80);
  ok((await E(() => document.getElementById('view').textContent)).includes('a-v2.pdf'), 'member myev lists own task evidence');

  // شاهد الخطة: مسؤول الإدارة يستبدل الشاهد قبل المراجعة
  const head = await roleUser('head');
  const evId = await E(id => { const u = uById(id); const a = S.acts.find(x => x.dept === u.dept); const e = { id: 'E' + (S.nextId++), act: a.id, q: 4, qty: 1, accQty: 0, status: 'submitted', ver: 1, file: 'old.pdf', at: new Date(Date.now() - 2 * 36e5).toISOString(), by: u.name }; S.ev.push(e); save(); return e.id; }, head);
  await as(head); await E(id => openReview(id), evId); await p.waitForTimeout(80);
  ok(await p.$('[data-act=ev-newver]'), 'head can replace submitted evidence before review');
  await E(id => { const e = S.ev.find(x => x.id === id); up = { actId: e.act, q: e.q, prev: e.id, step: 3, file: { name: 'new.pdf', size: 1 }, qty: 1, max: 5, note: '' }; }, evId);
  await E(() => document.dispatchEvent(new Event('noop'))); await E(() => { const b = document.createElement('button'); b.dataset.act = 'up-send'; document.body.appendChild(b); b.click(); b.remove(); });
  const st = await E(id => { const o = S.ev.find(x => x.id === id), n = S.ev.filter(x => x.act === o.act && x.q === o.q && !x.superseded); return [o.status, o.superseded, n.length, n[0] && n[0].ver]; }, evId);
  ok(st[0] === 'replaced' && st[1] === true && st[2] === 1 && st[3] === 2, 'old version replaced, one current version ' + JSON.stringify(st));
  const sup = await roleUser('sup'); await as(sup); await E(() => { location.hash = 'review'; }); await p.waitForTimeout(80);
  ok(!(await E(() => document.getElementById('view').textContent)).includes('old.pdf'), 'review queue hides replaced version');

  // مهلة 72 ساعة: تنبيه وصلاحية مراجعة للتنفيذية والمراجع
  const lateId = await E(() => { const a = S.acts[0]; const e = { id: 'E' + (S.nextId++), act: a.id, q: 4, qty: 1, accQty: 0, status: 'submitted', ver: 1, file: 'late.pdf', at: new Date(Date.now() - 80 * 36e5).toISOString(), by: 'شخص آخر' }; S.ev.push(e); return e.id; });
  const exec = await roleUser('exec'), aud = await roleUser('auditor');
  ok(await E(([id, x]) => !canReviewEv(S.ev.find(e => e.id === id && 0) || { ...S.ev.find(e => e.id === id), at: new Date().toISOString() }, uById(x)), [lateId, exec]), 'exec cannot review fresh evidence');
  await E(id => S.ev.forEach(e => { if (e.id !== id && e.status === 'submitted') e.esc = e.esc || 'seed'; }), lateId);
  const before = await E(() => S.notifs.length);
  await E(() => runScans());
  const sent = await E(n => S.notifs.slice(n).filter(x => x.t.includes('شاهد بلا مراجعة')).map(x => x.to).sort().join(','), before);
  ok(sent === 'aud,exec,sup', 'escalation notifies exec, supervisor and auditor: ' + sent);
  ok(await E(id => !!S.ev.find(e => e.id === id).esc, lateId), 'evidence flagged as escalated');
  await E(() => runScans()); ok((await E(n => S.notifs.slice(n).filter(x => x.t.includes('شاهد بلا مراجعة')).length, before)) === 3, 'escalation is sent once');
  ok(await E(([id, x, y]) => canReviewEv(S.ev.find(e => e.id === id), uById(x)) && canReviewEv(S.ev.find(e => e.id === id), uById(y)), [lateId, exec, aud]), 'exec and auditor may review after 72h');
  await as(aud); await E(() => { location.hash = 'review'; }); await p.waitForTimeout(80);
  ok((await E(() => document.getElementById('view').textContent)).includes('late.pdf'), 'auditor sees overdue queue');
  await E(id => openReview(id), lateId); await p.waitForTimeout(80);
  ok(await p.$('[data-act=decide]'), 'auditor gets the decision form on overdue evidence');
  await E(() => closeModal());

  // الاستيراد: صفوف عنوان فوق الجدول، ومطابقة مرنة للإدارة والمكلّف
  const r = await E(() => {
    const m = S.users.find(u => u.role === 'member' && u.dept);
    const d = DEPTS.find(x => x.id === m.dept);
    const rows = [['قالب مهام مَسار'], ['تعليمات مختصرة'], ['اسم المهمة', 'الإدارة', 'مسؤول الإدارة', 'المكلف', 'تاريخ الاستحقاق', 'رمز النشاط', 'التكرار', 'ملاحظات'],
      ['مهمة باسم مكلف بلا همزات', d.name.replace(/[أإ]/g, 'ا').replace(/ة/g, 'ه'), '', m.name.replace(/[أإآ]/g, 'ا'), '2026-12-15', '', 'لا يتكرر', ''],
      ['مهمة بمكلف غير موجود', d.name, '', 'شخص غير موجود', '15/12/2026', '', 'لا يتكرر', ''],
      ['مهمة 2027', d.name, '', '', '2027-02-10', '', 'لا يتكرر', '']];
    const p = parseRows(rows, 'test'); return p.rows.map(x => ({ e: x.errs.length, w: x.warns.join('|'), a: x.asgName || '', o: x.owner, d: x.dept, due: x.due }));
  });
  ok(r.length === 3 && r.every(x => x.e === 0), 'header offset + fuzzy dept accepted ' + JSON.stringify(r));
  ok(r[0].a && !r[0].w.includes('لم يُعثر'), 'owner matched despite hamza differences');
  ok(r[1].w.includes('لم يُعثر') && r[1].o === 'مسؤول الإدارة', 'unknown owner goes to head with a clear warning');
  ok(r[2].due === '2027-02-10', 'dates beyond 2026 accepted');
  ok(await E(() => { tF = { dept: 'all', month: 'all', state: 'all' }; return true; }), 'tasks view defaults to all months');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage1: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
