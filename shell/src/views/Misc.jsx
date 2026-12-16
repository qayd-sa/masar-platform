// أرشيف الشواهد، والاستيراد من Excel، والطلبات والاعتمادات، والملف الشخصي بـReact.
// الحقول غير متحكَّم بها (تقرؤها المنصة عند الحفظ)، ومعاينة استيراد الخطة وبطاقة التحضير تُبنى بالمنصة داخل الإطار.
import { api, N } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Div = ({ html }) => <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Ph = ({ t, scr, p, children, extra }) => <div className="ph"><div><h1>{t}<span className="scr">{scr}</span></h1><p>{p}</p>{extra}</div>{children}</div>;

/* ---------------- أرشيف الشواهد S-08 ---------------- */
export function Archive() {
  const a = api(), S = a.S, st = S.settings.storage, archM = a.archM, mKey = a.mKey;
  const months = [...new Set(S.ev.map(e => mKey(e.at)))].sort().reverse(), evs = S.ev.filter(e => archM === 'all' || mKey(e.at) === archM);
  const groups = a.DEPTS.map(d => { const de = evs.filter(e => a.actById(e.act).dept === d.id); const ms = [...new Set(de.map(e => mKey(e.at)))].sort().reverse(); return { d, de, ms }; }).filter(g => g.de.length);
  const files = []; S.tasks.forEach(t => (t.files || []).forEach(f => files.push({ t, f })));
  const sel = files.filter(x => archM === 'all' || mKey(x.f.at) === archM).sort((x, y) => y.f.at.localeCompare(x.f.at));
  return (
    <>
      <Ph t="أرشيف الشواهد" scr="S-08" p="كل شاهد يُحفظ تلقائيًا عند رفعه في مجلد الإدارة ثم الشهر، مع اسم موحد يحمل رمز النشاط والربع والنسخة" extra={<Div html={a.dlvLegend()} />}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" data-act="arch-csv">تصدير الفهرس (Excel)</button><button className="btn pri" data-act="arch-zip">تنزيل {archM === 'all' ? 'الأرشيف' : 'مجلد ' + a.mShort(archM)} (ZIP)</button></div></Ph>
      <div className="grid g3">
        <div className="card"><h2>التخزين <span className="pill s-ontrack">متصل · محاكاة</span></h2><div style={{ fontSize: 13 }}><b>{a.PROVIDERS[st.provider]}</b><div className="muted">المجلد الجذر: {st.root}</div></div></div>
        <div className="card"><h2>قاعدة الترتيب</h2><div className="path">{st.root} / {st.order === 'month' ? '‹الشهر› / ‹الإدارة›' : '‹الإدارة› / ‹الشهر YYYY-MM›'} / {st.naming === 'original' ? '‹اسم الملف›' : '‹رمز النشاط›_ر‹الربع›_v‹النسخة›_‹اسم الملف›'}</div></div>
        <div className="card"><h2>المحتوى</h2><div className="legend" style={{ fontSize: 13 }}><span>{N(S.ev.length)} ملفًا</span><span>{N(new Set(S.ev.map(e => a.actById(e.act).dept)).size)} إدارات</span><span>{N(months.length)} أشهر</span></div></div></div>
      <div className="card"><h2>المجلدات <span className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><label htmlFor="archM" style={{ fontWeight: 400 }}>الشهر</label>
        <select id="archM" key={'m' + archM} defaultValue={archM}><option value="all">كل الأشهر</option>{months.map(m => <option key={m} value={m}>{a.mLabel(m)}</option>)}</select></span></h2>
        <div className="tree">{groups.map(g => (
          <details key={g.d.id + '|' + archM} open={groups.length <= 2}><summary><span className="folder"><H html={a.FOLDER} /><b>{g.d.name}</b></span><span className="tag">{N(g.de.length)} ملفًا</span></summary>
            {g.ms.map(m => { const fs = g.de.filter(e => mKey(e.at) === m).sort((x, y) => x.at.localeCompare(y.at)); return (
              <details key={m}><summary><span className="folder"><H html={a.FOLDER} />{N(m)}</span><span className="muted">{a.mLabel(m)}</span><span className="tag">{N(fs.length)}</span><button className="btn" style={{ padding: '2px 8px', fontSize: 11.5 }} data-act="arch-csv" data-d={g.d.id} data-m={m}>تصدير</button></summary>
                <div className="files">{fs.map(e => { const x = a.actById(e.act); return (
                  <div className="f" key={e.id}><span><span className="num">{a.evDriveName(e)}</span><span className="sub muted">{x.title} · ر{e.q}</span><span style={{ display: 'block', marginTop: 4 }}><H html={a.evChip(e)} /></span></span>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{e.sp && a.canOpenFile({ dept: x.dept }) && <H html={a.previewBtn(e.sp)} />}{e.superseded && <span className="tag">نسخة سابقة</span>}<H html={a.epill(e.status)} /></span></div>); })}</div></details>); })}
          </details>))}
          {!groups.length && <p className="muted">لا شواهد في هذا الشهر.</p>}</div>
        <p className="note" style={{ margin: '12px 0 0' }}>يرفع خادم المنصة الملف إلى SharePoint الخاص بالجمعية في مجلد الإدارة والشهر، وينشئ المجلد إن لم يوجد. لا يظهر رابط التخزين للموظف. التنزيل كملف ZIP يتم من Drive مباشرة لأي مجلد إدارة أو شهر.</p></div>
      <div className="card"><h2>شواهد المهام <small>{N(sel.length)} ملفًا</small></h2><div className="tbl-wrap"><table><thead><tr><th>الملف</th><th>المهمة</th><th>الإدارة</th><th>رفعه</th><th>تاريخ ووقت التسليم</th><th>المسار</th><th></th></tr></thead><tbody>
        {sel.map(({ t, f }, i) => (
          <tr key={i} className="click" data-act="task-open" data-id={t.id}><td className="num">{f.name}</td><td>{t.title}</td><td>{a.deptName(t.dept)}</td><td>{f.by}</td><td><H html={a.fileChip(f, t)} /></td>
            <td className="muted" style={{ fontSize: 12 }}>{f.path}</td><td>{f.sp && a.canOpenFile({ task: t, dept: t.dept }) ? <H html={a.previewBtn(f.sp)} /> : ''}</td></tr>))}
        {!sel.length && <tr><td colSpan="7" className="muted">لا شواهد مهام في هذه الفترة.</td></tr>}</tbody></table></div></div>
    </>
  );
}

