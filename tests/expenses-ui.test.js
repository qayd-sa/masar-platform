// واجهة متابعة المصروفات: النطاق حسب الدور، ومسار طلب الصرف (طلب ← اعتماد ← صرف)، والتنبيهات، والتصدير
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')+'?demo'); await p.waitForTimeout(500);
 await p.evaluate(()=>{localStorage.clear()}); await p.reload(); await p.waitForTimeout(500);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const E=(f,a)=>p.evaluate(f,a);
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(80);await E(()=>{location.hash='expenses'});await p.waitForTimeout(120)};
 // النطاق
 const sc=await E(()=>{const U=id=>uById(id);const vis=u=>BG().filter(b=>canSeeBg(b,U(u))).map(b=>b.id).sort().join(',');
  return {exec:vis('u_exec1'),finh:vis('u_fin_h'),fin1:vis('u_fin_1'),prjh:vis('u_prj_h'),prj1:vis('u_prj_1'),volh:vis('u_vol_h'),b:finScope(U('u_b1')),d:finScope(U('u_d1')),
   budgetFin:canBudget(U('u_fin_h')),budgetFin1:canBudget(U('u_fin_1')),budgetPrj:canBudget(U('u_prj_h')),ledgerFin1:canLedger(U('u_fin_1')),ledgerSup:canLedger(U('u_sup')),
   reqPrj1:canRequest(bgById('BGD2'),U('u_prj_1')),reqPrj1Other:canRequest(bgById('BGD1'),U('u_prj_1')),reqVol:canRequest(bgById('BGD1'),U('u_vol_h'))}});
 ok(sc.exec.split(',').length===8&&sc.finh===sc.exec&&sc.fin1===sc.exec,'exec and finance see all');
 ok(sc.prjh==='BGD1,BGD2,BGD3,BGD8','dept head sees own dept'); ok(sc.prj1==='BGD2','member sees owned budget'); ok(sc.volh==='BGD4','vol head sees vol');
 ok(sc.b===null&&sc.d===null,'board/donor no access');
 ok(sc.budgetFin&&!sc.budgetFin1&&!sc.budgetPrj,'only finance head creates budgets'); ok(sc.ledgerFin1&&!sc.ledgerSup,'finance member records; sup does not');
 ok(sc.reqPrj1&&!sc.reqPrj1Other&&!sc.reqVol,'request scope');
 // التنقل
 await as('u_b1'); ok(!(await E(()=>navItems().some(x=>x[0]==='expenses'))),'board has no nav');
 await as('u_prj_1'); ok(await E(()=>navItems().some(x=>x[0]==='expenses')),'budget owner has nav');
 await as('u_vol_1'); ok(!(await E(()=>navItems().some(x=>x[0]==='expenses'))),'member without budget has no nav');
 // طلب صرف من مالك الميزانية
 await as('u_prj_1'); await E(()=>{FS.sel='BGD2';render()});
 ok(await p.locator('[data-act="fx-add"][data-k="req"]').count()===1&&await p.locator('[data-act="fx-add"][data-k="in"]').count()===0,'owner sees request button only');
 await p.click('[data-act="fx-add"][data-k="req"]'); await p.fill('#txAmt','5000'); await p.fill('#txCat','نقل وتوزيع'); await p.fill('#txNote','توزيع إضافي');
 await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(100);
 ok(await p.isVisible('#txOverW'),'over-budget justification required');
 await p.fill('#txOver','زيادة الطلاب'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(150);
 const rq=await E(()=>FX().filter(x=>x.by==='u_prj_1'&&x.amount===5000)[0]);
 ok(rq&&rq.status==='pending'&&rq.over==='زيادة الطلاب','request saved pending with justification');
 ok(await E(()=>S.notifs.some(n=>n.to==='exec'&&n.t.includes('طلب صرف جديد'))),'exec notified');
 // الاعتماد
 await as('u_exec1'); await E(()=>{FS.sel=null;FS.tab='req';render()});
 await p.click(`[data-act="fx-approve"][data-id="${rq.id}"]`); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(100);
 ok(await E(id=>FX().find(x=>x.id===id).status==='approved',rq.id),'exec approved');
 ok(await E(()=>S.notifs.some(n=>n.to==='u:u_prj_1'&&n.t.includes('اعتُمد'))),'requester notified');
 // الصرف
 await as('u_fin_1'); await E(()=>{FS.tab='req';render()});
 await p.click(`[data-act="fx-pay"][data-id="${rq.id}"]`); await p.fill('#payRef','ص-999'); await p.click('#fxPayForm button[type=submit]'); await p.waitForTimeout(150);
 const paid=await E(id=>FX().find(x=>x.id===id),rq.id); ok(paid.status==='paid'&&paid.ref==='ص-999'&&paid.paidBy==='u_fin_1','finance paid');
 ok(await E(()=>bgState(bgById('BGD2'))==='over'||bgState(bgById('BGD2'))==='deficit'),'budget state updated');
 ok(await E(()=>S.audit.some(a=>a.action==='صرف طلب')),'audit logged');
 // الرفض يتطلب سببًا، ولا يعتمد أحد طلبه
 ok(await E(()=>!canApproveFx({status:'pending',by:'u_exec1'},uById('u_exec1'))),'no self-approval');
 // التبويبات والتصدير والتقرير الشهري
 await as('u_exec1');
 for(const t of ['over','bgs','req','tx','month']){await E(t=>{FS.sel=null;FS.tab=t;render()},t); ok(await p.locator('#view h1').first().textContent().then(s=>s.includes('متابعة المصروفات')),'tab '+t)}
 ok(await E(()=>{FS.tab='over';render();return document.querySelectorAll('#view .fx-months .fx-m').length})===12,'monthly chart');
 const [dl]=await Promise.all([p.waitForEvent('download'),E(()=>fxCsvBudgets())]); const csv=require('fs').readFileSync(await dl.path(),'utf8'); ok(csv.includes('الميزانية')&&csv.includes('سلة رمضان الغذائية'),'csv export');
 ok(await E(()=>PERMS.some(x=>x[0]==='fin.approve')),'perms matrix lists finance rows');
 console.log(`expenses-ui: ${pass} passed, ${fail} failed`); if(errs.length) console.log('ERRS',errs); await b.close(); if(fail||errs.length) process.exit(1);
})();
