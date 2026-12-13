// المرحلة 18: بريد Outlook الكامل (إنشاء، مرفقات، رد للكل، إعادة توجيه، إعادة إرسال، المجلدات) واجتماعات Teams
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack||'').split('\n')[1]));
  const E = (f, a) => p.evaluate(f, a);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(150); };
  const txt = () => E(() => document.getElementById('view').innerText);
  const url = 'file://' + path.resolve(__dirname, '../index.html');

  // دون حساب Microsoft
  await p.goto(url); await p.waitForTimeout(600);
  await E(() => setUser(S.users.find(u => u.role === 'member').id)); await go('teams');
  ok((await txt()).includes('تعمل الاجتماعات مع الدخول بحساب Microsoft'), 'teams explains Microsoft sign-in');
  ok(await E(() => ['exec', 'admin', 'sup', 'aud', 'dept', 'member'].every(k => NAV[k].some(x => x[0] === 'teams'))), 'teams in navigation for staff roles');
  ok(await E(() => TMS_SCOPES.join() === 'Calendars.ReadWrite'), 'calendar uses one delegated scope');

  // النسخة التجريبية: البريد
  await p.goto(url + '?demo'); await p.waitForTimeout(700);
  await E(() => setUser(S.users.find(u => u.role === 'head').id)); await go('mail');
  await p.click('[data-act=ml-connect]'); await p.waitForTimeout(300);
  ok(await p.locator('.mx-fold .mx-f').count() === 5, 'five mail folders');
  await p.click('[data-act=mx-folder][data-f=sentitems]'); await p.waitForTimeout(250);
  ok((await txt()).includes('خطة الربع الرابع لإدارة البرامج') && (await txt()).includes('إلى:'), 'sent folder lists recipients');
  await p.click('[data-act=ml-open][data-id=s1]'); await p.waitForTimeout(250);
  ok(await p.locator('.mx-att').count() === 2, 'attachments listed');
  ok(await p.locator('[data-act=mc-open][data-mode=resend]').count() === 1, 'resend available in sent items');
  await p.click('.mx-att >> nth=0'); await p.waitForTimeout(400);
  ok(await p.locator('.mx-pv-frm').count() === 1 && await p.locator('a[download]').count() === 1, 'pdf previews in platform with download');
  await E(() => closeModal());
  await p.click('[data-act=mc-open][data-mode=resend]'); await p.waitForTimeout(300);
  ok(await E(() => MC.keep.length === 2 && MXCH.mcTo.length === 2 && MC.subj.includes('خطة')), 'resend copies recipients, subject and attachments');
  await p.click('[data-act=mc-discard]');
  // رد على الكل وإعادة توجيه
  await p.click('[data-act=mx-folder][data-f=inbox]'); await p.waitForTimeout(200);
  await p.click('[data-act=ml-open][data-id=m3]'); await p.waitForTimeout(250);
  await p.click('[data-act=mc-open][data-mode=replyAll]'); await p.waitForTimeout(300);
  const ra = await E(() => ({ to: MXCH.mcTo.join(), cc: MXCH.mcCc.join(), subj: MC.subj, q: !!MC.quote }));
  ok(ra.to === 'grants@ataa.org.sa' && ra.cc === 'fin@org.sa' && ra.subj.startsWith('رد: ') && ra.q, 'reply all keeps everyone except me: ' + JSON.stringify(ra));
  await p.click('[data-act=mc-send]'); await p.waitForTimeout(800);
  ok(await E(() => !!mlMeta().replied.m3 && !mlNeeds(ML.list.find(m => m.id === 'm3'))), 'reply all clears awaiting reply');
  await p.click('[data-act=ml-open][data-id=m2]'); await p.waitForTimeout(250);
  await p.click('[data-act=mc-open][data-mode=forward]'); await p.waitForTimeout(300);
  ok(await E(() => MC.keep.length === 1 && MXCH.mcTo.length === 0 && MC.subj.startsWith('توجيه: ')), 'forward carries attachments, empty recipients');
  await p.click('[data-act=mc-send]'); await p.waitForTimeout(200);
  ok(await E(() => !!MC), 'cannot send without recipients');
  await p.fill('#mcToIn', 'sara'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  ok(await E(() => MXCH.mcTo.length === 1 && /@/.test(MXCH.mcTo[0])), 'name resolves to platform email: ' + await E(() => MXCH.mcTo.join()));
  await p.click('[data-act=mc-discard]');
  // رسالة جديدة مع مرفق
  await p.click('[data-act=mc-open][data-mode=new]'); await p.waitForTimeout(300);
  await p.fill('#mcToIn', 'partner@example.org,'); await p.click('[data-act=mc-cc]');
  await p.fill('#mcBccIn', 'board@example.org'); await p.fill('#mcSubj', 'تقرير الأداء الشهري');
  await p.setInputFiles('#mcFiles', { name: 'تقرير.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await p.waitForTimeout(200);
  ok(await E(() => MC.files.length === 1 && MXCH.mcBcc[0] === 'board@example.org'), 'bcc and attachment added');
  await p.click('[data-act=mc-send]'); await p.waitForTimeout(800);
  await p.click('[data-act=mx-folder][data-f=sentitems]'); await p.waitForTimeout(250);
  ok((await txt()).includes('تقرير الأداء الشهري'), 'new message appears in sent');
  await p.click('[data-act=ml-open] >> nth=0'); await p.waitForTimeout(200);
  await p.click('[data-act=mx-move][data-to=deleteditems]'); await p.waitForTimeout(200);
  await p.click('[data-act=mx-folder][data-f=deleteditems]'); await p.waitForTimeout(250);
  ok((await txt()).includes('تقرير الأداء الشهري'), 'deleted moves to deleted items');

  // Graph: حمولات الطلبات الحقيقية (بخادم وهمي)
  await E(() => { window.REQ = []; ML.demo = false; TMS.demo = false; window.MSAL = undefined;
    MSAL = { getActiveAccount: () => ({ username: 'me@org.sa' }), acquireTokenSilent: async () => ({ accessToken: 't' }) };
    window.fetch = async (u, o = {}) => { const body = o.body && typeof o.body === 'string' ? JSON.parse(o.body || '{}') : null; REQ.push({ u: String(u).replace('https://graph.microsoft.com/v1.0', ''), m: o.method || 'GET', body, h: o.headers || {} });
      let j = {}; if (/createReplyAll$/.test(u)) j = { id: 'D1', body: { contentType: 'html', content: '<html><body><p>quoted</p></body></html>' } };
      else if (/\/me\/messages$/.test(u) && o.method === 'POST') j = { id: 'D2' };
      else if (/\/me\/events$/.test(u) && o.method === 'POST') j = { id: 'EV', subject: body.subject, start: { dateTime: body.start.dateTime }, end: { dateTime: body.end.dateTime }, isOrganizer: true, attendees: [] };
      else if (/calendarView/.test(u)) j = { value: [] };
      else if (/getSchedule/.test(u)) j = { value: body.schedules.map(s => ({ scheduleId: s, availabilityView: '0000222200000000000000' })) };
      return { ok: true, status: /send$|accept$|cancel$/.test(u) ? 202 : 200, json: async () => j, blob: async () => new Blob(['x']) } } });
  await go('mail'); await p.click('[data-act=mx-folder][data-f=inbox]'); await p.waitForTimeout(150);
  await E(() => { ML.body.m6 = 'q'; ML.rcp.m6 = { to: [{ address: 'me@org.sa' }, { address: 'x@org.sa' }], cc: [], bcc: [] } });
  await E(() => mcOpen('replyAll', 'm6')); await p.waitForTimeout(200);
  await p.setInputFiles('#mcFiles', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') }); await p.waitForTimeout(150);
  await p.click('[data-act=mc-send]'); await p.waitForTimeout(600);
  const R = await E(() => REQ.map(r => r.m + ' ' + r.u.split('?')[0]));
  ok(R.join('|') === 'POST /me/messages/m6/createReplyAll|PATCH /me/messages/D1|POST /me/messages/D1/attachments|POST /me/messages/D1/send', 'reply-all graph sequence: ' + R.join('|'));
  const patch = await E(() => REQ[1].body);
  ok(patch.body.content.includes('<body><div dir="auto">') && patch.body.content.includes('quoted') && patch.toRecipients.map(r => r.emailAddress.address).join() === 'ahmed@consult.com,x@org.sa', 'reply text goes above quote; me excluded');
  ok(await E(() => REQ[2].body['@odata.type'] === '#microsoft.graph.fileAttachment' && REQ[2].body.contentBytes === 'YWJj'), 'small attachment sent as base64');
  await E(() => { REQ.length = 0; mcOpen('new') }); await p.waitForTimeout(200);
  await p.fill('#mcToIn', 'a@b.org'); await p.fill('#mcSubj', 's'); await p.click('[data-act=mc-save]'); await p.waitForTimeout(500);
  ok(await E(() => REQ.map(r => r.m + ' ' + r.u).join('|') === 'POST /me/messages'), 'save draft creates draft without sending');

  // الاجتماعات (Graph)
  await E(() => { REQ.length = 0 }); await E(() => tmsLoad(true)); await p.waitForTimeout(200);
  ok(await E(() => REQ[0].u.startsWith('/me/calendarView?startDateTime=') && REQ[0].h.Prefer === 'outlook.timezone="Arab Standard Time"'), 'calendar view in Riyadh time');
  await E(() => { REQ.length = 0; tmsForm(null) }); await p.waitForTimeout(150);
  await p.fill('#tmfSubj', 'متابعة الخطة'); await p.fill('#tmfDate', '2026-12-20'); await p.fill('#tmfTime', '10:00');
  await p.selectOption('#tmfDept', 'fin'); await p.waitForTimeout(100);
  ok(await E(() => MXCH.tmfReq.length >= 1), 'add whole department adds members: ' + await E(() => MXCH.tmfReq.join()));
  await p.click('[data-act=tf-fb]'); await p.waitForTimeout(250);
  ok(await p.locator('.tf-fb .tf-c.b').count() > 0, 'free/busy grid shows busy slots');
  await p.selectOption('#tmfRec', 'weekly'); await p.waitForTimeout(100);
  await p.click('[data-act=tf-save]'); await p.waitForTimeout(500);
  const ev = await E(() => REQ.find(r => r.u === '/me/events').body);
  ok(ev.isOnlineMeeting === true && ev.onlineMeetingProvider === 'teamsForBusiness' && ev.start.dateTime === '2026-12-20T10:00:00' && ev.end.dateTime === '2026-12-20T10:30:00' && ev.start.timeZone === 'Arab Standard Time', 'teams meeting payload');
  ok(ev.recurrence && ev.recurrence.pattern.daysOfWeek[0] === 'sunday' && ev.recurrence.range.numberOfOccurrences === 4, 'weekly recurrence on the right day');
  ok(ev.attendees.every(a => a.type === 'required' && /@/.test(a.emailAddress.address)), 'attendees required');

  // النسخة التجريبية: الاجتماعات
  await p.goto(url + '?demo'); await p.waitForTimeout(700);
  await E(() => setUser(S.users.find(u => u.role === 'head').id)); await go('teams');
  ok((await txt()).includes('اربط تقويمك'), 'connect calendar screen');
  await p.click('[data-act=tms-connect]'); await p.waitForTimeout(300);
  ok((await txt()).includes('اجتماعك التالي') || (await txt()).includes('الاجتماع الحالي'), 'next meeting hero');
  ok(await p.locator('.tms-next a.tms-join').count() === 1, 'join link on next meeting');
  await p.click('[data-act=tms-r][data-r=pending] >> nth=0'); await p.waitForTimeout(200);
  ok(await p.locator('.tms-it.pend').count() === 2, 'two pending invitations');
  await p.click('[data-act=tms-open][data-id=e2]'); await p.waitForTimeout(250);
  await p.click('[data-act=tms-resp][data-r=accept]'); await p.waitForTimeout(250);
  ok(await E(() => TMS.list.find(e => e.id === 'e2').resp === 'accepted' && TMS.list.filter(tmsPending).length === 1), 'accepting clears invitation');
  await p.click('[data-act=tms-day][data-id=e2]'); await p.waitForTimeout(150);
  ok(await E(() => plRec().items.some(i => i.ext === 'e2' && i.type === 'meet' && i.t === '10:30')), 'meeting added to my day');
  await p.click('[data-act=tms-mail][data-id=e2]'); await p.waitForTimeout(300);
  ok(await E(() => MC && MC.mode === 'new' && MXCH.mcTo.length >= 1 && MC.subj.startsWith('بخصوص:')), 'email attendees opens composer');
  await p.click('[data-act=mc-discard]');
  await p.click('[data-act=tms-r][data-r=today] >> nth=0'); await p.waitForTimeout(150);
  await p.click('[data-act=tms-open][data-id=e3]'); await p.waitForTimeout(200);
  await p.click('[data-act=tms-cancel]'); await p.click('[data-act=tms-cancel-ok]'); await p.waitForTimeout(200);
  ok(await E(() => TMS.list.find(e => e.id === 'e3').cancel), 'organizer can cancel');
  await go('myday'); ok((await txt()).includes('اجتماع متبقٍ اليوم'), 'my day shows meetings banner');

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`stage18: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
