// نموذج الموازنة التقديرية للجمعية (أوراق البرامج والرواتب والدعم المؤسسي وتنمية الموارد والتبرعات) وتغذية الحساب الدورية من الإدارات
// الملفات هنا مصطنعة بالصيغة نفسها، ولا تحتوي بيانات حقيقية
const {chromium}=require('playwright'); const XLS=require('xlsx');
const M=(...v)=>{const a=Array(12).fill(0);v.forEach(([i,x])=>a[i]=x);return a};
function budgetWb(){const wb=XLS.utils.book_new(), add=(n,rows)=>XLS.utils.book_append_sheet(wb,XLS.utils.aoa_to_sheet(rows),n), MS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
 add('الموازنة التقديرية',[['','','جمعية'],[],['نموذج الموازنة التقديرية لعام 2031 .'],[],['المصروفات حسب البند',...MS,'اجمالي العام '],['مصروفات البرامج',1],['الإجمالي',...Array(12).fill(0),15700]]);
 add('البرامج والأنشطة',[['','','',80000],['نموذج تفاصيل مصروفات البرامج والأنشطة التقديرية لعام 2031'],['البرنامج أو المبادرة','البند التفصيلي','وصف','وحدة القياس','التكرار','سعر الوحدة الفعلي','الإجمالي',...MS,'اجمالي العام '],
  ['برنامج الأمل','جوائز','جوائز المسابقة','حزمة',2,1000,2000,...M([10,1000],[11,1000]),2000],['','لقاءات','لقاء ختامي','لقاء',1,500,999,...M([11,500]),500],['برنامج سفراء الخير','تدريب','دورة','دورة',1,3000,3000,...M([0,3000]),3000],['الاجمالي','','','','','',5999,...Array(13).fill(0)]]);
 add('الموارد البشرية',[[],['نموذج الرواتب'],['م','الموظف','الوظيفة ','البرنامج ','الراتب ','تأمينات','رسوم','نهاية','طبي','التكلفة الشهرية ','عدد الشهور','الإجمالي','الفترات الزمنية'],['','','','','','','','','','','','',...MS],
  [1,'موظف سري الاسم','محاسب','تشغيلي',5000,0,0,0,0,5000,2,10000,...M([0,5000],[1,5000])],['الإجمالي ','','','','','','','','','','',10000]]);
 add('تنمية الموارد',[[],['نموذج تنمية الموارد'],['البرنامج أو المبادرة','البند التفصيلي','وصف','وحدة القياس','التكرار','سعر الوحدة','الإجمالي',...MS,'اجمالي العام '],['برنامج الأمل','تسويق','حملة','حملة',1,200,200,...M([5,200]),200],['الإجمالي ','','','','','',200]]);
 add('الدعم المؤسسي',[['نموذج الدعم المؤسسي'],[],['م','البند التفصيلي','وصف','البرنامج ','وحدة القياس','التكرار','سعر الوحدة','الإجمالي','الفترات الزمنية'],['','','وصف','','وحدة القياس','التكرار','سعر الوحدة','الإجمالي',...MS,'اجمالي العام '],
  [1,'إيجار المقر','الإيجار','عام','سنوي',1,0,0,...M([2,0]),0],[2,'كهرباء','الكهرباء','عام','شهري',2,250,500,...M([10,250],[11,250]),500],['الإجمالي ','','','','','','',500]]);
 add('التبرعات',[[],['نموذج الإيرادات'],[],['بند الإيرادات ','جهة توفير الدعم ','البرنامج ',...MS,'اجمالي العام '],['التبرعات المقيدة','مؤسسة الخير','برنامج الأمل',...M([0,4000]),4000],['التبرعات العامة','متجر','تشغيلي',...M([1,100]),100],['التبرعات المقيدة','جهة','برنامج غير موجود',...M([1,700]),700],['الإجمالي']]);
 return XLS.write(wb,{type:'buffer',bookType:'xlsx'})}