/* ---------------- الاستيراد S-05 ---------------- */
const RULES = [['أسبوع البداية لا يتجاوز أسبوع النهاية', 'نشاط واحد (الإعداد وبناء الأساس) ومبادرة واحدة (رواد التأثير)', 'منع التحميل حتى التصحيح', 'late'],
  ['مجموع مستهدفات الأرباع يساوي المستهدف الكلي', '11 نشاطًا يختلف فيها العمود I عن مجموع الأرباع', 'اعتماد مجموع الأرباع بعد تأكيد الإدارة', 'slight'],
  ['البُعد من القائمة المعتمدة (5 أبعاد)', 'تسميتان للبُعد نفسه: «العمليات الداخلية» (44) و«بعد العمليات الداخلية» (8)', 'توحيد آلي', 'ontrack'],
  ['نوع الشاهد من قائمة معيارية', '26 تسمية مختلفة، منها أخطاء إملائية', 'ربط بقائمة موحدة', 'slight'],
  ['المسؤول مستخدم معرّف', '7 قيم وصفية (مثل «مدير التطوع») لا أشخاص', 'إسناد كل قيمة إلى مستخدم', 'slight']];
const SHEETS = [['اقرأني', 'خطوات التعبئة الخمس ودليل الألوان'], ['الدليل', 'شرح كامل لكل عمود: معناه، وإلزاميته، وصيغته، ومثال، ومسرد المصطلحات وطريقة الحساب'], ['بيانات الخطة', 'اسم الجهة والخطة وفترتها والرؤية والرسالة والقيم'], ['الأبعاد', 'أبعاد الخطة وأوزانها'], ['الأهداف', 'الأهداف الاستراتيجية مرتبطة بأبعادها'], ['المؤشرات', 'بطاقة تعريف كاملة لكل مؤشر: المعادلة وخط الأساس والمستهدفات والدورية والاتجاه والمصدر والشاهد والمالك'], ['المبادرات', 'المبادرات وإداراتها وفتراتها وميزانياتها ومؤشراتها'], ['الأنشطة', 'الأنشطة التشغيلية ومخرجاتها وشواهدها ومستهدفات أرباعها'], ['المهام', 'المهام اليومية مرتبطة بالأنشطة']];
export function Import() {
  const a = api(), S = a.S, p = a.impPreview, ok = p ? p.rows.filter(r => !r.errs.length) : [], bad = p ? p.rows.filter(r => r.errs.length) : [], ed = a.canEditPlan();
  return (
    <>
      <Ph t="استيراد الخطة والمهام من Excel" scr="S-05" p="قالب Excel واحد شامل للخطة الاستراتيجية والتشغيلية والمهام، مع شرح مختصر وكامل، وفحص آلي لكل صف قبل الحفظ">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="btn pri" href="assets/masar-plan-template.xlsx" download>تنزيل القالب الشامل (Excel)</a>{ed && <button className="btn" data-act="plan-export">تصدير الخطة الحالية</button>}<button className="btn" data-act="tpl-dl">قالب المهام فقط (CSV)</button></div></Ph>
      <Div html={a.planPreviewHTML()} />
      <div className="card"><h2>القالب الشامل <small>9 أوراق، تُعبّأ بالترتيب</small></h2><div className="grid g3" style={{ fontSize: 12.5 }}>{SHEETS.map(([t, d], i) => <div key={t}><b>{N(i + 1)}. {t}</b><div className="muted">{d}</div></div>)}</div>
        <p className="note" style={{ margin: '10px 0 0' }}>الصفوف التي يبدأ أول عمود فيها بكلمة «مثال» تُتجاهل. القوائم المنسدلة في القالب تضمن قيمًا صحيحة للاتجاه والتجميع والدورية والتكرار. {ed ? '' : 'استيراد أوراق الخطة من صلاحية المشرف والإدارة التنفيذية ومدير النظام، وتستطيع استيراد ورقة المهام.'}</p></div>
      <div className="grid g2">
        <div className="card"><h2>1. جهّز الملف</h2>
          <p className="muted" style={{ margin: '0 0 10px' }}>نزّل القالب وافتحه في Excel. الأعمدة بالترتيب:</p>
          <div className="cols">{a.TPL_HEAD.map((h, i) => <span className="tag" key={i}>{N(i + 1)} {h}{i < 4 && i !== 2 && <> <b className="req">*</b></>}</span>)}</div>
          <div className="list" style={{ marginTop: 10, fontSize: 12.5 }}>
            <div className="it"><span><b>الإدارة:</b> اكتب اسمها كما في المنصة</span></div>
            <div className="it"><span><b>التاريخ:</b> 2026-10-20 أو 20/10/2026، أو خلية تاريخ في Excel</span></div>
            <div className="it"><span><b>التكرار:</b> لا يتكرر · أسبوعي · شهري · ربعي. المتكرر يصبح قالبًا تتولد منه المواعيد</span></div>
            <div className="it"><span><b>رمز النشاط:</b> اختياري، مثل A07، لربط المهمة بالخطة</span></div></div>
          <div className="legend" style={{ marginTop: 10 }}>{a.DEPTS.map(d => <span className="tag" key={d.id}>{d.name}</span>)}</div></div>
        <div className="card"><h2>2. ارفع الملف أو الصق من Excel</h2>
          <label className="drop" id="impDrop" htmlFor="impFile">اسحب ملف Excel أو CSV هنا أو اختره<br /><small>‎.xlsx · ‎.xls · ‎.csv</small><input id="impFile" type="file" accept=".xlsx,.xls,.csv,.tsv,.txt" hidden /></label>
          <div className="field" style={{ marginTop: 12 }}><label htmlFor="impPaste">أو حدّد الصفوف في Excel وانسخها والصقها هنا</label><textarea id="impPaste" rows="4" placeholder={'اسم المهمة\tالإدارة\tالمسؤول\tتاريخ الاستحقاق\t…'} /></div>
          <div style={{ marginTop: 8 }}><button className="btn" data-act="imp-paste">فحص الصفوف الملصقة</button></div></div></div>
      {p && <div className="card" id="impPrev"><h2>3. نتيجة الفحص · {p.src} <small>{N(p.rows.length)} صفًا</small></h2>
        <div className="legend" style={{ fontSize: 13, marginBottom: 10 }}><span><i style={{ background: 'var(--ok)' }} />صالح للاستيراد {N(ok.length)}</span><span><i style={{ background: 'var(--bad)' }} />يُستبعد {N(bad.length)}</span><span><i style={{ background: 'var(--brand)' }} />منها متكررة {N(ok.filter(r => r.freq !== 'none').length)}</span></div>
        <div className="tbl-wrap" style={{ maxHeight: 420, overflow: 'auto' }}><table><thead><tr><th>الصف</th><th>المهمة</th><th>الإدارة</th><th>المسؤول</th><th>التاريخ</th><th>النشاط</th><th>التكرار</th><th>الفحص</th></tr></thead><tbody>
          {p.rows.map((r, i) => (
            <tr key={i} className={r.errs.length ? 'row-err' : ''}><td>{N(r.n)}</td><td><b>{r.title || '—'}</b></td><td>{r.dept ? a.deptName(r.dept) : '—'}</td><td>{r.owner}</td><td>{r.due ? N(r.due) : '—'}</td><td>{r.act || '—'}</td><td>{a.FREQ[r.freq]}</td>
              <td>{r.errs.length ? <><span className="pill e-returned">يُستبعد</span><span className="sub">{r.errs.join(' · ')}</span></> : <><span className="pill s-ontrack">سليم</span>{r.warns.length > 0 && <span className="sub">{r.warns.join(' · ')}</span>}</>}</td></tr>))}
        </tbody></table></div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}><button className="btn pri" data-act="imp-go" disabled={!ok.length}>استيراد {N(ok.length)} صفًا سليمًا</button><button className="btn" data-act="imp-cancel">إلغاء</button>
          {bad.length > 0 && <span className="muted" style={{ alignSelf: 'center', fontSize: 12 }}>صحّح الصفوف المستبعدة في الملف وأعد رفعها لاحقًا، لن تُكرَّر الصفوف المستوردة.</span>}</div></div>}
      {S.imports.length > 0 && <div className="card"><h2>سجل الاستيراد</h2><div className="tbl-wrap"><table><thead><tr><th>التاريخ</th><th>الملف</th><th>المستورد</th><th>المستبعد</th><th>مهام مفردة</th><th>قوالب متكررة</th><th>مواعيد مولّدة</th></tr></thead><tbody>
        {[...S.imports].reverse().map((i, j) => <tr key={j}><td>{a.fmtD(i.at)}</td><td className="num">{i.file}</td><td>{N(i.rows)}</td><td>{N(i.skipped)}</td><td>{N(i.tasks)}</td><td>{N(i.recs)}</td><td>{N(i.gen)}</td></tr>)}</tbody></table></div></div>}
      <details className="card"><summary style={{ cursor: 'pointer', fontWeight: 700 }}>استيراد الخطة السنوية (لمرة واحدة) · نتيجة الفحص على ملف الخطة 2026</summary>
        <div className="tbl-wrap" style={{ marginTop: 12 }}><table><thead><tr><th>القاعدة</th><th>ما وُجد في الملف</th><th>المعالجة</th><th></th></tr></thead><tbody>
          {RULES.map(r => <tr key={r[0]}><td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td><td><H html={a.pill(r[3], { late: 'يمنع التحميل', slight: 'يحتاج تأكيدًا', ontrack: 'سليم', notyet: 'مستبعد' }[r[3]])} /></td></tr>)}</tbody></table></div></details>
    </>
  );
}

