// اختبار خادم Cloudflare بمحاكاة Firebase وFirestore وMicrosoft Graph (بلا شبكة)
import { webcrypto as C } from 'node:crypto';
const W = (await import('../worker/worker.js')).default;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const P = 'masar-platform-12046';
const kp = await C.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await C.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const b = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function tok(email, over = {}) { const now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'RS256', kid: 'k1' }), c = b({ iss: 'https://securetoken.google.com/' + P, aud: P, iat: now, exp: now + 3600, email, ...over });
  return h + '.' + c + '.' + Buffer.from(await C.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(h + '.' + c))).toString('base64url'); }
const members = { 'admin@x': { role: 'admin', uid: 'u_admin' }, 'emp@x': { role: 'member', uid: 'u1' }, 'brd@x': { role: 'board', uid: 'u_b' }, 'off@x': { role: 'member', uid: 'u2', active: false } };
const now = new Date().toISOString();
const notifs = [{ to: 'u:u1', t: 'أُسندت إليك مهمة <x>', at: now, by: 'u1' }, { to: 'dept:fin', t: 'old', at: '2020-01-01T00:00:00Z', by: 'u1' },
  { to: 'dept:fin', t: 'إشعار باسم شخص آخر', at: now, by: 'u_h' }, { to: 'dept:fin', t: 'إشعار قديم بلا كاتب', at: now }];
const users = [{ id: 'u1', name: 'سارة', email: 'sara@org.sa' }, { id: 'u_h', name: 'h', role: 'head', dept: 'fin', email: 'h@org.sa' }];
const calls = [];
globalThis.fetch = async (u, o = {}) => { u = String(u); calls.push({ u, o });
  const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'max-age=100' } });
  if (u.includes('securetoken@system')) return J({ keys: [jwk] });
  if (u.includes('firestore.googleapis.com')) { const m = /documents\/members\/([^?]+)/.exec(u);
    if (m && o.method === 'PATCH') return J({});
    if (m) { const d = members[decodeURIComponent(m[1])]; if (!d) return J({}, 404);
      return J({ fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v }])) }); }
    if (u.includes('masar/state')) return J({ fields: { notifs: { stringValue: JSON.stringify(notifs) }, users: { stringValue: JSON.stringify(users) } } }); }
  if (u.includes('login.microsoftonline.com')) return J({ access_token: 'g', expires_in: 3600 });
  if (u.includes('/sites/org.sharepoint.com:/sites/masar')) return J({ id: 'S1', displayName: 'Masar' });
  if (u.endsWith('/sites/S1/drive')) return J({ id: 'D1' });
  if (u.includes('/content?')) return J({ id: 'f' }, 201);
  if (u.includes('createUploadSession')) return J({ uploadUrl: 'https://up/1' });
  if (u.includes('/drives/D1/root:/')) return J({ webUrl: 'https://org.sharepoint.com/f' });
  if (u.includes('/sendMail')) return new Response(null, { status: 202 });
  return J({ error: 'unexpected ' + u }, 500); };
