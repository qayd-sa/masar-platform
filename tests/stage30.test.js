// المرحلة 30: صفحات الإعداد بـReact
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html');
  const open = async q => { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(q + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /React view failed/.test(m.text())) errs.push('react: ' + m.text().slice(0, 200)); }); await p.goto(URL + q); await p.waitForTimeout(900); return p; };
  const p = await open('?demo');
  const E = (f, a) => p.evaluate(f, a);
  await E(() => setUser(S.users.find(u => u.role === 'admin').id)); await p.waitForTimeout(120);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(300); };

  for (const v of ['org', 'users', 'accounts', 'recurring', 'storage', 'config']) { await go(v); ok(await E(v => !!document.querySelector(`#view .rv-root[data-view="${v}"]`), v), `${v}: rendered by React`); }

  // الهيكل: تعديل مستخدم يفتح النافذة
  await go('org');
  ok(await E(() => document.querySelectorAll('#view .orgn').length >= DEPTS.length), 'org: department trees');
  await p.click('#view [data-act="org-edit"]'); await p.waitForTimeout(250);
  ok(await E(() => !!document.querySelector('#layer .dlg')), 'org: edit opens the user dialog');
  await E(() => closeModal());

  // الصلاحيات: المصفوفة كاملة
  await go('users');
  ok(await E(() => document.querySelectorAll('#view table.matrix tbody tr').length === PERMS.length && document.querySelectorAll('#view table.matrix thead th').length === ROLES7.length + 1), 'users: full permissions matrix');

  // الحسابات: إنشاء حساب
  await go('accounts');
  const id = await E(() => document.querySelector('#view [data-act="acct-one"]')?.dataset.id);
  if (id) { await p.click(`#view [data-act="acct-one"][data-id="${id}"]`); await p.waitForTimeout(400); ok(await E(id => !!S.users.find(u => u.id === id).acct || !!document.querySelector('#layer .dlg'), id), 'accounts: create account works'); await E(() => { if (document.querySelector('#layer .dlg')) closeModal(); }); }
  else ok(true, 'accounts: everyone has an account');

  // المهام المتكررة: النموذج يحدّث النشاط والتلميح ويُنشئ القالب
  await go('recurring');
  const n0 = await E(() => S.recur.length);
  await p.fill('#rcTitle', 'قالب متكرر من React'); await p.selectOption('#rcFreq', 'weekly'); await p.waitForTimeout(150);
  ok(await E(() => document.getElementById('rcFreqHint').textContent === FREQ_HINT.weekly.replace(/<[^>]+>/g, '') || /أسبوع/.test(document.getElementById('rcFreqHint').textContent)), 'recurring: frequency hint follows the choice');
  await E(() => render(true)); await p.waitForTimeout(100);
  ok(await E(() => document.getElementById('rcTitle').value === 'قالب متكرر من React'), 'recurring: typed form survives a re-render');
  await p.click('#recForm button[type=submit]'); await p.waitForTimeout(400);
  ok(await E(n => S.recur.length === n + 1 && [...document.querySelectorAll('#view tbody tr')].some(r => /قالب متكرر من React/.test(r.textContent)), n0), 'recurring: template created and listed');
  const rid = await E(() => S.recur.find(r => r.title === 'قالب متكرر من React').id);
  await p.click(`#view [data-act="rec-toggle"][data-id="${rid}"]`); await p.waitForTimeout(300);
  ok(await E(id => !S.recur.find(r => r.id === id).active, rid), 'recurring: pause works');

  // العتبات: الحفظ يعيد الاحتساب
  await go('config');
  await p.fill('#cOn', '85'); await p.click('#cfgForm button[type=submit]'); await p.waitForTimeout(400);
  ok(await E(() => S.settings.on === 85 && document.getElementById('cOn').value === '85'), 'config: saved and shown');

  // التخزين
  await go('storage');
  await p.fill('#stRoot', 'مسار-تجربة'); await p.click('#stoForm button[type=submit]'); await p.waitForTimeout(400);
  ok(await E(() => S.settings.storage.root === 'مسار-تجربة' && /مسار-تجربة/.test(document.querySelector('#view .path').textContent)), 'storage: root folder saved and sample path updated');

  // مطابقة المحتوى مع الصفحات السابقة
  for (const v of ['org', 'users', 'accounts', 'recurring', 'storage', 'config']) {
    const txt = async pg => { await pg.evaluate(() => setUser(S.users.find(u => u.role === 'admin').id)); await pg.waitForTimeout(80); await pg.evaluate(v => { location.hash = v }, v); await pg.waitForTimeout(300);
      return pg.evaluate(() => (V => { V.querySelectorAll('.ph p,.note,.stats,.qr-banner,.aw-banner,.start-card,.ph-help').forEach(e => e.remove()); return V.textContent; })(document.getElementById('view').cloneNode(true)).replace(/\s+/g, '').replace(/[+＋]/g, '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/عرض(التقرير|الشاهد|القيمة)/g, 'عرض').replace(/مراجعةالقيمة/g, 'اعتمادأوإرجاع').replace(/لعبةالاستراحة/g, 'لعبة')); };
    const l = await open('?demo&noshell'), r = await open('?demo');
    const [x, y] = [await txt(l), await txt(r)]; await l.close(); await r.close();
    ok(x === y, `${v}: same content as before`);
  }

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage30: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