/* ---------------- الطلبات والاعتمادات ---------------- */
export function Inbox() {
  const a = api(), S = a.S, u = a.curU(), mine = S.reqs.filter(q => a.canDecide(q)).sort((x, y) => x.at.localeCompare(y.at));
  const sent = S.reqs.filter(q => q.by === u.id).sort((x, y) => y.at.localeCompare(x.at)), decided = S.reqs.filter(q => q.decidedBy === u.id).sort((x, y) => y.decidedAt.localeCompare(x.decidedAt)).slice(0, 10);
  const Row = ({ q, act }) => { const t = a.taskById(q.task); return (
    <tr><td><b>{a.REQ_T[q.type]}</b>{q.kind && <span className="sub">{q.kind}</span>}</td><td className="click" data-act="task-open" data-id={t.id} style={{ cursor: 'pointer' }}><b>{t.title}</b><span className="sub">{a.deptName(t.dept)} · الاستحقاق {a.fmtD(t.due)}</span></td>
      <td><H html={a.uLabel(q.by)} /></td><td>{q.to ? <H html={a.uLabel(q.to)} /> : q.newDue ? 'الموعد الجديد: ' + a.fmtD(q.newDue) : '—'}</td>
      <td style={{ maxWidth: 280 }}>{q.reason || ''}{q.answer && <span className="sub">القرار: {q.answer}</span>}{q.note && <span className="sub">{q.note}</span>}</td>
      <td>{act ? <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{q.type === 'inq' ? <button className="btn pri" data-act="q-inq" data-id={q.id}>اتخاذ قرار وتوجيه</button> : <button className="btn ok" data-act="q-ok" data-id={q.id}>اعتماد</button>}<button className="btn" data-act="q-no" data-id={q.id}>رفض</button></div> : <H html={a.reqPill(q)} />}</td></tr>); };
  const Head = () => <thead><tr><th>النوع</th><th>المهمة</th><th>مقدم الطلب</th><th>المطلوب</th><th>المبرر</th><th></th></tr></thead>;
  return (
    <>
      <Ph t="الطلبات والاعتمادات" scr={S.role === 'exec' ? 'E-07' : S.role === 'dept' ? 'D-09' : 'M-02'} p="طلبات التمديد والتعاون المشترك والمشاركة والاستفسار، ومن يعتمد كل طلب حسب الهيكل والصلاحيات" />
      {S.role !== 'member' && <div className="card"><h2>بانتظار قرارك <small>{N(mine.length)}</small></h2><div className="tbl-wrap"><table><Head /><tbody>{mine.map(q => <Row key={q.id} q={q} act />)}{!mine.length && <tr><td colSpan="6" className="muted">لا طلبات بانتظارك.</td></tr>}</tbody></table></div></div>}
      {S.role !== 'exec' && <div className="card"><h2>طلباتي <small>{N(sent.length)}</small></h2><div className="tbl-wrap"><table><Head /><tbody>{sent.map(q => <Row key={q.id} q={q} />)}{!sent.length && <tr><td colSpan="6" className="muted">لم ترسل طلبات. افتح أي مهمة من «مهامي» لطلب تمديد أو تعاون أو استفسار.</td></tr>}</tbody></table></div></div>}
      {decided.length > 0 && <div className="card"><h2>آخر قراراتك</h2><div className="tbl-wrap"><table><Head /><tbody>{decided.map(q => <Row key={q.id} q={q} />)}</tbody></table></div></div>}
      <div className="note"><b>مسار الاعتماد:</b> التمديد يعتمده المدير المباشر في الهيكل، وتعتمده الإدارة التنفيذية إن كان مقدمه مسؤول إدارة. التعاون والمشاركة تعتمدهما الإدارة التنفيذية قبل ظهورهما للموظف المختار، إلا إذا كان ضمن فريق مسؤول الإدارة نفسه. الاستفسارات وطلبات القرار تبت فيها الإدارة التنفيذية وتوجّه التنفيذ بموعد جديد.</div>
    </>
  );
}