const env = { FB_PROJECT: P, MS_TENANT_ID: 't', MS_CLIENT_ID: 'c', MS_CLIENT_SECRET: 's', SP_SITE_URL: 'https://org.sharepoint.com/sites/masar', MAIL_SENDER: 'noreply@org.sa', APP_URL: 'https://a/' };
const call = async (op, t, body, extra = {}) => { const r = await W.fetch(new Request('https://w/' + op + (extra.q || ''), { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': extra.type || 'application/json', origin: 'https://qayd-sa.github.io' }, body: extra.raw || JSON.stringify(body || {}) }), env, {}); return { s: r.status, j: await r.json(), h: r.headers }; };
const A = await tok('admin@x'), E = await tok('emp@x'), B = await tok('brd@x'), OFF = await tok('off@x');

let r = await call('health', 'bad'); ok(r.s === 401, 'bad token 401');
r = await call('health', await tok('emp@x', { aud: 'other' })); ok(r.s === 401, 'wrong aud 401');
r = await call('health', await tok('emp@x', { exp: 1 })); ok(r.s === 401, 'expired 401');
const forged = E.split('.'); forged[1] = b({ iss: 'https://securetoken.google.com/' + P, aud: P, iat: 1, exp: 9e9, email: 'admin@x' });
r = await call('health', forged.join('.')); ok(r.s === 401, 'forged signature 401');
r = await call('health', OFF); ok(r.s === 403, 'inactive member 403');
r = await call('health', await tok('stranger@x')); ok(r.s === 403, 'non member 403');
r = await call('health', E); ok(r.s === 200 && r.j.site === 'Masar' && r.j.mail === 'noreply@org.sa' && r.j.reset === false, 'health ' + JSON.stringify(r.j));
ok(r.h.get('access-control-allow-origin') === 'https://qayd-sa.github.io', 'cors');
calls.length = 0;
r = await call('uploadEvidence', E, null, { q: '?parts=' + encodeURIComponent(JSON.stringify(['شواهد', 'المالية', '2026-12'])) + '&name=' + encodeURIComponent('تقرير:1.pdf'), type: 'application/pdf', raw: new Uint8Array(1000) });
const put = calls.find(c => c.u.includes('/content?'));
ok(r.s === 200 && r.j.ok && !r.j.webUrl && put && decodeURIComponent(put.u).includes('شواهد/المالية/2026-12/تقرير-1.pdf'), 'upload ' + JSON.stringify(r.j));
r = await call('uploadEvidence', B, null, { q: '?name=a.pdf', raw: new Uint8Array(10) }); ok(r.s === 403, 'board cannot upload');
r = await call('uploadEvidence', E, null, { q: '?name=a.pdf', raw: new Uint8Array(4 * 1048576 + 5) }); ok(r.s === 400, 'too large direct');
r = await call('evidenceSession', E, { parts: ['a'], name: 'big.mp4', size: 50e6 }); ok(r.j.uploadUrl === 'https://up/1', 'session');
r = await call('evidenceSession', E, { parts: ['a'], name: 'big.mp4', size: 300e6 }); ok(r.s === 400, 'session max');
r = await call('evidenceLink', E, { path: 'a/b.pdf' }); ok(r.s === 403, 'employee cannot get link');
r = await call('evidenceLink', A, { path: 'a/b.pdf' }); ok(r.j.webUrl === 'https://org.sharepoint.com/f', 'admin link');
r = await call('resetPassword', E, { login: 'x', password: 'abcdefg1' }); ok(r.s === 403, 'employee cannot reset');
r = await call('resetPassword', A, { login: 'x', password: 'abcdefg1' }); ok(r.s === 501 && r.j.error.code === 'unavailable', 'reset needs SA');
calls.length = 0;
r = await call('notify', E, { items: [notifs[0], notifs[1], { to: 'u:u1', t: 'نص مزوّر', at: now }, notifs[2], notifs[3]] });
const mails = calls.filter(c => c.u.includes('/sendMail'));
ok(r.j.sent === 1 && mails.length === 1 && JSON.parse(mails[0].o.body).message.toRecipients[0].emailAddress.address === 'sara@org.sa', 'notify only saved+recent ' + JSON.stringify(r.j));
ok(JSON.parse(mails[0].o.body).message.body.content.includes('&lt;x&gt;'), 'mail escaped');
ok(JSON.parse(mails[0].o.body).message.body.content.includes('من: سارة'), 'mail names its sender');
r = await W.fetch(new Request('https://w/health', { method: 'OPTIONS', headers: { origin: 'https://evil.com' } }), env); ok(r.status === 204 && r.headers.get('access-control-allow-origin') === 'https://qayd-sa.github.io', 'preflight');
r = await call('nope', E); ok(r.s === 404, 'unknown op');
const sk = await C.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign']);
const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await C.subtle.exportKey('pkcs8', sk.privateKey)).toString('base64') + '\n-----END PRIVATE KEY-----\n';
env.GOOGLE_SA = JSON.stringify({ client_email: 'sa@x', private_key: pem });
const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { u = String(u);
  if (u.includes('oauth2.googleapis.com')) return new Response(JSON.stringify({ access_token: 'ga', expires_in: 3600 }));
  if (u.includes(':lookup')) return new Response(JSON.stringify({ users: [{ localId: 'L1' }] }));
  if (u.includes(':update')) { calls.push({ u, o }); return new Response('{}'); }
  return f0(u, o); };
calls.length = 0; r = await call('resetPassword', A, { login: 'fin.123', password: 'abcdefg1' });
ok(r.j.ok && calls.some(c => c.u.includes(':update') && JSON.parse(c.o.body).localId === 'L1') && calls.some(c => c.o.method === 'PATCH' && c.u.includes('fin.123%40masar-platform-12046.firebaseapp.com')), 'reset with SA ' + JSON.stringify(r.j));
console.log(`worker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
