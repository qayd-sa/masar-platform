// المرحلة 21: مراجعة تجربة الاستخدام: الصلاحيات في الروابط، وعنوان الصفحة، والنوافذ، والاتصال، والشريط العلوي
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?demo';
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };

  // رابط خارج صلاحية الدور
  await as('member'); await go('users');
  ok(await E(() => location.hash === '#' + route() && route() !== 'users'), 'forbidden link is corrected to the role landing page');
  ok(await E(() => /غير متاحة لدورك/.test((document.querySelector('.toast') || {}).textContent || '')), 'user is told the page is not available for the role');
  await as('admin'); await go('users');
  ok(await E(() => location.hash === '#users' && route() === 'users'), 'allowed link stays as is');

  // عنوان المتصفح
  await as('exec'); await go('kpis');
  ok((await p.title()) === 'المؤشرات الاستراتيجية · مَسار', 'browser title follows the page: ' + await p.title());
  await go('gov'); ok((await p.title()) === 'الحوكمة · مَسار', 'title updates on navigation');

  // النوافذ
  await go('kpis');
  const opener = await E(() => { const e = [...document.querySelectorAll('#view [data-act]')].find(e => /kpi/.test(e.dataset.act) && e.offsetParent); e.focus(); e.click(); return e.dataset.act; });
  await p.waitForTimeout(200);
  ok(await E(() => { const d = document.querySelector('#layer .dlg'); return d && d.getAttribute('role') === 'dialog' && d.getAttribute('aria-modal') === 'true' && !!d.getAttribute('aria-labelledby') && !!document.getElementById(d.getAttribute('aria-labelledby')); }), 'dialog is labelled for screen readers');
  for (let i = 0; i < 40; i++) await p.keyboard.press('Tab');
  ok(await E(() => document.querySelector('#layer .dlg').contains(document.activeElement)), 'Tab stays inside the dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok(await E(a => !document.querySelector('#layer .dlg') && document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act === a, opener), 'focus returns to the button that opened the dialog');

  // صفوف قابلة للنقر تصل إليها لوحة المفاتيح
  ok(await E(() => [...document.querySelectorAll('#view tr[data-act]')].every(r => r.tabIndex === 0 && r.getAttribute('role') === 'button')), 'clickable table rows are focusable buttons');
  await E(() => { const r = document.querySelector('#view tr[data-act="kpi-open"]'); r.focus(); });
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'Enter on a focused row opens it');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);

  // تخطَّ إلى المحتوى
  ok(await E(() => document.body.firstElementChild.classList.contains('skip-link')), 'skip link is the first focusable element');
  await E(() => document.querySelector('.skip-link').click());
  ok(await E(() => document.activeElement && document.activeElement.id === 'view'), 'skip link moves focus to the content');

  // الاتصال
  await p.context().setOffline(true); await E(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(100);
  ok(await E(() => /لا يوجد اتصال/.test((document.getElementById('netBar') || {}).textContent || '')), 'offline bar appears');
  await p.context().setOffline(false); await E(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(100);
  ok(await E(() => /عاد الاتصال/.test((document.getElementById('netBar') || {}).textContent || '')), 'back-online message');
  await p.waitForTimeout(2700); ok(await E(() => !document.getElementById('netBar')), 'online message disappears');

  // مكتبة خارجية لم تُحمَّل
  const before = errs.length;
  await E(() => { const s = document.createElement('script'); s.src = 'https://invalid.invalid/xlsx.full.min.js'; const pr = new Promise((res, rej) => { s.onerror = rej; }); document.head.appendChild(s); pr.then(() => {}); });
  await p.waitForTimeout(800);
  ok(errs.length === before, 'failed library load does not surface as a page error');
  ok(await E(() => /تعذّر تحميل مكتبة Excel/.test((document.querySelector('.toast') || {}).textContent || '')), 'user is told the Excel library could not load');

  // مهام توضيحية للموظف
  await as('member'); await go('myday');
  ok(await E(() => S.tasks.filter(t => t.asg === curU().id && t.status === 'open' && t.due >= '2026-10-04' && t.due <= '2026-10-10').length >= 2), 'demo member has tasks due this week');
  ok(await E(() => !/لا مهام مستحقة هذا الأسبوع/.test(document.getElementById('view').innerText)), 'My Day week card is not empty for the demo member');
  ok(await E(() => S.tasks.filter(t => /^D21/.test(t.id)).length === 4), 'demo tasks added once');
  await go('dash'); await go('myday'); ok(await E(() => S.tasks.filter(t => /^D21/.test(t.id)).length === 4), 'demo tasks not duplicated on re-render');

  // الشريط العلوي لا ينكسر إلى سطرين
  for (const [w, r] of [[1024, 'exec'], [1280, 'admin'], [1440, 'admin'], [1600, 'member']]) {
    await p.setViewportSize({ width: w, height: 800 }); await as(r); await p.waitForTimeout(120);
    const h = await E(() => Math.round(document.querySelector('.top').getBoundingClientRect().height));
    ok(h < 80, `top bar stays on one line at ${w}px for ${r} (${h}px)`);
  }
  await p.setViewportSize({ width: 1366, height: 900 });
  ok(await E(() => !!document.querySelector('#userSel') && document.querySelector('label[for=userSel]') !== null), 'user switcher keeps its label for assistive technology');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage21: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
