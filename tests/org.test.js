// اختبار استيراد الهيكل التنظيمي الفعلي
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')); await p.waitForTimeout(400);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}}; const E=(f,a)=>p.evaluate(f,a);
 const r=await E(()=>{S.uid='u_admin'; return importOrg(REAL_ORG,{silent:true})});
 ok(r.n===9&&!r.errs.length,'9 imported '+JSON.stringify(r));
 ok(r.empty.length===0,'every dept has a head '+r.empty);
 const o=await E(()=>{const n=x=>S.users.find(u=>u.name===x);return {ceo:n('عثمان حسين حكمي'),ch:n('سلطان صالح الحربي'),pr:n('بندر محسن الحارثي'),m:n('أمجد عبدالله الشهابي'),fin:headOf('fin'),frd:headOf('frd'),pmo:headOf('pmo'),com:headOf('com'),demoExec:S.users.filter(u=>u.role==='exec').length,board:S.users.filter(u=>u.role==='board').map(u=>u.name),staff:S.users.filter(isStaff).length,admin:!!uById('u_admin'),sup:!!uById('u_sup'),orphan:S.tasks.filter(t=>t.status==='open'&&t.asg&&!uById(t.asg)).length}});
 ok(o.ceo.role==='exec'&&!o.ceo.dept&&o.demoExec===1,'ceo exec only');
 ok(o.ch.role==='board'&&o.board.length===1,'chair board '+o.board);
 ok(o.pr.role==='head'&&o.pr.dept==='prj'&&o.pr.manager===o.ceo.id,'project head under ceo');
 ok(o.m.role==='head'&&o.m.dept==='com'&&JSON.stringify(o.m.depts)==='["pmo"]'&&o.m.manager===o.pr.id&&o.m.email==='Amjad.sh@alejabiah.org.sa','amjad heads com+pmo under bandar');
 ok(o.fin&&o.fin.name==='عبدالعزيز بن حمزة الغامدي'&&o.frd&&o.frd.id===o.fin.id&&o.pmo.name==='أمجد عبدالله الشهابي'&&o.com.id===o.pmo.id,'multi-dept heads');
 ok(o.staff===7&&o.admin&&o.sup&&o.orphan===0,'staff 7, system accounts kept, no orphan tasks '+JSON.stringify({s:o.staff,o:o.orphan}));
 // إعادة الاستيراد تحفظ الحسابات
 const k=await E(()=>{const u=S.users.find(x=>x.name==='فارس سبتي الغامدي');u.login='vol.123';u.acct='x';const id=u.id;importOrg(REAL_ORG,{silent:true});const v=S.users.find(x=>x.name==='فارس سبتي الغامدي');return v.id===id&&v.login==='vol.123'&&S.users.filter(x=>x.name===v.name).length===1});
 ok(k,'reimport keeps id+login');
 ok(await E(()=>{S.settings.orgReal=null;return applyRealOrg()&&!!S.settings.orgReal&&!applyRealOrg()&&uById('u_admin').name==='مدير النظام'}),'applyRealOrg once');
 ok(await E(()=>{const a=S.users.find(u=>u.name==='أمجد عبدالله الشهابي');const k=myKeys(a);return k.includes('dept:com')&&k.includes('dept:pmo')&&staffOf('pmo').some(u=>u.id===a.id)&&canAssignTo(a,S.users.find(u=>u.name==='بندر محسن الحارثي'))}),'amjad notif keys + assignable by bandar');
 ok(await E(()=>{S.settings.cleanStart=null;const ok1=applyCleanStart();return ok1&&!S.tasks.length&&!S.ev.length&&!S.recur.length&&!S.reqs.length&&!applyCleanStart()&&compute().org!==undefined}),'clean start');
 ok(await E(()=>{S.settings.cleanReports=null;return applyCleanReports()&&!S.snapshots.length&&!S.decisions.length&&!S.surveys.length&&REP_MONTHS.every(k=>S.reports[k].status==='draft')&&!applyCleanReports()}),'clean reports');
 ok(await E(()=>{ensureYearDist();return DEPTS.every(d=>S.tasks.some(t=>t.src==='dist'&&t.dept===d.id&&t.asg===headOf(d.id).id))}),'dist tasks recreated for all heads');
 await E(()=>{const a=S.users.find(u=>u.name==='أمجد عبدالله الشهابي');S.uid=a.id;S.role='dept';S.dept='com';render()}); await p.waitForTimeout(100);
 ok(await E(()=>{const s=document.getElementById('myDept');return !!s&&!document.getElementById('myDeptWrap').hidden&&s.options.length===2}),'dept switcher');
 await p.selectOption('#myDept','pmo'); ok(await E(()=>S.dept==='pmo'),'switch to pmo');
 ok(!errs.length,'errors '+errs); console.log(`org: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0);
})();
