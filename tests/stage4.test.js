// المرحلة 4: الصفحة العامة للزوار، والنسخة التجريبية ?demo
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')
    .replace(/const MS_AUTH=\{[^}]*\};/, "const MS_AUTH={tenantId:'t',clientId:'c'};").replace(/const API_URL='[^']*';/, "const API_URL='https://api.test';");
  const fakeMsal = `window.msal={PublicClientApplication:class{async initialize(){}async handleRedirectPromise(){return null}getActiveAccount(){return null}getAllAccounts(){return []}setActiveAccount(){}loginRedirect(){window.__login=1}}};`;
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  async function open(url, vp) {
    const p = await b.newPage({ viewport: vp || { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.route('https://masar.test/**', r => { const a = /\/assets\/(masar-shell\.(js|css))$/.exec(new URL(r.request().url()).pathname); return a ? r.fulfill({ status: 200, contentType: a[2] === 'js' ? 'application/javascript' : 'text/css', body: require('fs').readFileSync(require('path').resolve(__dirname, '../assets/' + a[1])) }) : r.fulfill({ status: 200, contentType: 'text/html', body: html }); });
    await p.route('https://cdn.jsdelivr.net/npm/@azure/msal-browser**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fakeMsal }));
    await p.route('https://www.gstatic.com/**', r => r.abort()); await p.route('https://api.test/**', r => r.abort());
    await p.goto(url); await p.waitForTimeout(700); return p;
  }
  const p = await open('https://masar.test/');
  const t = await p.evaluate(() => document.getElementById('view').textContent);
  ok(await p.evaluate(() => document.body.classList.contains('landing')), 'visitors see the public landing page');
  ok(['ماذا تقدم مَسار', 'كيف تعمل', 'لكل دور واجهته', 'بياناتك في بيتك', 'أسئلة شائعة', 'هل تريد مَسار لجمعيتك؟'].every(x => t.includes(x)), 'landing has all sections');
  ok(await p.$('#signin [data-act=ms-in]'), 'sign-in card is on the landing page');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none'), 'app sidebar hidden for visitors');
  ok(await p.$('a[href="?demo"]') && await p.$('a[href="assets/masar-plan-template.xlsx"]'), 'demo and template links present');
  await p.click('[data-act=lp-signin]'); await p.waitForTimeout(300);
  await p.click('#signin [data-act=ms-in]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => window.__login === 1), 'sign-in button starts Microsoft login');
  await p.screenshot({ path: '/tmp/lp-desktop.png', fullPage: true });
  const m = await open('https://masar.test/', { width: 390, height: 844 });
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= 392), 'no horizontal scroll on phone');
  await m.screenshot({ path: '/tmp/lp-mobile.png', fullPage: true });
  // النسخة التجريبية
  const d = await open('https://masar.test/?demo');
  const dm = await d.evaluate(() => ({ demo: DEMO_MODE, on: FB.on, land: document.body.classList.contains('landing'), key: KEY, live: LIVE_CAL, users: S.users.length, nav: navItems().length }));
  ok(dm.demo && !dm.on && !dm.land && dm.key === 'masar-demo-v3' && !dm.live && dm.users > 5 && dm.nav > 1, 'demo runs locally with sample data and separate storage ' + JSON.stringify(dm));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage4: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
