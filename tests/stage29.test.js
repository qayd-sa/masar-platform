// المرحلة 29: صفحات التقارير بـReact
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
  const isReact = v => E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v);

  for (const [r, v] of [['sup', 'reports'], ['exec', 'reports'], ['sup', 'qrep'], ['head', 'qrep'], ['exec', 'annual'], ['admin', 'exports'], ['board', 'board'], ['board', 'boardarch']]) {
    await as(r); await go(v); ok(await isReact(v), `${r}/${v}: rendered by React`);
  }

  // التقارير الشهرية: الشهر والنسخة
  await as('sup'); await go('reports');
  const m2 = await E(() => REP_MONTHS[0]);
  await p.click(`#view [data-act="rep-m"][data-v="${m2}"]`); await p.waitForTimeout(250);
  ok(await E(m => repMonth === m && document.querySelector('#view [data-act="rep-m"].on').dataset.v === m, m2), 'reports: month switch');
  await p.click('#view [data-act="rep-mode"][data-v="board"]'); await p.waitForTimeout(250);
  ok(await E(() => repMode === 'board' && document.querySelector('#view [data-act="rep-mode"].on').dataset.v === 'board'), 'reports: audience preview switch');
  await p.click('#view [data-act="rep-mode"][data-v="internal"]'); await p.waitForTimeout(200);
  ok(await E(() => document.querySelectorAll('#view .rv-root > .steps > span').length === 4 && !!document.querySelector('#view .rep, #view article, #view .report, #view .card')), 'reports: workflow steps and report document');

  // التقرير الربعي: التبويبات
  await as('sup'); await go('qrep');
  const tabs = await E(() => [...document.querySelectorAll('#view [data-act="qr-tab"]')].map(b => b.dataset.t));
  ok(tabs.length >= 2, 'qrep: tabs shown (' + tabs.join(',') + ')');
  if (tabs.includes('report')) { await p.click('#view [data-act="qr-tab"][data-t="report"]'); await p.waitForTimeout(400); ok(await E(() => qrSel.tab === 'report' && document.querySelector('#view [data-act="qr-tab"][data-t="report"]').classList.contains('pri')), 'qrep: report tab'); }
  else ok(true, 'qrep: no report tab for this cycle');

  // التقرير السنوي: الكتابة تبقى أثناء التحديث
  await as('exec'); await go('annual');
  const hasTa = await E(() => !!document.querySelector('#view textarea[data-ar="summary"]'));
  if (hasTa) {
    await p.fill('#view textarea[data-ar="summary"]', 'ملخص تجريبي من React'); await p.waitForTimeout(400);
    await E(() => render(true)); await p.waitForTimeout(120);
    ok(await E(() => document.querySelector('#view textarea[data-ar="summary"]').value === 'ملخص تجريبي من React'), 'annual: typed summary survives a re-render');
  } else ok(true, 'annual: approved, read-only');
  ok(await E(() => !!document.getElementById('arDoc') && document.querySelectorAll('#arDoc .qr-sec').length >= 4), 'annual: report document sections');

  // سجل التصدير: التصفية
  await as('admin'); await go('exports');
  const k = await E(() => Object.keys(EXP_KIND)[0]);
  await p.selectOption('#exK', k); await p.waitForTimeout(250);
  ok(await E(k => exF.k === k && document.getElementById('exK').value === k, k), 'exports: kind filter kept after re-render');
  await p.selectOption('#exK', ''); await p.waitForTimeout(200);

  // بوابة المجلس
  await as('board'); await go('boardarch');
  if (await E(() => !!document.querySelector('#view [data-act="board-open"]'))) {
    await p.click('#view [data-act="board-open"]'); await p.waitForTimeout(300);
    ok(await E(() => location.hash === '#board' && !!document.querySelector('#view .rv-root[data-view="board"]')), 'board archive opens the report');
  } else ok(true, 'board: no shared reports yet');

  // مطابقة المحتوى مع الصفحات السابقة
  for (const [role, v] of [['sup', 'reports'], ['exec', 'reports'], ['sup', 'qrep'], ['head', 'qrep'], ['exec', 'annual'], ['board', 'board'], ['board', 'boardarch'], ['board', 'annual']]) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(80); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(400);
      return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة')); };
    const l = await open('?demo&noshell'), r = await open('?demo');
    const [x, y] = [await txt(l), await txt(r)]; await l.close(); await r.close();
    let i = 0; while (i < x.length && x[i] === y[i]) i++;
    ok(x === y, `${role}/${v}: same content as before` + (x === y ? '' : ` @${i} L«${x.slice(i - 20, i + 40)}» R«${y.slice(i - 20, i + 40)}»`));
  }

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage29: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
