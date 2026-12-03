/* خادم منصة مَسار: رفع الشواهد إلى SharePoint، وإشعارات البريد عبر Microsoft 365، وإعادة تعيين كلمات المرور.
   يعمل على Firebase Functions (خطة Blaze). القيم السرية تُضبط كأسرار ولا تُكتب في الكود. */
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {onDocumentWritten}=require('firebase-functions/v2/firestore');
const {defineSecret,defineString}=require('firebase-functions/params');
const {setGlobalOptions}=require('firebase-functions/v2');
const admin=require('firebase-admin');
admin.initializeApp();
const REGION='me-central2';
setGlobalOptions({region:REGION,maxInstances:5});

const MS_TENANT_ID=defineString('MS_TENANT_ID');
const MS_CLIENT_ID=defineString('MS_CLIENT_ID');
const MS_CLIENT_SECRET=defineSecret('MS_CLIENT_SECRET');
const SP_SITE_URL=defineString('SP_SITE_URL');        // مثل https://org.sharepoint.com/sites/masar
const SP_LIBRARY=defineString('SP_LIBRARY',{default:''}); // اسم مكتبة المستندات، فارغ = المكتبة الافتراضية
const MAIL_SENDER=defineString('MAIL_SENDER');        // صندوق الإرسال، مثل noreply@org.sa
const APP_URL=defineString('APP_URL',{default:'https://qayd-sa.github.io/masar-platform/'});
const SECRETS=[MS_CLIENT_SECRET];

/* ---------- Microsoft Graph ---------- */
let tok={v:null,exp:0}, site={id:null,drive:null,name:null};
async function graphToken(){
  if(tok.v&&Date.now()<tok.exp) return tok.v;
  const body=new URLSearchParams({client_id:MS_CLIENT_ID.value(),client_secret:MS_CLIENT_SECRET.value(),scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'});
  const r=await fetch(`https://login.microsoftonline.com/${MS_TENANT_ID.value()}/oauth2/v2.0/token`,{method:'POST',body});
  const j=await r.json(); if(!r.ok) throw new Error('Graph token: '+(j.error_description||r.status));
  tok={v:j.access_token,exp:Date.now()+(j.expires_in-120)*1000}; return tok.v;
}
async function graph(path,opt={}){
  const r=await fetch(path.startsWith('http')?path:'https://graph.microsoft.com/v1.0'+path,{...opt,headers:{Authorization:'Bearer '+await graphToken(),...(opt.headers||{})}});
  if(r.status===202||r.status===204) return {};
  const t=await r.text(); let j; try{j=t?JSON.parse(t):{}}catch(e){j={raw:t}}
  if(!r.ok) throw new Error(`Graph ${r.status}: ${(j.error&&j.error.message)||t.slice(0,200)}`); return j;
}
async function spDrive(){
  if(site.drive) return site;
  const u=new URL(SP_SITE_URL.value()); const s=await graph(`/sites/${u.hostname}:${u.pathname.replace(/\/$/,'')}`);
  let d; if(SP_LIBRARY.value()){const ds=await graph(`/sites/${s.id}/drives`);d=ds.value.find(x=>x.name===SP_LIBRARY.value());if(!d)throw new Error('مكتبة غير موجودة: '+SP_LIBRARY.value())} else d=await graph(`/sites/${s.id}/drive`);
  site={id:s.id,drive:d.id,name:s.displayName}; return site;
}
const clean=x=>String(x||'').replace(/["*:<>?\/\\|#%]/g,'-').replace(/\s+/g,' ').trim().replace(/^\.+|\.+$/g,'').slice(0,120)||'_';
const spPath=(parts,name)=>[...(parts||[]).map(clean),clean(name)].map(encodeURIComponent).join('/');

/* ---------- الصلاحيات ---------- */
async function memberOf(req){
  if(!req.auth||!req.auth.token.email) throw new HttpsError('unauthenticated','سجّل الدخول أولًا.');
  const m=await admin.firestore().collection('members').doc(req.auth.token.email.toLowerCase()).get();
  if(!m.exists||m.data().active===false) throw new HttpsError('permission-denied','الحساب غير مفعّل.');
  return m.data();
}
const UPLOADERS=['admin','exec','sup','head','member'];

/* ---------- رفع الشواهد (لا يُعاد رابط الملف للموظف) ---------- */
exports.uploadEvidence=onCall({secrets:SECRETS,memory:'512MiB',timeoutSeconds:300},async req=>{
  const m=await memberOf(req); if(!UPLOADERS.includes(m.role)) throw new HttpsError('permission-denied','لا تملك صلاحية رفع الشواهد.');
  const {parts,name,data,mime}=req.data||{}; if(!data||!name) throw new HttpsError('invalid-argument','ملف غير صالح.');
  const buf=Buffer.from(data,'base64'); if(buf.length>7*1048576+1024) throw new HttpsError('invalid-argument','الملف أكبر من الحد المسموح للرفع المباشر.');
  const s=await spDrive(); const path=spPath(parts,name);
  if(buf.length<=4*1048576){
    await graph(`/drives/${s.drive}/root:/${path}:/content?@microsoft.graph.conflictBehavior=rename`,{method:'PUT',headers:{'Content-Type':mime||'application/octet-stream'},body:buf});
  } else {
    const sess=await graph(`/drives/${s.drive}/root:/${path}:/createUploadSession`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:{'@microsoft.graph.conflictBehavior':'rename'}})});
    const CH=320*1024*10;
    for(let o=0;o<buf.length;o+=CH){const end=Math.min(o+CH,buf.length);
      const r=await fetch(sess.uploadUrl,{method:'PUT',headers:{'Content-Range':`bytes ${o}-${end-1}/${buf.length}`},body:buf.subarray(o,end)});
      if(!r.ok&&r.status!==202) throw new Error('SharePoint chunk '+r.status)}
  }
  await admin.firestore().collection('uploads').add({path:decodeURIComponent(path),by:req.auth.token.email,size:buf.length,at:new Date().toISOString()});
  return {ok:true};
});
// للملفات الكبيرة: جلسة رفع مؤقتة يرفع إليها المتصفح الأجزاء مباشرة
exports.evidenceSession=onCall({secrets:SECRETS},async req=>{
  const m=await memberOf(req); if(!UPLOADERS.includes(m.role)) throw new HttpsError('permission-denied','لا تملك صلاحية رفع الشواهد.');
  const {parts,name,size}=req.data||{}; if(!name||!(size>0)||size>250*1048576) throw new HttpsError('invalid-argument','حجم الملف غير مسموح (الحد 250 ميغابايت).');
  const s=await spDrive(); const path=spPath(parts,name);
  const sess=await graph(`/drives/${s.drive}/root:/${path}:/createUploadSession`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:{'@microsoft.graph.conflictBehavior':'rename'}})});
  await admin.firestore().collection('uploads').add({path:decodeURIComponent(path),by:req.auth.token.email,size,at:new Date().toISOString(),session:true});
  return {uploadUrl:sess.uploadUrl};
});
// رابط الملف لمدير النظام فقط
exports.evidenceLink=onCall({secrets:SECRETS},async req=>{
  const m=await memberOf(req); if(m.role!=='admin') throw new HttpsError('permission-denied','فتح الملفات من صلاحية مدير النظام.');
  const s=await spDrive(); const p=String((req.data||{}).path||'').split('/').filter(Boolean); const name=p.pop();
  const it=await graph(`/drives/${s.drive}/root:/${spPath(p,name)}`); return {webUrl:it.webUrl};
});
// إعادة تعيين كلمة المرور (مدير النظام)
exports.resetPassword=onCall(async req=>{
  const m=await memberOf(req); if(m.role!=='admin') throw new HttpsError('permission-denied','من صلاحية مدير النظام.');
  const {login,password}=req.data||{}; if(!login||!password||password.length<8) throw new HttpsError('invalid-argument','بيانات ناقصة.');
  const email=login.includes('@')?login.toLowerCase():`${login.toLowerCase()}@${process.env.GCLOUD_PROJECT}.firebaseapp.com`;
  const u=await admin.auth().getUserByEmail(email); await admin.auth().updateUser(u.uid,{password});
  await admin.firestore().collection('members').doc(email).set({mustChange:true},{merge:true});
  return {ok:true};
});
exports.health=onCall({secrets:SECRETS},async req=>{
  await memberOf(req); let s=null; try{s=(await spDrive()).name}catch(e){s=null}
  return {site:s,mail:MAIL_SENDER.value()||null};
});

