// اختبارات الإصدار 4: المراجع، صلاحيات مدير النظام، توزيع المهام، الحسابات، شاشات الدخول
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push('PE '+e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')); await p.waitForTimeout(400);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(60)};
 const E=(f,a)=>p.evaluate(f,a);
 ok(await E(()=>PERMS.every(x=>x[2].length===8)),'perms 8 roles');
 ok(await E(()=>PERMS.every(x=>can(x[0],uById('u_admin')))),'admin has every permission');
 const a=await E(()=>{const U=uById('u_aud1');return {view:can('task.viewAll',U),note:can('aud.note',U),create:can('task.create',U),route:can('task.route',U),org:can('org.manage',U),acct:can('acct.manage',U),link:can('ev.link',U),audit:can('audit',U)}});
 ok(a.view&&a.note&&a.audit&&!a.create&&!a.route&&!a.org&&!a.acct&&a.link,'auditor permissions (opens evidence files, read-only otherwise) '+JSON.stringify(a));
 ok(await E(()=>can('ev.link',uById('u_exec1'))&&can('ev.link',uById('u_vol_h'))&&!can('ev.link',uById('u_b1')||{role:'board'})&&!can('acct.manage',uById('u_exec1'))),'evidence files open by role scope; only admin manages accounts');
 // auditor note
 await as('u_aud1'); await E(()=>location.hash='tasks'); await p.waitForTimeout(80);
 ok(!(await p.$('[data-act=task-add]')),'auditor no create button');
 const tid=await E(()=>S.tasks.find(t=>t.status==='open'&&t.dept==='fin').id); await E(id=>openTask(id),tid);
 ok(!(await p.$('[data-act=t-done]'))&&!(await p.$('[data-act=t-pane][data-p=assign]')),'auditor read-only task');
 await p.fill('#audNote','الشاهد لا يطابق المخرج'); await p.click('[data-act=aud-note]');
 ok(await E(id=>{const t=taskById(id);return t.notes.length===1&&S.notifs.some(n=>n.to==='dept:fin'&&/ملاحظة مراجعة/.test(n.t))&&S.notifs.some(n=>n.to==='exec'&&/ملاحظة مراجعة/.test(n.t))&&S.notifs.some(n=>n.to==='u:'+t.asg)},tid),'auditor note notifies');
 await E(()=>closeModal()); await E(()=>location.hash='revnotes'); await p.waitForTimeout(80);
 ok((await p.textContent('#view')).includes('الشاهد لا يطابق المخرج'),'revnotes page lists note');
 // admin decides any pending request + view as
 await as('u_admin'); ok(await E(()=>S.reqs.filter(q=>q.status==='pending').every(q=>canDecide(q))),'admin can decide all');
 await p.selectOption('#viewAs','dept:vol'); await p.waitForTimeout(80); ok(await E(()=>S.role==='dept'&&S.dept==='vol'),'admin view as head');
 await p.selectOption('#viewAs','aud'); await p.waitForTimeout(80); ok(await E(()=>navItems().some(i=>i[0]==='revnotes')),'admin view as auditor');
 await p.selectOption('#viewAs','stk:board'); await p.waitForTimeout(80); ok(await E(()=>navItems().some(i=>i[0]==='decisions')),'admin view as board');
 // annual distribution tasks
 ok(await E(()=>DEPTS.every(d=>S.tasks.some(t=>t.src==='dist'&&t.dept===d.id&&t.year===2026&&t.asg===headOf(d.id).id))),'yearly dist task per head');
 // import without assignee -> waits for head distribution
 await as('u_admin'); await E(()=>{impPreview=parseRows([['اسم المهمة','الإدارة','مسؤول الإدارة (يوزّع المهمة)','المكلف (اختياري، يحدده مسؤول الإدارة)','تاريخ الاستحقاق','رمز النشاط (اختياري)','التكرار','ملاحظات'],['مهمة للتوزيع','التطوع','','','2026-10-25','','لا يتكرر','']],'t.csv');commitImport()});
 const dt=await E(()=>{const t=S.tasks.find(x=>x.title==='مهمة للتوزيع');return t&&{id:t.id,dist:t.dist,asg:t.asg}});
 ok(dt&&dt.dist&&dt.asg==='u_vol_h','imported task waits for head '+JSON.stringify(dt));
 ok(await E(()=>S.notifs.some(n=>n.to==='dept:vol'&&/بانتظار توزيعك/.test(n.t))),'head notified to distribute');
 await as('u_vol_h'); await E(()=>location.hash='mytasks'); await p.waitForTimeout(100);
 const opts=await E(id=>[...document.querySelectorAll('#dist-'+id+' option')].map(o=>o.value),dt.id);
 ok(opts.length>1&&opts.every(v=>v.startsWith('u_vol')),'dist options only own team '+opts);
 await p.selectOption('#dist-'+dt.id,'u_vol_2'); await p.click(`[data-act=dist-one][data-id=${dt.id}]`);
 ok(await E(id=>{const t=taskById(id);return t.asg==='u_vol_2'&&!t.dist&&S.notifs.some(n=>n.to==='u:u_vol_2'&&/مهمة للتوزيع/.test(n.t))},dt.id),'head distributed + notified');
 await as('u_fin_1'); ok(!(await E(()=>can('task.distribute'))),'member cannot distribute');
 // accounts (demo mode)
 await as('u_admin'); await E(()=>location.hash='accounts'); await p.waitForTimeout(100);
 await p.click('[data-act=acct-all]'); await p.waitForTimeout(500);
 const acc=await E(()=>({all:S.users.filter(u=>u.active!==false).every(u=>u.acct&&u.login),uniq:new Set(S.users.map(u=>u.login)).size===S.users.length,creds:lastCreds.length,pw:lastCreds.every(c=>c.pass.length>=10&&/\d/.test(c.pass)&&/[a-z]/.test(c.pass)&&/[A-Z]/.test(c.pass))}));
 ok(acc.all&&acc.uniq&&acc.creds>30&&acc.pw,'accounts generated '+JSON.stringify(acc));
 ok(!!(await p.$('[data-act=cred-csv]')),'credentials download offered'); await E(()=>closeModal());
 await as('u_exec1'); await E(()=>location.hash='accounts'); await p.waitForTimeout(80); ok(await E(()=>route()!=='accounts'),'exec cannot open accounts page');
 // login + first-login screens (Firebase stubbed)
 await E(()=>{FB.on=true;FB.ready=true;FB.user=null;render()}); ok(!!(await p.$('#loginForm #lgUser'))&&!!(await p.$('#lgPass')),'login form');
 ok(!(await p.textContent('#view')).includes('Google'),'no Google on login');
 await E(()=>{FB.user={email:'vol.123@x.app'};FB.member={uid:'u_vol_1',mustChange:true};FB.mustChange=true;render()}); ok(!!(await p.$('#firstForm #pwMail'))&&!!(await p.$('#pw2')),'first-login form');
 await p.fill('#pw1','abcdefgh'); await p.fill('#pw2','abcdefgh'); await p.fill('#pwMail','a@b.org'); await p.click('#firstForm button[type=submit]'); await p.waitForTimeout(50);
 ok(/8 أحرف/.test(await p.textContent('#lgErr')),'weak password rejected');
 await E(()=>{FB.on=false;FB.user=null;FB.mustChange=false;render()});
 ok(await E(()=>loginEmail('Vol.123')==='vol.123@masar-platform-12046.firebaseapp.com'),'username to auth email');
 ok(!(await E(()=>document.documentElement.innerHTML.includes('accounts.google.com'))),'no Google script');
 console.log('PASS',pass,'FAIL',fail); console.log('ERRS',errs.join('\n')); await b.close(); process.exit(fail||errs.length?1:0);
})();
