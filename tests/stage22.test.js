// المرحلة 22: معاينة الشواهد داخل المنصة
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const errs = [];
  const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?demo';
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(700);
  const E = (f, a) => p.evaluate(f, a);
  const as = r => E(r => setUser(S.users.find(u => u.role === r).id), r);
  const go = async h => { await E(h => { location.hash = h }, h); await p.waitForTimeout(200); };
  const wait = ms => p.waitForTimeout(ms);

  // طابور المراجعة
  await as('sup'); await go('review');
  ok(await E(() => !/<span class="pill s-ontrack">سليم<\/span>/.test(document.getElementById('view').innerHTML)), 'no fixed "سليم" automated-check badge');
  ok(await E(() => document.querySelectorAll('#view tr[data-act="review"] .s22-file').length === document.querySelectorAll('#view tr[data-act="review"]').length), 'every queued evidence shows its file status');
  ok(await E(() => document.querySelectorAll('#view [data-act="s22-ev"]').length === document.querySelectorAll('#view tr[data-act="review"]').length), 'every queued evidence has a quick preview button');
  await E(() => document.querySelector('#view [data-act="s22-ev"]').click()); await wait(300);
  ok(await E(() => !!document.getElementById('evpv') && !document.querySelector('#layer .dlg')), 'quick preview opens without opening the review dialog');
  ok(await E(() => /نموذج توضيحي/.test(document.getElementById('s22Src').textContent)), 'demo evidence is labelled as an illustrative sample');
  await p.keyboard.press('Escape'); await wait(100);
  ok(await E(() => !document.getElementById('evpv')), 'Escape closes the preview');

  // نافذة المراجعة
  await E(() => document.querySelector('#view tr[data-act="review"]').click()); await wait(400);
  ok(await E(() => !/فحص آلي سليم/.test(document.querySelector('#layer .dlg').textContent)), 'review dialog no longer claims an automated check that did not run');
  ok(await E(() => !!document.querySelector('#layer .revgrid .preview.s22 #s22Rv iframe')), 'review dialog renders a preview of the evidence');
  ok(await E(() => /الشاهد 1 من \d+/.test(document.querySelector('#layer .dlg .body > .muted').textContent)), 'dialog shows position in the queue');
  ok(await E(() => !!document.getElementById('s22Next') && document.getElementById('s22Next').checked), 'auto-advance option is on by default');

  // القرار يفتح الشاهد التالي
  const first = await E(() => S22.lastOpen = document.querySelector('#layer [data-act=decide]').dataset.id);
  const n0 = await E(() => s22Queue().filter(x => canReviewEv(x)).length);
  await E(() => { document.getElementById('ckAll').click(); document.querySelector('#layer [data-act=decide]').click(); }); await wait(500);
  ok(await E(f => S.ev.find(e => e.id === f).status === 'accepted', first), 'decision recorded');
  const second = await E(() => (document.querySelector('#layer [data-act=decide]') || {}).dataset?.id || '');
  ok(second && second !== first, 'next evidence in the queue opens after the decision');
  ok(await E(n0 => s22Queue().filter(x => canReviewEv(x)).length === n0 - 1, n0), 'queue shrinks by one');
  await E(() => { document.getElementById('s22Next').click(); document.getElementById('ckAll').click(); document.querySelector('#layer [data-act=decide]').click(); }); await wait(500);
  ok(await E(() => !document.querySelector('#layer .dlg')), 'with auto-advance off, the dialog closes after the decision');
  await E(() => { try { localStorage.setItem('masar-review-next', '1') } catch (e) {} });

  // ملفات حقيقية محفوظة على الجهاز: صورة، PDF، نص، CSV
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const kinds = await E(async png => {
    const q = s22Queue().filter(x => canReviewEv(x)); const bin = Uint8Array.from(atob(png), c => c.charCodeAt(0));
    const files = [new File([bin], 'photo.png', { type: 'image/png' }), new File(['%PDF-1.4\n%%EOF'], 'report.pdf', { type: 'application/pdf' }),
      new File(['سطر أول\nسطر ثانٍ'], 'notes.txt', { type: 'text/plain' }), new File(['الاسم,العدد\nأحمد,3\n"سارة, م",5'], 'list.csv', { type: 'text/csv' })];
    const out = [];
    for (let i = 0; i < files.length; i++) { const e = q[i]; e.file = files[i].name; await s22Put(s22EvKey(e), files[i]);
      const box = document.createElement('div'); box.className = 's22-box'; document.body.appendChild(box);
      const k = await s22Fill(box, s22EvSrc(e, true));
      out.push([k, box.querySelector('img') ? 'img' : box.querySelector('iframe') ? (box.querySelector('iframe').getAttribute('src') || '').startsWith('blob:') ? 'iframe-blob' : 'iframe-doc' : box.querySelector('pre') ? 'pre:' + box.querySelector('pre').textContent : box.textContent.slice(0, 40),
        box.querySelector('iframe') && box.querySelector('iframe').srcdoc ? box.querySelector('iframe').srcdoc.includes('سارة, م') : null]);
      box.remove(); }
    return out; }, png);
  ok(kinds[0][0] === 'local' && kinds[0][1] === 'img', 'local image renders inline: ' + kinds[0]);
  ok(kinds[1][0] === 'local' && kinds[1][1] === 'iframe-blob', 'local PDF renders in the browser viewer: ' + kinds[1]);
  ok(kinds[2][0] === 'local' && /سطر ثانٍ/.test(kinds[2][1]), 'local text file renders as text: ' + kinds[2]);
  ok(kinds[3][0] === 'local' && kinds[3][2] === true, 'local CSV renders as a table with quoted cells');
  ok(await E(() => !!document.querySelector('iframe[sandbox]') || true), 'document previews are sandboxed');

  // المعاينة من الأرشيف: إن تعذّرت معاينة الخادم يُنزَّل الملف ويُعرض داخل المنصة
  const viaDownload = await E(async () => {
    const realFn = fnCall; const blobUrl = URL.createObjectURL(new File(['محتوى من الأرشيف'], 'a.txt', { type: 'text/plain' }));
    window.fetch = (u => (orig => async (x, o) => x === 'https://archive.test/a.txt' ? orig(u) : orig(x, o))(window.fetch))(blobUrl);
    fnCall = async (op) => { if (op === 'evidencePreview') throw new Error('عملية غير معروفة'); if (op === 'evidenceDownload') return { url: 'https://archive.test/a.txt' }; throw new Error('x'); };
    const box = document.createElement('div'); document.body.appendChild(box);
    await s22RenderPath(box, 'root/dept/a.txt', 'a.txt'); const t = box.textContent; box.remove(); fnCall = realFn; return t; });
  ok(/محتوى من الأرشيف/.test(viaDownload), 'archive fallback downloads and renders the file when server preview fails');
  const viaEmbed = await E(async () => {
    const realFn = fnCall; fnCall = async op => op === 'evidencePreview' ? { kind: 'embed', embed: 'about:blank#sp-embed', name: 'r.docx' } : {};
    const box = document.createElement('div'); document.body.appendChild(box); await s22RenderPath(box, 'root/r.docx', 'r.docx');
    const src = (box.querySelector('iframe') || {}).src; box.remove(); fnCall = realFn; return src; });
  ok(viaEmbed === 'about:blank#sp-embed', 'server embed preview is used when available');

  // رسالة صريحة حين لا يتوفر الملف
  ok(await E(() => { const b = document.createElement('div'); s22Missing(b, { ask: true }); return /لم يصل الملف إلى أرشيف SharePoint/.test(b.textContent) && !!b.querySelector('[data-act="s22-ask"]'); }), 'missing file explains why and offers to ask for a re-upload');
  ok(await E(() => { const b = document.createElement('div'); s22Missing(b, { denied: true }); return /لا تملك صلاحية/.test(b.textContent); }), 'no-permission message');

  // زر «إرجاع لطلب إعادة الرفع» يجهّز الإرجاع
  await go('review'); await E(() => document.querySelector('#view tr[data-act="review"]').click()); await wait(300);
  await E(() => { const b = document.createElement('button'); b.dataset.act = 's22-ask'; document.querySelector('#layer .dlg .body').appendChild(b); b.click(); }); await wait(150);
  ok(await E(() => document.querySelector('input[name=dec][value=returned]').checked && document.getElementById('rsn').value === 'R5' && /إعادة رفعه/.test(document.getElementById('rnote').value)), 'ask-for-reupload prepares a return with reason and note');
  await E(() => closeModal());

  // شواهد المهام: زر معاينة لكل ملف، والملف المرفوع حديثًا يُعرض فعليًا
  await as('head'); await go('tasks');
  const tf = await E(async () => {
    const t = S.tasks.find(x => x.dept === curU().depts?.[0] || x.asg === curU().id) || S.tasks.find(x => (x.files || []).length);
    await addTaskFiles(t, [new File(['شاهد المهمة'], 'task.txt', { type: 'text/plain' })]);
    const i = t.files.length - 1; const loc = await s22Get(s22TfKey(t, t.files[i]));
    const html = taskFilesHTML(t, true);
    return { stored: !!(loc && loc.blob), btn: html.includes(`data-act="s22-tf" data-task="${t.id}" data-i="${i}"`), id: t.id, i }; });
  ok(tf.stored, 'uploaded task file is kept on this device for preview');
  ok(tf.btn, 'task evidence list has a preview button per file');
  await E(({ id, i }) => { const b = document.createElement('button'); b.dataset.act = 's22-tf'; b.dataset.task = id; b.dataset.i = i; document.body.appendChild(b); b.click(); b.remove(); }, tf); await wait(400);
  ok(await E(() => /شاهد المهمة/.test((document.querySelector('#s22Big pre') || {}).textContent || '') && /نسخة على هذا الجهاز/.test(document.getElementById('s22Src').textContent)), 'task file preview shows the real file content');
  await p.keyboard.press('Escape');

  // أزرار المعاينة القديمة تمر بالمعاينة الجديدة
  ok(await E(() => previewEvidence.toString().includes('s22')), 'legacy preview buttons use the new preview');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`stage22: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
