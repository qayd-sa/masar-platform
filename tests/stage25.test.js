// المرحلة 25: صفحات المهام بـReact («مهامي»، «مهام الإدارة»، «المهام التشغيلية»)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async (q, vp) => { const p = await b.newPage({ viewport: vp || { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  const as = async r => { await E(r => setUser(S.users.find(u => u.role === r).id), r); await p.waitForTimeout(150); };
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(300); };
  const rows = () => E(() => document.querySelectorAll('#view tr[data-act="task-open"]').length);

  for (const [role, v] of [['member', 'mywork'], ['head', 'mytasks'], ['sup', 'tasks'], ['exec', 'tasks'], ['admin', 'tasks'], ['auditor', 'tasks']]) {
    await as(role); await go(v);
    ok(await E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v), `${role}/${v}: rendered by React`);
  }

  // المهام التشغيلية: البحث الفوري، ويبقى مع التصفية وإعادة العرض
  await as('sup'); await go('tasks');
  const total = await rows();
  ok(total > 5 && await E(() => !!document.querySelector('#view .rv-search')), 'search box above the task list');
  const word = await E(() => document.querySelector('#view tr[data-act="task-open"] b').textContent.split(' ')[0]);
  await p.fill('#view .rv-search', word); await p.waitForTimeout(150);
  const n1 = await rows();
  ok(n1 >= 1 && n1 < total, `search narrows the list (${n1} of ${total})`);
  await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(w => document.querySelector('#view .rv-search').value === w, word) && await rows() === n1, 'search survives a re-render');
  const dept = await E(() => DEPTS[0].id);
  await p.fill('#view .rv-search', ''); await p.waitForTimeout(80);
  await p.selectOption('#tfDept', dept); await p.waitForTimeout(300);
  ok(await E(d => tF.dept === d && document.getElementById('tfDept').value === d && [...document.querySelectorAll('#view tr[data-act="task-open"]')].every(r => S.tasks.find(t => t.id === r.dataset.id).dept === d), dept), 'department filter applied and kept in the list');
  await p.selectOption('#tfState', 'overdue'); await p.waitForTimeout(300);
  ok(await E(() => tF.state === 'overdue' && document.getElementById('tfDept').value !== 'all'), 'filters combine');
  await p.selectOption('#tfDept', 'all'); await p.selectOption('#tfState', 'all'); await p.waitForTimeout(300);
  await p.fill('#view .rv-search', 'لا-توجد-مهمة-بهذا-الاسم'); await p.waitForTimeout(100);
  ok(await E(() => [...document.querySelectorAll('#view tbody')].some(t => /لا نتائج مطابقة للبحث/.test(t.textContent))), 'empty search message');
  await p.fill('#view .rv-search', '');
  // الصف يفتح تفاصيل المهمة
  await p.click('#view tr[data-act="task-open"] td:first-child'); await p.waitForTimeout(300);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'task row opens its details');
  await E(() => closeModal());
  // شارة المهام الفرعية على صف المهمة صاحبتها
  ok(await E(() => [...document.querySelectorAll('#view .ck-tag')].every(t => { const task = S.tasks.find(x => x.id === t.closest('tr').dataset.id); const pr = ckProg(task); return pr && t.textContent.includes(pr.d + '/' + pr.n); })), 'subtask badge sits on its own task');

  // مهام الإدارة: تبديل القائمة واقتراح مهمة بالنموذج
  await as('head'); await go('mytasks');
  await p.click('#view [data-act="mtf"][data-v="done"]'); await p.waitForTimeout(250);
  ok(await E(() => mtF === 'done' && document.querySelector('#view [data-act="mtf"][data-v="done"]').classList.contains('on')), 'done filter switches the list');
  await p.click('#view [data-act="mtf"][data-v="current"]'); await p.waitForTimeout(200);
  const nProp = await E(() => S.tasks.filter(t => t.status === 'proposed').length);
  await p.fill('#ppTitle', 'مهمة مقترحة من React'); await p.waitForTimeout(50);
  await E(() => render(true)); await p.waitForTimeout(80);
  ok(await E(() => document.getElementById('ppTitle').value === 'مهمة مقترحة من React'), 'typed proposal survives a re-render');
  await p.click('#propForm button[type=submit]'); await p.waitForTimeout(350);
  ok(await E(n => S.tasks.filter(t => t.status === 'proposed').length === n + 1 && S.tasks.some(t => t.title === 'مهمة مقترحة من React'), nProp), 'proposal form submits through the platform');
  await p.click('#view [data-act="task-add"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'assign task button opens the dialog');
  await E(() => closeModal());

  // مهامي
  await as('member'); await go('mywork');
  ok(await E(() => document.querySelectorAll('#view .stats .stat').length >= 1 && document.querySelectorAll('#view .card').length >= 2), 'my tasks: stats and both lists');

  // مطابقة المحتوى مع الصفحات السابقة (عدا موضع شارة المهام الفرعية المصحَّح)
  const q = await open('?demo&noshell');
  for (const [role, v] of [['member', 'mywork'], ['head', 'mytasks'], ['sup', 'tasks'], ['admin', 'tasks']]) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(100); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(300);
      return pg.evaluate(() => { const V = document.getElementById('view').cloneNode(true); V.querySelectorAll('.rv-tools,.ck-tag,input,textarea,.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent.replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة'); }); };
    const fresh = await open('?demo');
    const [l, r] = [await txt(q), await txt(fresh)]; await fresh.close();
    let i = 0; while (i < l.length && l[i] === r[i]) i++;
    ok(l === r, `${role}/${v}: same content as before` + (l === r ? '' : ` @${i} L«${l.slice(i - 20, i + 40)}» R«${r.slice(i - 20, i + 40)}»`));
  }
  ok(await q.evaluate(() => { location.hash = 'tasks'; return true; }) && await q.evaluate(() => !document.querySelector('#view .rv-root')), 'old pages still work with ?noshell');

  // الجوال
  const m = await open('?demo', { width: 390, height: 844 });
  await m.evaluate(() => { setUser(S.users.find(u => u.role === 'sup').id); location.hash = 'tasks'; }); await m.waitForTimeout(400);
  ok(await m.evaluate(() => !!document.querySelector('#view .rv-root .rv-search') && document.documentElement.scrollWidth <= 392), 'mobile: fits the width');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage25: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
