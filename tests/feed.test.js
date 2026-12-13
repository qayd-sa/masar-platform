// التغذية الشهرية للمالية: رفع ملف المصروف الفعلي لكل بند عن شهر، والمطابقة مع المنصة، وإعادة الرفع دون تكرار، ومقارنة المخطط بالفعلي
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:900}});
 const errs=[]; p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n').slice(1,3).join(' ')));
 try{const f=require.resolve('xlsx/dist/xlsx.full.min.js'); await p.route('**/xlsx.full.min.js',r=>r.fulfill({path:f,contentType:'application/javascript'}))}catch(e){}
 await p.goto('file://'+require('path').resolve(__dirname,'../index.html')+'?demo'); await p.waitForTimeout(500);
 await p.evaluate(()=>{localStorage.clear()}); await p.reload(); await p.waitForTimeout(500);
 let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
 const E=(f,a)=>p.evaluate(f,a);
 const as=async u=>{await p.selectOption('#userSel',u);await p.waitForTimeout(80);await E(()=>{FS.year=null;FS.dept='';FS.sel=null;location.hash='expenses'});await p.waitForTimeout(120)};
 const xl=rows=>E(async rows=>{const X=await loadXLSX();const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),'التغذية الشهرية');return Array.from(new Uint8Array(X.write(wb,{type:'array',bookType:'xlsx'})))},rows);
 const up=async(name,buf)=>{await p.setInputFiles('#fxFeedFile',{name,mimeType:'application/octet-stream',buffer:Buffer.from(buf)});await p.waitForTimeout(400)};
 const B=await E(()=>BG().filter(b=>b.year==='2026').slice(0,3).map(b=>({id:b.id,name:b.name,dept:deptName(b.dept),base:bgPaidIn(b,'2026-09',{noFeed:true})})));
 ok(B.length===3,'demo has 2026 budgets');
 // الصلاحيات
 await as('u_prj_h'); await E(()=>{FS.tab='feed';render()});
 ok(await p.locator('.fd-m').count()===12,'dept head sees monthly feed grid'); ok(await p.locator('[data-act="fx-feed"]').count()===0,'dept head cannot upload');
 await as('u_fin_1'); await E(()=>{FS.tab='feed';render()});
 ok(await p.locator('[data-act="fx-feed"]').count()>0,'finance member can upload');
 ok(await p.locator('.fd-m.fd-late').count()>=8,'past months without feed flagged late');
 // ملف فيه عنوان فوق صف العناوين، وسطر غير مطابق، وسطر الإجمالي
 const head=['الإدارة','البند / النشاط','المخطط للشهر (للاسترشاد)','المصروف الفعلي للشهر','الإيراد الوارد للشهر','مصدر الإيراد','ملاحظات'];
 const rows1=[['تقرير المصروفات الشهري'],[],head,[B[0].dept,B[0].name,'',B[0].base+1000,5000,'جهة مانحة','دفعة'],['',B[1].name,'',2500,'','',''],['','بند لا يوجد','',700,'','',''],['','الإجمالي','',9999,'','','']];
 await p.click('[data-act="fx-feed"]'); await p.fill('#fdMonth','2026-09'); await p.fill('#fdRef','قيد الإقفال 9/2026');
 await up('sep.xlsx',await xl(rows1));
 ok(!(await p.isDisabled('#fxFeedGo')),'valid file enables save');
 ok((await p.locator('#fxFeedOut').textContent()).includes('بند لا يوجد'),'unmatched line listed');
 await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 let st=await E(ids=>ids.map(id=>FX().filter(x=>x.feed==='2026-09'&&x.bg===id)),B.map(x=>x.id));
 const o0=st[0].find(x=>x.kind==='out'), i0=st[0].find(x=>x.kind==='in'), o1=st[1].find(x=>x.kind==='out');
 ok(o0&&o0.amount===1000&&o0.feedTot===B[0].base+1000&&o0.status==='paid','net mode adds only the difference over platform entries');
 ok(i0&&i0.amount===5000&&i0.src==='g'&&i0.status==='rec','revenue from feed recorded with source');
 ok(o1&&o1.amount===Math.max(0,2500-B[1].base),'second line recorded');
 ok(await E(id=>bgPaidIn(bgById(id),'2026-09'),B[0].id)===B[0].base+1000,'month actual equals file figure');
 ok(await E(()=>FS.tab==='feed'&&document.querySelector('.fd-m.on.fd-ok')!==null),'month marked uploaded');
 ok(await E(()=>S.notifs.some(n=>n.to==='exec'&&n.t.includes('التغذية الشهرية'))),'exec notified');
 ok(await E(()=>S.audit.some(a=>a.action==='رفع التغذية الشهرية')),'audit logged');
 // إعادة رفع الشهر نفسه: تحديث لا تكرار، والبند الغائب يصبح صفرًا
 await p.click('[data-act="fx-feed"]'); await p.fill('#fdMonth','2026-09');
 await up('sep2.xlsx',await xl([head,[B[0].dept,B[0].name,'',B[0].base+3000,'','','']]));
 ok((await p.locator('#fxFeedOut').textContent()).includes('سبق رفع'),'re-upload warns');
 await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 st=await E(ids=>ids.map(id=>FX().filter(x=>x.feed==='2026-09'&&x.bg===id)),B.map(x=>x.id));
 ok(st[0].filter(x=>x.kind==='out').length===1&&st[0].find(x=>x.kind==='out').amount===3000&&st[0].find(x=>x.kind==='out').feedHist.length===1,'re-upload updates in place with history');
 ok(st[0].find(x=>x.kind==='in').amount===0&&st[1].find(x=>x.kind==='out').amount===0,'lines missing from new file zeroed');
 // الوضع الإضافي، وخطأ رقم سالب، وCSV
 await p.click('[data-act="fx-feed"]'); await p.fill('#fdMonth','2026-08'); await p.check('input[name="fdMode"][value="add"]');
 await up('aug.xlsx',await xl([head,['',B[2].name,'',-5,'','','']]));
 ok(await p.isDisabled('#fxFeedGo'),'negative amount blocks save');
 await p.setInputFiles('#fxFeedFile',{name:'aug.csv',mimeType:'text/csv',buffer:Buffer.from('﻿'+head.join(',')+'\r\n,'+B[2].name+',,"1,200",,,\r\n')}); await p.waitForTimeout(300);
 await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 ok(await E(id=>FX().find(x=>x.feed==='2026-08'&&x.bg===id&&x.kind==='out').amount,B[2].id)===1200,'add mode + csv');
 // مقارنة المخطط بالفعلي في الجدول
 await E(()=>{FS.fm='2026-09';render()}); ok(await p.locator('#view .fx-tbl tbody tr').count()>0&&(await p.locator('#view').textContent()).includes('المخطط للشهر'),'plan vs actual table');
 // البند الجديد خارج الموازنة (مسؤول المالية فقط)
 await as('u_fin_h'); await E(()=>{FS.tab='feed';render()}); await p.click('[data-act="fx-feed"]'); await p.fill('#fdMonth','2026-07'); await p.check('#fdNew');
 await up('jul.xlsx',await xl([head,[B[0].dept,'صيانة طارئة','',800,'','','']]));
 await p.click('#fxFeedGo'); await p.waitForTimeout(200);
 ok(await E(()=>{const b=BG().find(x=>x.name==='صيانة طارئة');return !!b&&b.amount===0&&FX().some(x=>x.bg===b.id&&x.feed==='2026-07'&&x.amount===800)}),'unbudgeted line created by finance head');
 ok(await E(()=>bgState(BG().find(x=>x.name==='صيانة طارئة')))==='over','unbudgeted spend shows as over budget');
 // الموازنة السنوية: صف عنوان قبل العناوين + CSV
 await E(()=>{FS.tab='over';render()}); await p.click('[data-act="fx-annual"]'); await p.fill('#annYear','2028');
 const csv='﻿موازنة 2028\r\n'+['الإدارة','البند / النشاط','البرنامج','النوع','المبلغ المعتمد'].join(',')+'\r\nالتطوع,برنامج الشتاء,,برامج وأنشطة,"40,000"\r\nالإجمالي,,,,40000\r\n';
 await p.setInputFiles('#fxAnnFile',{name:'b.csv',mimeType:'text/csv',buffer:Buffer.from(csv)}); await p.waitForTimeout(300);
 ok(!(await p.isDisabled('#fxAnnGo')),'annual csv with title row accepted'); await p.click('#fxAnnGo'); await p.waitForTimeout(150);
 ok(await E(()=>BG().some(b=>b.year==='2028'&&b.name==='برنامج الشتاء'&&b.amount===40000)),'annual csv imported');
 // القالب
 await as('u_fin_1'); await E(()=>{FS.tab='feed';FS.fm='2026-10';render()});
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#view [data-act="fx-feedtpl"]')]);
 const XLS=require('xlsx'); const wb=XLS.readFile(await dl.path()); const tr=XLS.utils.sheet_to_json(wb.Sheets['التغذية الشهرية'],{header:1});
 ok(tr[0][3]==='المصروف الفعلي للشهر'&&tr.length>5,'template prefilled with budget lines');
 console.log(`feed: ${pass} passed, ${fail} failed`); if(errs.length) console.log('ERRS',errs); await b.close(); if(fail||errs.length) process.exit(1);
})();
