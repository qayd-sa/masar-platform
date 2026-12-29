// المرحلة 28: صفحات الحوكمة بـReact
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async (q, vp) => { const p = await b.newPage({ viewport: vp || { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /React view failed/.test(m.text())) errs.push('react: ' + m.text().slice(0, 200)); }); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  const as = async r => { await E(r => setUser(S.users.find(u => u.role === r).id), r); await p.waitForTimeout(120); };
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(300); };
  const isReact = v => E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v);

  for (const [r, v] of [['sup', 'gov'], ['exec', 'decisions'], ['sup', 'meetings'], ['sup', 'risks'], ['sup', 'coi'], ['auditor', 'ia'], ['auditor', 'revnotes'], ['admin', 'audit'], ['board', 'ia'], ['board', 'meetings']]) {
    await as(r); await go(v); ok(await isReact(v), `${r}/${v}: rendered by React`);
  }

  // الحوكمة: التبويبات والتقييم الذاتي
  await as('sup'); await go('gov');
  await p.click('#view [data-act="gov-tab"][data-t="plan"]'); await p.waitForTimeout(250);
  ok(await E(() => govSel.tab === 'plan' && document.querySelector('#view [role="tab"][aria-selected="true"]').dataset.t === 'plan'), 'gov: annual plan tab');
  const d0 = await E(() => DEPTS[1].id);
  await p.selectOption('#govFD', d0); await p.waitForTimeout(250);
  ok(await E(d => govSel.dept === d && document.getElementById('govFD').value === d, d0), 'gov: department filter kept after re-render');
  await p.selectOption('#govFD', ''); await p.waitForTimeout(200);
  await p.click('#view [data-act="gov-tab"][data-t="sa"]'); await p.waitForTimeout(250);
  const qid = await E(() => document.querySelector('#view .gv-q1:not(.a-yes)').dataset.gq);
  const card = await p.$(`#view .gv-q1[data-gq="${qid}"]`);
  await p.click(`#view [data-act="gov-ans"][data-id="${qid}"][data-v="yes"]`); await p.waitForTimeout(250);
  ok(await E(id => (govSA(govSel.y).ans[id] || {}).a === 'yes' && document.querySelector(`#view .gv-q1[data-gq="${id}"]`).classList.contains('a-yes') && document.querySelector(`#view [data-act="gov-ans"][data-id="${id}"][data-v="yes"]`).getAttribute('aria-pressed') === 'true', qid), 'gov: answering a question updates its card');
  ok(await card.evaluate(n => n.isConnected), 'gov: question card updated in place');
  await p.click('#view [data-act="gov-std"][data-k="res"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#view .gv-ring') && document.querySelectorAll('#view .gv-std-list .gv-std').length === 5), 'gov: results view');
  await p.click('#view [data-act="gov-std"][data-k="fperf"]'); await p.waitForTimeout(250);
  ok(await E(() => document.querySelectorAll('#view [data-gov-fin]').length > 3), 'gov: financial inputs view');

  // القرارات: اسم المحضر الصحيح لكل قرار
  await as('exec'); await go('decisions');
  ok(await E(() => (S.decisions || []).filter(d => d.mtg).every(d => { const m = S.meetings.find(x => x.id === d.mtg); return [...document.querySelectorAll('#view .it, #view tr')].some(el => el.textContent.includes(d.text) && el.textContent.includes(m.title)); })), 'decisions: each minutes-based decision names its own meeting');

  // الاجتماعات
  await as('sup'); await go('meetings');
  await p.click('#view .mt-card'); await p.waitForTimeout(300);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'meetings: card opens the meeting');
  await E(() => closeModal());

  // المخاطر: خريطة المخاطر والتصفية
  await go('risks');
  const cell = await E(() => [...document.querySelectorAll('#view .rk-cell')].find(c => c.textContent.trim())?.dataset.k);
  await p.click(`#view .rk-cell[data-k="${cell}"]`); await p.waitForTimeout(250);
  ok(await E(k => rkF.cell === k && document.querySelector(`#view .rk-cell[data-k="${k}"]`).classList.contains('on') && [...document.querySelectorAll('#view tr[data-act="rk-open"]')].every(r => { const x = S.risks.find(y => y.id === r.dataset.id); return x.p + '-' + x.i === k; }), cell), 'risks: heat-map cell filters the register');
  await p.click('#view [data-act="rk-clear"]'); await p.waitForTimeout(250);
  await p.selectOption('#rkFS', 'open'); await p.waitForTimeout(250);
  ok(await E(() => rkF.st === 'open' && document.getElementById('rkFS').value === 'open'), 'risks: status filter');
  await p.click('#view [data-act="rk-clear"]'); await p.waitForTimeout(200);
  await p.click('#view tr[data-act="rk-open"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'risks: row opens the risk');
  await E(() => closeModal());

  // تعارض المصالح: الإفصاح والتوقيع
  await as('head'); await go('coi');
  if (await E(() => !!document.querySelector('#view [data-act="coi-has"]'))) {
    await p.click('#view [data-act="coi-has"][data-v="1"]'); await p.waitForTimeout(200);
    await p.click('#view [data-act="coi-add"]'); await p.waitForTimeout(200);
    await p.fill('#view input[data-coi="0"][data-f="party"]', 'شركة اختبار'); await p.waitForTimeout(50);
    await p.check('#coiAck');
    await p.click('#view [data-act="coi-sign"]'); await p.waitForTimeout(300);
    ok(await E(() => { const d = coiDecl(coiY || +TODAY_S.slice(0, 4), curU().id); return d && d.has && d.items.some(i => i.party === 'شركة اختبار'); }), 'coi: disclosure signed through the platform');
  } else ok(true, 'coi: no open campaign for this role');

  // المراجعة الداخلية: التبويبات
  await as('auditor'); await go('ia');
  await p.click('#view [data-act="ia-tab"][data-t="reports"]'); await p.waitForTimeout(250);
  ok(await E(() => iaTab === 'reports' && !!document.querySelector('#view .ia-reps')), 'ia: reports tab');
  await p.click('#view [data-act="ia-tab"][data-t="tasks"]'); await p.waitForTimeout(250);

  // مطابقة المحتوى مع الصفحات السابقة في حالات متعددة
  const states = [['sup', 'gov', 'over'], ['sup', 'gov', 'plan'], ['sup', 'gov', 'sa'], ['head', 'gov', 'over'], ['sup', 'risks'], ['admin', 'meetings'], ['board', 'meetings'], ['sup', 'coi'], ['auditor', 'ia', 'tasks'], ['auditor', 'ia', 'reports'], ['board', 'ia'], ['auditor', 'revnotes'], ['admin', 'audit']];
  for (const [role, v, tab] of states) {
    const txt = async pg => { await pg.evaluate(r => setUser(S.users.find(u => u.role === r).id), role); await pg.waitForTimeout(80);
      await pg.evaluate(([v, tab]) => { if (v === 'gov' && tab) govSel.tab = tab; if (v === 'ia' && tab) iaTab = tab; location.hash = v; }, [v, tab]); await pg.waitForTimeout(250);
      await pg.evaluate(() => render(true)); await pg.waitForTimeout(80);
      return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة')); };
    const l = await open('?demo&noshell'), r = await open('?demo');
    const [x, y] = [await txt(l), await txt(r)]; await l.close(); await r.close();
    let i = 0; while (i < x.length && x[i] === y[i]) i++;
    ok(x === y, `${role}/${v}${tab ? '/' + tab : ''}: same content as before` + (x === y ? '' : ` @${i} L«${x.slice(i - 20, i + 40)}» R«${y.slice(i - 20, i + 40)}»`));
  }

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage28: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
