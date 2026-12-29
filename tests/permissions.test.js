const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push('PE '+e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')); await p.waitForTimeout(400);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(60)};
 const E=(f,a)=>p.evaluate(f,a);
 // static permission checks
 const r=await E(()=>{const U=id=>uById(id);const o={};
  o.headOther=canAssignTo(U('u_fin_1'),U('u_vol_h')); o.headOwn=canAssignTo(U('u_vol_1'),U('u_vol_h')); o.execAny=canAssignTo(U('u_fin_1'),U('u_exec1')); o.adminAny=canAssignTo(U('u_fin_1'),U('u_admin'));
  o.supAssign=canAssignTo(U('u_fin_1'),U('u_sup')); o.memberAssign=canAssignTo(U('u_vol_2'),U('u_vol_1')); o.boardAssign=canAssignTo(U('u_vol_2'),U('u_b1'));
  const tf=S.tasks.find(t=>t.dept==='fin'&&t.status==='open'); o.memberSeeOther=canSeeTask(tf,U('u_vol_1')); o.headSeeOther=canSeeTask(tf,U('u_vol_h')); o.supSee=canSeeTask(tf,U('u_sup')); o.donorSee=canSeeTask(tf,U('u_d1'));
  o.supWork=canWork(tf,U('u_sup')); o.execWork=canWork(tf,U('u_exec1'));
  o.extApprMember=approverOf('ext',U('u_vol_1')); o.extApprHead=approverOf('ext',U('u_vol_h'));
  o.collabHeadOwn=approverOf('collab',U('u_vol_h'),U('u_vol_2')); o.collabMemberOther=approverOf('collab',U('u_vol_1'),U('u_fin_1')); o.collabMemberSame=approverOf('collab',U('u_vol_1'),U('u_vol_2'));
  o.boardDecide=can('board.decide',U('u_b1')); o.donorDecide=can('board.decide',U('u_d1')); o.donorSurvey=can('survey.fill',U('u_d1')); o.boardSurvey=can('survey.fill',U('u_b1'));
  o.supCreate=can('task.create',U('u_sup')); o.execRoute=can('task.route',U('u_exec1')); o.headRoute=can('task.route',U('u_vol_h'));
  return o});
 ok(!r.headOther,'head to other dept'); ok(r.headOwn,'head own'); ok(r.execAny&&r.adminAny,'exec/admin any'); ok(!r.supAssign&&!r.memberAssign&&!r.boardAssign,'sup/member/board no assign');
 ok(!r.memberSeeOther&&!r.headSeeOther&&r.supSee&&!r.donorSee,'visibility'); ok(!r.supWork&&!r.execWork,'work only staff');
 ok(r.extApprMember==='u_vol_h'&&r.extApprHead==='exec','ext approver'); ok(r.collabHeadOwn==='self'&&r.collabMemberOther==='exec'&&r.collabMemberSame==='exec','collab approver');
 ok(r.boardDecide&&!r.donorDecide&&r.donorSurvey&&!r.boardSurvey,'board/donor'); ok(!r.supCreate&&r.execRoute&&!r.headRoute,'create/route');
 // Flow 1: member extension via UI
 await as('u_vol_1'); await E(()=>location.hash='mywork'); await p.waitForTimeout(80);
 const tid=await E(()=>{const t=S.tasks.find(t=>t.asg==='u_vol_1'&&t.status==='open'&&!S.reqs.some(q=>q.task===t.id&&q.status==='pending'));return t.id});
 await E(id=>openTask(id),tid); await p.click('[data-act=f5-help]'); await p.click('[data-act=t-pane][data-p=ext]'); await p.fill('#pWhy','سبب'); await p.click('[data-act=t-send]');
 ok(await E(id=>S.reqs.some(q=>q.task===id&&q.type==='ext'&&q.appr==='u_vol_h'&&q.status==='pending'),tid),'ext created to head');
 ok(await E(()=>S.notifs.some(n=>n.to==='u:u_vol_h'&&/طلب تمديد/.test(n.t))),'head notified ext');
 // reassign button not shown to member
 ok(!(await p.$('[data-act=t-pane][data-p=assign]')),'member no assign btn');
 // multiple files
 await p.setInputFiles('#tFiles',[{name:'a.pdf',mimeType:'application/pdf',buffer:Buffer.from('a')},{name:'b.jpg',mimeType:'image/jpeg',buffer:Buffer.from('b')}]); await p.waitForTimeout(300);
 ok(await E(id=>taskById(id).files.length>=2,tid),'multi files');
 await E(()=>closeModal());
 // exec cannot decide head's ext
 await as('u_exec1'); ok(await E(id=>!S.reqs.filter(q=>q.task===id&&q.type==='ext').some(q=>canDecide(q)),tid),'exec not approver of member ext');
 await as('u_vol_h'); await E(()=>location.hash='inbox'); await p.waitForTimeout(80);
 const qid=await E(id=>S.reqs.find(q=>q.task===id&&q.type==='ext'&&q.status==='pending').id,tid);
 await p.click(`[data-act=q-ok][data-id=${qid}]`);
 ok(await E(([id,q])=>{const r=S.reqs.find(x=>x.id===q);return r.status==='approved'&&taskById(id).due===r.newDue},[tid,qid]),'ext applied');
 ok(await E(()=>S.notifs.some(n=>n.to==='u:u_vol_1'&&/اعتُمد تمديد/.test(n.t))),'member notified ext decision');
 // Flow 2: collab seeded (prj_1 -> exc_2) target cannot see before approval
 const ct=await E(()=>S.reqs.find(q=>q.type==='collab').task);
 ok(await E(id=>!canSeeTask(taskById(id),uById('u_exc_2')),ct),'collab target hidden before approval');
 await as('u_exec1'); await E(()=>location.hash='inbox'); await p.waitForTimeout(80);
 const cq=await E(()=>S.reqs.find(q=>q.type==='collab').id); await p.click(`[data-act=q-ok][data-id=${cq}]`);
 ok(await E(id=>canSeeTask(taskById(id),uById('u_exc_2'))&&canWork(taskById(id),uById('u_exc_2')),ct),'collab visible after');
 ok(await E(()=>S.notifs.some(n=>n.to==='u:u_exc_2')&&S.notifs.some(n=>n.to==='dept:exc')),'collab notified target+head');
 // share seeded
 const sq=await E(()=>S.reqs.find(q=>q.type==='share').id); await p.click(`[data-act=q-ok][data-id=${sq}]`);
 ok(await E(id=>{const q=S.reqs.find(x=>x.id===id),t=taskById(q.task);return t.asg==='u_prj_1'&&t.sup.includes('u_frd_1')},sq),'share transferred');
 // inquiry decision route to other employee
 const iq=await E(()=>S.reqs.find(q=>q.type==='inq').id); await p.click(`[data-act=q-inq][data-id=${iq}]`);
 await p.fill('#iAns','نوافق على العودة للتفاوض'); await p.selectOption('#iTo','u_fin_2'); await p.click(`[data-act=q-inq-save]`);
 ok(await E(()=>S.tasks.some(t=>t.src==='exec'&&t.asg==='u_fin_2')&&S.notifs.some(n=>n.to==='u:u_fin_2')&&S.notifs.some(n=>n.to==='u:u_fin_h'&&/ردّت/.test(n.t))),'inq routed');
 // head shares to own member -> direct
 await as('u_vol_h'); const ht=await E(()=>{S.tasks.push({id:'TX1',title:'اختبار',dept:'vol',asg:'u_vol_h',due:'2026-10-20',status:'open',src:'manual',files:[],collab:[],sup:[],hist:[]});return 'TX1'});
 if(ht){await E(id=>{openTask(id);drawPane(id,'collab')},ht); await p.selectOption('#pTo','u_vol_2'); await p.fill('#pWhy','دعم'); await p.click('[data-act=t-send]');
  ok(await E(id=>taskById(id).collab.includes('u_vol_2'),ht),'head collab own direct'); await E(()=>closeModal());} else console.log('no head task');
 // head assign modal lists only team
 await E(()=>location.hash='team'); await p.waitForTimeout(80); await p.click('[data-act=task-add]');
 const opts=await E(()=>[...document.querySelectorAll('#tkAsg option')].map(o=>o.value)); ok(opts.every(v=>v.startsWith('u_vol')),'head modal only team '+opts);
 await p.fill('#tkTitle','مهمة فريق'); await p.selectOption('#tkAsg','u_vol_2'); await p.click('#taskForm button[type=submit]');
 ok(await E(()=>S.tasks.some(t=>t.title==='مهمة فريق'&&t.asg==='u_vol_2')&&S.notifs.some(n=>n.to==='u:u_vol_2'&&/مهمة فريق/.test(n.t))),'head assign + notify');
 // exec route to any
 await as('u_exec1'); const ft=await E(()=>S.tasks.find(t=>t.dept==='vol'&&t.status==='open').id); await E(id=>{openTask(id);drawPane(id,'assign')},ft);
 const eo=await E(()=>[...document.querySelectorAll('#pTo option')].length); ok(eo>20,'exec route list all '+eo); await p.selectOption('#pTo','u_com_2'); await p.click('[data-act=t-send]');
 ok(await E(id=>taskById(id).asg==='u_com_2',ft),'exec routed'); await E(()=>closeModal());
 // board decision
 await as('u_b1'); await E(()=>location.hash='board'); await p.waitForTimeout(100);
 const db=await p.$('[data-act=dec-new]'); ok(!!db,'board sees decide btn');
 await db.click(); await p.fill('#dText','قرار اختبار'); await p.click('[data-act=dec-issue]');
 ok(await E(()=>S.decisions.some(d=>d.text==='قرار اختبار'&&d.status==='pending_exec')&&!S.tasks.some(t=>t.src==='board'&&t.title.includes('قرار اختبار'))&&S.notifs.some(n=>n.to==='exec'&&/قرار جديد/.test(n.t))),'board decision goes to exec first');
 await as('u_exec1'); await E(()=>location.hash='decisions'); await p.waitForTimeout(100); await p.click('[data-act=dec-assign]'); await p.click('[data-act=dec-assign-save]');
 ok(await E(()=>S.decisions.some(d=>d.text==='قرار اختبار'&&d.status==='assigned'&&d.assignedBy==='u_exec1')&&S.tasks.some(t=>t.src==='board'&&t.title.includes('قرار اختبار'))),'exec assigns the decision');
 await as('u_d1'); await E(()=>location.hash='board'); await p.waitForTimeout(100); ok(!(await p.$('[data-act=dec-new]')),'donor no decide');
 // donor survey
 await E(()=>location.hash='survey'); await p.waitForTimeout(100);
 for(let i=0;i<6;i++) await p.click(`input[name=q${i}][value="${7+i%3}"]`,{force:true});
 await p.click('#svForm button[type=submit]'); ok(await E(()=>S.surveys.some(s=>s.by==='u_d1'&&s.month==='2026-08'&&s.a[0]===7)),'survey saved (update)');
 // route guard: donor cannot open tasks page
 await E(()=>location.hash='tasks'); await p.waitForTimeout(80); ok(await E(()=>route()==='dash'),'route guard (donor lands on the dashboard, not tasks)');
 // member cannot open inbox decisions for others
 await as('u_vol_2'); ok(await E(()=>S.reqs.filter(q=>canDecide(q)).length===0),'member decides nothing');
 // notif counts
 const nc=await E(()=>{const o={};['u_vol_1','u_vol_h','u_exec1','u_fin_2','u_b1','u_d1'].forEach(id=>{const k=myKeys(uById(id));o[id]=S.notifs.filter(n=>k.includes(n.to)).length});return o}); console.log('notifs',JSON.stringify(nc));
 // reload persistence
 await p.reload(); await p.waitForTimeout(300); ok(await E(()=>S.decisions.some(d=>d.text==='قرار اختبار')),'persisted');
 await as('u_exec1'); await E(()=>location.hash='inbox'); await p.waitForTimeout(80); await p.screenshot({path:'shots/v3-exec-inbox2.png',fullPage:true});
 await as('u_vol_1'); await E(()=>{location.hash='mywork'}); await p.waitForTimeout(80); await E(id=>openTask(id),tid); await p.screenshot({path:'shots/v3-taskmodal.png'});
 console.log('PASS',pass,'FAIL',fail); console.log('ERRS',errs.join('\n')); await b.close();})();
