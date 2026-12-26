// الدخول الفعلي بمكتبة MSAL الحقيقية وصفحة Microsoft وهمية: الرجوع برمز الدخول، ونافذة ربط البريد، والروابط العميقة
// يحتاج: npm i @azure/msal-browser@3.27.0
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const lib = fs.readFileSync(path.join(path.dirname(require.resolve('@azure/msal-browser/package.json')), 'lib/msal-browser.min.js'), 'utf8');
  const TEN = '1c3a55e2-38b5-49f5-8691-3ab3504fc26b', APP = 'https://masar.test/app/', MAIL = 'boss@org.sa';
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8').replace(/const API_URL='[^']*';/, "const API_URL='https://api.test';");
  const cid = /clientId:'([^']+)'/.exec(html)[1];
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
  const br = await chromium.launch();
  let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  async function open(url) {
    const ctx = await br.newContext(); let nonce = '', mailGranted = false, state = null;
    // Playwright لا يعترض وجهة تحويل 302، فتحوّل الصفحة الوهمية بنفسها
    const go = (r, to) => r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` });
    const J = (r, x, s = 200) => r.fulfill({ status: s, headers: cors, contentType: 'application/json', body: JSON.stringify(x) });
    await ctx.route('**/*', async r => {
      const q = r.request(), u = new URL(q.url());
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (u.host === 'masar.test') { const a = /assets\/(masar-shell\.(?:js|css))$/.exec(u.pathname);
        return a ? r.fulfill({ contentType: a[1].endsWith('js') ? 'application/javascript' : 'text/css', body: fs.readFileSync(path.resolve(__dirname, '../assets/' + a[1])) }) : u.pathname === '/app/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' }); }
      if (u.href.includes('msal-browser')) return r.fulfill({ contentType: 'application/javascript', body: lib });
      if (u.host === 'login.microsoftonline.com') {
        const base = `https://login.microsoftonline.com/${TEN}`;
        if (u.pathname.includes('openid-configuration')) return J(r, { issuer: base + '/v2.0', authorization_endpoint: base + '/oauth2/v2.0/authorize', token_endpoint: base + '/oauth2/v2.0/token', jwks_uri: base + '/discovery/v2.0/keys', end_session_endpoint: base + '/oauth2/v2.0/logout' });
        if (u.pathname.endsWith('/authorize')) { const p = u.searchParams; nonce = p.get('nonce');
          if (p.get('prompt') === 'none') return go(r, p.get('redirect_uri') + '#error=interaction_required&error_description=x&state=' + encodeURIComponent(p.get('state')));
          if (/Mail\./.test(p.get('scope'))) mailGranted = true;
          return go(r, p.get('redirect_uri') + '#code=CODE1&client_info=' + b64({ uid: 'o1', utid: TEN }) + '&state=' + encodeURIComponent(p.get('state')) + '&session_state=s'); }
        if (u.pathname.endsWith('/token')) { const f = new URLSearchParams(q.postData() || ''), now = Math.floor(Date.now() / 1000);
          if (/Mail\./.test(f.get('scope')) && !mailGranted) return J(r, { error: 'interaction_required', error_description: 'AADSTS65001 consent' }, 400);
          return J(r, { token_type: 'Bearer', scope: f.get('scope'), expires_in: 3600, ext_expires_in: 3600, access_token: 'AT', refresh_token: 'RT', client_info: b64({ uid: 'o1', utid: TEN }),
            id_token: b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: base + '/v2.0', aud: cid, tid: TEN, oid: 'o1', sub: 's1', preferred_username: MAIL, name: 'Boss', nonce, iat: now, nbf: now, exp: now + 3600, ver: '2.0' }) + '.c2ln' }); }
        return J(r, {}); }
      if (u.host === 'api.test') { const body = JSON.parse(q.postData() || '{}'), d = body.data || body, op = d.op || u.pathname.split('/').pop();
        if (op === 'session') return J(r, { role: 'admin', uid: state.users.find(x => x.role === 'admin').id, email: MAIL });
        if (op === 'state') return J(r, { etag: 'e1', data: state });
        return J(r, { etag: 'e1', data: state }); }
      if (u.host === 'graph.microsoft.com') return J(r, { value: [] });
      return r.abort();
    });
    const p = await ctx.newPage(); p.toasts = [];
    await p.exposeFunction('__toast', t => p.toasts.push(t));
    await p.addInitScript(() => { let last = ''; new MutationObserver(() => { const e = document.querySelector('.toast'), t = e ? e.textContent : ''; if (t && t !== last) window.__toast(t); last = t; }).observe(document, { childList: true, subtree: true }); });
    await p.goto(url); await p.waitForSelector('[data-act=ms-in]:not([disabled])');
    state = await p.evaluate(() => { const o = {}; FB_KEYS.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; }); return JSON.parse(JSON.stringify(o)); });
    return p;
  }
  const denied = p => p.toasts.some(t => /غير متاحة لدورك/.test(t));
  const signedIn = p => p.waitForFunction(() => FB.ready && FB.user && !FB.denied, null, { timeout: 8000 }).then(() => true, () => false);

  // 1) الدخول بالتحويل: يبقى رمز Microsoft في الرابط حتى تقرأه المكتبة
  const p = await open(APP); await p.click('[data-act=ms-in]'); await p.waitForTimeout(500);
  ok(await signedIn(p), 'redirect sign-in completes');
  ok(!denied(p), 'no "page not available" message after sign-in');
  ok(!/code=/.test(p.url()), 'the code is removed from the address after sign-in');

  // 2) ربط البريد بنافذة منبثقة
  const r = await p.evaluate(() => Promise.race([mlToken(true).then(t => 'ok:' + t, e => 'err:' + e.message), new Promise(z => setTimeout(() => z('timeout'), 9000))])).catch(e => 'x:' + e.message);
  ok(r === 'ok:AT', 'mail consent popup returns a token: ' + r);

  // 3) رابط صفحة محددة قبل الدخول يُحفظ إلى ما بعده
  const d = await open(APP + '#users'); await d.click('[data-act=ms-in]'); await d.waitForTimeout(500);
  ok(await signedIn(d) && await d.evaluate(() => route()) === 'users', 'deep link is kept through sign-in: ' + d.url());
  ok(!denied(d), 'no "page not available" message for an allowed deep link');

  console.log(`signin: ${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
})();
