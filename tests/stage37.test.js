// المرحلة 37: أوامر الصرف المرقّمة، والتغذية من الموازنة وتسويتها، والصرف الدوري
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }); let pass = 0, fail = 0; const errs = [];
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { window.__doc = ''; window.open = () => ({ document: { write: h => { window.__doc += h; }, close() {} }, focus() {}, print() {} }); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html') + '?demo'); await p.waitForTimeout(600);
  const E = (f, a) => p.evaluate(f, a), as = async (u, tab) => { await E(([u, tab]) => { closeModal(); setUser(u); FS.sel = null; FS.tab = tab; FS.year = null; location.hash = 'expenses'; render(true); }, [u, tab || 'req']); await p.waitForTimeout(250); };
  const IB = await E(() => FX().find(x => x.party === 'شركة نقل').iban);
  ok(await E(i => ibanOk(i) && ibanOk(ibanF(i)) && !ibanOk(i.slice(0, -1) + '9') && !ibanOk('SA12'), IB), 'IBAN checksum');
  // طلب يُملأ من آخر دفعة، وتنبيه التكرار
  await as('u_prj_h'); await p.click('[data-act="fx-newreq"]'); await p.selectOption('#txBg', 'BGD3'); await p.fill('#txAmt', '1200'); await p.fill('#txCat', 'نقل وتوزيع'); await p.fill('#txNote', 'نقل الكسوة'); await p.fill('#txParty', 'شركة نقل'); await p.press('#txParty', 'Tab');
  ok((await p.inputValue('#poI')).replace(/ /g, '') === IB, 'IBAN filled from the last approved payment');
  await p.fill('#poI', 'SA00 1234'); await p.click('#fxTxForm button[type=submit]'); ok(await p.isVisible('#fxTxForm') && await E(() => !FX().some(x => x.amount === 1200)), 'bad IBAN blocked');
  await p.fill('#poI', IB); await p.fill('#poV', 'INV-9'); await p.click('#fxTxForm button[type=submit]'); await p.waitForTimeout(150);
  const id = await E(() => { const x = FX().find(x => x.amount === 1200); return x && x.status === 'pending' && x.iban && x.inv === 'INV-9' ? x.id : ''; }); ok(!!id, 'request saved with payment data');
  ok(await E(id => { const x = FX().find(z => z.id === id); return !!dup7({ party: 'شركة نقل', inv: 'inv-9', amount: 5, date: x.date }) && !dup7({ party: 'أخرى', inv: 'INV-9', amount: 1200, date: x.date }); }, id), 'duplicate invoice detected for the same payee only');
  // الاعتماد يصدر الأمر
  await as('u_fin_h'); await E(id => fxDecide(FX().find(x => x.id === id), true), id); ok((await p.textContent('[data-flags]')).includes('مستند مؤيد'), 'approver sees what is missing'); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(150);
  const po = await E(id => FX().find(x => x.id === id).po, id); ok(po && /^PO-\d{4}-0001$/.test(po.no), 'order number issued on approval'); ok(await p.locator('#view').textContent().then(t => t.includes(po.no)), 'order number shown');
  ok(await E(id => { const h = fxRowActs(FX().find(x => x.id === id)); return !h.includes('fx-edit') && h.includes('po-back') && h.includes('po-print'); }, id), 'approved order is locked from editing');
  await E(id => poPrint(FX().find(x => x.id === id)), id); const doc = await E(() => window.__doc); ok(doc.includes('ألف ومئتا ريال') && doc.includes('شركة نقل') && doc.includes(po.no) && doc.includes('هـ') && !/undefined|NaN/.test(doc), 'printed order has words, payee, number and Hijri date');
  // لا يُصرف أكثر من المعتمد
  await E(id => fxPayForm(FX().find(x => x.id === id)), id); await p.fill('#payRef', 'ح-1'); await E(() => { document.getElementById('payAmt').removeAttribute('max'); }); await p.fill('#payAmt', '1300'); await p.click('#fxPayForm button[type=submit]'); ok(await E(id => FX().find(x => x.id === id).status, id) === 'approved', 'cannot pay above the approved amount');
  await p.fill('#payAmt', '1200'); await p.click('#fxPayForm button[type=submit]'); await p.waitForTimeout(150); ok(await E(id => FX().find(x => x.id === id).status, id) === 'paid', 'paid'); ok(await p.locator('h2', { hasText: 'تنقصها الفاتورة' }).count() === 1, 'missing invoice list');
  ok(await E(() => fFocus(uById('u_prj_h')).length > 0 && miss7(FX().find(x => x.amount === 1200))[0] === 'الفاتورة'), 'requester reminded of the invoice');
  // الصرف الدوري
  await as('u_fin_1'); await E(() => scan5()); const per = await E(() => FX().filter(x => x.pk)); ok(per.length === 1 && per[0].amount === 8000 && per[0].status === 'pending' && per[0].by === 'u_fin_1', 'recurring request created before its date'); await E(() => scan5()); ok(await E(() => FX().filter(x => x.pk).length) === 1, 'created once only');
  // التسوية
  await as('u_prj_h', 'feed'); await p.click('[data-act="st-open"]'); ok(await E(() => stLeft(FX().find(x => x.id === 'FXD90'))) === 600, 'settlement balance');
  await p.fill('#stP', 'مكتبة'); await p.fill('#stA', '700'); await p.click('[data-act="st-add"]'); await p.waitForTimeout(100); ok(await E(() => FX().find(x => x.id === 'FXD90').use.length) === 1, 'cannot exceed the balance');
  await p.fill('#stA', '400'); await p.fill('#stI', '55'); await p.click('[data-act="st-add"]'); await p.waitForTimeout(150); ok(await E(() => stLeft(FX().find(x => x.id === 'FXD90'))) === 200, 'payment recorded');
  await p.click('[data-act="st-close"]'); await p.waitForTimeout(150); ok(await E(() => { const x = FX().find(x => x.id === 'FXD90'); return x.stl && x.stl.left === 200; }), 'settlement closed with its balance');
  // التغذية من الموازنة بلا ملف
  const before = await E(() => FX().length); await p.click('[data-act="po-feed"]'); await p.waitForTimeout(150); const row = await E(() => { const r = fd7.R.find(r => r.b.id === 'BGD3'); return { k: fd7.k, c: r && r.c }; }); ok(row.c === 200, 'balance of the closed feed is deducted'); ok(/^\d{4}-\d\d_\d{4}-\d\d$/.test(row.k), 'next period chosen');
  const i = p.locator('.f7v').first(); await i.fill('9999999'); ok(await p.isVisible('#f7W'), 'over budget asks for a reason'); await i.fill('1000'); ok(!(await p.isVisible('#f7W')) && (await p.textContent('#f7T')).includes('1,000'), 'total updates');
  await p.click('[data-act="po-fdsend"]'); await p.waitForTimeout(200); const f = await E(k => FX().filter(x => x.feed === k), row.k); ok(f.length === 1 && f[0].status === 'pending' && f[0].amount === 1000 && await E(() => FX().length) === before + 1, 'feed sent as a request'); ok(await E(k => FX().find(x => x.id === 'FXD90').stl.k === k, row.k), 'carried balance used once');
  await as('u_fin_h', 'feed'); await E(k => { FS.fk = k; fxDecide(FX().find(x => x.feed === k), true); }, row.k); await p.click('[data-act="fx-decide"]'); await p.waitForTimeout(150); ok(await E(k => /^FD-/.test(FX().find(x => x.feed === k).po.no), row.k), 'feed order number');
  await p.click('[data-act="po-fdpay"]'); await p.fill('#fpR', 'ح-77'); await p.click('[data-act="po-fdpaid"]'); await p.waitForTimeout(200); ok(await E(k => FX().filter(x => x.feed === k).every(x => x.status === 'paid' && x.ref === 'ح-77'), row.k), 'one transfer pays the whole feed');
  await E(k => { window.__doc = ''; fdPrint(k); }, row.k); ok((await E(() => window.__doc)).includes('أمر تغذية الحساب'), 'feed order printed');
  // المهمة تفتح التغذية مجهّزة
  ok(await E(() => { const u = uById('u_prj_h'); setUser(u.id); mkTask5({ rk: 'FD|2026-12_2026-12|prj', title: 'مراجعة تغذية ديسمبر 2026 وإرسالها', due: TODAY_S, asg: u.id, dept: 'prj', src: 'fin' }); const t = task5('FD|2026-12_2026-12|prj'); openTask(t.id); return !!document.querySelector('.f5 [data-act="po-go"]'); }), 'feed task opens the prepared feed');
  await p.click('.f5 [data-act="po-go"]'); await p.waitForTimeout(400); ok(await p.locator('.f7v').count() > 0, 'prepared rows shown'); await p.click('[data-act="po-fdsend"]'); await p.waitForTimeout(200); ok(await E(() => task5('FD|2026-12_2026-12|prj').status) === 'done', 'sending closes the task');
  for (const u of ['u_exec1', 'u_sup', 'u_prj_1']) { await as(u, 'req'); ok(!/undefined|NaN/.test(await p.textContent('#view')), 'clean page ' + u); }
  ok(await E(() => { setUser('u_fin_h'); FS.tab = 'req'; render(true); return document.querySelectorAll('#view .ph .btn.pri').length; }) === 0, 'one filled button on the orders tab');
  await p.setViewportSize({ width: 390, height: 844 }); await as('u_prj_h', 'feed'); ok(await E(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll on a phone');
  ok(await E(() => { document.querySelectorAll('.toast').forEach(x => x.remove()); fdAuto(); const f = document.querySelector('#layer footer .btn.pri'), r = f.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === f; }), 'dialog buttons are not covered by the phone menu');
  ok(!errs.length, 'no page errors ' + errs.join('|')); console.log(`stage37: ${pass} passed, ${fail} failed`); await b.close(); if (fail) process.exit(1);
})();
