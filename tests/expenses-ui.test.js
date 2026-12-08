// واجهة متابعة المصروفات: النطاق حسب الدور، ومسار طلب الصرف (طلب ← اعتماد ← صرف)، والتنبيهات، والتصدير
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 try{const f=require.resolve('xlsx/dist/xlsx.full.min.js'); await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:f,contentType:'application/javascript'}))}catch(e){} // نسخة محلية إن وُجدت
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')+'?demo'); await p.waitForTimeout(500);
 await p.evaluate(()=>{localStorage.clear()}); await p.reload(); await p.waitForTimeout(500);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const E=(f,a)=>p.evaluate(f,a);
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(80);await E(()=>{FS.year=null;FS.dept='';location.hash='expenses'});await p.waitForTimeout(120)};
 // النطاق
 const sc=await E(()=>{const U=id=>uById(id);const vis=u=>BG().filter(b=>canSeeBg(b,U(u))).map(b=>b.id).sort().join(',');
  return {exec:vis('u_exec1'),finh:vis('u_fin_h'),fin1:vis('u_fin_1'),prjh:vis('u_prj_h'),prj1:vis('u_prj_1'),volh:vis('u_vol_h'),b:finScope(U('u_b1')),d:finScope(U('u_d1')),
   budgetFin:canBudget(U('u_fin_h')),budgetFin1:canBudget(U('u_fin_1')),budgetPrj:canBudget(U('u_prj_h')),ledgerFin1:canLedger(U('u_fin_1')),ledgerSup:canLedger(U('u_sup')),
   reqPrj1:canRequest(bgById('BGD2'),U('u_prj_1')),reqPrj1Other:canRequest(bgById('BGD1'),U('u_prj_1')),reqVol:canRequest(bgById('BGD1'),U('u_vol_h'))}});
 ok(sc.exec.split(',').length===8&&sc.finh===sc.exec&&sc.fin1===sc.exec,'exec and finance see all');
 ok(sc.prjh==='BGD1,BGD2,BGD3,BGD8','dept head sees own dept'); ok(sc.prj1==='BGD2','member sees owned budget'); ok(sc.volh==='BGD4','vol head sees vol');
 ok(sc.b===null&&sc.d===null,'board/donor no access');
 ok(sc.budgetFin&&!sc.budgetFin1&&!sc.budgetPrj,'only finance head creates budgets'); ok(sc.ledgerFin1&&!sc.ledgerSup,'finance member records; sup does not');
 ok(await E(()=>!canBudget(uById('u_exec1'))&&!canLedger(uById('u_exec1'))),'exec does not upload budgets or record');
 ok(sc.reqPrj1&&!sc.reqPrj1Other&&!sc.reqVol,'request scope');
 // التنقل
 await as('u_b1'); ok(!(await E(()=>navItems().some(x=>x[0]==='expenses'))),'board has no nav');
 await as('u_prj_1'); ok(await E(()=>navItems().some(x=>x[0]==='expenses')),'budget owner has nav');
 await as('u_vol_1'); ok(!(await E(()=>navItems().some(x=>x[0]==='expenses'))),'member without budget has no nav');
 // طلب صرف من مالك الميزانية
 await as('u_prj_1'); await E(()=>{FS.sel='BGD2';render()});
 ok(await p.locator('[data-act="fx-add"][data-k="req"]').count()===1&&await p.locator('[data-act="fx-add"][data-k="in"]').count()===0,'owner sees request button only');
 await p.click('[data-act="fx-add"][data-k="req"]'); await p.fill('#txAmt','5000'); await p.fill('#txCat','نقل وتوزيع'); await p.fill('#txNote','توزيع إضافي');
 ok(await E(()=>document.querySelector('input[name="txBasis"]:checked').value)==='extra','over-budget amount switches to extra spend');
 await p.check('input[name="txBasis"][value="plan"]'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(100);
 ok(await E(()=>!FX().some(x=>x.amount===5000)),'plan basis blocked above available');
 await p.check('input[name="txBasis"][value="extra"]'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(100);
 ok(await p.isVisible('#txOverW'),'extra spend needs justification');
 await p.fill('#txOver','زيادة الطلاب'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(150);
 const rq=await E(()=>FX().filter(x=>x.by==='u_prj_1'&&x.amount===5000)[0]);
 ok(rq&&rq.status==='pending'&&rq.basis==='extra'&&rq.over==='زيادة الطلاب','extra request saved pending');
 ok(await E(()=>S.notifs.some(n=>n.to==='dept:fin'&&n.t.includes('طلب صرف جديد'))),'finance notified');
 // طلب ضمن الموازنة
 await as('u_prj_h'); await E(()=>{FS.sel='BGD3';render()});
 await p.click('[data-act="fx-add"][data-k="req"]'); await p.fill('#txAmt','100'); await p.fill('#txCat','نقل وتوزيع'); await p.fill('#txNote','نقل'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(150);
 const rq2=await E(()=>FX().find(x=>x.by==='u_prj_h'&&x.amount===100)); ok(rq2&&rq2.basis==='plan','plan request saved');
 // اعتماد المالية
 await as('u_exec1'); await E(()=>{FS.sel=null;FS.tab='req';render()});
 ok(await p.locator(`[data-act="fx-approve"][data-id="${rq.id}"]`).count()===0,'exec does not see regular approval');
 await as('u_fin_h'); await E(()=>{FS.sel=null;FS.tab='req';render()});
 await p.click(`[data-act="fx-approve"][data-id="${rq2.id}"]`); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(100);
 ok(await E(id=>FX().find(x=>x.id===id).status==='approved',rq2.id),'finance head approved plan request');
 await p.click(`[data-act="fx-approve"][data-id="${rq.id}"]`); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(100);
 ok(await E(id=>FX().find(x=>x.id===id).status==='escal',rq.id),'extra request forwarded to exec');
 await as('u_exec1'); await E(()=>{FS.tab='req';render()});
 await p.click(`[data-act="fx-approve"][data-id="${rq.id}"]`); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(100);
 ok(await E(id=>FX().find(x=>x.id===id).status==='approved',rq.id),'exec final approval');
 ok(await E(()=>S.notifs.some(n=>n.to==='u:u_prj_1'&&n.t.includes('اعتُمد'))),'requester notified');
 // الصرف
 await as('u_fin_1'); await E(()=>{FS.tab='req';render()});
 await p.click(`[data-act="fx-pay"][data-id="${rq.id}"]`); await p.fill('#payRef','ص-999'); await p.click('#fxPayForm button[type=submit]'); await p.waitForTimeout(150);
 const paid=await E(id=>FX().find(x=>x.id===id),rq.id); ok(paid.status==='paid'&&paid.ref==='ص-999'&&paid.paidBy==='u_fin_1','finance paid');
 ok(await E(()=>bgState(bgById('BGD2'))==='over'||bgState(bgById('BGD2'))==='deficit'),'budget state updated');
 ok(await E(()=>S.audit.some(a=>a.action==='صرف طلب')),'audit logged');
 ok(await E(()=>!canApproveFx({status:'pending',by:'u_fin_1'},uById('u_fin_1'))&&!canApproveFx({status:'pending',by:'u_fin_h'},uById('u_fin_h'))&&canApproveFx({status:'pending',by:'u_fin_h'},uById('u_exec1'))),'approval routing');
 // رفع الموازنة السنوية
 const XL=await E(async()=>{const X=await loadXLSX();const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([ANN_HEAD,['التطوع','يوم التطوع العالمي','برنامج التطوع','برامج وأنشطة',12000,'','2027-12-01','2027-12-31','','',0,0,0,0,0,0,0,0,0,0,0,12000],['إدارة غير موجودة','x','','',1],['الاتصال المؤسسي','التقرير السنوي','','تشغيلية وإدارية',5000]]),'الموازنة');return Array.from(new Uint8Array(X.write(wb,{type:'array',bookType:'xlsx'})))}).catch(e=>null);
 if(XL){await as('u_fin_h'); await E(()=>{FS.tab='over';render()}); await p.click('[data-act="fx-annual"]'); await p.fill('#annYear','2027'); await p.fill('#annRef','قرار 1/2027');
  await p.setInputFiles('#fxAnnFile',{name:'m.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(XL)}); await p.waitForTimeout(400);
  ok(await p.isDisabled('#fxAnnGo'),'annual upload blocked by unknown department');
  const XL2=await E(async()=>{const X=await loadXLSX();const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([ANN_HEAD,['التطوع','يوم التطوع العالمي','برنامج التطوع','برامج وأنشطة',12000,'','2027-12-01','2027-12-31','','',0,0,0,0,0,0,0,0,0,0,0,12000],['الاتصال المؤسسي','التقرير السنوي','','تشغيلية وإدارية',5000]]),'الموازنة');return Array.from(new Uint8Array(X.write(wb,{type:'array',bookType:'xlsx'})))});
  await p.setInputFiles('#fxAnnFile',{name:'m2.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(XL2)}); await p.waitForTimeout(400);
  await p.click('#fxAnnGo'); await p.waitForTimeout(150);
  const ab=await E(()=>BG().filter(b=>b.year==='2027')); ok(ab.length===2&&ab[0].appr&&ab[0].appr.ref==='قرار 1/2027'&&ab.find(b=>b.name==='يوم التطوع العالمي').plan[11]===12000,'annual budget uploaded with plan and approval ref');
  ok(await E(()=>S.notifs.some(n=>n.to==='dept:vol'&&n.t.includes('اعتُمدت موازنة 2027'))),'departments notified of approved budget');
  ok(await E(()=>FS.tab==='depts'&&document.querySelectorAll('.fx-dept').length===2),'departments tab shows each department');
 } else ok(false,'xlsx lib not loaded');
 // التبويبات والتصدير والتقرير الشهري
 await as('u_exec1');
 for(const t of ['over','depts','bgs','req','tx','month']){await E(t=>{FS.sel=null;FS.tab=t;render()},t); ok(await p.locator('#view h1').first().textContent().then(s=>s.includes('متابعة المصروفات'))&&await p.locator('#view .warnbox,#view .card').count()>0,'tab '+t)}
 ok(await E(()=>{FS.tab='over';render();return document.querySelectorAll('#view .fx-months .fx-m').length})===12,'monthly chart');
 const [dl]=await Promise.all([p.waitForEvent('download'),E(()=>fxCsvBudgets())]); const csv=require('fs').readFileSync(await dl.path(),'utf8'); ok(csv.includes('الميزانية')&&csv.includes('سلة رمضان الغذائية'),'csv export');
 ok(await E(()=>PERMS.some(x=>x[0]==='fin.approve')),'perms matrix lists finance rows');
 console.log(`expenses-ui: ${pass} passed, ${fail} failed`); if(errs.length) console.log('ERRS',errs); await b.close(); if(fail||errs.length) process.exit(1);
})();
