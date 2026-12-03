// اختبار قواعد Firestore على المحاكي المحلي:
//   npm i -D firebase-tools @firebase/rules-unit-testing firebase
//   npx firebase emulators:exec --only firestore --project masar-platform-12046 "node tests/rules.test.mjs"
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'masar-platform-12046',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});
const roles = { admin: 'admin', exec: 'exec', sup: 'sup', head: 'head', member: 'member', board: 'board', donor: 'donor', auditor: 'auditor' };
const mail = r => `${r}@masar-platform-12046.firebaseapp.com`;

await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  for (const r of Object.keys(roles)) await setDoc(doc(db, 'members', mail(r)), { role: roles[r], uid: 'u_' + r, active: true });
  await setDoc(doc(db, 'members', mail('off')), { role: 'member', uid: 'u_off', active: false });
  await setDoc(doc(db, 'masar', 'state'), { users: '[]', tasks: '[]', notifs: '[]', audit: '[]', settings: '{}', decisions: '[]', surveys: '[]', reports: '[]', by: mail('admin') });
});

const as = r => env.authenticatedContext('u_' + r, { email: mail(r) }).firestore();
const state = db => doc(db, 'masar', 'state');
const put = (r, fields, by = mail(r)) => updateDoc(state(as(r)), { ...fields, by, updatedAt: new Date().toISOString() });

let pass = 0, fail = 0;
const t = async (name, p) => { try { await p; pass++; } catch (e) { fail++; console.log('FAIL', name, e.message); } };

// القراءة
await t('member reads state', assertSucceeds(getDoc(state(as('member')))));
await t('inactive cannot read', assertFails(getDoc(state(as('off')))));
await t('anonymous cannot read', assertFails(getDoc(state(env.unauthenticatedContext().firestore()))));

// المستخدمون والإعدادات لمدير النظام وحده
await t('admin writes users', assertSucceeds(put('admin', { users: '[{"id":"a"}]' })));
for (const r of ['exec', 'sup', 'head', 'member', 'board', 'donor', 'auditor']) {
  await t(r + ' cannot write users', assertFails(put(r, { users: '[{"id":"x","role":"admin"}]' })));
  await t(r + ' cannot write settings', assertFails(put(r, { settings: '{"x":1}' })));
}

// الموظفون يعملون على المهام والطلبات
await t('member writes tasks+notifs', assertSucceeds(put('member', { tasks: '[1]', notifs: '[1]', audit: '[1]' })));
await t('head writes reqs', assertSucceeds(put('head', { reqs: '[1]' })));
await t('sup writes reports', assertSucceeds(put('sup', { reports: '[1]' })));
await t('member cannot write decisions', assertFails(put('member', { decisions: '[1]' })));
await t('member cannot write surveys', assertFails(put('member', { surveys: '[1]' })));

// الأدوار الخارجية في أقسامها فقط
await t('board writes decisions', assertSucceeds(put('board', { decisions: '[1]', tasks: '[2]' })));
await t('board cannot write reports', assertFails(put('board', { reports: '[9]' })));
await t('donor writes surveys', assertSucceeds(put('donor', { surveys: '[1]' })));
await t('donor cannot write tasks', assertFails(put('donor', { tasks: '[9]' })));
await t('auditor writes tasks (notes)', assertSucceeds(put('auditor', { tasks: '[3]' })));
await t('auditor cannot write reports', assertFails(put('auditor', { reports: '[9]' })));

// كل تعديل يحمل بريد صاحبه، ولا حذف ولا استبدال للمستند من غير المدير
await t('by must be caller', assertFails(put('member', { tasks: '[4]' }, mail('admin'))));
await t('member cannot replace whole doc', assertFails(setDoc(state(as('member')), { tasks: '[]', by: mail('member') })));

// العضوية
await t('member cannot raise own role', assertFails(updateDoc(doc(as('member'), 'members', mail('member')), { role: 'admin' })));
await t('member sets own official email', assertSucceeds(updateDoc(doc(as('member'), 'members', mail('member')), { officialEmail: 'a@org.sa', mustChange: false })));

await env.cleanup();
console.log(`rules: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
