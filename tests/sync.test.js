// الحفظ في Firestore: يُرسل ما تغيّر فقط، ولا يرسل غير مدير النظام أقسام المستخدمين والإعدادات
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage();
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')); await p.waitForTimeout(400);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const run=role=>p.evaluate(role=>{
  const calls=[]; const ref={update:o=>{calls.push(['update',o]);return Promise.resolve()},set:o=>{calls.push(['set',o]);return Promise.resolve()}};
  FB.db={collection:c=>({doc:()=>c==='masar'?ref:{}}),batch:()=>({set(){},commit:()=>Promise.resolve()})};
  Object.assign(FB,{on:true,ready:true,denied:false,pushing:false,user:{email:'Someone@X'},member:{role,uid:S.uid}});
  FB.base={}; FB_KEYS.forEach(k=>FB.base[k]=JSON.stringify(S[k]??null));
  const out={};
  fbPush(); out.noop=calls.length;
  S.tasks[0].title+=' *'; S.users[0].email=role+'@x.com'; fbPush();
  const c=calls[0]||[]; out.kind=c[0]; out.keys=Object.keys(c[1]||{}).sort(); out.by=(c[1]||{}).by;
  return out},role);
 await new Promise(r=>setTimeout(r,50));
 let r=await run('member');
 ok(r.noop===0,'nothing sent when nothing changed');
 ok(r.kind==='update','uses update, not set');
 ok(r.keys.includes('tasks')&&!r.keys.includes('users')&&!r.keys.includes('notifs'),'member sends tasks only, never users: '+r.keys);
 ok(r.by==='someone@x','by is the lowercased login email');
 r=await run('admin');
 ok(r.keys.includes('tasks')&&r.keys.includes('users'),'admin may send users: '+r.keys);
 ok(!errs.length,'no page errors '+errs.join('|'));
 console.log(`sync: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail?1:0);
})();
