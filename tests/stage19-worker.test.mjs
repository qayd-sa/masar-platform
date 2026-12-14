// المرحلة 19 في الخادم: الملف الشخصي والتحضير
const W = (await import('../worker/worker.js')).default;
const { applyOps, readView, KEYS } = W._test;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const users = [{ id: 'u_admin', role: 'admin' }, { id: 'u_ex', role: 'exec' }, { id: 'u_h', role: 'head', dept: 'prj' }, { id: 'u_m', role: 'member', dept: 'prj', manager: 'u_h' }, { id: 'u_m2', role: 'member', dept: 'fin' }, { id: 'u_b', role: 'board' }, { id: 'u_d', role: 'donor' }];
const me = id => ({ uid: id, role: users.find(x => x.id === id).role });
const now = Date.now(), iso = ms => new Date(ms).toISOString(), today = new Date(now + 3 * 36e5).toISOString().slice(0, 10);
const yest = new Date(now + 3 * 36e5 - 864e5).toISOString().slice(0, 10);
const base = () => ({ users, profiles: [{ id: 'u_m2', bio: 'x', phone: '0500', photo: '' }], checkins: [{ id: 'u_m2|' + today, uid: 'u_m2', d: today, in: iso(now - 4 * 36e5) }] });
const run = (id, k, up, extra) => applyOps(me(id), base(), [{ k, up, ...(extra || {}) }]);
const get = (d, k, id) => (d[k] || []).find(x => x.id === id);

ok(KEYS.includes('profiles') && KEYS.includes('checkins'), 'keys stored');
let r = run('u_m', 'profiles', [{ id: 'u_m', bio: 'نبذة', photo: 'data:image/jpeg;base64,AAAA' }], { new: ['u_m'] }); ok(get(r.data, 'profiles', 'u_m'), 'member saves own profile');
r = run('u_m', 'profiles', [{ id: 'u_m2', bio: 'تخريب' }]); ok(get(r.data, 'profiles', 'u_m2').bio === 'x', 'cannot edit another profile');
r = run('u_m', 'profiles', [{ id: 'u_m', photo: 'javascript:alert(1)' }], { new: ['u_m'] }); ok(!get(r.data, 'profiles', 'u_m'), 'photo must be an image data URL');
r = run('u_m', 'profiles', [{ id: 'u_m', photo: 'data:image/jpeg;base64,' + 'A'.repeat(70000) }], { new: ['u_m'] }); ok(!get(r.data, 'profiles', 'u_m'), 'oversized photo rejected');
r = run('u_b', 'profiles', [{ id: 'u_b', bio: 'عضو مجلس' }], { new: ['u_b'] }); ok(get(r.data, 'profiles', 'u_b'), 'board member has a profile too');
r = applyOps(me('u_m'), base(), [{ k: 'profiles', del: ['u_m2'] }]); ok(get(r.data, 'profiles', 'u_m2'), 'cannot delete another profile');

const ck = (uid, d, a, b) => ({ id: uid + '|' + d, uid, d, in: a, ...(b ? { out: b } : {}) });
r = run('u_m', 'checkins', [ck('u_m', today, iso(now))], { new: ['u_m|' + today] }); ok(get(r.data, 'checkins', 'u_m|' + today), 'check-in now');
r = run('u_m', 'checkins', [ck('u_m', today, iso(now - 2 * 36e5))], { new: ['u_m|' + today] }); ok(!get(r.data, 'checkins', 'u_m|' + today), 'back-dated check-in rejected');
r = run('u_m', 'checkins', [ck('u_m', yest, iso(now))], { new: ['u_m|' + yest] }); ok(!get(r.data, 'checkins', 'u_m|' + yest), 'other day rejected');
r = run('u_m', 'checkins', [ck('u_m2', today, iso(now))]); ok(!get(r.data, 'checkins', 'u_m2|' + today).out && get(r.data, 'checkins', 'u_m2|' + today).in === base().checkins[0].in, 'cannot check in for someone else');
r = run('u_m2', 'checkins', [ck('u_m2', today, base().checkins[0].in, iso(now))]); ok(get(r.data, 'checkins', 'u_m2|' + today).out, 'check-out now');
r = run('u_m2', 'checkins', [ck('u_m2', today, iso(now - 5 * 36e5), iso(now))]); ok(!get(r.data, 'checkins', 'u_m2|' + today).out, 'cannot change check-in time');
r = run('u_m2', 'checkins', [ck('u_m2', today, base().checkins[0].in, iso(now + 3 * 36e5))]); ok(!get(r.data, 'checkins', 'u_m2|' + today).out, 'future check-out rejected');
r = applyOps(me('u_m2'), base(), [{ k: 'checkins', del: ['u_m2|' + today] }]); ok(get(r.data, 'checkins', 'u_m2|' + today), 'cannot delete own check-in');
r = run('u_admin', 'checkins', [ck('u_m2', today, base().checkins[0].in, iso(now - 36e5))]); ok(get(r.data, 'checkins', 'u_m2|' + today).out, 'admin can correct');

// القراءة
const d = { ...base(), checkins: [ck('u_m', today, iso(now)), ck('u_m2', today, iso(now))] };
ok(readView(me('u_m'), d).checkins.length === 1, 'member sees own check-ins only');
ok(readView(me('u_h'), d).checkins.map(x => x.uid).join() === 'u_m', 'head sees own team');
ok(readView(me('u_ex'), d).checkins.length === 2, 'exec sees all');
ok(readView(me('u_m'), d).profiles[0].phone === '0500', 'staff see colleague phone');
const bp = readView(me('u_b'), d).profiles[0]; ok(bp.bio === 'x' && bp.phone === undefined, 'board sees bio but not phone');
console.log(`stage18-worker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
