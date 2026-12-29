// المرحلة 34: قواعد الواجهة (قل الشيء مرة، اطرح ما لا معنى له، مسار واضح، سلوك متوقَّع، نظام واحد)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async q => { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  const as = async r => { await E(r => setUser(S.users.find(u => u.role === r).id), r); await p.waitForTimeout(120); };
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(300); };
  const shown = sel => E(s => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);

  // النصوص: الشرح خلف «؟» والسياق ظاهر
  await as('head'); await go('dept');
  ok(await shown('#view .ph p.ctx') && !(await shown('#view .ph p:not(.ctx)')), 'dept: context line shown, explanation hidden');
  ok(await E(() => document.querySelector('#view .ph p.ctx').textContent === deptName(S.dept)), 'dept: context is the department name');
  await p.click('#view .ph-help'); await p.waitForTimeout(100);
  ok(await shown('#view .ph p:not(.ctx)') && await E(() => document.querySelector('#view .ph-help').getAttribute('aria-expanded') === 'true'), 'help button reveals the explanation');
  await go('inits'); ok(!(await shown('#view .ph p:not(.ctx)')), 'help closes when moving to another page');
  await as('exec'); await go('depts');
  ok(await E(() => !!document.querySelector('#view .note.hint') && document.querySelector('#view .note.hint').offsetParent === null), 'secondary notes hidden until help is opened');
  await as('admin'); await go('snaps');
  ok(await E(() => !/JSON|snapshots/.test(document.getElementById('view').textContent)), 'no technical jargon on the snapshots page');
  ok(await E(() => !/MVP/.test(document.body.innerText)), 'no MVP label in the sidebar');

  // أقل: بطاقات صفرية مخفية، ولون للمعنى فقط، وشارات بلا نقطة
  await as('head'); await go('dept');
  ok(await E(() => ![...document.querySelectorAll('#view .stat .l')].some(l => /مُرجع للتعديل/.test(l.textContent)) || S.ev.some(e => e.status === 'returned' && acts().some(a => a.id === e.act && a.dept === S.dept))), 'dept: zero "returned" tile hidden');
  ok(await E(() => [...document.querySelectorAll('#view .stat .v')].every(v => !v.style.color || /bad|over|warn/.test(v.style.color))), 'stat numbers neutral unless alerting');
  ok(await E(() => { const x = document.querySelector('.pill'); return !x || getComputedStyle(x, '::before').display === 'none'; }), 'status pills have no decorative dot');
  ok(await E(() => { const x = document.querySelector('#view .pill.e-due'); return !x || getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)'; }), 'default status is plain text, not a badge');
  ok(await E(() => ![...document.querySelectorAll('#view .btn')].some(b => /^[+＋]\s/.test(b.textContent.trim()))), 'buttons have no + prefix');

  // مسار واضح: زر ممتلئ واحد على الأكثر في كل صفحة، ولكل دور
  const PRI = await E(() => getComputedStyle(document.querySelector('#view .btn.pri') || document.body).backgroundColor);
  const many = [];
  for (const r of ['admin', 'exec', 'sup', 'head', 'member', 'auditor', 'board', 'donor']) {
    await as(r);
    for (const v of await E(() => navItems().map(i => i[0]).filter(Boolean))) {
      await E(v => { location.hash = v }, v); await p.waitForTimeout(140);
      const n = await E(c => [...document.querySelectorAll('#view .btn')].filter(b => b.offsetParent !== null && getComputedStyle(b).backgroundColor === c).length, PRI);
      if (n > 1) many.push(r + ':' + v + '=' + n);
      if (await E(() => /[\u{1F300}-\u{1FAFF}]/u.test(document.getElementById('view').innerText))) many.push(r + ':' + v + ' emoji');
    }
  }
  ok(!many.length, 'one filled button and no emoji on every page: ' + many.slice(0, 6).join(', '));
  await as('admin'); await go('dash');
  ok(await E(() => { const n = document.querySelector('#nav a:not(.on)'), o = document.querySelector('#nav a.on'); return !n || !o || getComputedStyle(n).fontWeight === getComputedStyle(o).fontWeight; }), 'selected nav item keeps the same font weight');
  ok(await E(() => { const g = document.querySelector('#view .grid.g4'), s = document.querySelector('#view .start-card, #view .qr-banner'); return !s || (g.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'dashboard metrics come before banners');

  // سلوك: التبويب والتصفية في الرابط
  await go('planview');
  await p.click('#view [data-act="pv-tab"][data-t="kpis"]'); await p.waitForTimeout(250);
  ok(await E(() => location.hash === '#planview?t=kpis' && route() === 'planview'), 'tab kept in the link: ' + await E(() => location.hash));
  await p.click('#view [data-act="pv-tab"][data-t="map"]'); await p.waitForTimeout(250);
  ok(await E(() => location.hash === '#planview'), 'default tab keeps a clean link');
  await go('kpis');
  await p.click('#view .stat.act'); await p.waitForTimeout(250);
  const st = await E(() => kF.st);
  ok(st !== 'all' && await E(s => location.hash === '#kpis?st=' + s && document.querySelector('#view .stat.on') && document.getElementById('kfS').value === s, st), 'KPI tile filters the table and the filter goes in the link');
  const p2 = await open('?demo#planview?t=docs');
  await p2.evaluate(() => setUser(S.users.find(u => u.role === 'admin').id)); await p2.evaluate(() => { location.hash = 'planview?t=docs'; }); await p2.waitForTimeout(400);
  ok(await p2.evaluate(() => pvSel.tab === 'docs' && !!document.querySelector('#view [data-act="pv-tab"][data-t="docs"][aria-selected="true"]')), 'opening a shared link restores the tab');
  await p2.evaluate(() => { location.hash = 'expenses?t=req'; }); await p2.waitForTimeout(400);
  ok(await p2.evaluate(() => FS.tab === 'req' && route() === 'expenses'), 'expenses tab restored from the link');
  await p2.close();
  await go('kpis'); await E(() => { kF.st = 'all'; render(true); });
  await as('member'); await go('users');
  ok(await E(() => route() !== 'users' && location.hash === '#' + route()), 'forbidden link still corrected');

  // الصف القابل للنقر: سهم ظاهر
  await as('exec'); await go('depts');
  ok(await E(() => { const td = document.querySelector('#view tr[data-act] > td:last-child'); return !!td && getComputedStyle(td, '::after').content.includes('‹'); }), 'clickable rows show a visible cue');
  // الخط الأحادي للرموز
  await as('admin'); await go('kpis');
  ok(await E(() => { const c = document.querySelector('#view .code'); return !!c && /mono|Menlo|Consolas/i.test(getComputedStyle(c).fontFamily); }), 'codes use the monospace font');

  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`stage34: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
