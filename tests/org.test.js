// اختبار استيراد الهيكل التنظيمي الفعلي
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')); await p.waitForTimeout(400);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}}; const E=(f,a)=>p.evaluate(f,a);
 const csv=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
 const r=await E(c=>{S.uid='u_admin'; const rows=c?parseCSV(c):REAL_ORG; const r=importOrg(rows,{silent:true}); return r},csv);
 ok(r.n===9&&!r.errs.length,'9 imported '+JSON.stringify(r));
 ok(JSON.stringify(r.empty.sort())===JSON.stringify(['الاتصال المؤسسي','تنمية الموارد المالية','مكتب إدارة المشاريع'].sort()),'empty depts '+r.empty);
 const o=await E(()=>{const n=x=>S.users.find(u=>u.name===x);return {ceo:n('عثمان حسين حكمي'),ch:n('سلطان صالح الحربي'),pr:n('بندر محسن الحارثي'),m:n('أمجد عبدالله الشهابي'),fin:headOf('fin'),demoExec:S.users.filter(u=>u.role==='exec').length,board:S.users.filter(u=>u.role==='board').map(u=>u.name),staff:S.users.filter(isStaff).length,admin:!!uById('u_admin'),sup:!!uById('u_sup'),orphan:S.tasks.filter(t=>t.status==='open'&&t.asg&&!uById(t.asg)).length}});
 ok(o.ceo.role==='exec'&&!o.ceo.dept&&o.demoExec===1,'ceo exec only');
 ok(o.ch.role==='board'&&o.board.length===1,'chair board '+o.board);
 ok(o.pr.role==='head'&&o.pr.dept==='prj'&&o.pr.manager===o.ceo.id,'project head under ceo');
 ok(o.m.role==='member'&&o.m.manager===o.pr.id&&o.m.email==='Amjad.sh@alejabiah.org.sa','member under head');
 ok(o.fin&&o.fin.name==='عبدالعزيز بن حمزة الغامدي','finance head');
 ok(o.staff===7&&o.admin&&o.sup&&o.orphan===0,'staff 7, system accounts kept, no orphan tasks '+JSON.stringify({s:o.staff,o:o.orphan}));
 // إعادة الاستيراد تحفظ الحسابات
 const k=await E(()=>{const u=S.users.find(x=>x.name==='فارس سبتي الغامدي');u.login='vol.123';u.acct='x';const id=u.id;importOrg(REAL_ORG,{silent:true});const v=S.users.find(x=>x.name==='فارس سبتي الغامدي');return v.id===id&&v.login==='vol.123'&&S.users.filter(x=>x.name===v.name).length===1});
 ok(k,'reimport keeps id+login');
 ok(await E(()=>{S.settings.orgReal=null;return applyRealOrg()&&!!S.settings.orgReal&&!applyRealOrg()&&uById('u_admin').name==='مدير النظام'}),'applyRealOrg once');
 ok(!errs.length,'errors '+errs); console.log(`org: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0);
})();
