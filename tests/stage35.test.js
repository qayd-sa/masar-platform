// المرحلة 35: البرامج من الفكرة إلى الإغلاق، والمانحون، والأندية، والاستثمار الاجتماعي، وبطاقات الوصف الوظيفي
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = []; const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(900);
  const E = (f, a) => p.evaluate(f, a), as = async id => { await E(id => setUser(id), id); await p.waitForTimeout(150); }, go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(250); };
  const click = async s => { await p.click(s); await p.waitForTimeout(150); }, fill = (s, v) => p.fill(s, String(v)), sel = (s, v) => p.selectOption(s, v), act = (a, x = '') => click(`[data-act="${a}"]${x}`);
  const toast = () => E(() => (document.querySelector('.toast') || {}).textContent || ''), day = n => E(n => addD(TODAY_S, n), n);

  // البيانات التوضيحية في النسخة التجريبية فقط
  ok(await E(() => !(S.programs || []).length && !(S.jobs || []).length), 'no demo programs outside the demo copy');

  // ---- البرنامج ----
  await as('u_prj_h'); await go('programs');
  await act('pg-new'); await fill('#pgN', 'برنامج الاختبار'); await sel('#pgM', 'u_prj_1'); await fill('#pgS', await day(0)); await fill('#pgE', await day(126)); await fill('#pgB', 90000); await fill('#pgT', 100);
  await act('pg-save'); const PG = await E(() => S.programs[0].id);
  ok(await E(() => S.programs[0].stage === 'idea' && document.querySelector('#view h1').textContent.includes('برنامج الاختبار')), 'head creates a program at the idea stage and lands on its page');
  ok(await E(() => location.hash.includes('p=PG')), 'program kept in the link');
  ok(await E(() => document.querySelector('[data-act="pg-req"]').disabled && !document.querySelector('[data-act="pg-gate"]')), 'program head cannot decide the gate, and cannot submit an incomplete one');
  for (const k of ['age', 'bud', 'imp']) await act('pg-ck', `[data-k="${k}"]`);
  ok(await E(() => document.querySelector('[data-act="pg-req"]').disabled), 'automatic item (strategic goal) still blocks');
  await act('pg-edit'); await E(() => { const o = document.querySelector('#pgG'); o.value = o.options[1].value; }); await act('pg-save');
  await act('pg-req'); ok(await E(() => !!S.programs[0].req && S.notifs.some(n => n.to === 'dept:pmo' && /جاهز لقرار بوابة/.test(n.t))), 'submitted to PMO and executive');
  await as('u_pmo_h'); await go('programs?p=' + PG); await act('pg-gate', '[data-d="go"]');
  ok(await E(() => S.programs[0].stage === 'charter' && S.programs[0].gates.length === 1 && !S.tasks.some(t => t.src === 'program')), 'PMO head moves it to the charter; no tasks yet');
  await as('u_prj_h'); await go('programs?p=' + PG); await act('pg-tab', '[data-t="plan"]'); await act('pg-steps'); await act('pg-tpl'); await act('pg-steps-save');
  ok(await E(() => S.programs[0].steps.length === 12 && S.programs[0].steps.every(s => !isWE(s.due) && s.due <= S.programs[0].end)), 'starter plan: 12 steps on working days inside the program dates');
  ok(await E(() => /الموجة 2/.test(document.getElementById('view').textContent)), 'programs longer than 15 weeks are split into waves');
  await act('pg-steps'); await fill('#pgSt', '2026-13-40 | x | y'); await act('pg-steps-save'); ok(/راجع السطر/.test(await toast()) && await E(() => S.programs[0].steps.length === 12), 'a bad line is refused and the plan kept'); await act('close');
  await act('pg-tab', '[data-t="outs"]'); await act('pg-row', '[data-t="out"]'); await fill('#rwT', 'حقيبة تدريبية'); await act('pg-row-save');
  await act('pg-tab', '[data-t="risk"]'); await act('pg-row', '[data-t="risk"]'); await fill('#rwT', 'ضعف الحضور'); await sel('#rwP', '4'); await sel('#rwI', '4'); await act('pg-row-save');
  await act('pg-tab', '[data-t="card"]'); for (const k of ['sign', 'part', 'base', 'adv']) await act('pg-ck', `[data-k="${k}"]`);
  await as('u_exec1'); await go('programs?p=' + PG); await act('pg-gate', '[data-d="go"]');
  const T = await E(() => { const t = S.tasks.filter(x => x.prog === S.programs[0].id); return { n: t.length, steps: t.filter(x => /\|s\|/.test(x.rk)).length, depts: [...new Set(t.map(x => x.dept))].sort().join(','), rk: new Set(t.map(x => x.rk)).size, asg: t.every(x => x.asg), week: t.some(x => /\|w\|/.test(x.rk)), risk: S.risks.some(r => r.prog === S.programs[0].id && r.t === 'ضعف الحضور') }; });
  ok(T.steps === 12 && T.rk === T.n && T.asg, 'launch creates one assigned task per step');
  ok(['com', 'exc', 'fin', 'hr', 'vol'].every(d => T.depts.includes(d)), 'support departments receive their own tasks: ' + T.depts);
  ok(T.week && T.risk, 'weekly update scheduled and high risk copied to the risk register');
  ok(await E(() => { const n = S.tasks.length; pgSync(S.programs[0]); scan5(); return S.tasks.length === n; }), 'running the generator again adds nothing');
  await as('u_prj_h'); await go('programs?p=' + PG); await act('pg-tab', '[data-t="plan"]');
  ok(await E(() => !document.querySelector('[data-act="pg-steps"]')), 'plan locked after launch');
  await act('pg-tab', '[data-t="risk"]'); await act('pg-row', '[data-t="chg"]'); await fill('#rwT', 'تمديد أسبوعين'); await act('pg-row-save');
  await as('u_pmo_h'); await go('programs?p=' + PG); await act('pg-tab', '[data-t="risk"]'); await act('pg-chg-ok', '[data-d="1"]');
  await as('u_prj_h'); await go('programs?p=' + PG); await act('pg-tab', '[data-t="plan"]'); ok(await E(() => !!document.querySelector('[data-act="pg-steps"]')), 'approved change opens the plan again');
  ok(await E(() => { const p = S.programs[0], s = p.steps[2], t = task5(p.id + '|s|' + s.id); s.due = addD(s.due, 7); pgSync(p); return t.due === s.due; }), 'moving a step moves its open task');
  ok(await E(() => { const p = S.programs[0]; p.steps.forEach(s => doneTask5(p.id + '|s|' + s.id)); return pgProg(p).A === 1 && pgLight(p)[0] === 'على المسار'; }), 'progress comes from task status');
  ok(await E(() => { const p = S.programs[0], a = p.steps.map(s => ({ ...s })); const o = task5(p.id + '|s|' + p.steps[0].id); o.status = 'open'; p.steps[0].due = addD(TODAY_S, -3); const r = pgLight(p)[0]; o.status = 'done'; p.steps = a; return r !== 'على المسار'; }), 'a late step changes the light');
  ok(await E(() => { const c = benCount(['الاسم,الهوية,الجوال\nأ,1012345678,0551234567\nب,1012345678,0559999999\nج,,+966551234567\nد,2098765432,0551234567\nهـ,,', 'أ,1012345678,']); return c.uniq === 2 && c.dup === 3 && c.bad === 1; }), 'unique beneficiaries counted by ID then mobile across files');
  await act('pg-tab', '[data-t="ben"]'); await act('pg-ben'); const csv = path.join(os.tmpdir(), 'ben35.csv'); fs.writeFileSync(csv, 'name,id\nخالد السري,1012345678\nسعد السري,1012345679\nخالد السري,1012345678');
  await p.setInputFiles('#bnF', csv); await p.waitForTimeout(200); await fill('#bnA', 50); await fill('#bnB', 72); await act('pg-ben-save');
  ok(await E(() => S.programs[0].ben.uniq === 2 && !JSON.stringify(S).includes('خالد السري') && !JSON.stringify(S).includes('1012345678')), 'only the count is stored, never the names or IDs');
  ok(await E(() => S.impact.some(x => x.prog === S.programs[0].id && x.pre === 50 && x.post === 72)), 'measurement reaches the impact page');
  await act('pg-tab', '[data-t="outs"]'); await act('pg-out-done');
  await as('u_exec1'); await go('programs?p=' + PG); await act('pg-gate', '[data-d="go"]');
  ok(await E(() => S.programs[0].stage === 'close' && S.tasks.filter(t => /\|f\|/.test(t.rk || '') && t.prog === S.programs[0].id).length === 7 && S.tasks.some(t => t.rk === S.programs[0].id + '|x|vol2')), 'closing starts the seven report stages and the closing tasks of other departments');
  await act('pg-gate', '[data-d="stop"]'); await fill('#gtN', 'اختبار الإيقاف'); await act('pg-gate-save');
  ok(await E(() => S.programs[0].stage === 'stopped' && !S.tasks.some(t => t.prog === S.programs[0].id && t.status === 'open')), 'stopping closes the open tasks');

  // ---- المانحون ----
  await as('u_vol_1'); ok(await E(() => !navItems().some(x => ['donors', 'social'].includes(x[0]))), 'other departments do not see donors');
  await as('u_frd_1'); await go('donors?t=dir'); await act('dn-new'); await fill('#dnN', 'مؤسسة الاختبار'); await fill('#dnU', 'https://example.org'); await fill('#dnV', 'خزنة المانحين'); await act('dn-save');
  ok(await E(() => S.donors.length === 1 && Object.keys(S.donors[0].cred).sort().join() === 'acc,chg,holder,where' && /لا تكتب كلمة المرور/.test(String(dnForm))), 'directory keeps who holds the password, not the password');
  await act('dn-tab', '[data-t="apps"]'); await act('ap-new'); await fill('#apT', 'طلب 1'); await sel('#apD', 'DN1'); await sel('#apP', PG); await fill('#apA', 80000); await act('ap-save');
  await act('ap-new'); await fill('#apT', 'طلب 2'); await sel('#apD', 'DN1'); await sel('#apP', PG); await act('ap-save'); ok(/يوجد طلب قائم/.test(await toast()) && await E(() => S.apps.length === 1), 'one open request per program, donor and year'); await act('close');
  await act('ap-open'); await fill('#lgT', 'رُفع الطلب'); await fill('#lgN', 'اتصال متابعة'); await fill('#lgD', await day(3)); await sel('#lgS', 'submitted'); await act('ap-log');
  ok(await E(() => S.apps[0].status === 'submitted' && S.apps[0].at === TODAY_S && S.tasks.some(t => t.rk === 'AP1|n|l1' && t.asg === 'u_frd_1' && t.status === 'open')), 'next step becomes a task for the owner');
  const eq0 = await E(() => dnEq(2026).appr);
  await act('ap-open'); await fill('#lgT', 'وصل خطاب الاعتماد'); await sel('#lgS', 'supported'); await fill('#sgA', 70000); await act('ap-log');
  ok(await E(e => { const g = S.grants.find(x => x.app === 'AP1'); return g && g.amount === 70000 && g.donorName === 'مؤسسة الاختبار' && dnEq(2026).appr === e + 70000 && task5('AP1|n|l1').status === 'done'; }, eq0), 'approval opens the grant, enters the equation and closes the follow-up');

  // ---- الاستثمار الاجتماعي ----
  await go('social'); await act('so-new'); await fill('#soT', 'فرصة'); await act('so-save'); ok(/خطوة تالية وموعد/.test(await toast()), 'an open opportunity needs a next step and a date');
  await fill('#soN', 'إرسال العرض'); await fill('#soD', await day(1)); await fill('#soV', 10000); await act('so-save');
  await act('so-open'); await fill('#soGA', 5000); await fill('#soN', 'توقيع'); await fill('#soD', await day(5)); await act('so-save');
  ok(await E(() => soYear(2026) === 5000 && soShare(2026) > 0 && task5('SO1|n|1').status === 'done' && task5('SO1|n|2').status === 'open'), 'income recorded, and the task moves to the next step');

  // ---- الأندية ----
  await as('u_prj_h'); await go('clubs'); await act('cl-new'); await fill('#clN', 'نادي الاختبار'); await sel('#clO', 'u_prj_2'); await act('cl-save');
  ok(await E(() => S.tasks.filter(t => t.club === 'CL1' && t.asg === 'u_prj_2').length === 5), 'five founding tasks for the coordinator');
  await as('u_prj_2'); await go('clubs'); await act('cl-open'); for (let i = 0; i < 5; i++) await act('cl-step');
  ok(await E(() => S.clubs[0].stage === 'active' && !S.tasks.some(t => t.club === 'CL1' && t.status === 'open')), 'coordinator completes founding and the club becomes active');
  ok(await E(() => { const c = S.clubs[0]; c.act = addD(TODAY_S, -60); clSync(c); return clLateRep(c) && !!task5('CL1|r|' + prevM5()); }), 'monthly report requested automatically');
  await act('cl-rep'); await fill('#rpA', 4); await act('cl-rep-save'); ok(await E(() => task5('CL1|r|' + prevM5()).status === 'done'), 'filing the report closes its task');

  // ---- البطاقات الوظيفية ----
  await as('u_hr_h'); await go('jobs'); await act('jb-tpl');
  ok(await E(() => S.jobs.length === JD_TPL.length && S.jobs.every(j => j.status === 'draft' && j.items.length && j.items.every(Boolean)) && S.jobs.find(j => j.k === 'exec').users.join() === 'u_exec1'), 'approved cards added as drafts and matched by job title');
  ok(await E(() => !S.recur.some(r => r.job)), 'nothing scheduled before activation');
  await act('jb-all'); await act('jb-all-ok');
  ok(await E(() => { const r = S.recur.filter(x => x.job); return r.length > 80 && new Set(r.map(x => x.jk)).size === r.length && S.jobs.filter(j => !(j.users || []).length).every(j => j.status === 'draft'); }), 'activation schedules recurring tasks per employee');
  ok(await E(() => S.tasks.filter(t => S.recur.some(r => r.job && r.id === t.rec)).every(t => !isWE(t.due))), 'no job task falls on the weekend');
  ok(await E(() => { const f = (freq, x) => occurrences({ freq, job: 1, ...x }, '2027-01-01', '2027-12-31').length; return f('yearly', { mon: 3, day: 15 }) === 1 && f('bimonthly', { day: 10 }) === 6 && f('monthly', { day: 5 }) === 12 && f('quarterly', { day: 10 }) === 4; }), 'yearly and every-two-months schedules');
  ok(await E(() => { const j = S.jobs.find(x => x.k === 'acc'), n = S.recur.filter(r => r.job === j.id && r.active).length; j.items = j.items.slice(0, -1); jbSync(j); return S.recur.filter(r => r.job === j.id && r.active).length === n - 1; }), 'removing an item stops its schedule');
  ok(await E(() => { const j = { items: [] }, r = jbParse(j, 'يومي | أ\nأسبوعي الخميس | ب\nشهري 5 | ج\nكل شهرين 10 | د\nربعي 10 | هـ\nسنوي 11-15 | و | expenses\nعند الحاجة | ز\nأسبوعي الجمعة | ح'); return r.items.map(i => i.f).join('') === 'dwmbqy' && r.items[5].go === 'expenses' && r.refs[0] === 'ز' && r.bad.join() === '8'; }), 'card text parsed line by line');
  await as('u_vol_1'); await go('myday');
  const n0 = await E(() => document.querySelectorAll('[data-routine] .md-it').length); ok(n0 === 4, 'daily routine shown in My Day: ' + n0);
  await p.click('[data-routine] .md-chk'); await p.waitForTimeout(150); ok(await E(() => S.dayck.length === 1 && S.dayck[0].id === 'u_vol_1|2026-10' && jbRate('u_vol_1', [TODAY_S]) === .25), 'ticking records the day once');
  await go('jobs'); ok(await E(() => document.querySelectorAll('#view tbody tr').length === 1 && !document.querySelector('[data-act="jb-tpl"],[data-act="jb-new"]')), 'employee sees only their own card');
  await as('u_vol_h'); await go('jobs?t=daily'); ok(await E(() => /جود الزهراني/.test(document.getElementById('view').textContent) && !/سلطان القرني/.test(document.getElementById('view').textContent)), 'head follows the routine of the own team only');

  // ---- الأدوات المساعدة ----
  ok(await E(() => calc5('200+15%') === 230 && calc5('(5+3)*2.5') === 20 && calc5('٢٥٠٠×١٢') === 30000 && calc5('5/0') === null && calc5('alert(1)') === null), 'calculator: percent, brackets, Arabic digits, and nothing executable');
  ok(await E(() => h2g5(1448, 9, 1) === '2027-02-08' && g2h5('2026-12-29').d === 20 && h2g5(1447, 13, 1) === null && [0, 500, 3000, 7000].every(i => { const d = addD('2005-01-01', i), h = g2h5(d); return h2g5(h.y, h.m, h.d) === d; })), 'Hijri and Gregorian convert both ways');
  ok(await E(() => TF5(12500.75) === 'فقط اثنا عشر ألفًا وخمسمئة ريال وخمس وسبعون هللة لا غير' && TF5(2000) === 'فقط ألفا ريال لا غير' && TF5(200000) === 'فقط مئتا ألف ريال لا غير'), 'amounts in words');
  ok(await E(() => wdBetween5('2026-12-27', '2027-01-02').work === 5 && fx5(100, 'USD', 'SAR', CU5_PEG).toFixed(2) === '375.00'), 'working days and pegged currencies');
  await p.route('https://open.er-api.com/**', r => r.fulfill({ json: { result: 'success', time_last_update_utc: 'Tue, 29 Dec 2026 00:00:01 +0000', rates: { SAR: 1, USD: .2666, EUR: .25 } }, headers: { 'access-control-allow-origin': '*' } }));
  await as('u_vol_1'); await go('tools'); await p.waitForTimeout(300);
  ok(await E(() => document.querySelectorAll('#view .tl').length === 6 && /سعر استرشادي بتاريخ 29 Dec 2026/.test(document.getElementById('view').textContent)), 'six tools, with the rate date shown');
  await p.fill('.tl-disp', '12*3'); await p.press('.tl-disp', 'Enter'); ok(await E(() => document.querySelector('.tl-disp').value === '36'), 'calculator works from the keyboard');

  // ---- الاستيراد ----
  await as('u_admin'); await go('programs'); await act('pg-back').catch(() => { }); await act('pg-import');
  const jf = path.join(os.tmpdir(), 'imp35.json'); fs.writeFileSync(jf, JSON.stringify({ programs: [{ name: 'برنامج مستورد', start: '2027-01-10', end: '2027-03-10', budget: 1000, outs: [{ t: 'لقاء', qty: 2 }], risks: [{ t: 'خطر', p: 2, i: 3 }] }, { name: 'برنامج بخطته', start: '2027-01-10', end: '2027-03-10', steps: [{ t: 'خطوة', start: '2027-01-10', due: '2027-01-14', dept: 'vol' }, { t: 'بلا تاريخ' }] }], donors: [{ name: 'مؤسسة الاختبار' }, { name: 'جهة جديدة', cred: { pass: 'x' } }] }));
  await p.setInputFiles('#im5F', jf); await p.waitForTimeout(300);
  ok(await E(() => { const x = S.programs.find(y => y.name === 'برنامج مستورد'); const z = S.programs.find(y => y.name === 'برنامج بخطته'); return x && x.stage === 'idea' && x.steps.length === 12 && z.steps.length === 1 && z.steps[0].dept === 'vol' && S.donors.length === 2 && !Object.keys(S.donors[1].cred).length; }), 'import adds new records only and drops any credential');

  // ---- العرض ----
  await as('u_b1'); await go('programs'); ok(await E(() => route() === 'programs' && !document.querySelector('[data-act="pg-new"]')), 'board reads programs');
  await as('u_d1'); ok(await E(() => !navItems().some(x => ['programs', 'clubs', 'donors', 'social', 'jobs', 'tools'].includes(x[0]))), 'donor sees none of the new pages');
  ok(!errs.length, 'no page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`stage35: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
