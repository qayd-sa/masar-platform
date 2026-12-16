// المرحلة 14: تحسينات المراجعة: القائمة المجمّعة القابلة للطي، والبحث الشامل، و«ابدأ من هنا»
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo&noshell'); // القائمة السابقة (الاحتياطية) تُختبر هنا، والجديدة في stage23 await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };

  // القائمة المجمّعة
  await as('exec'); await go('dash');
  const g = await E(() => [...document.querySelectorAll('#nav .nav-g[data-g]')].map(x => x.dataset.g));
  ok(g.join() === 'day,boards,strat,ops,gov,help', 'exec navigation grouped into sections: ' + g.join());
  ok(await E(() => navItems().every(x => x[0]) && navItems()[0][0] === 'dash'), 'navItems order and landing unchanged for other code');
  ok(await E(() => document.querySelectorAll('#nav a').length === navItems().length), 'every page still in the menu');
  await p.click('[data-act="nav-fold"][data-g="gov"]');
  ok(await E(() => [...document.querySelectorAll('#nav a[data-g="gov"]')].every(a => a.hidden) && document.querySelector('[data-act="nav-fold"][data-g="gov"]').getAttribute('aria-expanded') === 'false'), 'section folds with aria-expanded');
  await go('qrep'); ok(await E(() => !document.querySelector('#nav a[href="#qrep"]').hidden), 'section of the active page stays open');
  await go('dash'); ok(await E(() => document.querySelector('#nav a[href="#qrep"]').hidden), 'fold remembered');
  await p.click('[data-act="nav-fold"][data-g="gov"]'); ok(await E(() => !document.querySelector('#nav a[href="#qrep"]').hidden), 'section unfolds');
  await as('donor'); ok(await E(() => !document.querySelector('#nav .nav-g[data-g]')), 'short menus stay flat'); // قائمة الموظف صارت 15 صفحة بعد «اجتماعات Teams» فتُجمَّع
  await as('admin'); ok(await E(() => [...document.querySelectorAll('#nav .nav-g[data-g]')].some(x => x.dataset.g === 'admin')), 'admin settings grouped');

  // البحث الشامل
  await as('exec'); await go('dash');
  ok(!!(await p.$('#cmdkBtn')), 'search button in the top bar');
  await p.keyboard.press('Control+k'); await p.waitForTimeout(100); ok(await E(() => document.activeElement && document.activeElement.id === 'cmdkQ'), 'Ctrl+K opens search with focus');
  ok(await E(() => CMDK.res.length > 0 && CMDK.res.every(r => r.k === 'page')), 'empty query lists pages');
  await p.keyboard.type('مؤشر الحوكمة'); await p.keyboard.type(''); await p.fill('#cmdkQ', 'التقرير الربعي'); await p.waitForTimeout(100);
  ok(await E(() => CMDK.res[0] && CMDK.res[0].k === 'page' && CMDK.res[0].t === 'التقرير الربعي'), 'pages ranked first');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); ok(await E(() => location.hash === '#qrep' && !document.querySelector('#layer .dlg')), 'Enter opens the result');
  await p.keyboard.press('Control+k'); await p.fill('#cmdkQ', 'شراكات المانحين'); await p.waitForTimeout(100);
  ok(await E(() => CMDK.res.some(r => r.k === 'init')), 'initiatives searchable');
  await p.keyboard.press('ArrowDown'); ok(await E(() => CMDK.i === Math.min(1, CMDK.res.length - 1)), 'arrow keys move the selection');
  await p.keyboard.press('Escape'); await E(() => closeModal());
  const tk = await E(() => { const t = S.tasks.find(x => x.dept === 'fin' && x.src !== 'gov'); return t.title });
  const hd = await E(() => S.users.find(u => u.role === 'head' && !uDepts(u).includes('fin')).id); await E(id => setUser(id), hd);
  ok(await E(t => !cmdkSearch(t).some(r => r.k === 'task' && r.t === t), tk), 'head does not find other departments\' tasks');
  await as('donor'); ok(await E(() => cmdkIndex().every(r => r.k === 'page')), 'donor search limited to own pages');

  // ابدأ من هنا
  await as('head'); await go('myday'); ok(await E(() => !!document.querySelector('.start-card') && document.querySelectorAll('.start-step').length === 3), 'start card with three role steps');
  ok(await E(() => [...document.querySelectorAll('.start-step')].every(a => navItems().some(x => '#' + x[0] === a.getAttribute('href')))), 'steps link to pages the role can open');
  await p.click('[data-act="start-hide"]'); ok(await E(() => !document.querySelector('.start-card')), 'start card dismissed');
  await go('dash'); ok(await E(() => !document.querySelector('.start-card')), 'stays dismissed');

  // تصحيح توزيع الحوكمة
  ok(await E(() => govDept('إعداد التقرير السنوي لأعمال المجلس للسنة المنتهية') === 'exc' && govDept('تحديث سجل البرامج والأنشطة في الجمعية للاعمال المنفذة في الربع الأول') === 'prj' && govDept('إعداد لائحة السياسات المالية') === 'fin'), 'governance routing no longer confuses «الأعمال» with finance');

  await as('exec'); await p.setViewportSize({ width: 390, height: 844 }); await go('dash'); await p.keyboard.press('Control+k'); await p.waitForTimeout(100);
  ok(await E(() => document.documentElement.scrollWidth <= 392), 'search fits a phone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage14: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
