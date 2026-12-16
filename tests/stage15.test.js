// المراحل 15–17: سجل المخاطر، اجتماعات المجلس، تعارض المصالح، المنح، الأثر، التقرير السنوي، المهام الفرعية، ترشيح الزملاء، مراجعة الخطة، صياغة الرد
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo&noshell'); // القائمة السابقة (الاحتياطية) تُختبر هنا، والجديدة في stage23 await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const asId = id => E(id => setUser(id), id);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);
  const nav = () => E(() => navItems().map(x => x[0]));

  // القوائم
  await as('exec'); let n = await nav(); ok(['risks', 'meetings', 'coi', 'grants', 'impact', 'annual', 'midreview'].every(k => n.includes(k)), 'exec menu has the new pages');
  await as('board'); n = await nav(); ok(['meetings', 'risks', 'coi', 'impact', 'annual'].every(k => n.includes(k)) && !n.includes('grants'), 'board menu');
  await as('donor'); n = await nav(); ok(n.includes('mygrant') && !n.includes('risks') && !n.includes('coi'), 'donor menu: own grant only');
  await as('member'); n = await nav(); ok(n.includes('coi') && !n.includes('meetings'), 'member menu');
  await as('exec'); await go('dash'); ok(await E(() => [...document.querySelectorAll('#nav a[data-g="gov"]')].some(a => a.getAttribute('href') === '#risks')), 'grouped under governance');
  ok(await E(() => navItems().some(x => x[0] === 'attendance' && x[1] === 'النشاط على المنصة')), 'attendance renamed to platform activity');

  // سجل المخاطر
  await go('risks'); ok((await txt()).includes('سجل المخاطر') && await E(() => document.querySelectorAll('.rk-cell').length === 25), 'risk register with 5x5 heat map');
  const before = await E(() => S.risks.length);
  await p.click('[data-act="rk-new"]'); await p.fill('#rkT', 'تعطل نظام الرواتب'); await p.selectOption('#rkP', '5'); await p.selectOption('#rkIm', '4'); await p.click('[data-act="rk-save"]');
  ok(await E(b => S.risks.length === b + 1 && rkScore(S.risks.at(-1).p, S.risks.at(-1).i) === 20, before), 'risk saved with score 20');
  ok(await E(() => S.notifs.some(x => x.to === 'exec' && /خطر حرج/.test(x.t))), 'critical risk notifies exec');
  await p.click('.rk-cell[data-k="5-4"]'); ok(await E(() => document.querySelectorAll('#view tbody tr').length === 1), 'heat map cell filters the table');
  await p.click('[data-act="rk-clear"]');
  const hd = await E(() => S.users.find(u => u.role === 'head' && u.dept === 'prj').id); await asId(hd); await go('risks');
  ok(await E(() => rkScope().every(r => uDepts(curU()).includes(r.dept) || r.owner === curU().id)), 'head sees own departments\' risks');

  // اجتماعات المجلس
  await as('exec'); await go('meetings'); ok((await txt()).includes('اجتماعات مجلس الإدارة'), 'meetings page');
  await p.click('[data-act="mt-new"]'); await p.fill('#mtD', await E(() => TODAY_S)); await p.click('[data-act="mt-save"]');
  const mid = await E(() => S.meetings.at(-1).id); ok(await E(id => S.meetings.find(m => m.id === id).agenda.length === 4, mid), 'meeting scheduled with default agenda');
  await E(id => mtView(id, 'att'), mid); for (const id of await E(() => mtBoard().map(u => u.id))) await p.click(`[data-act="mt-att"][data-u="${id}"][data-v="present"]`);
  ok(await E(id => mtQuorum(S.meetings.find(m => m.id === id)), mid), 'quorum computed');
  await p.click('[data-act="mt-held"]'); ok(await E(id => S.meetings.find(m => m.id === id).status === 'held', mid), 'meeting held');
  await p.click('[data-act="mt-send"]'); ok(await E(id => S.meetings.find(m => m.id === id).status === 'held', mid), 'minutes need text for every item');
  for (const el of await p.$$('[data-mt-min]')) await el.fill('نوقش البند وأُقر.');
  await p.fill('#mtDT', 'اعتماد خطة الحملة الشتوية'); await p.click('[data-act="mt-dec-add"]');
  await p.click('[data-act="mt-send"]'); ok(await E(id => S.meetings.find(m => m.id === id).status === 'minutes', mid), 'minutes sent to members');
  await E(() => closeModal());
  const bd = await E(() => mtBoard().map(u => u.id)); const decBefore = await E(() => S.decisions.length);
  for (const id of bd) { await asId(id); await go('meetings'); await E(m => mtView(m, 'sign'), mid); const btn = await p.$('[data-act="mt-sign"]'); if (btn) await btn.click(); await E(() => closeModal()); }
  ok(await E(id => S.meetings.find(m => m.id === id).status === 'approved', mid), 'members approve the minutes');
  ok(await E(([b, id]) => S.decisions.length === b + 1 && S.decisions.at(-1).mtg === id && S.decisions.at(-1).status === 'pending_exec', [decBefore, mid]), 'decision generated for exec assignment');
  await as('exec'); await go('decisions'); ok((await txt()).includes('من محضر'), 'decision shows its meeting source');

  // تعارض المصالح
  await as('member'); await go('coi'); ok((await txt()).includes('إقراري لسنة'), 'member sees own declaration form');
  const me = await E(() => S.uid); await E(id => { S.coi = S.coi.filter(x => x.uid !== id) }, me); await go('dash'); await go('coi');
  await p.click('[data-act="coi-sign"]'); ok(await E(id => !coiDecl(+TODAY_S.slice(0, 4), id), me), 'acknowledgement required');
  await p.check('#coiAck'); await p.click('[data-act="coi-sign"]'); ok(await E(id => coiDecl(+TODAY_S.slice(0, 4), id).has === false, me), 'declaration signed');
  await as('exec'); await go('coi'); ok((await txt()).includes('نسبة الاكتمال'), 'exec tracks completion');

  // الشاهد الآلي في التقييم الذاتي
  await as('exec'); await go('gov'); await E(() => { govSel.tab = 'sa'; govSel.std = 'comp'; render(true) });
  ok(await E(() => ['comp:53', 'comp:32', 'comp:41'].every(id => document.querySelector(`[data-gq="${id}"] .gv-auto`))), 'self-assessment shows platform evidence for risk, meetings and COI');

  // المنح
  await go('grants'); ok((await txt()).includes('إدارة المنح') && await E(() => document.querySelectorAll('.gr-card').length >= 3), 'grants page');
  await p.click('.gr-card'); ok(await E(() => !!document.querySelector('#layer .dlg') && /تقارير المانح/.test(document.querySelector('#layer').innerText)), 'grant detail');
  await E(() => closeModal());
  await as('donor'); await go('mygrant'); ok(await E(() => grList().every(g => g.donor === S.uid) && grList().length === 1), 'donor sees only own grant');

  // الأثر والتقرير الربعي والسنوي
  await as('exec'); await go('impact'); ok((await txt()).includes('قياس الأثر'), 'impact page');
  const q = await E(() => qOf(addD(TODAY_S, -91)));
  ok(await E(q => imQuarterHtml(q).includes('قصص النجاح'), q), 'approved stories feed the quarterly report');
  ok(await E(q => { const r = (S.qreps || []).find(x => x.q === q); return !r || qrReport(r).includes('الأثر وقصص النجاح') }, q), 'quarterly report section rendered');
  await go('annual'); ok((await txt()).includes('التقرير السنوي') && (await txt()).includes('الأرباع الأربعة'), 'annual report compiles quarters');
  await p.click('[data-act="ar-approve"]'); ok(await E(() => !arRec(+TODAY_S.slice(0, 4)) || arRec(+TODAY_S.slice(0, 4)).status !== 'approved'), 'cannot approve without a summary');

  // المهام الفرعية
  const tid = await E(() => S.tasks.find(t => t.checks).id); const asg = await E(id => S.tasks.find(t => t.id === id).asg, tid); await asId(asg);
  await E(id => openTask(id), tid); ok(await E(() => !!document.getElementById('ckBox') && document.querySelectorAll('.ck-it').length === 4), 'subtasks shown in the task');
  await p.fill('#ckNew', 'إرسال للمراجعة'); await p.press('#ckNew', 'Enter'); ok(await E(id => S.tasks.find(t => t.id === id).checks.length === 5, tid), 'subtask added');
  await p.check('.ck-it:nth-of-type(3) input'); ok(await E(id => ckProg(S.tasks.find(t => t.id === id)).d === 3, tid), 'progress updated');
  await E(() => closeModal());

  // ترشيح الزملاء
  await as('member'); await go('awards'); ok(await E(() => !!document.querySelector('.nm-card')), 'nomination card for staff');
  const other = await E(() => S.users.find(u => u.role === 'member' && u.id !== S.uid).id); await p.selectOption('#nmTo', other); await p.fill('#nmWhy', 'ساعدني في إنهاء التقرير قبل موعده');
  await p.click('[data-act="nm-save"]'); ok(await E(o => nmMine(curU()).to === o, other), 'nomination saved');
  ok(await E(() => AW_EMP_W.peer === 10 && Object.values(AW_EMP_W).reduce((a, b) => a + b, 0) === 100), 'peer weight 10% and weights sum to 100');
  ok(await E(o => awEmp(uById(o), TODAY_S.slice(0, 7)).c.peer === 1, other), 'peer score counts in the award');

  // مراجعة الخطة
  await as('exec'); await go('midreview'); ok((await txt()).includes('مراجعة الخطة منتصف المدة') && (await txt()).includes('النسخ المؤرّخة'), 'mid-term review page');
  ok(await E(() => /عُدّل/.test(document.getElementById('view').innerText)), 'changed targets flagged against the baseline version');
  await p.click('[data-act="mr-snap"]'); await p.click('[data-act="mr-snap-ok"]'); ok(await E(() => S.planVers.length === 2), 'dated version saved');

  // صياغة الرد
  const reply = await E(() => mlSmartLocal({ subject: 'موعد ورشة', from: 'a@x.sa', fromName: 'أحمد علي', preview: '' }, 'السلام عليكم، هل يمكن تأكيد الحضور؟ ومتى ترسلون المرفقات؟ الاجتماع يوم الأحد'));
  ok(/أهلًا أحمد/.test(reply) && /1\)/.test(reply) && /2\)/.test(reply) && /الأحد/.test(reply), 'local smart reply answers each question and the date');

  // الجوال
  await p.setViewportSize({ width: 390, height: 844 });
  for (const h of ['risks', 'meetings', 'grants', 'impact', 'midreview', 'coi']) { await go(h); ok(await E(() => document.documentElement.scrollWidth <= 392), h + ' fits a phone'); }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage15: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
