// المرحلة 31: صفحات الإدارة والخطة والأداء بـReact
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async q => { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /React view failed/.test(m.text())) errs.push('react: ' + m.text().slice(0, 200)); }); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  const as = async r => { await E(r => setUser(S.users.find(u => u.role === r).id), r); await p.waitForTimeout(120); };
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(300); };
  const VIEWS = { head: ['dept', 'inits', 'gantt', 'myev', 'changes', 'kpis', 'impact'], exec: ['exec', 'pers', 'critical', 'depts', 'changes', 'strategy', 'midreview'], sup: ['plan', 'snaps', 'planview'] };
  for (const [r, vs] of Object.entries(VIEWS)) { await as(r); for (const v of vs) { await go(v); ok(await E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v), `${r}:${v} rendered by React`); } }

  // اللوحة التنفيذية: التبديل إلى لقطة مقفلة
  await as('exec'); await go('exec');
  const sid = await E(() => S.snapshots[0] && S.snapshots[0].id);
  if (sid) { await p.click(`#view [data-act="period"][data-v="${sid}"]`); await p.waitForTimeout(250);
    ok(await E(id => execPeriod === id && document.querySelector(`#view [data-act="period"][data-v="${id}"]`).classList.contains('on') && /لقطة/.test(document.querySelector('#view .ph p').textContent), sid), 'exec: snapshot period selected');
    await p.click('#view [data-act="period"][data-v="live"]'); await p.waitForTimeout(200); }
  await p.click('#view .it[data-act="act"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'exec: critical activity opens its details'); await E(() => closeModal());

  // طلبات التعديل: إرسال من الإدارة واعتماد من التنفيذية
  await as('head'); await go('changes');
  const c0 = await E(() => S.changes.length);
  await p.fill('#crWhy', 'تمديد تجريبي من React'); await E(() => render(true)); await p.waitForTimeout(80);
  ok(await E(() => document.getElementById('crWhy').value === 'تمديد تجريبي من React'), 'changes: typed reason survives a re-render');
  await p.click('#crForm button[type=submit]'); await p.waitForTimeout(350);
  ok(await E(n => S.changes.length === n + 1 && document.getElementById('crWhy').value === '', c0), 'changes: request sent and form cleared');
  await as('exec'); await go('changes');
  const cid = await E(() => S.changes[S.changes.length - 1].id);
  await p.click(`#view [data-act="cr-ok"][data-id="${cid}"]`); await p.waitForTimeout(350);
  ok(await E(id => S.changes.find(c => c.id === id).status === 'approved', cid), 'changes: exec approves');

  // المؤشرات: التصفية بالحالة
  await as('admin'); await go('kpis');
  await p.selectOption('#kfS', 'ontrack'); await p.waitForTimeout(250);
  ok(await E(() => kF.st === 'ontrack' && document.getElementById('kfS').value === 'ontrack' && [...document.querySelectorAll('#view tbody tr.click[data-act="kpi-open"]')].filter(r => r.children.length === 8).every(r => /محقق/.test(r.lastElementChild.textContent))), 'kpis: status filter');
  await p.selectOption('#kfS', 'all'); await p.waitForTimeout(200);
  await p.click('#view tr[data-act="kpi-open"]'); await p.waitForTimeout(300);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'kpis: row opens the KPI'); await E(() => closeModal());

  // استعراض الخطة: الهدف، والبحث يحافظ على التركيز، والدليل
  await go('planview');
  await E(() => { pvSel.tab = 'map'; pvSel.goal = null; render(true); }); await p.waitForTimeout(150);
  await p.click('#view [data-act="pv-goal"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#view .pv-goal.open .pv-gd')), 'planview: goal expands');
  await p.click('#view [data-act="pv-tab"][data-t="inits"]'); await p.waitForTimeout(250);
  const nAll = await E(() => document.querySelectorAll('#view .pv-inits .pv-init').length);
  const q = await E(() => INITS[0].t.slice(0, 12)); await p.click('#pvQ'); await p.keyboard.type(q); await p.waitForTimeout(600);
  ok(await E(n => document.activeElement && document.activeElement.id === 'pvQ' && document.querySelectorAll('#view .pv-inits .pv-init').length < n, nAll), 'planview: search filters and keeps focus');
  await E(() => { pvSel.q = ''; pvSel.tab = 'kpis'; render(true); }); await p.waitForTimeout(200);
  ok(await E(() => document.querySelectorAll('#view #pvGuide .pv-kcard').length === S.kpis.filter(k => !k.archived && GOALS.some(g => g.id === k.g)).length), 'planview: KPI guide lists every KPI');
  await E(() => { pvSel.tab = 'map'; render(true); });

  // مراجعة منتصف المدة: حفظ نسخة وعرض الكل
  await go('midreview');
  const m0 = await E(() => mrList().length);
  await p.click('#view [data-act="mr-snap"]'); await p.waitForTimeout(400);
  await E(() => { const b = document.querySelector('#layer .dlg .btn.pri'); b && b.click(); }); await p.waitForTimeout(400);
  ok(await E(n => mrList().length === n + 1, m0), 'midreview: dated version saved');
  await p.click('#view input[data-act="mr-all"]'); await p.waitForTimeout(250);
  ok(await E(() => mrAll && document.querySelector('#view input[data-act="mr-all"]').checked && document.querySelectorAll('#view tbody tr').length > mrList().length), 'midreview: show all KPIs');

  // قياس الأثر: تبويب القصص
  await go('impact');
  await p.click('#view [data-act="im-tab"][data-t="story"]'); await p.waitForTimeout(250);
  ok(await E(() => imTab === 'story' && !!document.querySelector('#view .im-stories')), 'impact: stories tab');
  await E(() => { imTab = 'ind'; render(true); });

  // الشبكة الزمنية: 52 أسبوعًا لكل نشاط
  await as('head'); await go('gantt');
  ok(await E(() => document.querySelectorAll('#view .gantt .c').length === 52 * compute().acts.filter(a => a.dept === S.dept).length), 'gantt: 52 cells per activity');

  // شواهدي: زر المعاينة لكل ملف مهمة يفتح المعاينة
  await go('myev');
  const pv = await E(() => document.querySelectorAll('#view [data-act="s22-tf"]').length);
  ok(pv > 0 && await E(() => !document.querySelector('#view [data-act="ev-preview"]')), 'myev: one preview button per task file');
  if (pv) { await p.click('#view [data-act="s22-tf"]'); await p.waitForTimeout(400); ok(await E(() => !!document.querySelector('#layer .dlg, .s22-pv, [class*="s22"]')), 'myev: preview opens'); await E(() => { try { closeModal() } catch (e) {} }); }

  // مطابقة المحتوى مع الصفحات السابقة في حالات متعددة
  const STATES = [['sup', 'planview', 'pvSel.tab="inits"'], ['sup', 'planview', 'pvSel.tab="kpis"'], ['sup', 'planview', 'pvSel.tab="docs"'], ['admin', 'planview', 'pvSel.tab="map";pvSel.goal=GOALS[0].id'],
    ['admin', 'impact', 'imTab="story"'], ['board', 'impact', 'imTab="story"'], ['exec', 'exec', 'execPeriod=S.snapshots[0]&&S.snapshots[0].id||"live"'], ['admin', 'midreview', 'mrAll=true'],
    ['admin', 'kpis', 'kF.p=PERS[0].id;kF.st="late"'], ['head', 'kpis', 'kF.st="ontrack"']];
  const l = await open('?demo&noshell'), r = await open('?demo');
  for (const [role, v, setup] of STATES) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(80); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(200);
      await pg.evaluate(s => { (0, eval)(s); render(true); }, setup); await pg.waitForTimeout(250);
      return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة')); };
    const lt = await txt(l), rt = await txt(r);
    ok(lt === rt && lt.length > 50, `${role}:${v} [${setup}] same content as before`);
  }
  await l.close(); await r.close();

  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`stage31: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
