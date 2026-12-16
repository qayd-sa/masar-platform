// الواجهة في وضع Microsoft مع الخادم الحقيقي (worker.js) وSharePoint وMSAL وهميين، بلا شبكة
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { webcrypto: C } = require('crypto');
(async () => {
  const W = (await import(path.resolve(__dirname, '../worker/worker.js'))).default;
  const TEN = 't-1', CID = 'c-1';
  const kp = await C.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await C.subtle.exportKey('jwk', kp.publicKey)), kid: 'k' };
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sign = async email => { const now = Math.floor(Date.now() / 1000);
    const h = b({ alg: 'RS256', kid: 'k' }), c = b({ iss: `https://login.microsoftonline.com/${TEN}/v2.0`, aud: CID, tid: TEN, iat: now, nbf: now, exp: now + 3600, preferred_username: email });
    return h + '.' + c + '.' + Buffer.from(await C.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(h + '.' + c))).toString('base64url'); };
  let file = null, ver = 0;
  globalThis.fetch = async (u, o = {}) => { u = String(u); const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s });
    if (u.includes('/discovery/v2.0/keys')) return J({ keys: [jwk] });
    if (u.includes('/oauth2/v2.0/token')) return J({ access_token: 'g', expires_in: 3600 });
    if (u.includes('/sites/org.sharepoint.com:/sites/masar')) return J({ id: 'S1', displayName: 'Masar' });
    if (u.endsWith('/sites/S1/drive')) return J({ id: 'D1' });
    if (u.includes('state.json:/content') && o.method === 'PUT') { const h = o.headers || {};
      if ((h['If-Match'] && h['If-Match'] !== 'e' + ver) || (h['If-None-Match'] && file)) return J({}, 412);
      file = o.body; ver++; return J({ eTag: 'e' + ver }); }
    if (u.includes('state.json')) return file ? J({ eTag: 'e' + ver, '@microsoft.graph.downloadUrl': 'https://dl/' + ver }) : J({}, 404);
    if (u.startsWith('https://dl/')) return new Response(file);
    if (u.includes('/sendMail')) return new Response(null, { status: 202 });
    return J({}, 500); };
  const env = { MS_TENANT_ID: TEN, MS_CLIENT_ID: 'app', MS_SPA_CLIENT_ID: CID, MS_CLIENT_SECRET: 's', SP_SITE_URL: 'https://org.sharepoint.com/sites/masar', ADMIN_EMAILS: 'boss@org.sa', ALLOWED_ORIGIN: 'https://masar.test' };
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')
    .replace(/const MS_AUTH=\{tenantId:'[^']*',clientId:'[^']*'\};/, `const MS_AUTH={tenantId:'${TEN}',clientId:'${CID}'};`)
    .replace(/const API_URL='[^']*';/, "const API_URL='https://api.test';");
  const fakeMsal = `window.msal={PublicClientApplication:class{constructor(c){this.c=c}async initialize(){}async handleRedirectPromise(){return null}
    getActiveAccount(){const e=sessionStorage.getItem('acct');return e?{username:e}:null}getAllAccounts(){const a=this.getActiveAccount();return a?[a]:[]}setActiveAccount(){}
    async acquireTokenSilent(){return {idToken:await window.__sign(sessionStorage.getItem('acct')),idTokenClaims:{exp:Date.now()/1000+3600}}}
    loginRedirect(){sessionStorage.setItem('acct',window.__who);location.reload()}logoutRedirect(){sessionStorage.removeItem('acct');location.reload()}}};`;
  const br = await chromium.launch();
  let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  async function open(who) {
    const ctx = await br.newContext(); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(who + ': ' + e.message));
    await p.exposeFunction('__sign', sign);
    await p.addInitScript(w => { window.__who = w; }, who);
    await p.route('https://masar.test/**', r => { const a = /\/assets\/(masar-shell\.(js|css))$/.exec(new URL(r.request().url()).pathname); return a ? r.fulfill({ status: 200, contentType: a[2] === 'js' ? 'application/javascript' : 'text/css', body: require('fs').readFileSync(require('path').resolve(__dirname, '../assets/' + a[1])) }) : r.fulfill({ status: 200, contentType: 'text/html', body: html }); });
    await p.route('https://cdn.jsdelivr.net/npm/@azure/msal-browser**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fakeMsal }));
    await p.route('https://www.gstatic.com/**', r => r.abort());
    await p.route('https://api.test/**', async r => { const q = r.request();
      const res = await W.fetch(new Request(q.url(), { method: q.method(), headers: q.headers(), body: q.method() === 'POST' ? q.postDataBuffer() : undefined }), env);
      r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) }); });
    await p.goto('https://masar.test/'); await p.waitForTimeout(500);
    return p;
  }
  const stored = () => JSON.parse(file);

  // 1) مدير النظام: الدخول ثم تهيئة البيانات على SharePoint
  const a = await open('boss@org.sa');
  ok(await a.$('[data-act=ms-in]'), 'login screen shows Microsoft button');
  await a.click('[data-act=ms-in]'); await a.waitForTimeout(800);
  ok(await a.$('[data-act=ms-import-local]'), 'admin sees first-run import');
  await a.click('[data-act=ms-import-local]'); await a.waitForTimeout(1200);
  ok(file && stored().users.some(u => u.role === 'admin' && u.email === 'boss@org.sa'), 'data imported with admin email');
  ok(await a.evaluate(() => FB.ready && !FB.needInit && curU().role === 'admin'), 'admin app loaded');

  // 2) ربط موظف ببريده من صفحة الحسابات
  const m = await a.evaluate(() => { const u = S.users.find(x => x.role === 'member' && x.active !== false); 
    S.tasks.push({ id: 'T' + (S.tId++), title: 'مهمة اختبار', dept: u.dept, asg: u.id, owner: u.name, due: '2026-12-30', status: 'open', src: 'manual', files: [], collab: [], sup: [], hist: [] }); save(); return u.id; });
  await a.waitForTimeout(800); ok(stored().tasks.some(t => t.title === 'مهمة اختبار'), 'admin task saved');
  await a.evaluate(() => location.hash = 'accounts'); await a.waitForTimeout(200);
  await a.fill('#am-' + m, 'Emp@Org.sa'); await a.click(`[data-act=acct-mail][data-id=${m}]`); await a.waitForTimeout(800);
  ok(stored().users.find(u => u.id === m).email === 'emp@org.sa', 'admin links member to Microsoft email');

  // 3) الموظف: يدخل، يعدّل مهمته، ولا يستطيع تعديل الأدوار
  const e = await open('emp@org.sa'); await e.click('[data-act=ms-in]'); await e.waitForTimeout(1000);
  ok(await e.evaluate(id => FB.ready && curU().id === id && curU().role === 'member', m), 'member signed in and mapped');
  ok(!(await e.$('[data-act=pw-change]')), 'no password button in Microsoft mode');
  const tid = await e.evaluate(id => { const t = S.tasks.find(t => t.asg === id && t.status === 'open'); t.note = 'تحديث من الموظف'; save(); return t.id; }, m);
  await e.waitForTimeout(800);
  ok(stored().tasks.find(t => t.id === tid).note === 'تحديث من الموظف', 'member change saved to SharePoint');
  await e.evaluate(() => { S.users.forEach(u => { if (u.role === 'member') u.role = 'admin'; }); const t = S.tasks.find(t => t.asg !== curU().id); t.title = 'عبث'; save(); });
  await e.waitForTimeout(800);
  ok(!stored().users.some(u => u.id === m && u.role === 'admin') && !stored().tasks.some(t => t.title === 'عبث'), 'tampering ignored by server');
  ok(await e.evaluate(() => curU().role === 'member' && !S.tasks.some(t => t.title === 'عبث')), 'client reloaded clean data after ignored change');

  // 4) المزامنة: تعديل من المدير يظهر لدى الموظف
  await a.evaluate(() => msPull()); await a.waitForTimeout(300);
  await a.evaluate(id => { const t = S.tasks.find(t => t.id === id); t.due = '2027-01-31'; save(); }, tid); await a.waitForTimeout(800);
  await e.evaluate(() => msPull()); await e.waitForTimeout(500);
  ok(await e.evaluate(id => S.tasks.find(t => t.id === id).due === '2027-01-31' && S.tasks.find(t => t.id === id).note === 'تحديث من الموظف', tid), 'member sees admin change and keeps own');

  // 5) بريد غير مرتبط
  const x = await open('nobody@org.sa'); await x.click('[data-act=ms-in]'); await x.waitForTimeout(800);
  ok(await x.evaluate(() => FB.denied === true), 'unlinked account is denied');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`ms: ${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
})();
