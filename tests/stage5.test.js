// المرحلة 5: المراجعة الشاملة. كل صفحة لكل دور بلا أخطاء، ومهلة التصعيد من الإعدادات، وبيانات المؤشرات في النسخة التجريبية
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(600);
  // جولة الأدوار الثمانية على كل صفحات قوائمها
  const roles = ['admin', 'exec', 'sup', 'auditor', 'head', 'member', 'board', 'donor']; let pages = 0; const bad = [];
  for (const r of roles) {
    await p.evaluate(r => setUser(S.users.find(u => u.role === r).id), r);
    const keys = await p.evaluate(() => navItems().filter(x => x[0]).map(x => x[0]));
    ok(keys[0] === (['head', 'member'].includes(r) ? 'myday' : 'dash') || ['board', 'donor'].includes(r), r + ' starts at the dashboard (My Day for staff)');
    for (const k of keys) {
      await p.evaluate(k => { location.hash = k }, k); await p.waitForTimeout(120); pages++;
      const t = await p.evaluate(() => ({ route: location.hash.slice(1), txt: document.getElementById('view').innerText }));
      if (t.route !== k || /undefined|NaN|\[object|Infinity/.test(t.txt) || t.txt.trim().length < 40) bad.push(r + ':' + k);
    }
  }
  ok(!bad.length && pages > 70, `all ${pages} role pages render cleanly ${bad.join(' ')}`);
  // مهلة التصعيد بالساعات من صفحة العتبات والمهل
  await p.evaluate(() => setUser(S.users.find(u => u.role === 'admin').id));
  await p.evaluate(() => { location.hash = 'config' }); await p.waitForTimeout(200);
  ok(await p.inputValue('#cSlaH') === '72', 'escalation SLA defaults to 72 hours');
  await p.fill('#cSlaH', '48'); await p.click('#cfgForm button[type=submit]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => S.settings.slaHours === 48 && slaHours() === 48 && S.settings.sla === 2), 'SLA hours saved and used');
  await p.evaluate(() => { location.hash = 'review' }); await p.waitForTimeout(150);
  ok((await p.evaluate(() => document.getElementById('view').innerText)).includes('48 ساعة') || (await p.evaluate(() => document.getElementById('view').innerText)).includes('٤٨'), 'review queue shows the configured SLA');
  await p.evaluate(() => { S.settings.slaHours = 72; save() });
  // الهاتف: لا تمرير أفقي في لوحة المجلس
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => errs.push(e.message));
  await m.goto('file://' + path.resolve(__dirname, '../index.html')); await m.waitForTimeout(500);
  await m.evaluate(() => setUser(S.users.find(u => u.role === 'board').id)); await m.evaluate(() => { location.hash = 'board' }); await m.waitForTimeout(200);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= 392), 'board report fits a phone');
  // النسخة التجريبية: قيم مؤشرات توضيحية وشريط تعريف
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const d = await b.newPage({ viewport: { width: 1366, height: 900 } }); d.on('pageerror', e => errs.push(e.message));
  await d.route('https://masar.test/**', r => { const a = /\/assets\/(masar-shell\.(js|css))$/.exec(new URL(r.request().url()).pathname); return a ? r.fulfill({ status: 200, contentType: a[2] === 'js' ? 'application/javascript' : 'text/css', body: require('fs').readFileSync(require('path').resolve(__dirname, '../assets/' + a[1])) }) : r.fulfill({ status: 200, contentType: 'text/html', body: html }); });
  await d.route('https://cdn.jsdelivr.net/**', r => r.abort()); await d.route('https://www.gstatic.com/**', r => r.abort());
  await d.goto('https://masar.test/?demo'); await d.waitForTimeout(700);
  const dm = await d.evaluate(() => ({ vals: S.kpiVals.length, pend: S.kpiVals.filter(v => v.status === 'submitted').length, role: curU().role, idx: dashModel(dashScope()).idx, bar: !!document.getElementById('demoBar') }));
  ok(dm.vals > 25 && dm.pend === 1 && dm.role === 'exec' && dm.idx > 0.5 && dm.bar, 'demo has KPI values, exec view and banner ' + JSON.stringify(dm));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage5: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
