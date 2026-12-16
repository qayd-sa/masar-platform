// المرحلة 26: «أسبوعي» بـReact، والسحب والإفلات يعمل كما كان
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async (q, vp) => { const p = await b.newPage({ viewport: vp || { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /React view failed/.test(m.text())) errs.push('react: ' + m.text().slice(0, 160)); }); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  await E(() => { setUser(S.users.find(u => u.role === 'head').id); location.hash = 'planner'; }); await p.waitForTimeout(400);

  ok(await E(() => !!document.querySelector('#view .rv-root[data-view="planner"] .pl-week')), 'planner rendered by React');
  ok(await E(() => document.querySelectorAll('#view .pl-col').length === 7 && !!document.querySelector('#view .pl-col.today')), 'seven day columns with today marked');
  ok(await E(() => [...document.querySelectorAll('#view .pl-c')].every(c => c.getAttribute('draggable') === 'true' && (c.dataset.task || c.dataset.item))), 'every card is draggable with its id');

  // السحب من «بانتظار الجدولة» إلى يوم
  const trayN = await E(() => document.querySelectorAll('#view .pl-tray .pl-c').length);
  ok(trayN > 0, 'tasks waiting to be scheduled');
  const target = await E(() => [...document.querySelectorAll('#view .pl-col')].find(c => !c.classList.contains('today') && !c.classList.contains('wkend')).dataset.day);
  const tid = await E(() => document.querySelector('#view .pl-tray .pl-c').dataset.task);
  const colNode = await p.$(`#view .pl-col[data-day="${target}"]`);
  await p.dragAndDrop(`#view .pl-tray .pl-c[data-task="${tid}"]`, `#view .pl-col[data-day="${target}"] .pl-body`); await p.waitForTimeout(400);
  ok(await E(([t, d]) => ((plGet().sched || {})[t] || {}).d === d, [tid, target]), 'drop schedules the task on that day');
  ok(await E(([t, d]) => !!document.querySelector(`#view .pl-col[data-day="${d}"] .pl-c[data-task="${t}"]`) && !document.querySelector(`#view .pl-tray .pl-c[data-task="${t}"]`), [tid, target]), 'card moves from the tray to the day');
  ok(await colNode.evaluate(n => n.isConnected), 'columns are updated in place, not rebuilt');
  ok(await E(() => !document.querySelector('#view .pl-col.over')), 'drop highlight cleared');
  // إرجاعه إلى «بانتظار الجدولة»
  await p.dragAndDrop(`#view .pl-col[data-day="${target}"] .pl-c[data-task="${tid}"]`, '#view .pl-tray'); await p.waitForTimeout(400);
  ok(await E(t => !(plGet().sched || {})[t] && !!document.querySelector(`#view .pl-tray .pl-c[data-task="${t}"]`), tid), 'dragging back to the tray unschedules it');

  // إضافة عنصر شخصي بوقت ومدة، وحِمل اليوم
  await E(d => document.querySelector(`#view .pl-col[data-day="${d}"] [data-act="md-add"]`).click(), target); await p.waitForTimeout(250);
  await p.fill('#plX', 'اجتماع تخطيط React'); await p.selectOption('#plType', 'meet'); await p.fill('#plT', '10:00'); await p.fill('#plDur', '90');
  await p.click('[data-act="pl-save"]'); await p.waitForTimeout(350);
  ok(await E(d => [...document.querySelectorAll(`#view .pl-col[data-day="${d}"] .pl-c`)].some(c => /اجتماع تخطيط React/.test(c.textContent)), target), 'new item appears on its day');
  ok(await E(d => /1\.5 س|90 د/.test(document.querySelector(`#view .pl-col[data-day="${d}"] .pl-load`)?.textContent || ''), target), 'day load shows planned time');
  ok(await E(() => [...document.querySelectorAll('#view .pl-load')].every(x => x.getAttribute('title'))), 'day load explained on hover');

  // التنقل بين الأسابيع
  await p.click('#view [data-act="pl-week"][data-o="1"]'); await p.waitForTimeout(300);
  ok(await E(() => plWeekOff === 1 && /الأسبوع القادم/.test(document.querySelector('#view .ph').textContent) && !!document.querySelector('#view [data-act="pl-week"][data-o="0"]')), 'next week and back-to-today button');
  await p.click('#view [data-act="pl-week"][data-o="0"]'); await p.waitForTimeout(300);
  ok(await E(() => plWeekOff === 0 && !document.querySelector('#view [data-act="pl-week"][data-o="0"]')), 'back to this week');

  // الروابط داخل البطاقة
  await p.click('#view .pl-tray .pl-c [data-act="pl-sched"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'schedule link opens the scheduling dialog');
  await E(() => closeModal());

  // مطابقة المحتوى مع الصفحة السابقة لكل الأدوار التي ترى «أسبوعي»
  const q = await open('?demo&noshell');
  for (const role of ['admin', 'sup', 'head', 'member', 'auditor']) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(100); await pg.evaluate(() => { location.hash = 'planner' }); await pg.waitForTimeout(300);
      return pg.evaluate(() => { const V = document.getElementById('view').cloneNode(true); V.querySelectorAll('.pl-load').forEach(e => e.remove()); return V.textContent.replace(/\s+/g, ''); }); };
    const fresh = await open('?demo'); const [l, r] = [await txt(q), await txt(fresh)]; await fresh.close();
    ok(l === r, `${role}: same content as before`);
  }

  // الجوال
  const m = await open('?demo', { width: 390, height: 844 });
  await m.evaluate(() => { setUser(S.users.find(u => u.role === 'member').id); location.hash = 'planner'; }); await m.waitForTimeout(400);
  ok(await m.evaluate(() => !!document.querySelector('#view .rv-root .pl-week')), 'mobile: planner shown');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage26: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
