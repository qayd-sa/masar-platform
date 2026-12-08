// المرحلة 11: الحوكمة السنوية: خطة أسبوعية موزعة على الإدارات وتقييم ذاتي للمعايير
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
  const txt = () => E(() => document.getElementById('view').innerText);

  // المحتوى
  const d = await E(() => ({ n: GOV_ACTS.length, req: GOV_ACTS.filter(a => a[2] === 'req').length, comp: GOV_STD.comp.length, trans: GOV_STD.trans.length, forg: GOV_STD.forg.length, src: /أثر|2025/.test(JSON.stringify([GOV_ACTS, GOV_STD])) }));
  ok(d.n === 84 && d.req === 79 && d.comp === 75 && d.trans === 24 && d.forg === 16, 'all 84 activities and standards questions loaded: ' + JSON.stringify(d));
  ok(!d.src, 'no source attribution or fixed year in content');

  // الجدولة المبكرة
  const sc = await E(() => { const a = govSchedule(2027, { buffer: 2, opt: true }), by = id => a.find(x => x.id === id), q1 = a.filter(x => x.per === 'Q1');
    const norm = q1.filter(x => !govPin(x.title)), wd = a.every(x => ![5, 6].includes(dOf(x.due).getUTCDay()));
    return { n: a.length, pre: a.filter(x => x.per === 'pre').every(x => x.due >= '2026-11-01' && x.due <= '2026-12-31'), normEarly: norm.every(x => x.due >= '2027-01-01' && x.due <= '2027-03-14'),
      rep: by('g21').due, meet: by('g23').due, reg: by('g25').due, wd, order: norm.every((x, i) => !i || x.due >= norm[i - 1].due), noOpt: govSchedule(2027, { opt: false }).length } });
  ok(sc.n === 84 && sc.noOpt === 79, 'optional activities can be excluded');
  ok(sc.pre, 'pre-year activities scheduled in the previous November–December');
  ok(sc.normEarly && sc.order, 'quarter activities spread in order over the early weeks');
  ok(sc.rep === '2027-03-31' && sc.meet === '2027-04-14' && sc.reg < '2027-03-31', 'reports at quarter end, board meeting two weeks after, registers before: ' + JSON.stringify(sc));
  ok(sc.wd, 'no due dates on Friday or Saturday');
  const mp = await E(() => ({ aml: govDept('إعداد وتحديث سياسة الاشتباه بغسيل الأموال وجرائم تمويل الإرهاب'), web: govDept('مراجعة وتحديث الموقع الالكتروني للجمعية'), hr: govDept('إعداد وتحديث سلم الرواتب'),
    sat: govDept('قياس الرضا للسنة المنتهية ( المستفيدين + المتبرعين )'), vol: govDept('إعداد وتحديث آلية التطوع'), mem: govDept('تحديث سجل أعضاء الجمعية العمومية'), qr: govDept('إعداد التقرير الربعي للربع الثاني'), spend: govDept('إعداد وتحديث سياسة الصرف على البرامج والأنشطة'), ben: govDept('تحديث سجل المستفيدين في الجمعية للربع الأول') }));
  ok(mp.aml === 'fin' && mp.web === 'com' && mp.hr === 'hr' && mp.sat === 'exc' && mp.vol === 'vol' && mp.mem === 'frd' && mp.qr === 'pmo' && mp.spend === 'fin' && mp.ben === 'prj', 'activities routed to the right departments: ' + JSON.stringify(mp));

  // الخطة التوضيحية
  ok(await E(() => { const pl = govPlan(2026); return pl && pl.acts.length === 84 && S.tasks.filter(t => t.src === 'gov' && t.gov.startsWith('GP-2026')).length === 84 }), 'demo plan converted into 84 governance tasks');

  // التنفيذية تنشئ خطة السنة القادمة
  await as('exec'); await go('gov'); await E(() => { govSel.y = 2027; render(true) }); await p.waitForTimeout(100);
  ok((await txt()).includes('لم تُنشأ خطة الحوكمة لسنة 2027'), 'empty state for a year without a plan');
  await p.click('[data-act=gov-gen]'); ok((await E(() => document.getElementById('layer').innerText)).includes('التميز المؤسسي'), 'generation preview shows per-department load');
  const n0 = await E(() => S.tasks.length); await p.click('[data-act=gov-gen-ok]');
  const g = await E(n0 => ({ add: S.tasks.length - n0, pl: !!govPlan(2027), asg: S.tasks.filter(t => (t.gov || '').startsWith('GP-2027')).every(t => t.asg && t.dept && t.due && t.req !== undefined), notif: S.notifs.some(n => n.to === 'dept:fin' && n.t.includes('خطة الحوكمة 2027')) }), n0);
  ok(g.pl && g.add === 84 && g.asg, 'plan created with tasks assigned to department heads: ' + JSON.stringify(g));
  ok(g.notif, 'departments notified');
  ok(await E(() => govSel.tab === 'plan') && (await txt()).includes('قبل بداية السنة'), 'plan tab grouped by period');
  // نقل نشاط إلى إدارة أخرى
  await p.selectOption('select[data-gov-dept="g9"]', 'hr');
  ok(await E(() => { const pl = govPlan(2027), a = pl.acts.find(x => x.id === 'g9'), t = S.tasks.find(x => x.id === a.task); return a.dept === 'hr' && t.dept === 'hr' && t.asg === govHead('hr').id }), 'activity moved: task reassigned to the new department head');
  // سنة مضت: الأنشطة السابقة بلا مهام، ويمكن إنشاء مهمة مفردة
  ok(await E(() => { const pl = govGenerate(2025, {}, true); return pl.acts.every(a => a.skip && !a.task) }), 'past activities are not turned into overdue tasks by default');
  await E(() => { govSel.y = 2025; govSel.tab = 'plan'; render(true) }); await p.waitForTimeout(100); await p.click('[data-act=gov-one]');
  ok(await E(() => govPlan(2025).acts.filter(a => a.task).length === 1), 'single task can be created for a skipped activity');

  // التقييم الذاتي
  await E(() => { govSel.y = 2026; govSel.tab = 'sa'; govSel.std = 'comp'; render(true) }); await p.waitForTimeout(100);
  const s0 = await E(() => govStdScore(2026, 'comp'));
  await E(() => { govSA(2026).ans['comp:1'] = { a: 'no' }; render(true) }); const s1 = await E(() => govStdScore(2026, 'comp').e);
  await p.click('[data-act=gov-ans][data-id="comp:1"][data-v=yes]'); const s2 = await E(() => govStdScore(2026, 'comp').e);
  ok(s2 - s1 === 3, 'yes on a weight-3 question adds 3 points');
  await p.click('[data-act=gov-ans][data-id="comp:1"][data-v=yes]'); ok(await E(() => !govSA(2026).ans['comp:1'].a), 'clicking the same answer clears it');
  const grp = await E(() => { const sa = govSA(2026), k = 'comp', g = govGroups(k).find(x => x.qs.length >= 2); g.qs.forEach(q => sa.ans[k + ':' + q[0]] = { a: 'yes' }); const full = govStdScore(2026, k).e;
    sa.ans[k + ':' + g.qs[1][0]] = { a: 'no' }; const half = govStdScore(2026, k).e; sa.ans[k + ':' + g.qs[1][0]] = { a: 'na' }; const na = govStdScore(2026, k).e; return { w: g.w, n: g.qs.length, d1: full - half, na: Math.abs(na - full) < 1e-9 } });
  ok(Math.abs(grp.d1 - grp.w / grp.n) < 1e-9 && grp.na, 'dependent questions share the group weight; not-applicable excluded: ' + JSON.stringify(grp));
  await p.fill('[data-gov-note="comp:2"]', 'اللائحة في ملف الحوكمة'); await p.waitForTimeout(600); ok(await E(() => govSA(2026).ans['comp:2'].note === 'اللائحة في ملف الحوكمة'), 'evidence note saved');
  // الأداء المالي
  const fp = await E(() => { govSA(2026).fin = { exp: 1000, adm: 100, sret: 200, sexp: 10, prog: 900, fund: 40, don: 500, cash: 800, liab: 300, rest: 200 }; const s = govFinScore(2026); return { pct: s.pct, sc: s.rows.map(r => r.s) } });
  ok(JSON.stringify(fp.sc) === JSON.stringify([16, 4, 45, 5, 5, 5, 5, 15]) && fp.pct === 1, 'financial performance indicators scored: ' + JSON.stringify(fp));
  const ov = await E(() => { const o = govOverall(2026); return Math.abs(o.all - (o.c * .4 + o.t * .2 + ((o.fo + o.fp) / 2) * .4)) < 1e-9 }); ok(ov, 'overall = compliance 40% + transparency 20% + financial safety 40%');
  await p.click('[data-act=gov-std][data-k=res]'); ok((await txt()).includes('أولويات التحسين'), 'results with improvement priorities');

  // مسؤول الحوكمة والأدوار
  const off = await E(() => govPlan(2026).officers[0]); const other = await E(() => S.users.find(u => u.role === 'head' && !uDepts(u).includes('exc')).id);
  await E(id => setUser(id), other); await go('gov'); await E(() => { govSel.tab = 'sa'; render(true) }); await p.waitForTimeout(100);
  ok(await E(() => document.querySelector('[data-act=gov-ans]').disabled) && (await txt()).includes('للاطلاع فقط'), 'non-officer head reads the assessment only');
  await E(() => { govSel.tab = 'over'; render(true) }); ok((await txt()).includes('إداراتي'), 'head overview scoped to own departments');
  await E(id => setUser(id), off); await go('gov'); await E(() => { govSel.tab = 'sa'; govSel.std = 'trans'; render(true) }); await p.waitForTimeout(100);
  await p.click('[data-act=gov-ans][data-id="trans:1"][data-v=no]'); ok(await E(() => govSA(2026).ans['trans:1'].a === 'no'), 'governance officer answers');
  await as('board'); ok(await E(() => navItems().some(x => x[0] === 'gov')), 'board has governance readiness');
  await go('gov'); ok(!(await p.$('[data-act=gov-gen]')) && !(await p.$('select[data-gov-dept]')), 'board view is read-only');
  await as('donor'); ok(await E(() => !navItems().some(x => x[0] === 'gov')), 'donors do not see governance');
  ok(await E(() => TSRC.gov === 'الحوكمة'), 'governance tasks labelled in task lists');

  await as('exec'); await p.setViewportSize({ width: 390, height: 844 });
  for (const t of ['over', 'plan', 'sa']) { await go('gov'); await E(t => { govSel.tab = t; render(true) }, t); await p.waitForTimeout(100); ok(await E(() => document.documentElement.scrollWidth <= 392), 'fits a phone: ' + t); }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage11: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
