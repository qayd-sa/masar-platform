// المرحلة 13: بريد Outlook داخل المنصة: ما ينتظر الرد، والردود المقترحة، والتذكير بعد 24 ساعة عمل
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  const E = (f, a) => p.evaluate(f, a);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);

  // دون حساب Microsoft: رسالة توضيحية
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(600);
  await E(() => setUser(S.users.find(u => u.role === 'member').id)); await go('mail');
  ok((await txt()).includes('يعمل البريد مع الدخول بحساب Microsoft'), 'explains Microsoft sign-in requirement');
  ok(await E(() => ['exec', 'admin', 'sup', 'aud', 'dept', 'member'].every(k => NAV[k].some(x => x[0] === 'mail'))), 'mail in navigation for staff roles');
  ok(await E(() => !ML_SCOPES.some(s => /ReadBasic|\.All$/.test(s)) && ML_SCOPES.includes('Mail.Send')), 'delegated per-user scopes only');

  // النسخة التجريبية
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(700);
  await E(() => setUser(S.users.find(u => u.role === 'head').id)); await go('mail');
  ok((await txt()).includes('اربط بريدك في Outlook') && (await txt()).includes('لا تُحفظ في المنصة'), 'connect screen states privacy');
  await p.click('[data-act=ml-connect]'); await p.waitForTimeout(300);
  const st = await E(() => ({ need: ML.list.filter(mlNeeds).map(m => m.id).sort().join(), late: ML.list.filter(mlLate).map(m => m.id).sort().join(), stored: JSON.stringify(S).includes('طلب تقرير الأثر') }));
  ok(st.need === 'm1,m2,m3,m6', 'awaiting reply excludes automated, thank-you and already-replied mail: ' + st.need);
  ok(st.late === 'm2,m3', 'late after 24 working hours: ' + st.late);
  ok(!st.stored, 'message content is not stored in shared platform data');
  // ساعات العمل دون الجمعة والسبت
  ok(await E(() => { const thu = new Date('2026-10-01T09:00:00+03:00').toISOString(); return Math.round(mlWorkH(thu)) === 3 * 24 + 3 }), 'working hours skip Friday and Saturday');
  // التصنيف والردود المقترحة
  const sg = await E(() => { const m = ML.list.find(x => x.id === 'm1'), e = ML.list.find(x => x.id === 'm6'), g = ML.list.find(x => x.id === 'm3'); return { i1: mlIntent(m), s1: mlSuggest(m).map(x => x.l), body: mlSuggest(m)[0].b, i6: mlIntent(e), en: mlSuggest(e)[0].b, org: mlSuggest(g)[0].b } });
  ok(sg.i1 === 'meeting' && sg.s1.includes('اقتراح موعد آخر') && sg.body.startsWith('أهلًا نورة') && sg.body.includes('مع التحية'), 'meeting request: Arabic suggestions with sender name and signature');
  ok(sg.i6 === 'question' && sg.en.startsWith('Hi Ahmed') && sg.en.includes('Best regards'), 'English message gets an English reply');
  ok(sg.org.startsWith('أهلًا فريق مؤسسة العطاء'), 'organisations addressed as a team');
  // القراءة والرد
  await p.click('[data-act=ml-open][data-id=m1]'); await p.waitForTimeout(200);
  ok((await txt()).includes('برنامج «صيفنا إيجابي»') && (await txt()).includes('ردود مقترحة'), 'reading pane with suggestions');
  await p.click('[data-act=ml-sug][data-id=m1][data-i="1"]'); ok((await E(() => document.getElementById('mlTxt').value)).includes('أقترح'), 'choosing another suggestion fills the reply');
  await p.fill('#mlTxt', 'أهلًا نورة، يناسبني الأحد القادم.'); await p.click('[data-act=ml-send][data-id=m1]'); await p.waitForTimeout(200);
  ok(await E(() => !!mlMeta().replied.m1 && !mlNeeds(ML.list.find(x => x.id === 'm1'))), 'sending marks the message replied');
  ok(await E(() => { const r = (S.planner || []).find(x => x.id === S.uid); return r && r.mail && r.mail.replied.m1 && !JSON.stringify(r.mail).includes('صيفنا') }), 'only the message id is kept in the personal record');
  await p.click('[data-act=ml-open][data-id=m2]'); await p.click('[data-act=ml-snooze][data-id=m2]'); ok(await E(() => !mlNeeds(ML.list.find(x => x.id === 'm2'))), 'remind me tomorrow hides it until then');
  await p.click('[data-act=ml-undo][data-id=m2]'); ok(await E(() => mlNeeds(ML.list.find(x => x.id === 'm2'))), 'undo returns it to waiting');
  await p.click('[data-act=ml-task][data-id=m2]'); ok(await E(() => (S.planner.find(x => x.id === S.uid).items || []).some(i => i.x.startsWith('الرد على: اعتماد خطة'))), 'add to My Day as a personal task');
  await p.click('[data-act=ml-f][data-f=late]'); ok(await E(() => document.querySelectorAll('.ml-it').length === 2), 'late filter');
  await go('myday'); ok((await E(() => document.querySelector('.qr-banner[href="#mail"]')?.innerText || '')).includes('تنتظر ردك'), 'My Day shows mail awaiting reply');
  ok(await E(() => navItems().find(x => x[0] === 'mail')[1].includes('(')), 'navigation badge with waiting count');
  await p.setViewportSize({ width: 390, height: 844 }); await go('mail'); await E(() => { ML.sel = null; render(true) }); await p.click('[data-act=ml-open][data-id=m3]'); await p.waitForTimeout(150);
  ok(await E(() => document.documentElement.scrollWidth <= 392 && getComputedStyle(document.querySelector('.ml-list')).display === 'none'), 'phone: reading pane replaces the list');
  await p.click('[data-act=ml-close]'); ok(await E(() => getComputedStyle(document.querySelector('.ml-list')).display !== 'none'), 'phone: back to the list');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage13: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
