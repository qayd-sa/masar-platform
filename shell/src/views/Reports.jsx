// صفحات التقارير بـReact: الشهرية، والربعي، والسنوي، وسجل التصدير، وبوابة المجلس وأرشيفها.
// وثيقة التقرير الشهري (repHTML) ونماذج التقرير الربعي ومتابعته (qrForm وqrTrack وqrReport وqrStrip) تبقى من المنصة داخل الإطار،
// لأنها مشتركة مع الطباعة والتصدير. التقرير السنوي وسجل التصدير مبنيان بالكامل هنا.
import { api, N, AchBar, Stat, HelpBtn } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Block = ({ html }) => <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;

/* ---------------- التقارير الشهرية S-07 / E-05 ---------------- */
export function Reports() {
  const a = api(); const S = a.S, isExec = ['exec', 'admin'].includes(S.role);
  if (!a.REP_MONTHS.includes(a.repMonth)) a.repMonth = isExec ? (a.REP_MONTHS.find(k => S.reports[k].status === 'pending') || '2026-09') : (a.REP_MONTHS.find(k => S.reports[k].status === 'draft') || a.CUR_M);
  const k = a.repMonth, r = S.reports[k], rs = a.repState(r), mode = a.repMode;
  const stepIx = { draft: 0, pending: 1, approved: 2, shared: 3 }[rs];
  return (
    <>
      <div className="ph"><div><h1>{isExec ? 'اعتماد التقارير الشهرية' : 'التقارير الشهرية'}<span className="scr">{isExec ? 'E-05' : 'S-07'}</span><HelpBtn /></h1><p>نموذج دوري واحد يُولَّد آليًا من لقطة نهاية الشهر، ثم يُعتمد ويُشارك مع مجلس الإدارة والجهات المانحة بنسخة مخصصة لكل جهة</p></div>
        <div className="rep-actions"><H html={a.repPill(r)} />
          {!isExec && r.status === 'draft' && <button className="btn pri" data-act="rep-send">إرسال للاعتماد</button>}
          {isExec && r.status === 'pending' && <><button className="btn ok" data-act="rep-ok">اعتماد</button><button className="btn" data-act="rep-back">إعادة للمشرف</button></>}
          {isExec && r.status === 'approved' && <button className="btn pri" data-act="rep-share">{rs === 'shared' ? 'تعديل المشاركة' : 'مشاركة مع أصحاب المصلحة'}</button>}
          <button className="btn" data-act="print">طباعة / حفظ PDF</button></div></div>
      <div className="rep-bar">
        <div className="seg" role="group" aria-label="الشهر">{a.REP_MONTHS.map(m => <button key={m} className={m === k ? 'on' : ''} data-act="rep-m" data-v={m}>{a.mLabel(m)}</button>)}</div>
        <div className="seg" role="group" aria-label="النسخة">{[['internal', 'النسخة الداخلية'], ['board', 'معاينة: مجلس الإدارة'], ['donors', 'معاينة: المانحون']].map(([x, t]) => <button key={x} className={mode === x ? 'on' : ''} data-act="rep-mode" data-v={x}>{t}</button>)}</div>
      </div>
      <div className="steps">{['إعداد المسودة · المشرف', 'الاعتماد · الإدارة التنفيذية', 'معتمد', 'المشاركة مع أصحاب المصلحة'].map((t, i) => <span key={i} className={i === stepIx ? 'on' : i < stepIx ? 'done' : ''}>{N(i + 1)} {t}</span>)}</div>
      {rs === 'shared' && <div className="note"><b>منشور:</b> {[r.shared.board ? 'مجلس الإدارة' : '', r.shared.donors ? 'الجهات المانحة' : ''].filter(Boolean).join(' و')} منذ {a.fmtD(r.sharedAt)}. بدّل الدور إلى «أصحاب المصلحة» لرؤية ما يرونه.</div>}
      <Block html={a.repHTML(k, mode)} />
    </>
  );
}

