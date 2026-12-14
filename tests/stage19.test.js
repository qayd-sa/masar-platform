// المرحلة 19: حاسبة المؤشرات، الملف الشخصي والتحضير، لعبة الاستراحة
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };

  // محرك المعادلات
  ok(await E(() => { const P = kfParse('(بعدي − قبلي) ÷ قبلي'); return P.vars.length === 2 && kfEval(P, { v0: 80, v1: 50 }) === 0.6; }), 'growth formula');
  ok(await E(() => { const P = kfParse('Σ الساعات ÷ عدد الموظفين'); return P.vars[0].agg === 'sum' && kfEval(P, { v0: [10, 20, 30], v1: 3 }) === 20; }), 'sum list divided');
  ok(await E(() => kfEval(kfParse('متوسط الاستبيان'), { v0: '4, 5, 3' }) === 4), 'average of list');
  ok(await E(() => kfParse('المنجز ÷ (المخطط') === null && kfEval(kfParse('أ ÷ ب'), { v0: 1, v1: 0 }) === null), 'bad formula and divide by zero');
  ok(await E(() => kfCompute({ f: 'المنجز ÷ المخطط له', unit: '%' }, { v0: 13, v1: 20 }) === 65), 'percent KPI ×100');
  ok(await E(() => kfCompute({ f: 'أ ÷ ب × 100', unit: '%' }, { v0: 1, v1: 4 }) === 25), 'explicit ×100 not doubled');

  // الحاسبة في بطاقة المؤشر لمسؤول الإدارة
  const k = await E(() => { const k = S.kpis.find(x => x.id === 'K7.1'); k.f = 'المنجز ÷ المخطط له'; k.unit = '%'; const h = S.users.find(u => u.role === 'head' && u.dept === k.dept) || S.users.find(u => u.role === 'head'); k.dept = h.dept; setUser(h.id); return k.id; });
  await go('kpis'); await E(id => openKpi(id), k); await p.waitForTimeout(100);
  ok(await p.$('#kfBox') !== null, 'calculator appears in value form');
  ok(await E(() => document.getElementById('kvV').readOnly), 'value field is computed');
  await p.fill('#kf-v0', '30'); await p.fill('#kf-v1', '40');
  ok(await E(() => document.getElementById('kvV').value === '75'), 'value computed live: 75');
  await p.setInputFiles('#kvF', { name: 'proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await p.click('[data-act="kv-send"]'); await p.waitForTimeout(250);
  const v = await E(id => S.kpiVals.filter(x => x.kpi === id).at(-1), k);
  ok(v && v.value === 75 && v.raw && v.raw['المنجز|'] === 30 && v.raw['المخطط له|'] === 40, 'raw inputs stored with value');
  await as('sup'); await E(id => openKpi(id), k); await p.waitForTimeout(100);
  ok(await E(() => !!document.querySelector('.kf-raw') && /المنجز/.test(document.querySelector('.kf-raw').textContent)), 'approver sees the calculator inputs');
  ok(await p.$('.kf-edit') !== null, 'plan editor can set the formula');
  await p.click('.kf-edit summary'); await p.fill('#kfF', 'Σ المنجز ÷ المخطط له'); await p.click('[data-act="kf-save"]'); await p.waitForTimeout(100);
  ok(await E(id => kpiById(id).f === 'Σ المنجز ÷ المخطط له', k), 'formula saved');
  await as('member'); ok(await E(() => { closeModal(); openKpi('K7.1'); return !document.querySelector('.kf-edit'); }), 'member cannot edit formula');
  await E(() => closeModal());

  // الملف الشخصي
  await as('member'); ok(await E(() => navItems().some(x => x[0] === 'profile')), 'profile in menu');
  await go('profile'); ok((await E(() => document.getElementById('view').innerText)).includes('ملفي الشخصي'), 'profile page');
  await p.fill('#pfBio', 'أخصائية برامج بخبرة 6 سنوات'); await p.fill('#pfSkills', 'إدارة المشاريع، التحليل'); await p.click('[data-act="pf-save"]'); await p.waitForTimeout(150);
  ok(await E(() => pfRec().bio.startsWith('أخصائية') && pfRec().skills.length === 2), 'profile saved');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');
  await p.setInputFiles('#pfPhoto', { name: 'me.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(400);
  ok(await E(() => /^data:image\/jpeg/.test(pfRec().photo) && pfRec().photo.length < 60000 && !!document.querySelector('#avatar img')), 'photo resized and shown in header');
  await p.selectOption('#pfSt', 'meeting'); await p.click('[data-act="pf-status"]'); ok(await E(() => pfRec().status === 'meeting'), 'availability status');
  await E(() => { const u = curU(), d = rDateC(attNow()); S.checkins = (S.checkins || []).filter(c => c.id !== u.id + '|' + d); render(true); });
  await p.click('[data-act="ck-in"]'); ok(await E(() => !!ckRec(curU().id, rDateC(attNow()))), 'check-in');
  await p.click('[data-act="ck-out"]'); ok(await E(() => !!ckRec(curU().id, rDateC(attNow())).out), 'check-out');
  await p.selectOption('#pfTheme', 'dark'); await p.click('[data-act="pf-prefs"]'); ok(await E(() => document.documentElement.dataset.theme === 'dark'), 'dark theme');
  await p.selectOption('#pfTheme', 'auto'); await p.click('[data-act="pf-prefs"]');
  await as('exec'); await go('attendance'); ok((await E(() => document.getElementById('view').innerText)).includes('التحضير اليومي'), 'managers see daily check-ins');

  // لعبة الاستراحة
  await as('member'); await go('myday');
  await p.click('[data-act="md-tm-mode"][data-m="5"]'); await p.click('[data-act="md-tm-go"]'); await p.waitForTimeout(200);
  ok(await p.$('#pzBox') !== null, 'break opens puzzle');
  ok(await E(() => PZ.cells.length === 25 && !pzLit().solved), 'puzzle 5x5 not pre-solved');
  const solvable = await E(() => { const rots = m => [m, pzRot(m), pzRot(pzRot(m)), pzRot(pzRot(pzRot(m)))];
    const reach = PZ.cells.every((c, i) => rots(c.m).includes(PZ.sol[i])); const keep = PZ.cells.map(c => c.m);
    PZ.cells.forEach((c, i) => { c.m = PZ.sol[i]; }); const s = pzLit().solved; PZ.cells.forEach((c, i) => { c.m = keep[i]; }); return reach && s; });
  ok(solvable, 'puzzle is solvable');
  await p.click('[data-act="pz-lvl"]'); ok(await E(() => PZ.cells.length === 16), 'easy level 4x4');
  const before = await E(() => PZ.cells[0].m); await p.click('.pz-c[data-i="0"]'); ok(await E(b => PZ.cells[0].m === pzRot(b) && PZ.moves === 1, before), 'click rotates tile');
  await E(() => closeModal());
  ok(await E(() => document.getElementById('view').innerHTML.includes('data-act="md-pz"')), 'puzzle button in break timer');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage18: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
