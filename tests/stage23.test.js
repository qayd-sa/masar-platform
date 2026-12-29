// المرحلة 23: الواجهة الخارجية بـReact (شريط الأقسام، لوحة القسم، المفضلة، آخر ما زرت، تبويبات الصفحات المتقاربة، شريط الجوال)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + '?demo'); await p.waitForTimeout(900);
  const E = (f, a) => p.evaluate(f, a);
  const as = async r => { await E(r => setUser(S.users.find(u => u.role === r).id), r); await p.waitForTimeout(150); };
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(250); };
  const railLabels = () => E(() => [...document.querySelectorAll('#shellRail .mrail-btn')].map(b => b.getAttribute('aria-label')));
  const panelLinks = () => E(() => [...document.querySelectorAll('#shellPanel .mpan-group[data-sec] .mpan-row a')].map(a => a.getAttribute('href')));

  // التركيب
  ok(await E(() => document.querySelector('.app').classList.contains('shell-on')), 'React shell mounted');
  ok(await E(() => getComputedStyle(document.getElementById('nav')).display === 'none'), 'old flat menu hidden when the shell is on');
  ok(await E(() => document.querySelectorAll('#shellRail .mrail-btn').length > 0 && document.getElementById('shellRail').getAttribute('aria-label') === 'أقسام المنصة'), 'section rail rendered as a labelled navigation');

  // كل صفحة متاحة للدور يمكن الوصول إليها، ولا تظهر صفحة غير متاحة
  for (const role of ['admin', 'exec', 'sup', 'head', 'member', 'auditor', 'board', 'donor']) {
    await as(role); await go('dash');
    const res = await E(async () => {
      const avail = new Set(MasarBridge.snapshot().items.map(i => i.k)); const reach = new Set();
      const btns = [...document.querySelectorAll('#shellRail .mrail-btn[data-sec]')];
      for (const b of btns) { b.click(); await new Promise(r => setTimeout(r, 60));
        document.querySelectorAll('#shellPanel .mpan-group[data-sec] .mpan-row a').forEach(a => reach.add(a.getAttribute('href').slice(1))); }
      document.querySelectorAll('#shellTabs [role=tab]').forEach(t => reach.add(t.dataset.k));
      // صفحات المجموعات تظهر كتبويبات: نتحقق منها عبر buildNav من عدد عناصر المجموعة
      document.querySelectorAll('#shellPanel .mpan-count').forEach(() => {});
      return { avail: [...avail], reach: [...reach], rail: btns.length };
    });
    const hubKeys = await E(() => { const groups = { planhub: ['planview', 'strategy', 'midreview', 'plan', 'import'], kpihub: ['kpis', 'impact'], rephub: ['reports', 'qrep', 'annual', 'exports'], boardrep: ['board', 'boardarch'], boardhub: ['meetings', 'decisions'], acchub: ['org', 'users', 'accounts'] }; return groups; });
    const reach = new Set(res.reach);
    Object.values(hubKeys).forEach(g => { if (g.some(k => reach.has(k))) g.forEach(k => { if (res.avail.includes(k)) reach.add(k); }); });
    const missing = res.avail.filter(k => !reach.has(k)); const extra = res.reach.filter(k => !res.avail.includes(k));
    ok(missing.length === 0, role + ': every allowed page reachable from the new menu ' + missing.join(','));
    ok(extra.length === 0, role + ': no page outside the role is shown ' + extra.join(','));
    ok(res.rail <= 9, role + ': at most 9 sections on the rail (' + res.rail + ')');
  }

  // المشرف: القسم يتبع الصفحة الحالية، واللوحة تعرض صفحات القسم المختار فقط
  await as('sup'); await go('review');
  ok(await E(() => document.querySelector('#shellRail .mrail-btn.on')?.dataset.sec === 'ops'), 'active section follows the current page');
  ok(await E(() => document.querySelector('#shellPanel a.on')?.getAttribute('href') === '#review' && document.querySelector('#shellPanel a.on').getAttribute('aria-current') === 'page'), 'current page highlighted with aria-current');
  const before = (await panelLinks()).length;
  ok(before > 0 && before <= 8, 'panel shows a short list for one section (' + before + ')');
  await p.click('#shellRail .mrail-btn[data-sec="gov"]'); await p.waitForTimeout(200);
  ok(await E(() => document.querySelector('#shellPanel .mpan-group[data-sec]')?.dataset.sec === 'gov' && location.hash === '#review'), 'choosing a section shows its pages without leaving the current page');
  await p.click('#shellPanel .mpan-group[data-sec="gov"] .mpan-row a'); await p.waitForTimeout(300);
  ok(await E(() => document.querySelector('#shellRail .mrail-btn.on')?.dataset.sec === 'gov'), 'opening a page from the panel moves the active section');

  // المفضلة: تُثبَّت وتظهر أولًا وتبقى بعد إعادة التحميل
  await go('review');
  await p.hover('#shellPanel .mpan-row a[href="#review"]');
  await p.click('#shellPanel .mpan-group[data-sec] .mpan-row:has(a[href="#review"]) .mpan-star'); await p.waitForTimeout(150);
  ok(await E(() => [...document.querySelectorAll('#shellPanel nav[aria-label="مفضلتي"] a')].some(a => a.getAttribute('href') === '#review')), 'pinned page appears under favourites');
  ok(await E(() => document.querySelector('#shellPanel nav[aria-label="مفضلتي"] .mpan-star').getAttribute('aria-pressed') === 'true'), 'favourite toggle exposes its state');
  await p.reload(); await p.waitForTimeout(900); await as('sup'); await go('dash');
  ok(await E(() => [...document.querySelectorAll('#shellPanel nav[aria-label="مفضلتي"] a')].some(a => a.getAttribute('href') === '#review')), 'favourites kept after reload');
  ok(await E(() => !document.querySelector('#shellPanel .mpan-tip')), 'pin hint hidden once there are favourites');
  await as('head'); await go('myday');
  ok(await E(() => !document.querySelector('#shellPanel nav[aria-label="مفضلتي"]')), 'favourites are per user');
  await as('sup'); await go('dash');
  await p.click('#shellPanel nav[aria-label="مفضلتي"] .mpan-star'); await p.waitForTimeout(150);
  ok(await E(() => !document.querySelector('#shellPanel nav[aria-label="مفضلتي"]')), 'favourite can be removed');

  // آخر ما زرت
  await go('archive'); await go('gov'); await go('myday');
  ok(await E(() => document.querySelectorAll('#shellPanel nav[aria-label="آخر ما زرت"] a').length >= 1), 'recent pages listed');
  ok(await E(() => ![...document.querySelectorAll('#shellPanel nav[aria-label="آخر ما زرت"] a')].some(a => a.classList.contains('on'))), 'current page not repeated in recent');

  // الصفحات المتقاربة: عنصر واحد في اللوحة وتبويبات أعلى الصفحة
  await as('admin'); await go('qrep');
  ok(await E(() => [...document.querySelectorAll('#shellTabs [role=tab]')].map(t => t.dataset.k).join() === 'reports,qrep,annual,exports'), 'reports grouped as tabs');
  ok(await E(() => document.querySelector('#shellTabs [role=tab][aria-selected=true]').dataset.k === 'qrep' && document.querySelector('#shellTabs [role=tablist]').getAttribute('aria-label') === 'التقارير الدورية'), 'selected tab and tablist label');
  ok(await E(() => document.querySelectorAll('#shellPanel .mpan-group[data-sec] .mpan-row a .mpan-count').length >= 1 && /التقارير الدورية/.test(document.querySelector('#shellPanel .mpan-group[data-sec]').textContent)), 'panel shows one entry for the group with a page count');
  await p.click('#shellTabs [data-k="annual"]'); await p.waitForTimeout(300);
  ok(await E(() => location.hash === '#annual' && document.querySelector('#shellTabs [aria-selected=true]').dataset.k === 'annual'), 'tab switches the page');
  await p.focus('#shellTabs [data-k="annual"]'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300);
  ok(await E(() => location.hash === '#exports'), 'arrow keys move between tabs');
  await go('dash'); await E(() => document.querySelector('#shellRail .mrail-btn[data-sec="reports"]').click()); await p.waitForTimeout(150);
  ok(await E(() => document.querySelector('#shellPanel .mpan-group[data-sec] a').getAttribute('href') === '#exports'), 'group entry reopens the last tab used');
  await go('dash');
  ok(await E(() => document.getElementById('shellTabs').childElementCount === 0), 'no tabs on single pages');
  await as('member'); await go('qrep');
  ok(await E(() => document.getElementById('shellTabs').childElementCount === 0), 'a group with one allowed page shows no tabs');

  // قسم بصفحة واحدة يفتحها مباشرة
  await as('member'); await go('myday');
  const single = await E(() => { const s = [...document.querySelectorAll('#shellRail .mrail-btn[data-sec]')].find(b => b.dataset.sec === 'gov'); if (!s) return null; s.click(); return true; });
  await p.waitForTimeout(300);
  ok(single && await E(() => location.hash === '#coi'), 'single-page section opens its page directly');

  // إخفاء اللوحة وإظهارها
  await as('sup'); await go('review');
  await p.click('#shellPanel .mpan-head .mpan-icon'); await p.waitForTimeout(150);
  ok(await E(() => document.querySelector('.app').classList.contains('shell-collapsed') && getComputedStyle(document.querySelector('.side')).display === 'none'), 'panel can be hidden for more room');
  await p.click('#shellRail .mrail-toggle'); await p.waitForTimeout(150);
  ok(await E(() => !document.querySelector('.app').classList.contains('shell-collapsed')), 'panel shown again');

  // البحث يفتح البحث الشامل الموجود
  await p.click('#shellPanel .mpan-search'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer input, #layer [role=combobox], #layer .cmdk')), 'search opens the global search');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);

  // الوصول بلوحة المفاتيح
  ok(await E(() => [...document.querySelectorAll('#shellRail .mrail-btn')].every(b => b.tagName === 'BUTTON' && b.getAttribute('aria-label'))), 'rail buttons are labelled buttons');

  // تسجيل الدخول: لا يظهر الشريط في صفحة الدخول
  await E(() => document.body.classList.add('landing')); await p.waitForTimeout(50);
  ok(await E(() => getComputedStyle(document.getElementById('shellRail')).display === 'none'), 'rail hidden on the landing page');
  await E(() => document.body.classList.remove('landing'));

  // ?noshell: القائمة السابقة تعمل كاحتياط
  const q = await b.newPage({ viewport: { width: 1280, height: 800 } }); q.on('pageerror', e => errs.push('noshell:' + e.message));
  await q.goto(URL + '?demo&noshell'); await q.waitForTimeout(900);
  ok(await q.evaluate(() => !document.getElementById('shellRail') && getComputedStyle(document.getElementById('nav')).display !== 'none' && document.querySelectorAll('#nav a').length > 5), 'old menu still works with ?noshell');

  // الجوال: شريط سفلي وورقة الأقسام
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); m.on('pageerror', e => errs.push('m:' + e.message));
  await m.goto(URL + '?demo'); await m.waitForTimeout(900);
  await m.evaluate(() => { setUser(S.users.find(u => u.role === 'sup').id); location.hash = 'review' }); await m.waitForTimeout(400);
  const bar = await m.evaluate(() => { const r = document.getElementById('shellRail').getBoundingClientRect(); return { bottom: Math.round(r.bottom), h: Math.round(r.height), n: document.querySelectorAll('#shellRail .mrail-btn').length }; });
  ok(bar.bottom === 844 && bar.h >= 56 && bar.n <= 5, 'mobile: bottom bar with up to 5 buttons ' + JSON.stringify(bar));
  ok(await m.evaluate(() => getComputedStyle(document.getElementById('shellPanel')).display === 'none'), 'mobile: side panel hidden');
  await m.tap('#shellRail .mrail > .mrail-btn'); await m.waitForTimeout(300);
  ok(await m.evaluate(() => document.querySelector('.msheet[role=dialog]')?.getAttribute('aria-modal') === 'true' && document.querySelectorAll('.msheet .mpan-row a').length > 8), 'mobile: "more" opens all sections');
  await m.keyboard.press('Escape'); await m.waitForTimeout(200);
  ok(await m.evaluate(() => !document.querySelector('.msheet')), 'mobile: sheet closes with Escape');
  await m.tap('#shellRail .mrail-btn[data-sec="ops"]'); await m.waitForTimeout(300);
  await m.tap('.msheet .mpan-row a'); await m.waitForTimeout(400);
  ok(await m.evaluate(() => !document.querySelector('.msheet') && /^#(programs|clubs|tasks|review|archive|snaps)$/.test(location.hash)), 'mobile: picking a page closes the sheet and opens it');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage23: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
