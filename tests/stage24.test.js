// المرحلة 24: نقل «يومي» و«طابور المراجعة» و«لوحة المؤشرات» إلى React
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

  // الشاشات الثلاث تعرضها React
  for (const [role, v] of [['sup', 'review'], ['sup', 'dash'], ['sup', 'myday'], ['member', 'dash'], ['exec', 'review'], ['board', 'dash']]) {
    await as(role); await go(v);
    ok(await E(v => !!document.querySelector(`#view .rv-slot[data-rv="${v}"] .rv-root[data-view="${v}"]`), v), `${role}/${v}: rendered by React`);
  }
  await as('sup'); await go('archive');
  ok(await E(() => !!document.querySelector('#view .rv-root')), 'every screen is now built by React (stage 33)');

  // طابور المراجعة: بحث وترتيب فوريان يبقيان بعد أي تحديث من المنصة
  await as('sup'); await go('review');
  const total = await E(() => document.querySelectorAll('#view tr[data-act="review"]').length);
  ok(total > 3 && await E(() => !!document.querySelector('#view .rv-search')), 'search box shown in the queue');
  const target = await E(() => (actById(S.ev.filter(e => e.status === 'submitted' && !e.superseded)[0].act) || {}).title);
  await p.fill('#view .rv-search', target.slice(0, 8)); await p.waitForTimeout(150);
  const shown = await E(() => document.querySelectorAll('#view tr[data-act="review"]').length);
  ok(shown >= 1 && shown < total, `search filters instantly (${shown} of ${total})`);
  ok(await E(() => /من/.test(document.querySelector('#view .rv-count')?.textContent || '')), 'result count announced');
  const node = await p.$('#view tr[data-act="review"]');
  await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(() => document.querySelector('#view .rv-search').value.length > 0) && await node.evaluate(n => n.isConnected), 'search text and rows survive a platform re-render (no rebuild)');
  await p.fill('#view .rv-search', 'zzzz-not-found'); await p.waitForTimeout(100);
  ok(await E(() => /لا نتائج مطابقة/.test(document.querySelector('#view tbody').textContent)), 'empty search result message');
  await p.fill('#view .rv-search', ''); await p.selectOption('#view .rv-sort select', 'qty'); await p.waitForTimeout(100);
  ok(await E(() => { const q = [...document.querySelectorAll('#view tr[data-act="review"]')].map(r => +S.ev.find(e => e.id === r.dataset.id).qty || 0); return q.every((x, i) => !i || q[i - 1] >= x); }), 'sort by quantity');
  await p.selectOption('#view .rv-sort select', 'old');
  // الإجراءات السابقة تعمل من شاشة React
  await p.click('#view tr[data-act="review"] td:first-child'); await p.waitForTimeout(300);
  ok(await E(() => !!document.querySelector('#layer .dlg .revgrid')), 'row opens the review dialog');
  await E(() => closeModal()); await p.waitForTimeout(100);
  await p.click('#view [data-act="s22-ev"]'); await p.waitForTimeout(300);
  ok(await E(() => !!document.getElementById('evpv')), 'quick preview button works');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await p.click('#view [data-act="qf"][data-v="over"]'); await p.waitForTimeout(200);
  ok(await E(() => qFilter === 'over' && document.querySelector('#view [data-act="qf"][data-v="over"]').classList.contains('on')), 'overdue filter works');
  await p.click('#view [data-act="qf"][data-v="all"]'); await p.waitForTimeout(150);

  // يومي: الإنجاز والملاحظات دون إعادة بناء
  await go('myday');
  await E(() => document.querySelector('[data-act="md-add"][data-type="task"]').click()); await p.waitForTimeout(250);
  const added = await E(async () => { const i = document.querySelector('#layer input[type=text], #layer input:not([type])'); if (!i) return false; i.value = 'مهمة اختبار React'; const s = document.querySelector('#layer [data-act="md-save"], #layer .btn.pri'); s.click(); await new Promise(r => setTimeout(r, 250)); return true; });
  ok(added && await E(() => [...document.querySelectorAll('#view .md-it .tx')].some(t => /مهمة اختبار React/.test(t.textContent))), 'task added through the platform dialog appears');
  const chk = await E(() => { const it = [...document.querySelectorAll('#view .md-it')].find(x => /مهمة اختبار React/.test(x.textContent)); it.dataset.probe = '1'; it.querySelector('[data-act="md-toggle"]').click(); return true; });
  await p.waitForTimeout(250);
  ok(chk && await E(() => { const it = document.querySelector('#view .md-it[data-probe="1"]'); return !!it && it.classList.contains('done'); }), 'ticking a task updates the same row in place');
  await p.fill('#mdNotes', 'ملاحظة محفوظة'); await p.waitForTimeout(150);
  await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(() => document.getElementById('mdNotes').value === 'ملاحظة محفوظة'), 'typed notes survive a re-render');
  ok(await E(() => ['mdClock', 'mdCd', 'mdArc', 'mdTmVal', 'mdTmGo'].every(id => document.getElementById(id))), 'live clock and timer elements present');
  await E(() => document.querySelector('[data-act="md-tm-mode"][data-m="5"]').click()); await p.waitForTimeout(200);
  ok(await E(() => !!document.querySelector('#view [data-act="md-pz"]')), 'break mode shows the puzzle button');
  await E(() => document.querySelector('[data-act="md-tm-mode"][data-m="25"]').click()); await p.waitForTimeout(150);

  // لوحة المؤشرات: التصفية تعمل وتعيد بناء القائمة بالقيمة الجديدة
  await go('dash');
  const before = await E(() => document.querySelectorAll('#view tr[data-act="kpi-open"]').length);
  const pid = await E(() => PERS[0].id);
  await p.selectOption('#dfP', pid); await p.waitForTimeout(300);
  ok(await E(pid => dashF.p === pid && document.getElementById('dfP').value === pid, pid), 'dimension filter applied');
  const after = await E(() => document.querySelectorAll('#view tr[data-act="kpi-open"]').length);
  ok(after <= before, `KPI list narrowed by the filter (${after} of ${before})`);
  await p.selectOption('#dfP', 'all'); await p.waitForTimeout(200);
  await p.click('#view tr[data-act="kpi-open"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'KPI row opens its details');
  await E(() => closeModal());

  // مطابقة المحتوى مع الشاشات السابقة
  const q = await open('?demo&noshell');
  for (const [role, v] of [['sup', 'review'], ['sup', 'dash'], ['head', 'myday'], ['member', 'dash'], ['donor', 'dash']]) {
    const txt = async (pg) => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(100); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(300);
      return pg.evaluate(() => { const V = document.getElementById('view').cloneNode(true); V.querySelectorAll('.rv-tools,#mdClock,#mdCd,#mdTmVal,#mdNoteSt,.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help,[data-focus],[data-routine]').forEach(e => e.remove()); return V.textContent.replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة'); }); }; // المسافات بين العناصر تختلف بين القوالب وJSX ولا تظهر في الصفحة
    const [l, r] = [await txt(q), await txt(p)];
    let i = 0; while (i < l.length && l[i] === r[i]) i++;
    ok(l === r, `${role}/${v}: same content as before` + (l === r ? '' : ` @${i} L«${l.slice(i - 30, i + 50)}» R«${r.slice(i - 30, i + 50)}»`));
  }
  ok(await q.evaluate(() => !document.querySelector('#view .rv-root')), 'old screens still work with ?noshell');

  // إن تعطلت شاشة React تُعرض السابقة بدلها
  await as('sup'); await go('dash');
  await E(() => { const real = MasarBridge.api; window.__api = real; MasarBridge.api = new Proxy({}, { get: (_, n) => n === 'dashModel' ? () => { throw new Error('test failure'); } : real[n], set: (_, n, v) => { real[n] = v; return true; } }); render(true); });
  await p.waitForTimeout(150);
  ok(await E(() => !!document.querySelector('#view .rv-root [data-legacy] .grid.g4') && /لوحة المؤشرات/.test(document.querySelector('#view h1').textContent)), 'a failing React screen falls back to the previous screen instead of going blank');
  await E(() => { MasarBridge.api = window.__api; render(true); }); await p.waitForTimeout(150);
  ok(await E(() => !!document.querySelector('#view .rv-root .grid.g4')), 'screen recovers on the next render');

  // الجوال
  const m = await open('?demo', { width: 390, height: 844 });
  await m.evaluate(() => { setUser(S.users.find(u => u.role === 'head').id); location.hash = 'myday'; }); await m.waitForTimeout(400);
  ok(await m.evaluate(() => !!document.querySelector('#view .rv-root .md-grid') && document.documentElement.scrollWidth <= 392), 'mobile: React screen fits the width');

  const real = errs.filter(e => !/test failure/.test(e));
  ok(real.length === 0, 'no page errors: ' + real.join(' | '));
  console.log(`stage24: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