function feedWb(o={}){const wb=XLS.utils.book_new(), add=(n,rows)=>XLS.utils.book_append_sheet(wb,XLS.utils.aoa_to_sheet(rows),n), H=['البرنامج أو المبادرة','البند التفصيلي','وصف','وحدة القياس','التكرار','سعر الوحدة','الإجمالي','ملاحظات'];
 add('تغذية الحساب',[['مصروفات البرامج لشهري نوفمبر وديسمبر 2031'],['البرنامج','الإجمالي','الجهة الداعمة'],['برنامج الأمل (الإصدار الأول)',o.amal||1500,'مؤسسة الخير'],['سفراء (برنامج سفراء الخير)',800,'دعم جزئي'],['برنامج لا يطابق',50,'-'],['التشغيلي ',o.ops||400,'-'],['الإجمالي',2750,'']]);
 add('الموازنة التفصيلية 11-12',[['مصروفات البرامج لشهري نوفمبر وديسمبر 2031'],[],H,['برنامج الأمل (الإصدار الأول)\r\n(الداعم: مؤسسة الخير)','جوائز','جوائز','حزمة',1,1000,1000,''],['','لقاءات','لقاء','لقاء',1,500,500,'ملاحظة'],['','','','','','الإجمالي',1500,''],[],H,['سفراء (برنامج سفراء الخير)\r\n(الداعم: دعم جزئي)','رحلة','رحلة','رحلة',1,800,800,''],['','','','','','الإجمالي',800,''],[],['القسم',...H.slice(1)],['التشغيلي ','كهرباء','فاتورة','فاتورة',1,400,400,''],['','','','','','',400,'']]);
 return XLS.write(wb,{type:'buffer',bookType:'xlsx'})}
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));
 try{const f=require.resolve('xlsx/dist/xlsx.full.min.js'); await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:f,contentType:'application/javascript'}))}catch(e){}
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')+'?demo'); await p.waitForTimeout(500);
 await p.evaluate(()=>{localStorage.clear()}); await p.reload(); await p.waitForTimeout(500);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const E=(f,a)=>p.evaluate(f,a);
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(80);await E(()=>{FS.year=null;FS.dept='';FS.sel=null;location.hash='expenses'});await p.waitForTimeout(120)};
 const txt=sel=>p.evaluate(s=>document.querySelector(s)?.innerText||'',sel);
 // رفع نموذج الموازنة التقديرية
 await as('u_fin_h'); await p.click('#view [data-act="fx-annual"]'); await p.fill('#annRef','قرار 1/2031');
 await p.setInputFiles('#fxAnnFile',{name:'الموازنة التقديرية 2031.xlsx',mimeType:'application/octet-stream',buffer:budgetWb()}); await p.waitForTimeout(500);
 ok(await E(()=>document.getElementById('annYear').value)==='2031','year read from file title');
 const pv=await txt('#fxAnnOut'); ok(pv.includes('البرامج والأنشطة')&&pv.includes('برنامج غير موجود')&&pv.includes('يختلف'),'model preview lists sheets, unlinked revenue, total mismatch');
 ok(await p.locator('.fxm-dept').count()===4,'department per sheet selectable');
 await p.selectOption('.fxm-dept[data-k="fund"]','com'); await p.waitForTimeout(400);
 ok(!(await p.isDisabled('#fxAnnGo')),'model budget can be uploaded'); await p.click('#fxAnnGo'); await p.waitForTimeout(200);
 const bs=await E(()=>Object.fromEntries(BG().filter(b=>b.year==='2031').map(b=>[b.name,b])));
 ok(Object.keys(bs).sort().join('|')===['الدعم المؤسسي','الرواتب والأجور','برنامج الأمل','برنامج سفراء الخير','تنمية الموارد · برنامج الأمل'].sort().join('|'),'one budget per program plus salaries, support, fund dev');
 const amal=bs['برنامج الأمل']; ok(amal.amount===2500&&amal.plan[10]===1000&&amal.plan[11]===1500&&amal.dept==='prj'&&amal.items.length===2&&amal.appr.ref==='قرار 1/2031','program amount = monthly plan, items kept, approval ref');
 ok(amal.rev.length===1&&amal.rev[0].who==='مؤسسة الخير'&&amal.rev[0].kind==='r','planned donation linked to program');
 ok(bs['الدعم المؤسسي'].rev.some(r=>r.total===100),'operational donations linked to institutional support');
 ok(bs['تنمية الموارد · برنامج الأمل'].dept==='com'&&bs['تنمية الموارد · برنامج الأمل'].type==='fund','sheet department override');
 ok(bs['الرواتب والأجور'].amount===10000&&!JSON.stringify(bs['الرواتب والأجور']).includes('سري'),'salaries without employee names');
 ok(bs['الدعم المؤسسي'].items.length===1,'zero lines skipped');
 await E(id=>{FS.sel=id;render()},amal.id); ok((await txt('#view')).includes('البنود التفصيلية')&&(await txt('#view')).includes('الإيراد المخطط'),'budget detail shows items and planned revenue');
 // تغذية الحساب من مسؤول الإدارة
 await as('u_prj_h'); await E(()=>{FS.tab='feed';render()});
 ok(await p.locator('#view [data-act="fx-feed"]').count()>=1,'dept head can upload account feed');
 await E(()=>document.querySelector('#view [data-act="fx-feed"]').click()); await p.setInputFiles('#fxFeedFile',{name:'تغذية الحساب.xlsx',mimeType:'application/octet-stream',buffer:feedWb()}); await p.waitForTimeout(500);
 ok(await E(()=>document.getElementById('fdFrom').value+'_'+document.getElementById('fdTo').value)==='2031-11_2031-12','period read from title');
 const sel=await E(()=>[...document.querySelectorAll('.fd-bg')].map(s=>s.selectedOptions[0].text.split(' · ')[0]));
 ok(sel[0]==='برنامج الأمل'&&sel[1]==='برنامج سفراء الخير'&&sel[2].startsWith('—'),'match by name, or by name in brackets; unmatched left unsent');
 ok(!(await E(()=>[...document.querySelectorAll('.fd-bg')[3].options].some(o=>o.text.includes('الدعم المؤسسي')))),'dept head cannot pick another department budget');
 await p.selectOption('.fd-bg[data-i="0"]',amal.id); await p.waitForTimeout(150);
 ok(!(await p.isDisabled('#fxFeedGo')),'feed can be sent'); await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 let fx=await E(()=>FX().filter(x=>x.feed==='2031-11_2031-12'));
 const fa=fx.find(x=>x.bg===amal.id); ok(fx.length===2&&fa.amount===1500&&fa.status==='pending'&&fa.basis==='plan'&&fa.items.length===2&&fa.party==='مؤسسة الخير'&&fa.cat==='تغذية الحساب','pending requests with items and supporter');
 ok(await E(()=>S.notifs.some(n=>n.to==='dept:fin'&&n.t.includes('تغذية حساب'))),'finance notified');
 ok((await txt('#view')).includes('تغذية نوفمبر وديسمبر 2031')&&(await txt('#view')).includes('المخطط للفترة'),'feed tab shows period vs plan');
 // إعادة الرفع بمبلغ يتجاوز المتاح: صرف استثنائي بمبرر
 await E(()=>document.querySelector('#view [data-act="fx-feed"]').click()); await p.setInputFiles('#fxFeedFile',{name:'تغذية 2.xlsx',mimeType:'application/octet-stream',buffer:feedWb({amal:3000})}); await p.waitForTimeout(500);
 await p.selectOption('.fd-bg[data-i="0"]',amal.id); await p.waitForTimeout(150);
 ok((await txt('#fxFeedOut')).includes('يُحدَّث')&&await p.locator('#fdWhy').count()===1,'re-upload updates and asks justification when over');
 await p.click('#fxFeedGo'); await p.waitForTimeout(100); ok(await E(()=>!!document.getElementById('fxFeedOut')),'blocked without justification');
 await p.fill('#fdWhy','زيادة عدد المستفيدين'); await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 fx=await E(()=>FX().filter(x=>x.feed==='2031-11_2031-12'));
 ok(fx.length===2&&fx.find(x=>x.bg===amal.id).amount===3000&&fx.find(x=>x.bg===amal.id).basis==='extra','updated in place as extra spend');
 // اعتماد المالية ثم إعادة الرفع لا تعدّل المعتمد
 await as('u_fin_h'); await E(()=>{FS.tab='feed';render()}); const sf=fx.find(x=>x.bg!==amal.id).id;
 await p.click(`#view [data-act="fx-approve"][data-id="${sf}"]`); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(150);
 ok(await E(id=>FX().find(x=>x.id===id).status,sf)==='approved','finance approves from feed tab');
 await as('u_prj_h'); await E(()=>{FS.tab='feed';render()}); await E(()=>document.querySelector('#view [data-act="fx-feed"]').click());
 await p.setInputFiles('#fxFeedFile',{name:'تغذية 3.xlsx',mimeType:'application/octet-stream',buffer:feedWb()}); await p.waitForTimeout(500);
 ok((await txt('#fxFeedOut')).includes('لن يُعدَّل'),'approved request is locked');
 await p.click('[data-act="close"]');
 // النموذج المعبّأ من الموازنة يُقرأ مرة أخرى
 const [dl]=await Promise.all([p.waitForEvent('download'),E(()=>document.querySelector('#view [data-act="fx-feedtpl"]').click())]);
 const tw=XLS.readFile(await dl.path()); ok(tw.SheetNames[0]==='تغذية الحساب'&&XLS.utils.sheet_to_json(tw.Sheets['تغذية الحساب'],{header:1})[2][1]>0,'template in association format, prefilled from plan');
 await E(()=>document.querySelector('#view [data-act="fx-feed"]').click()); await p.setInputFiles('#fxFeedFile',await dl.path()); await p.waitForTimeout(500);
 ok(await E(()=>[...document.querySelectorAll('.fd-bg')].every(s=>s.value)),'template round-trip links every program');
 await p.click('[data-act="close"]');
 console.log(`feed: ${pass} passed, ${fail} failed`); if(errs.length) console.log('ERRS',errs); await b.close(); if(fail||errs.length) process.exit(1);
})();