/* ---------------- الملف الشخصي PF-01 ---------------- */
export function Profile() {
  const a = api(), FB = a.FB, u = a.curU(), p = a.pfRec(u.id) || {}, st = a.PF_ST[p.status] || null, ms = FB.on && FB.mode === 'ms', mgr = u.manager && a.uById(u.manager), pp = a.plPrefs(), pz = a.pzPrefs(), R7 = a.ROLE7_NAME;
  const notif = 'Notification' in window ? Notification.permission : 'na';
  const info = [['البريد', u.email ? <span dir="ltr">{u.email}</span> : '—'], ['الإدارة', u.dept ? a.deptName(u.dept) : '—'], ['المسمى', u.title || R7[u.role] || '—'], ['الدور في المنصة', R7[u.role] || '—'], ['المدير المباشر', mgr ? mgr.name : '—']];
  const pw = ms ? <><p style={{ margin: 0 }}>تدخل المنصة بحسابك في Microsoft 365، فكلمة المرور والتحقق بخطوتين تُدار من Microsoft.</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="btn pri" href="https://mysignins.microsoft.com/security-info/password/change" target="_blank" rel="noopener">تغيير كلمة المرور</a><a className="btn" href="https://mysignins.microsoft.com/security-info" target="_blank" rel="noopener">طرق التحقق والأمان</a></div></>
    : FB.on && FB.user ? <><p style={{ margin: 0 }}>غيّر كلمة المرور دوريًا، واستخدم 8 أحرف على الأقل تجمع حروفًا وأرقامًا.</p><div><button className="btn pri" data-act="pw-change">تغيير كلمة المرور</button></div></>
      : <p className="muted" style={{ margin: 0 }}>في النسخة التجريبية لا توجد كلمة مرور. في التشغيل الفعلي يُغيّرها المستخدم من هنا (أو من Microsoft 365 عند الدخول بحساب الجمعية).</p>;
  // تُعاد الحقول بالقيم المحفوظة عند الحفظ أو تبديل المستخدم، وتبقى كما كُتبت بين العروض
  const kData = u.id + '|' + JSON.stringify([p.bio, p.phone, p.ext, p.skills, p.link, p.cv && p.cv.at]), kSt = u.id + '|' + p.status + '|' + p.statusNote;
  const kPref = u.id + '|' + JSON.stringify([a.pfTheme(), pp.fmt, pz.on, pz.n, pp.sound]);
  return (
    <>
      <Ph t="ملفي الشخصي" scr="PF-01" p="بياناتك التعريفية وصورتك، وحالة توفرك، وتحضيرك اليومي، وإعدادات حسابك" />
      <div className="card pf-hero"><H html={a.pfAv(u.id, 'xl')} />
        <div className="pf-hd"><h2 style={{ margin: 0 }}>{u.name}</h2><span className="muted">{u.title || R7[u.role] || ''}{u.dept ? ' · ' + a.deptName(u.dept) : ''}</span>
          {st && <span className="pill" style={{ color: st[1], background: `color-mix(in srgb,${st[1]} 14%,transparent)` }}>{st[0]}{p.statusNote ? ' · ' + p.statusNote : ''}</span>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}><label className="btn" htmlFor="pfPhoto" style={{ cursor: 'pointer' }}>{p.photo ? 'تغيير الصورة' : 'إضافة صورة شخصية'}</label><input id="pfPhoto" type="file" accept="image/*" hidden />{p.photo && <button className="btn" data-act="pf-photo-rm">إزالة الصورة</button>}</div></div></div>
      <div className="pf-grid">
        <div className="card pf-card" key={kData}><h2>البيانات التعريفية</h2>
          <div className="list" style={{ fontSize: 13 }}>{info.map(([x, y]) => <div className="it" key={x}><span className="muted">{x}</span><span>{y}</span></div>)}</div>
          <div className="field"><label htmlFor="pfBio">نبذة تعريفية</label><textarea id="pfBio" rows="4" maxLength="700" placeholder="خبراتك ومجالات عملك في سطور" defaultValue={p.bio || ''} /></div>
          <div className="grid g2"><div className="field"><label htmlFor="pfPhone">الجوال</label><input id="pfPhone" dir="ltr" inputMode="tel" defaultValue={p.phone || ''} placeholder="05xxxxxxxx" /></div>
            <div className="field"><label htmlFor="pfExt">التحويلة</label><input id="pfExt" dir="ltr" inputMode="numeric" defaultValue={p.ext || ''} /></div></div>
          <div className="field"><label htmlFor="pfSkills">المهارات والتخصصات (افصل بفاصلة)</label><input id="pfSkills" defaultValue={(p.skills || []).join('، ')} placeholder="إدارة المشاريع، تحليل البيانات" /></div>
          <div className="field"><label htmlFor="pfLink">رابط LinkedIn أو الملف المهني</label><input id="pfLink" dir="ltr" defaultValue={p.link || ''} placeholder="https://" /></div>
          <div className="field"><label htmlFor="pfCv">الملف التعريفي (السيرة الذاتية) PDF أو Word</label><input id="pfCv" type="file" accept=".pdf,.doc,.docx" />
            {p.cv ? <span className="sub muted">المرفوع: {p.cv.name} · {a.fmtD(p.cv.at)}</span> : <span className="sub muted">يُحفظ في أرشيف الجمعية على SharePoint.</span>}</div>
          <div><button className="btn pri" data-act="pf-save">حفظ البيانات</button></div></div>
        <div className="pf-col">
          <div className="card pf-card" key={kSt}><h2>حالة التوفر</h2><div className="grid g2"><div className="field"><label htmlFor="pfSt">الحالة</label><select id="pfSt" defaultValue={p.status || ''}><option value="">بدون</option>{Object.entries(a.PF_ST).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></div>
            <div className="field"><label htmlFor="pfStN">ملاحظة (اختياري)</label><input id="pfStN" maxLength="80" defaultValue={p.statusNote || ''} placeholder="أعود الساعة 1 ظهرًا" /></div></div>
            <div><button className="btn" data-act="pf-status">تحديث الحالة</button></div></div>
          {['admin', 'exec', 'sup', 'head', 'member', 'auditor'].includes(u.role) && <Div html={a.ckCard(u)} />}
          <div className="card pf-card"><h2>الأمان وكلمة المرور</h2>{pw}</div>
        </div>
        <div className="card pf-card" key={kPref}><h2>التفضيلات</h2>
          <div className="grid g2">
            <div className="field"><label htmlFor="pfTheme">المظهر</label><select id="pfTheme" defaultValue={a.pfTheme()}>{[['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
            <div className="field"><label htmlFor="pfFmt">تنسيق الوقت</label><select id="pfFmt" defaultValue={pp.fmt === '24' ? '24' : '12'}><option value="12">12 ساعة (ص/م)</option><option value="24">24 ساعة</option></select></div>
            <div className="field"><label htmlFor="pfPz">لعبة الاستراحة</label><select id="pfPz" defaultValue={!pz.on ? '0' : pz.n === 4 ? '4' : pz.n === 5 ? '5' : '5'}><option value="5">تظهر · متوسطة ٥×٥</option><option value="4">تظهر · سهلة ٤×٤</option><option value="0">لا تظهر</option></select></div>
            <div className="field"><label>صوت التنبيه</label><label className="kf-man"><input type="checkbox" id="pfSnd" defaultChecked={!!pp.sound} /> تشغيل صوت خافت مع التذكيرات</label></div></div>
          <div className="list" style={{ fontSize: 13 }}><div className="it"><span>تنبيهات المتصفح <span className="sub muted">تصلك التذكيرات وأنت في نافذة أخرى</span></span>
            {notif === 'granted' ? <span className="pill s-ontrack">مفعّلة</span> : notif === 'denied' ? <span className="pill s-late">محجوبة من إعدادات المتصفح</span> : notif === 'na' ? <span className="muted">غير مدعومة</span> : <button className="btn" data-act="pf-notif">تفعيل</button>}</div>
            <div className="it"><span>مدينة مواقيت الصلاة والمواقع المثبتة <span className="sub muted">{pp.city || ''}</span></span><button className="btn" data-act="md-settings">إعدادات يومي</button></div>
            {FB.on && FB.user && <div className="it"><span>الخروج من المنصة على هذا الجهاز</span><button className="btn" data-act="fb-out">خروج</button></div>}</div>
          <div><button className="btn pri" data-act="pf-prefs">حفظ التفضيلات</button></div></div>
      </div>
    </>
  );
}
