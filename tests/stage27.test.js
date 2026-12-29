// المرحلة 27: «بريدي» و«اجتماعات Teams» بـReact (الإطار والقوائم)، والقارئ والنماذج من المنصة
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async (q, vp) => { const p = await b.newPage({ viewport: vp || { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /React view failed/.test(m.text())) errs.push('react: ' + m.text().slice(0, 160)); }); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  await E(() => { setUser(S.users.find(u => u.role === 'sup').id); location.hash = 'mail'; }); await p.waitForTimeout(400);

  // البريد قبل الربط
  ok(await E(() => !!document.querySelector('#view .rv-root[data-view="mail"] .ml-connect [data-act="ml-connect"]')), 'mail: connect card rendered by React');
  await p.click('[data-act="ml-connect"]'); await p.waitForTimeout(800);
  ok(await E(() => ML.on && document.querySelectorAll('#view [data-act="ml-open"]').length > 0), 'mail: messages listed after connecting');
  ok(await E(() => document.querySelectorAll('#view .mx-fold [data-act="mx-folder"]').length === MX_FOLDERS.length && document.querySelector('#view .mx-f.on').getAttribute('aria-current') === 'true'), 'mail: folders with the current one marked');
  // فتح رسالة وقراءتها
  const first = await E(() => document.querySelector('#view [data-act="ml-open"]').dataset.id);
  const listNode = await p.$('#view .ml-list');
  await p.click('#view [data-act="ml-open"]'); await p.waitForTimeout(600);
  ok(await E(id => ML.sel === id && document.querySelector('#view .ml-it.on').dataset.id === id && document.getElementById('mlRead').textContent.trim().length > 20, first), 'mail: opening a message shows it in the reader');
  ok(await listNode.evaluate(n => n.isConnected), 'mail: list kept in place, not rebuilt');
  // البحث: النص والتركيز يبقيان
  await p.fill('#mlQ', 'اجتماع'); await p.waitForTimeout(700);
  ok(await E(() => ML.q === 'اجتماع' && document.getElementById('mlQ').value === 'اجتماع' && document.activeElement.id === 'mlQ'), 'mail: search keeps text and focus while filtering');
  const nq = await E(() => document.querySelectorAll('#view [data-act="ml-open"]').length);
  await p.fill('#mlQ', ''); await p.waitForTimeout(700);
  ok(nq < await E(() => document.querySelectorAll('#view [data-act="ml-open"]').length), 'mail: search narrows the list');
  // المؤشرات تصفّي
  await p.click('#view [data-act="ml-f"][data-f="unread"]'); await p.waitForTimeout(300);
  ok(await E(() => ML.filter === 'unread' && document.querySelector('#view [data-act="ml-f"][data-f="unread"]').classList.contains('on')), 'mail: unread filter');
  await p.click('#view [data-act="ml-f"][data-f="all"]'); await p.waitForTimeout(300);
  // المجلدات
  await p.click('#view [data-act="mx-folder"][data-f="sentitems"]'); await p.waitForTimeout(600);
  ok(await E(() => ML.folder === 'sentitems' && !document.querySelector('#view .gv-kpis') && /إلى:/.test(document.querySelector('#view .ml-list').textContent)), 'mail: sent folder shows recipients');
  await p.click('#view [data-act="mx-folder"][data-f="inbox"]'); await p.waitForTimeout(500);
  // المنشئ نافذة المنصة
  await p.click('#view [data-act="mc-open"][data-mode="new"]'); await p.waitForTimeout(400);
  ok(await E(() => !!document.querySelector('#layer .mc-dlg #mcBody')), 'mail: new message opens the composer');
  await E(() => { const d = document.querySelector('#layer [data-act="mc-discard"]'); d && d.click(); }); await p.waitForTimeout(300);
  await E(() => { const c = document.querySelector('#layer .dlg'); if (c) closeModal(); });

  // Teams
  await E(() => { location.hash = 'teams'; }); await p.waitForTimeout(400);
  ok(await E(() => !!document.querySelector('#view .rv-root[data-view="teams"] [data-act="tms-connect"]')), 'teams: connect card rendered by React');
  await p.click('[data-act="tms-connect"]'); await p.waitForTimeout(800);
  ok(await E(() => TMS.on && document.querySelectorAll('#view .tms-it').length > 0 && document.querySelectorAll('#view .tms-day h3').length > 0), 'teams: meetings grouped by day');
  ok(await E(() => document.querySelectorAll('#view .tms-seg [role="tab"]').length === TMS_RL.length && document.querySelector('#view .tms-seg [aria-selected="true"]').dataset.r === TMS.range), 'teams: range tabs with the selected one marked');
  await p.click('#view .tms-it [data-act="tms-open"]'); await p.waitForTimeout(600);
  ok(await E(() => !!TMS.sel && document.querySelector('#view .tms-it.on') && document.getElementById('tmsRead').textContent.trim().length > 20), 'teams: opening a meeting shows its details');
  await p.click('#view [data-act="tms-r"][data-r="pending"]'); await p.waitForTimeout(300);
  ok(await E(() => TMS.range === 'pending' && [...document.querySelectorAll('#view .tms-it')].every(x => x.classList.contains('pend'))), 'teams: pending invitations filter');
  await p.click('#view .qr-tools [data-act="tms-new"]'); await p.waitForTimeout(400);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'teams: schedule meeting opens the form');
  await E(() => closeModal());

  // مطابقة المحتوى مع الصفحات السابقة (قبل الربط وبعده ومع فتح عنصر)
  const txt = async (pg, v, stage) => {
    await pg.evaluate(() => setUser(S.users.find(u => u.role === 'head').id)); await pg.waitForTimeout(100);
    await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(300);
    if (stage) await pg.evaluate(async ([v, stage]) => { if (v === 'mail') await mlLoad(true); else await tmsLoad(true); render(true); await new Promise(r => setTimeout(r, 400));
      if (stage === 'open') { document.querySelector(v === 'mail' ? '[data-act="ml-open"]' : '[data-act="tms-open"]').click(); await new Promise(r => setTimeout(r, 500)); } }, [v, stage]);
    return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة'));
  };
  for (const v of ['mail', 'teams']) for (const stage of ['', 'list', 'open']) {
    const l = await open('?demo&noshell'), r = await open('?demo');
    const [a1, b1] = [await txt(l, v, stage), await txt(r, v, stage)]; await l.close(); await r.close();
    ok(a1 === b1, `${v}${stage ? ' (' + stage + ')' : ''}: same content as before`); if (a1 !== b1) { let i = 0; while (a1[i] === b1[i]) i++; console.log('   L', a1.slice(i - 30, i + 60), '\n   R', b1.slice(i - 30, i + 60)); }
  }

  // الجوال
  const m = await open('?demo', { width: 390, height: 844 });
  await m.evaluate(async () => { setUser(S.users.find(u => u.role === 'member').id); location.hash = 'mail'; await mlLoad(true); render(true); }); await m.waitForTimeout(600);
  ok(await m.evaluate(() => !!document.querySelector('#view .rv-root .ml-list') && document.documentElement.scrollWidth <= 392), 'mobile: mail fits the width');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage27: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