/* ---------- إشعارات البريد: كل إشعار جديد في المنصة يُرسل بريدًا لمستلميه ---------- */
function recipients(key,users){
  const act=users.filter(u=>u.active!==false);
  if(key.startsWith('u:')) return act.filter(u=>u.id===key.slice(2));
  if(key.startsWith('dept:')) return act.filter(u=>u.role==='head'&&u.dept===key.slice(5));
  if(key==='stk') return act.filter(u=>u.role==='board'||u.role==='donor');
  if(key==='stk:board') return act.filter(u=>u.role==='board');
  if(key==='stk:donors') return act.filter(u=>u.role==='donor');
  if(key==='aud') return act.filter(u=>u.role==='auditor');
  return act.filter(u=>u.role===key); // exec | sup | admin
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
exports.mailOnNotify=onDocumentWritten({document:'masar/state',secrets:SECRETS},async ev=>{
  const before=ev.data.before.exists?ev.data.before.data():null, after=ev.data.after.exists?ev.data.after.data():null;
  if(!after||!after.notifs) return;
  const parse=x=>{try{return JSON.parse(x)||[]}catch(e){return []}};
  const old=new Set((before?parse(before.notifs):[]).map(n=>n.at+'|'+n.to+'|'+n.t));
  const fresh=parse(after.notifs).filter(n=>!old.has(n.at+'|'+n.to+'|'+n.t)); if(!fresh.length||!MAIL_SENDER.value()) return;
  const users=parse(after.users);
  const ms=await admin.firestore().collection('members').get(); const mail={};
  ms.forEach(d=>{const x=d.data(); if(x.uid&&x.officialEmail&&x.active!==false) mail[x.uid]=x.officialEmail});
  const jobs=[];
  for(const n of fresh.slice(0,200)) for(const u of recipients(n.to,users)){const to=mail[u.id]||u.email; if(!to) continue;
    jobs.push(graph(`/users/${encodeURIComponent(MAIL_SENDER.value())}/sendMail`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({saveToSentItems:false,message:{
      subject:'مَسار: '+n.t.slice(0,90),
      body:{contentType:'HTML',content:`<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px;line-height:1.8">مرحبًا ${esc(u.name)}،<br><br>${esc(n.t)}<br><br><a href="${APP_URL.value()}">افتح منصة مَسار</a><br><span style="color:#888;font-size:12px">رسالة آلية من منصة مَسار، لا ترد عليها.</span></div>`},
      toRecipients:[{emailAddress:{address:to}}]}})}).catch(e=>console.error('mail',to,e.message)));}
  await Promise.all(jobs);
});