/* ---------------- بوابة المجلس P-01 وأرشيفها P-02 ---------------- */
export function Board() {
  const a = api(); const aud = a.S.aud || 'board', list = a.sharedFor(aud);
  if (!list.length) return <><div className="ph"><div><h1>التقرير الشهري<span className="scr">P-01</span><HelpBtn /></h1><p className="ctx">{a.AUD[aud]}</p></div></div><div className="card empty">لم يُنشر تقرير لهذه الجهة بعد.</div></>;
  if (!list.includes(a.boardMonth)) a.boardMonth = list[list.length - 1];
  const bm = a.boardMonth;
  return (
    <>
      <div className="ph"><div><h1>التقرير الشهري<span className="scr">P-01</span><HelpBtn /></h1><p className="ctx">{a.AUD[aud]} · نسخة للاطلاع، معتمدة من الإدارة التنفيذية</p></div>
        <div className="rep-actions"><div className="seg" role="group" aria-label="الشهر">{list.map(m => <button key={m} className={m === bm ? 'on' : ''} data-act="board-m" data-v={m}>{a.mLabel(m)}</button>)}</div>
          <button className="btn" data-act="copy-link">نسخ الرابط</button><button className="btn pri" data-act="print">طباعة / حفظ PDF</button></div></div>
      <Block html={a.repHTML(bm, aud)} />
    </>
  );
}
export function BoardArch() {
  const a = api(); const aud = a.S.aud || 'board', list = a.sharedFor(aud).reverse();
  return (
    <>
      <div className="ph"><div><h1>أرشيف التقارير<span className="scr">P-02</span><HelpBtn /></h1><p className="ctx">{a.AUD[aud]}</p><p>كل التقارير الشهرية المنشورة لكم</p></div></div>
      <div className="card"><div className="tbl-wrap"><table><thead><tr><th>الشهر</th><th>المنجز الفعلي</th><th>الالتزام الزمني</th><th>تاريخ النشر</th><th /></tr></thead><tbody>
        {list.map(k => { const M = a.monthModel(k); return (
          <tr key={k} className="click" data-act="board-open" data-v={k}><td><b>{a.mLabel(k)}</b></td><td>{N(a.pct(M.org.A))}</td><td><b style={{ color: a.STATUS_COLOR[a.stOfC(M.org.C)] }}>{N(a.pct(M.org.C, 0))}</b></td><td>{a.fmtD(a.S.reports[k].sharedAt)}</td><td><button className="btn">عرض التقرير</button></td></tr>); })}
        {!list.length && <tr><td colSpan="5" className="muted">لا تقارير منشورة بعد.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}

/* ---------------- التقرير الربعي QR-01 ---------------- */
export function QRep() {
  const a = api(); const u = a.curU(), S = a.S, ext = a.qrExt(u), mgr = a.qrMgr(u), t = a.qrTpl(), cq = a.qrQ(a.TODAY_S), cOpen = a.addD(a.qrEnd(cq), -t.lead), hasCur = (S.qreps || []).some(x => x && x.id === 'QR-' + cq);
  if (mgr && a.FB.on && !(S.qreps || []).some(x => x && x.id === a.QR_TPL_ID)) { if (!Array.isArray(S.qreps)) S.qreps = []; S.qreps.push(a.qrTpl()); setTimeout(a.save, 0); }
  const list = a.qrList().filter(a.qrVisible), qs = a.qrSel;
  if (!list.some(r => r.id === qs.id)) { qs.id = (list.find(r => r.status === 'open') || list[0] || {}).id || null; qs.tab = null; }
  const r = a.qrCur();
  const head = (
    <div className="ph"><div><h1>التقرير الربعي<span className="scr">QR-01</span><HelpBtn /></h1><p>{ext ? 'التقارير الربعية المعتمدة والمنشورة لكم' : <>يُفتح تلقائيًا قبل نهاية كل ربع بـ{N(t.lead)} يومًا، وتعبّئ كل إدارة متطلباتها، فتتجمع في تقرير واحد مع المرفقات والصور، مع متابعة آلية وتذكير أسبوعي للإدارات المتبقية</>}</p></div>
      <div className="qr-tools no-print">
        {list.length > 0 && <div className="field"><label htmlFor="qrQsel">الربع</label><select id="qrQsel" key={'q' + qs.id} defaultValue={qs.id}>{list.map(x => <option key={x.id} value={x.id}>{a.awLabel(x.q)}</option>)}</select></div>}
        {mgr && <button className="btn" data-act="qr-tpl">المتطلبات والمواعيد</button>}
        {mgr && !hasCur && (a.TODAY_S >= cOpen || !a.qrList().some(x => x.status === 'open')) && <button className={'btn ' + (a.TODAY_S >= cOpen ? 'pri' : '')} data-act="qr-open">فتح دورة {a.awLabel(cq)} الآن</button>}
      </div></div>
  );
  if (!r) return <>{head}<div className="card empty">{ext ? 'لا تقارير ربعية منشورة لكم بعد.' : <><p style={{ margin: '0 0 6px' }}><b>لا توجد دورة مفتوحة.</b></p><p className="muted" style={{ margin: 0 }}>تُفتح دورة {a.awLabel(cq)} تلقائيًا في {a.qrDateL(cOpen)}، وتصل كل إدارة متطلباتها، ثم تذكير أسبوعي حتى الرفع. الموعد النهائي بعد نهاية الربع بـ{N(t.grace)} أيام.</p></>}</div></>;
  const tabs = a.qrTabs(r), def = !mgr && u.role !== 'auditor' && r.status === 'open' && tabs.some(y => y[0] === 'mine') ? 'mine' : mgr || ['auditor', 'head'].includes(u.role) ? 'track' : 'report';
  if (!tabs.some(x => x[0] === qs.tab)) qs.tab = tabs.some(x => x[0] === def) ? def : tabs[0][0];
  let body;
  if (qs.tab === 'track') body = <Block html={a.qrTrack(r)} />;
  else if (qs.tab === 'mine') {
    const my = a.qrMyDepts(u).filter(d => r.depts.includes(d)); if (!my.includes(qs.dept)) qs.dept = my[0];
    body = <>{my.length > 1 && <div className="qr-tabs no-print">{my.map(d => <button key={d} className={'btn ' + (qs.dept === d ? 'pri' : '')} data-act="qr-pickd" data-d={d}>{a.deptName(d)} · {a.QS_ST[a.qrSt(r, d)]}</button>)}</div>}<Block html={a.qrForm(r, qs.dept)} /></>;
  } else if (qs.tab === 'dept') body = <Block html={a.qrForm(r, qs.dept)} />;
  else { body = <Block html={a.qrReport(r)} />; setTimeout(a.qrHydrate, 0); }
  return (
    <>
      {head}
      {!ext && <Block html={a.qrStrip(r)} />}
      {tabs.length > 1 && <div className="qr-tabs no-print" role="tablist">{tabs.map(([k, l]) => <button key={k} className={'btn ' + (qs.tab === k ? 'pri' : '')} role="tab" aria-selected={qs.tab === k} data-act="qr-tab" data-t={k}>{l}</button>)}</div>}
      {body}
    </>
  );
}

/* ---------------- التقرير السنوي AR-01 ---------------- */
export function Annual() {
  const a = api(); const u = a.curU(), S = a.S, T = a.TODAY_S, y = a.arY || +T.slice(0, 4) - (+T.slice(5, 7) < 3 ? 1 : 0), rec = a.arRec(y) || {}, ext = u.role === 'board', ed = a.arEdit(u) && rec.status !== 'approved';
  if (ext && rec.status !== 'approved') return <><div className="ph"><div><h1>التقرير السنوي<span className="scr">AR-01</span><HelpBtn /></h1></div></div><div className="card empty"><p className="muted" style={{ margin: 0 }}>يُنشر التقرير السنوي لسنة {y} هنا بعد اعتماده من الإدارة التنفيذية.</p></div></>;
  const qs = [1, 2, 3, 4].map(i => (S.qreps || []).find(r => r && r.id === 'QR-' + y + '-Q' + i));
  const nums = {};
  qs.filter(Boolean).forEach(r => (r.depts || []).forEach(d => { const s = (S.qsubs || []).find(x => x && x.id === r.id + '|' + d); if (!s || !['accepted', 'submitted'].includes(s.status)) return;
    a.qrReqs(r, d).filter(x => x.kind === 'number').forEach(x => { const v = a.numOr((s.ans || {})[x.id]); if (v == null) return; const k = x.title + '|' + (x.unit || ''); (nums[k] = nums[k] || { t: x.title, u: x.unit || '', q: [0, 0, 0, 0] }).q[+r.q.slice(-1) - 1] += v; }); }));
  const tasks = S.tasks.filter(t => t.due && t.due.startsWith(String(y)) && !['proposed', 'rejected'].includes(t.status)), done = tasks.filter(t => t.status === 'done');
  const ks = (S.kpis || []).filter(k => !k.archived).map(k => ({ k, c: a.kpiCalc(k) })).filter(x => x.c.ach != null);
  const go = a.govOverall(y), mt = a.mtYearCount(y), cs = a.coiStats(y), rk = (S.risks || []).filter(r => r && r.status !== 'closed');
  const inds = a.imInds().filter(x => String(x.period || '').startsWith(String(y)) && a.imChange(x) != null), sts = a.imStories().filter(s => s.status === 'approved' && String(s.q).startsWith(String(y)));
  const grs = (S.grants || []).filter(g => g && g.start <= y + '-12-31' && (!g.end || g.end >= y + '-01-01'));
  const pc = v => N(a.pct(v, 0));
  // نص التقرير: حقل قابل للكتابة (غير متحكَّم به، تحفظه المنصة) ونسخة للطباعة
  const ta = (f, ph) => ed ? <><textarea className="qr-ta no-print" rows="4" data-ar={f} placeholder={ph} aria-label={ph} key={f + y} defaultValue={rec[f] || ''} /><p className="qr-txt qr-po">{rec[f] || ''}</p></> : <p className="qr-txt">{rec[f] || '—'}</p>;
  const QStat = ({ v, l }) => <div className="qr-stat"><b>{v}</b><span>{l}</span></div>;
  return (
    <>
      <div className="ph no-print"><div><h1>التقرير السنوي<span className="scr">AR-01</span><HelpBtn /></h1><p>يجمع الأرباع الأربعة والتقييم الذاتي للحوكمة ومؤشرات الأثر والمنح في تقرير واحد يُعرض على الجمعية العمومية</p></div>
        <div className="qr-tools"><div className="field"><label htmlFor="arYr">السنة</label><select id="arYr" key={'y' + y} defaultValue={y}>{[+T.slice(0, 4), +T.slice(0, 4) - 1].map(x => <option key={x} value={x}>{x}</option>)}</select></div>
          <button className="btn" data-act="ar-print">طباعة / حفظ PDF</button>{['admin', 'exec'].includes(u.role) && rec.status !== 'approved' && <button className="btn pri" data-act="ar-approve">اعتماد ونشر للمجلس</button>}
          {rec.status === 'approved' && <H html={a.g15Pill('معتمد ' + a.fmtD(rec.appAt || T), 'var(--ok)')} />}</div></div>
      <article className="qr-doc report" id="arDoc">
        <header className="qr-cover"><span className="qr-org">جمعية التنمية الإيجابية</span><h2>التقرير السنوي</h2><b>سنة {y}</b><span>مقدم إلى الجمعية العمومية</span><span className="qr-stamp">{rec.status === 'approved' ? 'معتمد' : 'مسودة'}</span></header>
        <section className="qr-sec"><h3>الملخص التنفيذي</h3><div className="qr-auto">
          <QStat v={N(done.length + ' / ' + tasks.length)} l="مهام منجزة" /><QStat v={pc(ks.length ? a.avg(ks.map(x => Math.min(1, x.c.ach))) : null)} l="متوسط تحقق المؤشرات" />
          <QStat v={pc(go.all)} l="جاهزية الحوكمة" /><QStat v={N(mt)} l="اجتماعات المجلس" /><QStat v={N(qs.filter(r => r && ['approved', 'published'].includes(r.status)).length + ' / 4')} l="تقارير ربعية معتمدة" /></div>
          {ta('summary', 'الملخص التنفيذي: رسالة الجمعية للجمعية العمومية عن السنة')}</section>
        <section className="qr-sec"><h3>الأرباع الأربعة</h3><div className="tbl-wrap"><table><thead><tr><th>الربع</th><th>حالة التقرير</th><th>أبرز ما ورد في الملخص</th></tr></thead><tbody>
          {qs.map((r, i) => <tr key={i}><td><b>{a.awLabel(y + '-Q' + (i + 1))}</b></td><td>{r ? <H html={a.QR_STATUS_AR(r)} /> : <span className="muted">لم يُنشأ</span>}</td><td>{r && r.summary ? String(r.summary).slice(0, 220) + (String(r.summary).length > 220 ? '…' : '') : <span className="muted">—</span>}</td></tr>)}
        </tbody></table></div></section>
        {Object.keys(nums).length > 0 && <section className="qr-sec"><h3>أرقام السنة</h3><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>ر1</th><th>ر2</th><th>ر3</th><th>ر4</th><th>المجموع</th></tr></thead><tbody>
          {Object.values(nums).map((n, i) => <tr key={i}><td><b>{n.t}</b>{n.u && <> <small className="muted">({n.u})</small></>}</td>{n.q.map((v, j) => <td key={j}>{v ? N(a.qrNum(v)) : '—'}</td>)}<td><b>{N(a.qrNum(n.q.reduce((s, v) => s + v, 0)))}</b></td></tr>)}
        </tbody></table></div></section>}
        <section className="qr-sec"><h3>المؤشرات الاستراتيجية</h3><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>المستهدف</th><th>المتحقق</th><th>الإنجاز</th></tr></thead><tbody>
          {ks.slice(0, 30).map(({ k, c }) => <tr key={k.id}><td>{k.t}</td><td>{a.kfmtN(k.target, k)}</td><td>{a.kfmtN(c.actual, k)}</td><td style={{ minWidth: 130 }}><AchBar x={c.ach} /></td></tr>)}
          {!ks.length && <tr><td colSpan="4" className="muted">لا قياسات.</td></tr>}
        </tbody></table></div></section>
        {(inds.length > 0 || sts.length > 0) && <section className="qr-sec"><h3>الأثر على المستفيدين</h3>
          {inds.length > 0 && <div className="tbl-wrap"><table><thead><tr><th>مؤشر الأثر</th><th>قبل</th><th>بعد</th><th>التغير</th></tr></thead><tbody>
            {inds.map((x, i) => <tr key={i}><td>{x.t}</td><td><H html={a.imFmt(a.numOr(x.pre), x)} /></td><td><H html={a.imFmt(a.numOr(x.post), x)} /></td><td><b>{a.imChange(x) > 0 ? '+' : ''}<H html={a.imFmt(a.imChange(x), x)} /></b></td></tr>)}
          </tbody></table></div>}
          {sts.slice(0, 4).map((s, i) => <div className="qr-story" key={i}><h4>{s.t}</h4><p className="qr-txt">{s.body}</p></div>)}</section>}
        <section className="qr-sec"><h3>الحوكمة والامتثال</h3><div className="qr-auto">
          <QStat v={pc(go.c)} l="الامتثال والالتزام" /><QStat v={pc(go.t)} l="الشفافية والإفصاح" /><QStat v={pc(go.fin)} l="السلامة المالية" />
          <QStat v={pc(cs.rate)} l="اكتمال إقرارات تعارض المصالح" /><QStat v={N(rk.length)} l={<>خطر قائم ({N(rk.filter(r => a.rkScore(r.p, r.i) >= 10).length)} عالٍ أو حرج)</>} /></div></section>
        {grs.length > 0 && <section className="qr-sec"><h3>المنح</h3><div className="tbl-wrap"><table><thead><tr><th>المنحة</th><th>المانح</th><th>القيمة</th><th>المستلم</th><th>تحقق المؤشرات</th></tr></thead><tbody>
          {grs.map((g, i) => <tr key={i}><td>{g.name}</td><td>{a.grDonorName(g)}</td><td><H html={a.sar(g.amount)} /></td><td><H html={a.sar(a.grRecv(g))} /></td><td style={{ minWidth: 130 }}><AchBar x={a.grKpiAch(g)} /></td></tr>)}
        </tbody></table></div></section>}
        <section className="qr-sec"><h3>التوصيات للسنة القادمة</h3>{ta('recs', 'التوصيات والقرارات المطلوبة من الجمعية العمومية')}</section>
        <footer className="qr-sign"><div><span>إعداد</span><b>{a.uName(rec.by) || 'المشرف'}</b></div><div><span>اعتماد</span><b>{rec.appBy ? a.uName(rec.appBy) : '—'}</b><small>{rec.appAt ? a.fmtD(rec.appAt) : ''}</small></div></footer>
      </article>
    </>
  );
}

/* ---------------- سجل تصدير التقارير EX-01 ---------------- */
export function Exports() {
  const a = api(); const u = a.curU(), S = a.S, exF = a.exF;
  if (!a.EXP_SEE(u)) return <div className="card empty">لا تملك صلاحية عرض سجل التصدير.</div>;
  const all = (S.exports || []).filter(Boolean).slice().sort((x, y) => y.at.localeCompare(x.at)), months = [...new Set(all.map(x => x.at.slice(0, 7)))];
  const L = all.filter(x => (!exF.u || x.uid === exF.u) && (!exF.k || x.kind === exF.k) && (!exF.m || x.at.startsWith(exF.m)));
  const people = [...new Set(all.map(x => x.uid))].map(id => ({ id, name: (a.uById(id) || {}).name || (all.find(x => x.uid === id) || {}).name || id, n: all.filter(x => x.uid === id).length, last: all.find(x => x.uid === id) }));
  const tm = new Date().toISOString().slice(0, 7);
  return (
    <>
      <div className="ph"><div><h1>سجل تصدير التقارير<span className="scr">EX-01</span><HelpBtn /></h1><p>كل تقرير طُبع أو حُفظ PDF أو نُزّل Excel/CSV من المنصة: من صدّره، وماذا صدّر، ومتى. يحمل كل تقرير مطبوع رقمه المرجعي من هذا السجل</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" data-act="ex-csv">تنزيل السجل (CSV)</button><button className="btn" data-act="print">طباعة السجل</button></div></div>
      <div className="stats"><Stat v={all.length} l="عملية تصدير" /><Stat v={people.length} l="شخصًا صدّروا تقارير" /><Stat v={all.filter(x => x.at.startsWith(tm)).length} l="هذا الشهر" /><Stat v={all.filter(x => x.kind === 'pdf').length} l="طباعة / PDF" /></div>
      <div className="card"><h2>حسب الشخص</h2><div className="tbl-wrap"><table><thead><tr><th>الشخص</th><th>عدد التقارير المصدّرة</th><th>آخر تصدير</th><th /></tr></thead><tbody>
        {[...people].sort((x, y) => y.n - x.n).map(p => { const s = a.prStamp(new Date(p.last.at)); return <tr key={p.id}><td><b>{p.name}</b></td><td>{N(p.n)}</td><td>{p.last.title}<span className="sub">{s.short + ' · ' + s.time}</span></td><td><button className="btn" data-act="ex-who" data-u={p.id}>سجله</button></td></tr>; })}
        {!people.length && <tr><td colSpan="4" className="muted">لم يُصدَّر أي تقرير بعد.</td></tr>}
      </tbody></table></div></div>
      <div className="card"><h2>السجل التفصيلي <small>{N(L.length)}</small></h2>
        <div className="filters" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }} key={[exF.u, exF.k, exF.m].join('|')}>
          <div className="field"><label htmlFor="exU">الشخص</label><select id="exU" defaultValue={exF.u}><option value="">الكل</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="exK">النوع</label><select id="exK" defaultValue={exF.k}><option value="">الكل</option>{Object.entries(a.EXP_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="field"><label htmlFor="exM">الشهر</label><select id="exM" defaultValue={exF.m}><option value="">الكل</option>{months.map(m => <option key={m} value={m}>{a.fmtG(a.dOf(m + '-01'), { month: 'long', year: 'numeric' })}</option>)}</select></div>
        </div>
        <div className="tbl-wrap"><table><thead><tr><th>المرجع</th><th>صدّره</th><th>التقرير</th><th>النوع</th><th>التاريخ والوقت</th></tr></thead><tbody>
          {L.slice(0, 500).map((x, i) => { const s = a.prStamp(new Date(x.at)), p = a.uById(x.uid); return (
            <tr key={i}><td><span className="ex-ref">{x.ref || ''}</span></td><td><b>{x.name || a.uName(x.uid)}</b><span className="sub">{p ? a.prUserLine(p) : a.ROLE7_NAME[x.role] || ''}</span></td>
              <td>{x.title}{x.file && <span className="sub">{x.file}</span>}</td><td><span className={'ex-k ' + x.kind}>{a.EXP_KIND[x.kind] || x.kind}</span></td><td>{s.short}<span className="sub">{s.time}</span></td></tr>); })}
          {!L.length && <tr><td colSpan="5" className="muted">لا عمليات تصدير بهذه التصفية.</td></tr>}
        </tbody></table></div>
        {L.length > 500 && <p className="muted" style={{ fontSize: 12 }}>يُعرض أحدث ٥٠٠. نزّل السجل كاملًا بصيغة CSV.</p>}</div>
    </>
  );
}
