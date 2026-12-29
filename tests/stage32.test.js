// المرحلتان 32–33: صفحات التشغيل والفريق، والأرشيف والاستيراد والطلبات والملف الشخصي بـReact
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
  const VIEWS = { admin: ['grants', 'expenses', 'awards', 'attendance', 'support', 'archive', 'import', 'inbox', 'profile', 'training'], head: ['team', 'inbox'], donor: ['mygrant', 'survey'], exec: ['surveys'] };
  for (const [r, vs] of Object.entries(VIEWS)) { await as(r); for (const v of vs) { await go(v); ok(await E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v), `${r}:${v} rendered by React`); } }

  // المصروفات: كل التبويبات والتصفية بالنوع
  await as('admin'); await go('expenses');
  const tabs = await E(() => [...document.querySelectorAll('#view [data-act="fx-tab"]')].map(b => b.dataset.v));
  for (const t of tabs) { await p.click(`#view [data-act="fx-tab"][data-v="${t}"]`); await p.waitForTimeout(200); ok(await E(t => FS.tab === t && document.querySelector(`#view [data-act="fx-tab"][data-v="${t}"]`).classList.contains('on') && document.querySelector('#view .rv-root').textContent.length > 200, t), 'expenses: tab ' + t); }
  await p.click('#view [data-act="fx-tab"][data-v="over"]'); await p.waitForTimeout(150);
  const ty = await E(() => Object.keys(BTYPE)[0]);
  await p.selectOption('#fxType', ty); await p.waitForTimeout(250);
  ok(await E(t => FS.type === t && document.getElementById('fxType').value === t, ty), 'expenses: type filter');
  await p.selectOption('#fxType', ''); await p.waitForTimeout(150);

  // التكريم: الربع والفترة
  await go('awards');
  await p.click('#view [data-act="aw-t"][data-t="q"]'); await p.waitForTimeout(250);
  ok(await E(() => awSel.t === 'q' && /الربع/.test(document.querySelector('#view .aw-k').textContent)), 'awards: quarter tab');
  await p.click('#view [data-act="aw-t"][data-t="m"]'); await p.waitForTimeout(200);

  // الدعم: طلب جديد يظهر، والتصفية
  await go('support');
  await p.selectOption('#tkFst', 'all'); await p.waitForTimeout(200);
  ok(await E(() => tkF.st === 'all' && document.getElementById('tkFst').value === 'all'), 'support: status filter');
  await p.click('#view [data-act="tk-new"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'support: new ticket dialog'); await E(() => closeModal());

  // التدريب: البحث يحافظ على التركيز ويفتح النتائج
  await go('training');
  await p.click('#trQ'); await p.keyboard.type('شاهد'); await p.waitForTimeout(700);
  ok(await E(() => document.activeElement.id === 'trQ' && document.querySelectorAll('#view details.tr-l').length > 0 && [...document.querySelectorAll('#view details.tr-l')].every(d => d.open)), 'training: search filters, opens results, keeps focus');
  await E(() => { trF = ''; render(true); }); await p.waitForTimeout(150);
  const k = await E(() => document.querySelector('#view [data-act="tr-done"]').dataset.k);
  await p.click(`#view [data-act="tr-done"][data-k="${k}"]`); await p.waitForTimeout(250);
  ok(await E(k => !!(plGet().train || {})[k], k), 'training: lesson marked done');

  // الأرشيف: التصفية بالشهر
  await go('archive');
  const m = await E(() => [...document.querySelectorAll('#archM option')].map(o => o.value).find(v => v !== 'all'));
  await p.selectOption('#archM', m); await p.waitForTimeout(250);
  ok(await E(m => archM === m && document.getElementById('archM').value === m && /مجلد/.test(document.querySelector('#view [data-act="arch-zip"]').textContent), m), 'archive: month filter');
  await p.selectOption('#archM', 'all'); await p.waitForTimeout(150);

  // الاستيراد: لصق صفوف وفحصها، والنص يبقى بعد إعادة العرض
  await go('import');
  const row = await E(() => ['مهمة من اختبار React', DEPTS[0].name, S.users.find(u => u.dept === DEPTS[0].id).name, '2026-12-30'].join('\t'));
  await p.fill('#impPaste', row); await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(r => document.getElementById('impPaste').value === r, row), 'import: pasted rows survive a re-render');
  await p.click('#view [data-act="imp-paste"]'); await p.waitForTimeout(400);
  ok(await E(() => !!impPreview && !!document.querySelector('#impPrev') && /مهمة من اختبار React/.test(document.getElementById('impPrev').textContent)), 'import: preview checked and shown');
  await p.click('#view [data-act="imp-cancel"]'); await p.waitForTimeout(200);
  ok(await E(() => !impPreview && !document.querySelector('#impPrev')), 'import: cancel clears the preview');

  // الملف الشخصي: حفظ النبذة والحالة
  await go('profile');
  await p.fill('#pfBio', 'نبذة من اختبار React'); await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(() => document.getElementById('pfBio').value === 'نبذة من اختبار React'), 'profile: typed bio survives a re-render');
  await p.click('#view [data-act="pf-save"]'); await p.waitForTimeout(500);
  ok(await E(() => pfRec(curU().id).bio === 'نبذة من اختبار React' && document.getElementById('pfBio').value === 'نبذة من اختبار React'), 'profile: bio saved');
  const s1 = await E(() => Object.keys(PF_ST)[0]);
  await p.selectOption('#pfSt', s1); await p.click('#view [data-act="pf-status"]'); await p.waitForTimeout(400);
  ok(await E(s => pfRec(curU().id).status === s && !!document.querySelector('#view .pf-hd .pill'), s1), 'profile: availability status saved and shown');

  // الطلبات: مسؤول الإدارة يعتمد طلبًا بانتظاره
  await as('head'); await go('inbox');
  const qid = await E(() => { const b = document.querySelector('#view [data-act="q-ok"]'); return b && b.dataset.id; });
  if (qid) { await p.click(`#view [data-act="q-ok"][data-id="${qid}"]`); await p.waitForTimeout(400); await E(() => { const b = document.querySelector('#layer .dlg .btn.pri'); b && b.click(); }); await p.waitForTimeout(300);
    ok(await E(id => S.reqs.find(q => q.id === id).status !== 'pending', qid), 'inbox: request decided'); }
  else ok(true, 'inbox: nothing pending for head');

  // المانح: تقييم التنفيذ
  await as('donor'); await go('survey');
  for (let i = 0; i < await E(() => SURVEY_Q.length); i++) await p.click(`#svForm label:has(> input[name="q${i}"][value="9"])`);
  await p.click('#svForm button[type=submit]'); await p.waitForTimeout(400);
  ok(await E(() => S.surveys.some(s => s.by === curU().id && s.month === svMonth && s.a.every(v => v === 9)) && document.querySelector('#svForm input[name="q0"][value="9"]').checked), 'survey: rating saved and shown');

  // مطابقة المحتوى مع الصفحات السابقة في حالات متعددة
  const STATES = [['admin', 'expenses', 'FS.tab="bgs"'], ['admin', 'expenses', 'FS.tab="req"'], ['admin', 'expenses', 'FS.tab="tx"'], ['admin', 'expenses', 'FS.tab="month"'], ['admin', 'expenses', 'FS.tab="depts"'], ['admin', 'expenses', 'FS.tab="feed"'],
    ['head', 'expenses', 'FS.tab="over"'], ['admin', 'expenses', 'FS.sel=BG()[0]&&BG()[0].id'], ['admin', 'awards', 'awSel.t="y";awSel.p=null'], ['exec', 'awards', 'awSel.t="q";awSel.p=null'], ['member', 'awards', ''],
    ['admin', 'support', 'tkF.st="all"'], ['admin', 'training', 'trF="اعتماد"'], ['admin', 'archive', 'archM=[...new Set(S.ev.map(e=>mKey(e.at)))].sort()[0]'], ['sup', 'import', 'impPreview=parseRows([["اسم المهمة","الإدارة","المسؤول","تاريخ الاستحقاق"],["تجربة",DEPTS[0].name,"",""]],"تجربة")'],
    ['exec', 'inbox', ''], ['member', 'inbox', ''], ['donor', 'mygrant', ''], ['admin', 'surveys', '']];
  const l = await open('?demo&noshell'), r = await open('?demo');
  for (const [role, v, setup] of STATES) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(80); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(200);
      await pg.evaluate(s => { (0, eval)(s); render(true); }, setup); await pg.waitForTimeout(250);
      return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة').replace(/\d\d:\d\d/g, 'T').replace(/undefined/g, '')); }; // الصفحة السابقة كانت تكتب undefined لمسار ملف مهمة بلا مسار
    const lt = await txt(l), rt = await txt(r);
    ok(lt === rt && lt.length > 50, `${role}:${v} [${setup}] same content as before`);
    if (lt !== rt) { let i = 0; while (lt[i] === rt[i]) i++; console.log('   L', lt.slice(i - 30, i + 50), '\n   R', rt.slice(i - 30, i + 50)); }
  }
  await l.close(); await r.close();

  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`stage32-33: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
