// صفحات الحوكمة بـReact: الحوكمة (الجاهزية، الخطة السنوية، التقييم الذاتي)، والقرارات، واجتماعات المجلس، وسجل المخاطر،
// وإقرارات تعارض المصالح، والمراجعة الداخلية، وملاحظات المراجعة، وسجل التدقيق.
// الإجراءات والنماذج والحفظ والصلاحيات تبقى في المنصة (data-act ومستمعات التغيير). قوائم الاختيار والحقول غير متحكَّم بها
// (defaultValue مع مفتاح يتغير بالقيمة) حتى تقرأها المنصة كما هي ثم يعيد React بناءها بالقيمة الجديدة.
import { api, N, AchBar } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Opts = ({ html, ...p }) => <select {...p} dangerouslySetInnerHTML={{ __html: html }} />;
function Stat({ v, l, color, raw }) {
  return <div className="stat"><span className="v" style={color ? { color } : undefined}>{raw || N(v)}</span><span className="l">{l}</span></div>;
}

/* ---------------- الحوكمة GV-01 ---------------- */
export function Gov() {
  const a = api(); const u = a.curU(), plan = a.govCanPlan(u), govSel = a.govSel;
  if (!govSel.y) { const y = +a.TODAY_S.slice(0, 4); govSel.y = a.govPlan(y) || !a.govPlan(y + 1) ? y : y + 1; }
  const y = govSel.y, p = a.govPlan(y), tabs = [['over', 'لوحة الجاهزية'], ['plan', 'الخطة السنوية'], ['sa', 'التقييم الذاتي للمعايير']];
  if (!tabs.some(t => t[0] === govSel.tab)) govSel.tab = 'over';
  return (
    <>
      <div className="ph"><div><h1>الحوكمة<span className="scr">GV-01</span></h1><p>خطة الحوكمة السنوية محوّلة إلى مهام أسبوعية موزعة على الإدارات بجدولة مبكرة، وتقييم ذاتي لمعايير الامتثال والشفافية والسلامة المالية يقيس جاهزية الجمعية</p></div>
        <div className="qr-tools no-print"><div className="field"><label htmlFor="govY">السنة</label><select id="govY" key={'y' + y} defaultValue={y}>{a.govYears().map(x => <option key={x} value={x}>{x}</option>)}</select></div>
          {plan && !p && <button className="btn pri" data-act="gov-gen">إنشاء خطة {y}</button>}{plan && p && <button className="btn" data-act="gov-set">الإعدادات ومسؤولو الحوكمة</button>}</div></div>
      <div className="qr-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} className={'btn ' + (govSel.tab === k ? 'pri' : '')} role="tab" aria-selected={govSel.tab === k} data-act="gov-tab" data-t={k}>{l}</button>)}</div>
      {govSel.tab === 'plan' ? <GovPlan y={y} p={p} /> : govSel.tab === 'sa' ? <GovSA y={y} /> : <GovOver y={y} p={p} />}
    </>
  );
}

function GovOver({ y, p }) {
  const a = api(); const u = a.curU(), deps = u.role === 'head' ? a.uDepts(u) : null, o = a.govOverall(y), st = a.govPlanStats(p, deps), lv = a.govLevel(o.all);
  const ws = a.plWeekStart(0), we = a.addD(ws, 6), acts = p ? p.acts.filter(x => !deps || deps.includes(x.dept)) : [];
  const wk = acts.filter(x => x.due >= ws && x.due <= we), late = acts.filter(x => a.govActSt(p, x) === 'late');
  const pc = v => N(a.pct(v, 0));
  const Row = ({ x }) => { const t = a.govTask(p, x); return (
    <tr {...(t ? { className: 'click', 'data-act': 'md-task', 'data-id': t.id } : {})}><td><b>{x.title}</b><span className="sub">{a.GOV_PER[x.per]} · {x.type === 'opt' ? 'اختياري' : 'إلزامي'}</span></td><td>{a.deptName(x.dept)}</td><td>{t ? a.uName(t.asg) : '—'}</td><td>{a.fmtD(x.due)}</td><td><H html={a.govPill(a.govActSt(p, x))} /></td></tr>); };
  return (
    <>
      <div className="grid g4 gv-kpis">
        <div className="card gv-k"><span>جاهزية الحوكمة (التقييم الذاتي)</span><b style={{ color: lv[1] }}>{pc(o.all)}</b><small>{lv[0]}</small></div>
        <div className="card gv-k"><span>إنجاز خطة {y}{deps ? ' · إداراتي' : ''}</span><b>{N(st.done + ' / ' + st.live)}</b><small>{pc(st.live ? st.done / st.live : null)}</small></div>
        <div className="card gv-k"><span>الأنشطة الإلزامية المنجزة</span><b>{N(st.reqDone + ' / ' + st.req)}</b><small>{pc(st.req ? st.reqDone / st.req : null)}</small></div>
        <div className="card gv-k"><span>متأخرة</span><b style={{ color: st.late ? 'var(--over)' : 'var(--ok)' }}>{N(st.late)}</b><small>{N(st.ontime)} أُنجزت في موعدها</small></div>
      </div>
      {!p && <div className="card empty"><p style={{ margin: '0 0 6px' }}><b>لم تُنشأ خطة الحوكمة لسنة {y} بعد.</b></p><p className="muted" style={{ margin: 0 }}>{a.govCanPlan() ? 'أنشئ الخطة لتتحول أنشطتها الـ' + a.GOV_ACTS.length + ' إلى مهام أسبوعية موزعة على الإدارات.' : 'تنشئها الإدارة التنفيذية أو المشرف.'}</p></div>}
      <div className="grid g2">
        <div className="card"><h2>المعايير <small>نسبة الجاهزية لكل معيار</small></h2>
          {a.GOV_STDS.map(([k, l]) => { const s = k === 'fperf' ? a.govFinScore(y) : a.govStdScore(y, k); return <div className="gv-std" key={k}><span>{l}</span><AchBar x={s.pct} /><small className="muted">{N(s.done)} من {N(s.tot)} {k === 'fperf' ? 'مدخلات' : 'مجاب'}</small></div>; })}
          <p className="note" style={{ margin: '10px 0 0' }}>الدرجة الكلية = الامتثال 40% + الشفافية 20% + السلامة المالية 40% (التنظيم المالي والأداء المالي مناصفة).</p></div>
        <div className="card"><h2>تقدم الخطة حسب الفترة</h2><div className="gv-qs">
          {['pre', 'Q1', 'Q2', 'Q3', 'Q4'].map(q => { const l = acts.filter(x => x.per === q), d = l.filter(x => ['done', 'donelate'].includes(a.govActSt(p, x))).length, lv2 = l.filter(x => !['past', 'none'].includes(a.govActSt(p, x))).length;
            return <div className="gv-q" key={q}><b>{a.GOV_PER[q]}</b><span>{N(d)} / {N(lv2 || l.length)}</span><div className="bar"><i style={{ width: (lv2 ? d / lv2 * 100 : 0) + '%' }} /></div></div>; })}
        </div></div>
      </div>
      {p && <>
        <div className="card"><h2>مهام الحوكمة هذا الأسبوع <small>{a.fmtD(ws)} – {a.fmtD(we)}{late.length ? <> · و{N(late.length)} متأخرة</> : ''}</small></h2>
          <div className="tbl-wrap"><table><thead><tr><th>النشاط</th><th>الإدارة</th><th>المكلّف</th><th>الاستحقاق</th><th>الحالة</th></tr></thead><tbody>
            {[...late, ...wk.filter(x => !late.includes(x))].slice(0, 14).map(x => <Row key={x.id} x={x} />)}
            {!(late.length + wk.length) && <tr><td colSpan="5" className="muted">لا مهام حوكمة هذا الأسبوع.</td></tr>}
          </tbody></table></div></div>
        <div className="card"><h2>توزيع الخطة على الإدارات</h2><div className="tbl-wrap"><table><thead><tr><th>الإدارة</th><th>المهام</th><th>المنجز</th><th>المتأخر</th><th>الإنجاز</th></tr></thead><tbody>
          {(deps || a.DEPTS.map(d => d.id)).map(d => { const s = a.govPlanStats(p, [d]); return s.n ? <tr key={d}><td><b>{a.deptName(d)}</b></td><td>{N(s.live)}</td><td>{N(s.done)}</td><td>{s.late ? <b style={{ color: 'var(--over)' }}>{N(s.late)}</b> : '0'}</td><td style={{ minWidth: 120 }}><AchBar x={s.live ? s.done / s.live : null} /></td></tr> : null; })}
        </tbody></table></div></div>
      </>}
    </>
  );
}

function GovPlan({ y, p }) {
  const a = api(); const u = a.curU(), plan = a.govCanPlan(u);
  if (!p) return <div className="card empty"><p style={{ margin: '0 0 6px' }}><b>لا خطة لسنة {y}.</b></p><p className="muted" style={{ margin: '0 0 10px' }}>تتضمن الخطة {a.GOV_ACTS.length} نشاطًا: {N(a.GOV_ACTS.filter(x => x[2] === 'req').length)} إلزاميًا و{N(a.GOV_ACTS.filter(x => x[2] === 'opt').length)} اختيارية، موزعة على ما قبل السنة والأرباع الأربعة.</p>{plan && <button className="btn pri" data-act="gov-gen">إنشاء الخطة وتوزيع المهام</button>}</div>;
  const f = a.govSel, acts = p.acts.filter(x => (!f.dept || x.dept === f.dept) && (!f.st || a.govActSt(p, x) === f.st || (f.st === 'done' && a.govActSt(p, x) === 'donelate')));
  const miss = p.acts.filter(x => !x.task && x.due >= a.TODAY_S).length;
  return (
    <>
      <div className="card"><div className="gv-flt" key={'f' + f.dept + '|' + f.st}>
        <div className="field"><label htmlFor="govFD">الإدارة</label><select id="govFD" defaultValue={f.dept || ''}><option value="">كل الإدارات</option>{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="field"><label htmlFor="govFS">الحالة</label><select id="govFS" defaultValue={f.st || ''}><option value="">الكل</option>{['open', 'late', 'done', 'none', 'past'].map(k => <option key={k} value={k}>{a.GOV_AST[k][0]}</option>)}</select></div>
        <span className="muted" style={{ fontSize: 12.5 }}>{N(acts.length)} نشاط · الجدولة: أنشطة كل ربع في أسابيعه الأولى بالتسلسل، والتحديثات قبل نهايته بـ{N(p.opts.buffer)} أسبوع، والتقارير في نهايته</span>
        {plan && miss ? <button className="btn" data-act="gov-fill" style={{ marginInlineStart: 'auto' }}>إنشاء المهام الناقصة ({N(miss)})</button> : null}
      </div></div>
      {['pre', 'Q1', 'Q2', 'Q3', 'Q4'].map(q => { const l = acts.filter(x => x.per === q); if (!l.length) return null; return (
        <div className="card" key={q}><h2>{a.GOV_PER[q]} <small>{N(l.length)} نشاط</small></h2><div className="tbl-wrap"><table><thead><tr><th>#</th><th>النشاط</th><th>النوع</th><th>الإدارة</th><th>الأسبوع</th><th>الحالة</th></tr></thead><tbody>
          {l.map(x => { const t = a.govTask(p, x), s = a.govActSt(p, x); return (
            <tr key={x.id}><td className="muted">{x.id.slice(1)}</td><td><b>{x.title}</b>{t && <span className="sub">{a.uName(t.asg)}{(t.files || []).length ? <> · 📎 {N(t.files.length)}</> : ''}</span>}</td>
              <td>{x.type === 'opt' ? <span className="tag">اختياري</span> : <span className="tag gv-req">إلزامي</span>}</td>
              <td>{plan && !['done', 'donelate'].includes(s) ? <select data-gov-dept={x.id} aria-label="إدارة النشاط" key={x.id + x.dept} defaultValue={x.dept}>{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select> : a.deptName(x.dept)}</td>
              <td>{a.fmtD(x.due)}<span className="sub">الأسبوع {N(a.weekOfDate(x.due))}</span></td>
              <td><H html={a.govPill(s)} />{t ? <> <button className="btn" data-act="md-task" data-id={t.id}>المهمة</button></> : plan && x.skip ? <> <button className="btn" data-act="gov-one" data-id={x.id}>إنشاء مهمة</button></> : null}</td></tr>); })}
        </tbody></table></div></div>); })}
    </>
  );
}

function GovSA({ y }) {
  const a = api(); const u = a.curU(), edit = a.govCanSA(y, u), k = a.govSel.std, sa = a.govSA(y), ans = (sa && sa.ans) || {}, o = a.govOverall(y);
  const sub = (
    <div className="qr-tabs">{[...a.GOV_STDS, ['res', 'النتائج']].map(([kk, l]) => { const s = kk === 'res' ? { pct: o.all } : kk === 'fperf' ? a.govFinScore(y) : a.govStdScore(y, kk);
      return <button key={kk} className={'btn ' + (k === kk ? 'pri' : '')} data-act="gov-std" data-k={kk}>{l} <small>{a.pct(s.pct, 0)}</small></button>; })}</div>
  );
  if (k === 'res') {
    const lv = a.govLevel(o.all);
    const gaps = ['comp', 'trans', 'forg'].flatMap(kk => a.govGroups(kk).filter(g => g.w > 0 && g.qs.some(q => !['yes', 'na'].includes((ans[kk + ':' + q[0]] || {}).a))).map(g => ({ kk, g }))).sort((x, z) => z.g.w - x.g.w).slice(0, 10);
    return (
      <>{sub}
        <div className="card gv-res"><div className="gv-ring" style={{ '--p': (o.all || 0) * 100, '--c': lv[1] }}><b>{a.pct(o.all, 0)}</b><span>{lv[0]}</span></div>
          <div className="gv-std-list">{[['الامتثال والالتزام', o.c, '40%'], ['الشفافية والإفصاح', o.t, '20%'], ['السلامة المالية', o.fin, '40%'], ['— التنظيم المالي', o.fo, ''], ['— الأداء المالي', o.fp, '']].map(([l, v, w]) =>
            <div className="gv-std" key={l}><span>{l}{w ? <> <small className="muted">({w})</small></> : ''}</span><AchBar x={v} /></div>)}</div></div>
        <div className="card"><h2>أولويات التحسين <small>الأسئلة الأعلى وزنًا التي لم تُستوفَ</small></h2><div className="tbl-wrap"><table><thead><tr><th>المعيار</th><th>السؤال</th><th>الوزن</th><th>الشاهد المطلوب</th></tr></thead><tbody>
          {gaps.map(({ kk, g }, i) => <tr key={i}><td>{a.GOV_STDS.find(s => s[0] === kk)[1]}</td><td>{g.qs[0][1]}</td><td>{N(g.w)}</td><td className="muted">{g.qs[0][3] || '—'}</td></tr>)}
          {!gaps.length && <tr><td colSpan="4" className="muted">لا فجوات: كل الأسئلة مستوفاة.</td></tr>}
        </tbody></table></div></div>
      </>
    );
  }
  if (k === 'fperf') {
    const f = (sa && sa.fin) || {}, s = a.govFinScore(y);
    return (
      <>{sub}
        <div className="card"><h2>مدخلات الأداء المالي <small>من القوائم المالية للسنة (بالريال)</small></h2><div className="grid g3">
          {a.GOV_FIN.map(([kk, l]) => <div className="field" key={kk}><label htmlFor={'gf_' + kk}>{l}</label><input id={'gf_' + kk} type="number" inputMode="decimal" data-gov-fin={kk} key={kk + (f[kk] ?? '')} defaultValue={f[kk] ?? ''} disabled={!edit} /></div>)}
        </div></div>
        <div className="card"><h2>المؤشرات والدرجات <small>{N(a.pct(s.pct, 0))}</small></h2><div className="tbl-wrap"><table><thead><tr><th>المؤشر الرئيسي</th><th>المؤشر التحليلي</th><th>النتيجة</th><th>الدرجة</th></tr></thead><tbody>
          {s.rows.map((r, i) => <tr key={i}><td>{r.g}</td><td>{r.t}</td><td>{r.r == null ? '—' : N(a.pct(r.r, 1))}</td><td><b>{r.s == null ? '—' : N(r.s)}</b> / {N(r.mx)}</td></tr>)}
        </tbody></table></div></div>
      </>
    );
  }
  const s = a.govStdScore(y, k); let ind = '';
  return (
    <>{sub}
      <div className="card gv-sah"><h2 style={{ margin: 0 }}>{a.GOV_STDS.find(x => x[0] === k)[1]} <small>{N(s.done)} من {N(s.tot)} مجاب · الدرجة {N(s.e.toFixed(1))} من {N(s.m.toFixed(1))}</small></h2><AchBar x={s.pct} />
        {!edit && <p className="note" style={{ margin: '8px 0 0' }}>للاطلاع فقط. يجيب مسؤولو الحوكمة والمشرف والإدارة التنفيذية.</p>}</div>
      {(a.GOV_STD[k] || []).map(q => {
        const id = k + ':' + q[0], an = ans[id] || {}; let h = null;
        if (q[5] && q[5] !== ind) { ind = q[5]; h = <h3 className="gv-ind">{q[5]}</h3>; }
        return (
          <GovQ key={id} h={h} q={q} id={id} an={an} edit={edit} />
        );
      })}
    </>
  );
}
// شاهد آلي من المنصة بجانب الأسئلة المرتبطة بوحداتها (GOV_AUTO: المخاطر، الاجتماعات، المحاضر، تعارض المصالح)
function GovAuto({ id }) {
  const a = api(); const f = (a.GOV_AUTO || {})[id]; if (!f) return null;
  let r = null; try { r = f(a.govSel.y); } catch (e) { r = null; }
  if (!r) return null;
  return <div className={'gv-auto ' + (r.ok ? 'ok' : 'no')}><span>من المنصة: {r.t}</span><a href={'#' + r.go}>فتح</a></div>;
}
function GovQ({ h, q, id, an, edit }) {
  return (
    <>{h}
      <div className={'card gv-q1 ' + (an.a ? 'a-' + an.a : '')} data-gq={id}>
        <div className="gv-qh"><span className="gv-n">{N(q[0])}</span><p>{q[1]}</p>{q[2] > 0 ? <span className="tag">الوزن {N(q[2])}</span> : <span className="tag" title="سؤال تابع للسؤال الموزون قبله">تابع</span>}</div>
        <GovAuto id={id} />
        {q[4].length ? <ul className="gv-sub">{q[4].map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
        <div className="gv-qa"><div className="seg" role="group" aria-label="الإجابة">{[['yes', 'نعم'], ['no', 'لا'], ['na', 'لا ينطبق']].map(([v, l]) =>
          <button key={v} className={'btn ' + (an.a === v ? 'pri' : '')} data-act="gov-ans" data-id={id} data-v={v} disabled={!edit} aria-pressed={an.a === v}>{l}</button>)}</div>
          {q[3] ? <span className="gv-ev">الشاهد: {q[3]}</span> : null}</div>
        {edit || an.note ? <input className="gv-note" data-gov-note={id} key={id + (an.note || '')} defaultValue={an.note || ''} placeholder="ملاحظة أو رابط الشاهد" disabled={!edit} aria-label={'ملاحظة السؤال ' + q[0]} /> : null}
      </div>
    </>
  );
}

/* ---------------- قرارات المجلس ---------------- */
export function Decisions() {
  const a = api(); const u = a.curU(), S = a.S, canAsg = ['exec', 'admin'].includes(u.role);
  let list = S.decisions.slice().sort((x, y) => y.at.localeCompare(x.at)); if (u.role === 'head') list = list.filter(d => a.uDepts(u).includes(d.dept));
  const code = { stk: 'P-03', exec: 'E-08', dept: 'D-11', sup: 'S-11', admin: 'A-07', aud: 'R-05' }[S.role] || '';
  const pend = list.filter(a.decPending), act = list.filter(d => !a.decPending(d));
  const prio = d => d.prio === 'urgent' ? <span className="pill s-late">عاجلة</span> : d.prio === 'high' ? <span className="pill s-slight">عالية</span> : null;
  const mtg = d => d && d.mtg ? (S.meetings || []).find(x => x.id === d.mtg) : null;   // قرار تولّد من محضر اجتماع
  const actTitle = d => (a.actById(d.act) || { title: d.act }).title;
  return (
    <>
      <div className="ph"><div><h1>قرارات مجلس الإدارة<span className="scr">{code}</span></h1><p>يصدر المجلس القرار، فتُسنده الإدارة التنفيذية لموظفين وتحدد التزمين، ثم يُتابع تنفيذه حتى الإنجاز</p></div>{a.can('board.decide') && <a className="btn pri" href="#board">إصدار قرار من التقرير</a>}</div>
      <div className="stats">
        <Stat v={list.length} l="قرارًا" /><Stat v={pend.length} l="بانتظار الإسناد" color="var(--orange)" />
        <Stat v={act.filter(d => a.decStatus(d).st === 'complete').length} l="منفذ" color="var(--done)" />
        <Stat v={act.filter(d => a.decStatus(d).st === 'ontrack').length} l="في الموعد" color="var(--ok)" />
        <Stat v={act.filter(d => a.decStatus(d).st === 'overdue').length} l="متجاوز الموعد" color="var(--over)" />
      </div>
      {pend.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--orange)' }}><h2>بانتظار الإسناد من الإدارة التنفيذية <small>{N(pend.length)}</small></h2><div className="list">
          {pend.map(d => { const m = mtg(d), t = actTitle(d); return (
            <div className="it" key={d.id}><span><b>{d.text}</b> {prio(d)}<span className="sub">{m && !t ? <>من محضر «{m.title}»</> : <>على «{t}»</>} · صدر {a.fmtD(d.at)} من {a.uName(d.by)} · الانتهاء المقترح {a.fmtD(d.due)}{d.dept ? ' · مقترح لـ' + a.deptName(d.dept) : ''}</span></span>
              {canAsg ? <button className="btn pri" data-act="dec-assign" data-id={d.id}>إسناد وتزمين</button> : <span className="tag">لدى الإدارة التنفيذية</span>}</div>); })}
        </div></div>
      )}
      <div className="card"><h2>القرارات المسندة <small>{N(act.length)}</small></h2><div className="tbl-wrap"><table><thead><tr><th>القرار</th><th>النشاط</th><th>الإدارة والموظفون</th><th>صدر</th><th>التزمين</th><th>التنفيذ</th><th>الحالة</th></tr></thead><tbody>
        {act.map(d => { const s = a.decStatus(d), m = mtg(d), t = actTitle(d); return (
          <tr key={d.id}><td><b>{d.text}</b> {prio(d)}<span className="sub">{a.uName(d.by)}{d.assignedBy ? ' · أسندها ' + a.uName(d.assignedBy) : ''}</span></td>
            <td>{m && !t ? <>محضر «{m.title}»</> : <>{d.act} · {t}</>}</td><td>{a.deptName(d.dept)}<span className="sub">{(d.emps || []).map(a.uName).join('، ')}</span></td>
            <td>{a.fmtD(d.at)}</td><td>{d.start ? a.fmtD(d.start) + ' – ' : ''}{a.fmtD(d.due)}</td>
            <td>{N(s.done + ' / ' + s.ts.length)}<div className="bar"><i style={{ width: (s.ts.length ? s.done / s.ts.length * 100 : 0) + '%' }} /></div></td>
            <td>{s.st === 'complete' ? <span className="pill s-done">منفذ</span> : s.st === 'overdue' ? <span className="pill s-late">متجاوز</span> : <span className="pill s-ontrack">في الموعد</span>}</td></tr>); })}
        {!act.length && <tr><td colSpan="7" className="muted">لا قرارات مسندة بعد.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}

/* ---------------- اجتماعات المجلس GV-03 ---------------- */
export function Meetings() {
  const a = api(); const u = a.curU(), S = a.S, sec = a.mtSec(u), L = a.mtList(), y = +a.TODAY_S.slice(0, 4), T = a.TODAY_S;
  const up = L.filter(m => m.status === 'scheduled' && m.date >= T).reverse(), past = L.filter(m => !(m.status === 'scheduled' && m.date >= T));
  const held = L.filter(m => m.date.startsWith(String(y)) && ['held', 'minutes', 'approved', 'noquorum'].includes(m.status)), qr = held.length ? held.filter(a.mtQuorum).length / held.length : null;
  const decs = (S.decisions || []).filter(d => d && d.mtg).length, toSign = u.role === 'board' ? L.filter(m => m.status === 'minutes' && (m.members || []).includes(u.id) && !(m.sign || {})[u.id]) : [];
  const Card = ({ m }) => (
    <button type="button" className="mt-card" data-act="mt-open" data-id={m.id}><span className="mt-date"><b>{N(+m.date.slice(8, 10))}</b><small>{a.fmtG(a.dOf(m.date), { month: 'short' })}</small></span>
      <span className="mt-b"><b>{m.title}</b><span className="sub">{m.kind === 'extra' ? 'اجتماع استثنائي' : 'اجتماع عادي'} · {m.time || ''}{m.place ? ' · ' + m.place : ''} · {N((m.agenda || []).length)} بند</span></span><H html={a.g15Pill(a.MT_ST[m.status], a.MT_COL[m.status])} /></button>
  );
  const yc = a.mtYearCount(y);
  return (
    <>
      <div className="ph"><div><h1>اجتماعات مجلس الإدارة<span className="scr">GV-03</span></h1><p>جدول أعمال، وحضور ونصاب، ومحضر يعتمده الأعضاء، وتتحول قراراته مباشرة إلى «قرارات المجلس» لتسندها الإدارة التنفيذية</p></div>
        {sec && <button className="btn pri" data-act="mt-new">+ جدولة اجتماع</button>}</div>
      {toSign.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--orange)' }}><h2>محاضر بانتظار اعتمادك <small>{N(toSign.length)}</small></h2><div className="list">
          {toSign.map(m => <div className="it" key={m.id}><span><b>{m.title}</b><span className="sub">{a.fmtD(m.date)} · {N(a.mtSigns(m))} من {N(a.mtNeed(m))} توقيعات لازمة</span></span><button className="btn pri" data-act="mt-open" data-id={m.id} data-tab="sign">مراجعة واعتماد</button></div>)}
        </div></div>
      )}
      <div className="stats">
        <Stat raw={N(yc + ' / 4')} l={`اجتماعات ${y} (الحد الأدنى في المعايير 4)`} color={yc >= 4 ? 'var(--ok)' : 'var(--warn)'} />
        <Stat raw={N(a.pct(qr, 0))} l="اكتمال النصاب" /><Stat v={decs} l="قرارًا تولّد من المحاضر" /><Stat v={L.filter(m => m.status === 'approved').length} l="محضرًا معتمدًا" />
      </div>
      <div className="grid g2">
        <div className="card"><h2>القادمة <small>{N(up.length)}</small></h2><div className="mt-list">{up.map(m => <Card key={m.id} m={m} />)}{!up.length && <p className="muted">لا اجتماعات مجدولة.</p>}</div></div>
        <div className="card"><h2>السابقة <small>{N(past.length)}</small></h2><div className="mt-list">{past.map(m => <Card key={m.id} m={m} />)}{!past.length && <p className="muted">لا اجتماعات سابقة.</p>}</div></div>
      </div>
    </>
  );
}

/* ---------------- سجل المخاطر GV-02 ---------------- */
export function Risks() {
  const a = api(); const u = a.curU(), all = a.rkScope(u), edit = a.rkManager(u) || u.role === 'head', ext = u.role === 'board', f = a.rkF, sc = a.rkScore, lvl = a.rkLevel;
  const L = all.filter(r => (!f.dept || r.dept === f.dept) && (!f.cat || r.cat === f.cat) && (!f.st || r.status === f.st) && (!f.lv || lvl(sc(r.p, r.i))[2] === f.lv) && (!f.cell || f.cell === r.p + '-' + r.i))
    .sort((x, y) => (x.status === 'closed') - (y.status === 'closed') || sc(y.p, y.i) - sc(x.p, x.i));
  const open = all.filter(r => r.status !== 'closed'), hi = open.filter(r => sc(r.p, r.i) >= 10), late = open.filter(a.rkLate), stale = open.filter(a.rkStale);
  const cnt = {}; open.forEach(r => { const k = r.p + '-' + r.i; cnt[k] = (cnt[k] || 0) + 1; });
  const heat = [];
  for (let p = 5; p >= 1; p--) {
    heat.push(<span key={'l' + p} className="rk-lab">{a.RK_P[p]}</span>);
    for (let i = 1; i <= 5; i++) { const k = p + '-' + i, n = cnt[k] || 0, l = lvl(p * i);
      heat.push(<button key={k} type="button" className={`rk-cell rk-${l[2]} ${f.cell === k ? 'on' : ''}`} data-act="rk-cell" data-k={k} aria-label={`احتمالية ${a.RK_P[p]} وأثر ${a.RK_I[i]}: ${n} خطر`}>{n ? N(n) : ''}</button>); }
  }
  const fkey = [f.dept, f.cat, f.lv, f.st].join('|');
  return (
    <>
      <div className="ph"><div><h1>سجل المخاطر<span className="scr">GV-02</span></h1><p>لكل خطر احتمالية وأثر ومالك وخطة معالجة، مرتبط بالمبادرات، ويغذي سؤال تقييم المخاطر في التقييم الذاتي للحوكمة{ext ? '. للاطلاع فقط.' : ''}</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{edit && <button className="btn pri" data-act="rk-new">+ خطر جديد</button>}<button className="btn" data-act="rk-print">طباعة السجل</button></div></div>
      <div className="stats">
        <Stat v={open.length} l="خطر قائم" /><Stat v={hi.length} l="حرج أو عالٍ" color="var(--over)" />
        <Stat v={late.length} l="خطط معالجة متأخرة" color={late.length ? 'var(--over)' : 'var(--ok)'} /><Stat v={stale.length} l="لم تُراجع منذ 90 يومًا" color={stale.length ? 'var(--warn)' : 'var(--ok)'} />
      </div>
      <div className="grid g2 rk-top">
        <div className="card"><h2>خريطة المخاطر <small>المخاطر القائمة · انقر خانة للتصفية</small></h2>
          <div className="rk-heat" role="grid" aria-label="خريطة المخاطر: الاحتمالية مقابل الأثر"><span className="rk-ax rk-ay">الاحتمالية</span>{heat}<span />{[1, 2, 3, 4, 5].map(i => <span key={'x' + i} className="rk-lab rk-lx">{a.RK_I[i]}</span>)}<span className="rk-ax rk-axx">الأثر</span></div></div>
        <div className="card"><h2>حسب الفئة</h2>
          {Object.entries(a.RK_CAT).map(([k, l]) => { const x = open.filter(r => r.cat === k); if (!x.length) return null; const h = x.filter(r => sc(r.p, r.i) >= 10).length;
            return <div className="gv-std" key={k}><span>{l} <small className="muted">{N(x.length)}{h ? <> · {N(h)} عالٍ</> : ''}</small></span><div className="bar" style={{ flex: 1 }}><i style={{ width: x.length / Math.max(1, open.length) * 100 + '%', background: h ? 'var(--bad)' : 'var(--brand)' }} /></div></div>; })}
          {!open.length && <p className="muted">لا مخاطر مسجلة.</p>}
          <p className="note" style={{ margin: '10px 0 0' }}>المستوى = الاحتمالية × الأثر (1–25): منخفض حتى 4، متوسط 5–9، عالٍ 10–14، حرج 15 فأكثر. يُراجع كل خطر قائم مرة كل 90 يومًا على الأقل.</p></div>
      </div>
      <div className="card"><div className="gv-flt" key={fkey}>
        <div className="field"><label htmlFor="rkFD">الإدارة</label><select id="rkFD" defaultValue={f.dept || ''}><option value="">الكل</option>{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="field"><label htmlFor="rkFC">الفئة</label><Opts id="rkFC" html={'<option value="">الكل</option>' + a.g15Opts(a.RK_CAT, f.cat)} /></div>
        <div className="field"><label htmlFor="rkFL">المستوى</label><Opts id="rkFL" html={'<option value="">الكل</option>' + a.g15Opts({ crit: 'حرج', high: 'عالٍ', mid: 'متوسط', low: 'منخفض' }, f.lv)} /></div>
        <div className="field"><label htmlFor="rkFS">الحالة</label><Opts id="rkFS" html={'<option value="">الكل</option>' + a.g15Opts(a.RK_ST, f.st)} /></div>
        {Object.values(f).some(Boolean) && <button className="btn" data-act="rk-clear">مسح التصفية</button>}<span className="muted" style={{ fontSize: 12.5 }}>{N(L.length)} خطر</span></div>
        <div className="tbl-wrap"><table><thead><tr><th>#</th><th>الخطر</th><th>الإدارة والمالك</th><th>المستوى</th><th>بعد المعالجة</th><th>الاستجابة</th><th>الحالة</th></tr></thead><tbody>
          {L.map(r => { const s = sc(r.p, r.i), rs = r.rp && r.ri ? sc(r.rp, r.ri) : null, ini = a.INITS.find(x => x.id === r.init); return (
            <tr key={r.id} className="click rv-row" data-act="rk-open" data-id={r.id}><td className="muted">{r.id}</td><td><b>{r.t}</b><span className="sub">{a.RK_CAT[r.cat] || ''}{ini ? ' · ' + ini.t : ''}</span></td><td>{a.deptName(r.dept)}<span className="sub">{a.uName(r.owner)}</span></td>
              <td><H html={a.rkLvPill(s)} /></td><td>{rs == null ? <span className="muted">—</span> : <H html={a.rkLvPill(rs)} />}</td>
              <td>{a.RK_RESP[r.resp] || '—'}<span className="sub">{r.due ? 'حتى ' + a.fmtD(r.due) : ''}{a.rkLate(r) ? <> · <b style={{ color: 'var(--over)' }}>متأخرة</b></> : ''}</span></td>
              <td><H html={a.g15Pill(a.RK_ST[r.status] || r.status, r.status === 'closed' ? 'var(--idle)' : r.status === 'treating' ? 'var(--brand)' : 'var(--warn)')} />{a.rkStale(r) ? <span className="sub" style={{ color: 'var(--warn)' }}>تحتاج مراجعة</span> : null}</td></tr>); })}
          {!L.length && <tr><td colSpan="7" className="muted">لا مخاطر مطابقة.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}

/* ---------------- إقرارات تعارض المصالح GV-04 ---------------- */
export function Coi() {
  const a = api(); const u = a.curU(), S = a.S, y = a.coiY || +a.TODAY_S.slice(0, 4), c = a.coiCamp(y), mine = a.coiDecl(y, u.id), inScope = c && (c.roles || a.COI_ROLES).includes(u.role), track = a.coiTrack(u), st = a.coiStats(y);
  const years = [...new Set([+a.TODAY_S.slice(0, 4), ...(S.coi || []).filter(x => x && x.year).map(x => x.year)])].sort((x, z) => z - x);
  const prev = a.coiDraft;
  const d = prev && prev.y === y ? prev : { y, has: mine ? mine.has : false, items: mine ? JSON.parse(JSON.stringify(mine.items || [])) : [] };
  a.coiDraft = d;
  const mgr = ['admin', 'exec', 'sup'].includes(u.role);
  const grp = [['مجلس الإدارة', x => x.role === 'board'], ['الإدارة التنفيذية والمشرف والمراجع الداخلي', x => ['exec', 'sup', 'auditor'].includes(x.role)], ...a.DEPTS.map(dp => [dp.name, x => ['head', 'member'].includes(x.role) && x.dept === dp.id])];
  return (
    <>
      <div className="ph"><div><h1>إقرارات تعارض المصالح<span className="scr">GV-04</span></h1><p>إقرار سنوي يوقّعه أعضاء المجلس والموظفون، يُفصح فيه كل منهم عن أي مصلحة قد تتعارض مع عمله في الجمعية</p></div>
        <div className="qr-tools no-print"><div className="field"><label htmlFor="coiYr">السنة</label><select id="coiYr" key={'y' + y} defaultValue={y}>{years.map(x => <option key={x} value={x}>{x}</option>)}</select></div>
          {mgr && <button className={'btn ' + (c ? '' : 'pri')} data-act="coi-camp">{c ? 'إعدادات الإقرار' : 'فتح إقرارات ' + y}</button>}</div></div>
      {!c && <div className="card empty"><p style={{ margin: 0 }}><b>لم تُفتح إقرارات {y} بعد.</b> {mgr ? 'افتحها ليصل كل عضو وموظف تذكير بالتوقيع.' : 'تفتحها الإدارة التنفيذية.'}</p></div>}
      {inScope && (
        <div className="card"><h2>إقراري لسنة {y} <H html={mine ? a.g15Pill('موقّع ' + a.fmtD(mine.at), 'var(--ok)') : a.g15Pill('لم يوقّع', 'var(--warn)')} /></h2>
          {c.policy && <p className="muted" style={{ margin: '0 0 8px' }}>{c.policy}</p>}
          <div className="seg" role="radiogroup" aria-label="هل لديك تعارض مصالح؟"><button className={'btn ' + (!d.has ? 'pri' : '')} data-act="coi-has" data-v="0" aria-pressed={!d.has}>لا يوجد لديّ تعارض مصالح</button><button className={'btn ' + (d.has ? 'pri' : '')} data-act="coi-has" data-v="1" aria-pressed={!!d.has}>لديّ مصلحة أفصح عنها</button></div>
          {d.has && <>
            <div className="tbl-wrap" style={{ marginTop: 10 }}><table><thead><tr><th>الجهة أو الشخص</th><th>صلة القرابة أو العلاقة</th><th>طبيعة المصلحة</th><th /></tr></thead><tbody>
              {d.items.map((x, i) => <tr key={i + '-' + d.items.length}><td><input data-coi={i} data-f="party" defaultValue={x.party || ''} aria-label="الجهة" /></td><td><input data-coi={i} data-f="rel" defaultValue={x.rel || ''} aria-label="العلاقة" /></td><td><input data-coi={i} data-f="nature" defaultValue={x.nature || ''} aria-label="طبيعة المصلحة" /></td><td><button className="btn" data-act="coi-rm" data-i={i}>حذف</button></td></tr>)}
            </tbody></table></div><button className="btn" data-act="coi-add" style={{ marginTop: 6 }}>+ إضافة مصلحة</button></>}
          <label className="qr-chk" style={{ marginTop: 10 }}><input type="checkbox" id="coiAck" key={'ack' + !!mine} defaultChecked={!!mine} /> اطلعت على سياسة تعارض المصالح المعتمدة، وأتعهد بالإفصاح عن أي تعارض يطرأ خلال السنة.</label>
          <div style={{ marginTop: 10 }}><button className="btn pri" data-act="coi-sign">{mine ? 'تحديث الإقرار' : 'توقيع الإقرار'}</button>{c.due && <> <span className="muted" style={{ fontSize: 12.5 }}>آخر موعد {a.fmtD(c.due)}</span></>}</div></div>
      )}
      {track && c && <>
        <div className="stats">
          <Stat raw={N(a.pct(st.rate, 0))} l={<>نسبة الاكتمال ({N(st.s)} من {N(st.n)})</>} color={st.rate >= 1 ? 'var(--ok)' : 'var(--warn)'} />
          <Stat v={st.missing.length} l="لم يوقّعوا بعد" /><Stat v={st.has} l="إفصاحًا عن مصلحة" color={st.has ? 'var(--orange)' : 'var(--ok)'} />
        </div>
        <div className="grid g2">
          <div className="card"><h2>الاكتمال حسب الفئة</h2>{grp.map(([l, fn]) => { const sc = a.coiScope(y).filter(fn); if (!sc.length) return null; const s = sc.filter(x => a.coiDecl(y, x.id)).length;
            return <div className="gv-std" key={l}><span>{l} <small className="muted">{N(s + ' / ' + sc.length)}</small></span><AchBar x={s / sc.length} /></div>; })}</div>
          <div className="card"><h2>الإفصاحات <small>{N(st.has)}</small></h2><div className="list">
            {a.coiScope(y).filter(x => (a.coiDecl(y, x.id) || {}).has).map(x => { const dc = a.coiDecl(y, x.id); return <div className="it" key={x.id}><span><b>{x.name}</b><span className="sub">{(dc.items || []).map(i => i.party + (i.nature ? ' (' + i.nature + ')' : '')).join(' · ')}</span></span><span className="muted">{a.fmtD(dc.at)}</span></div>; })}
            {!st.has && <p className="muted">لا إفصاحات.</p>}</div></div>
        </div>
        {st.missing.length > 0 && <div className="card"><h2>لم يوقّعوا بعد <small>{N(st.missing.length)}</small></h2><p className="muted" style={{ margin: '0 0 8px' }}>{st.missing.map(x => x.name).join('، ')}</p>{u.role !== 'auditor' && <button className="btn" data-act="coi-remind">تذكيرهم الآن</button>}</div>}
      </>}
    </>
  );
}

/* ---------------- المراجعة الداخلية IA-01 ---------------- */
export function Ia() {
  const a = api(); const u = a.curU(), S = a.S, T0 = a.TODAY_S, y = a.iaY || +T0.slice(0, 4), ed = a.iaEdit(u), board = u.role === 'board';
  if (!a.iaSee(u) && !board) return <div className="card empty">لا تملك صلاحية هذه الصفحة.</div>;
  const reps = a.iaQs(y).map(q => ({ q, r: a.iaRep(q) })), sentReps = (S.ia || []).filter(x => x && x.kind === 'rep' && x.status === 'sent').sort((x, z) => z.q.localeCompare(x.q));
  const P = (t, c) => <H html={a.g15Pill(t, c)} />;
  if (board) {
    const sel = a.iaSel && sentReps.find(x => x.q === a.iaSel) || sentReps[0];
    return (
      <>
        <div className="ph no-print"><div><h1>تقارير المراجعة الداخلية والالتزام<span className="scr">IA-02</span></h1><p>تقارير دورية يرفعها المراجع الداخلي ومسؤول الالتزام إلى المجلس عن تنفيذ الخطة والالتزام</p></div>{sel && <button className="btn" data-act="print">طباعة / حفظ PDF</button>}</div>
        {sentReps.length ? <>
          <div className="seg ia-tools" role="group" aria-label="التقرير">{sentReps.map(x => <button key={x.q} className={sel && x.q === sel.q ? 'on' : ''} data-act="ia-pick" data-q={x.q}>{a.awLabel(x.q)}</button>)}</div>
          <div style={{ height: 12 }} /><H html={a.iaDoc(sel.q, sel, false)} /></>
          : <div className="card empty"><p className="muted" style={{ margin: 0 }}>لم يُرسل المراجع الداخلي أي تقرير بعد. تصلك التقارير هنا وبإشعار فور إرسالها.</p></div>}
      </>
    );
  }
  const T = a.iaTasks(y), done = T.filter(x => x.status === 'done').length, late = T.filter(x => x.status !== 'done' && x.due < T0).length, tab = a.iaTab;
  let body;
  if (tab === 'tasks') {
    if (!T.length) body = <div className="card empty"><p style={{ margin: '0 0 10px' }}>لا توجد خطة مراجعة لسنة {y} بعد.</p><p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>تُبنى الخطة من الخطة الاستراتيجية: مراجعة تنفيذ أنشطة كل إدارة في كل ربع، وفحوص الالتزام، ومتابعة الملاحظات، والتقرير الدوري لمجلس الإدارة بعد نهاية كل ربع.</p>{ed && <button className="btn pri" data-act="ia-gen">توليد خطة المراجعة لسنة {y}</button>}</div>;
    else body = (
      <div className="card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><h2 style={{ margin: 0 }}>خطة المراجعة والالتزام {N(y)}</h2>{ed && <button className="btn pri ia-tools" data-act="ia-new">+ مهمة</button>}</div>
        {a.iaQs(y).map(q => { const L = T.filter(x => x.q === q).sort((x, z) => (x.due || '').localeCompare(z.due || '')); if (!L.length) return null; const cur = q === a.qOf(T0);
          const open = cur || L.some(x => x.status !== 'done' && x.due < T0);
          return (
            <details className="ia-q" open={open} key={q}><summary><h3>{a.awLabel(q)}{cur ? P('الربع الحالي', 'var(--brand)') : null}<small className="muted">{N(L.filter(x => x.status === 'done').length + ' / ' + L.length)} منجزة</small></h3></summary>
              <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>النوع</th><th>الاستحقاق</th><th>الحالة</th><th>النتيجة</th></tr></thead><tbody>
                {L.map(x => { const lt = x.status !== 'done' && x.due < T0; return (
                  <tr key={x.id} {...(ed ? { className: 'click', 'data-act': 'ia-open', 'data-id': x.id } : { className: '' })}><td><b>{x.t}</b>{x.dept && <span className="sub">{a.deptName(x.dept)}</span>}</td><td><span className={'ia-type ' + x.type}>{a.IA_TYPE[x.type] || ''}</span></td>
                    <td>{N(a.fmtD(x.due))}{lt && <> <span className="pill s-overdue">متأخرة</span></>}</td>
                    <td>{ed ? <Opts className="ia-st" data-id={x.id} aria-label="حالة المهمة" key={x.id + x.status} html={a.g15Opts(a.IA_ST, x.status)} /> : P(a.IA_ST[x.status], a.IA_ST_C[x.status])}</td>
                    <td>{x.res || <span className="muted">—</span>}</td></tr>); })}
              </tbody></table></div></details>); })}
      </div>
    );
  } else {
    const sel = a.iaSel || reps.find(x => x.r && x.r.status !== 'sent')?.q || reps.filter(x => a.qEnd(x.q) < T0).map(x => x.q).pop() || a.qOf(T0), rec = a.iaRep(sel), canEd = ed && !(rec && rec.status === 'sent');
    const stamp = rec && rec.status === 'sent' ? a.prStamp(new Date(rec.sentAt)) : null;
    body = (
      <>
        <div className="ia-reps ia-tools">{reps.map(({ q, r }) => (
          <button key={q} className={'ia-rep ' + (q === sel ? 'on' : '')} data-act="ia-pick" data-q={q}><b>{a.awLabel(q)}</b>{r && r.status === 'sent' ? P('أُرسل للمجلس', 'var(--ok)') : r ? P('مسودة', 'var(--warn)') : P(a.qEnd(q) < T0 ? 'لم يُكتب بعد' : 'لم ينتهِ الربع', 'var(--idle)')}
            <small>{r && r.status === 'sent' ? 'في ' + a.prStamp(new Date(r.sentAt)).short : 'يستحق ' + a.fmtD(a.addD(a.qEnd(q), 15))}</small></button>))}</div>
        <div className="qr-acts ia-tools" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}><button className="btn" data-act="print">طباعة / حفظ PDF</button>{canEd && <button className="btn pri" data-act="ia-send">إرسال لمجلس الإدارة</button>}
          {stamp && <span className="muted" style={{ alignSelf: 'center', fontSize: 13 }}>أُرسل {stamp.date} الساعة {stamp.time}، ولا يُعدّل بعد الإرسال.</span>}</div>
        <H html={a.iaDoc(sel, rec, canEd)} />
      </>
    );
  }
  const yr = +T0.slice(0, 4);
  return (
    <>
      <div className="ph"><div><h1>المراجعة الداخلية والالتزام<span className="scr">IA-01</span></h1><p>{ed ? 'خطة مهامك السنوية المبنية على الخطة الاستراتيجية، وتقاريرك الدورية لمجلس الإدارة عن تنفيذ الخطة والالتزام' : 'خطة المراجع الداخلي ومسؤول الالتزام وتقاريره الدورية لمجلس الإدارة'}</p></div>
        <div className="field ia-tools"><label htmlFor="iaYr">السنة</label><select id="iaYr" key={'y' + y} defaultValue={y}>{[yr + 1, yr, yr - 1].map(x => <option key={x} value={x}>{x}</option>)}</select></div></div>
      <div className="stats ia-tools">
        <Stat v={T.length} l="مهمة في الخطة" /><Stat v={done} l="منجزة" />
        <Stat raw={late ? <b style={{ color: 'var(--bad)' }}>{N(late)}</b> : N(0)} l="متأخرة" />
        <Stat raw={N(reps.filter(x => x.r && x.r.status === 'sent').length + ' / 4')} l="تقارير أُرسلت للمجلس" />
      </div>
      <div className="seg ia-tools" role="tablist">{[['tasks', 'مهام خطة المراجعة'], ['reports', 'التقارير الدورية للمجلس']].map(([k, l]) => <button key={k} role="tab" className={tab === k ? 'on' : ''} data-act="ia-tab" data-t={k}>{l}</button>)}</div>
      <div style={{ height: 12 }} />{body}
    </>
  );
}

/* ---------------- ملاحظات المراجعة R-03 ---------------- */
export function RevNotes() {
  const a = api(); const S = a.S; const all = [];
  S.tasks.forEach(t => (t.notes || []).forEach(n => all.push({ t, n }))); all.sort((x, y) => y.n.at.localeCompare(x.n.at));
  return (
    <>
      <div className="ph"><div><h1>ملاحظات المراجعة<span className="scr">R-03</span></h1><p>ملاحظات المراجع على المهام والشواهد. تصل لمسؤول الإدارة والمكلّف والإدارة التنفيذية فور تسجيلها</p></div></div>
      <div className="stats"><Stat v={all.length} l="ملاحظة" /><Stat v={new Set(all.map(x => x.t.dept)).size} l="إدارات" /></div>
      <div className="card"><h2>كل الملاحظات</h2><div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>الإدارة</th><th>الملاحظة</th><th>المراجع</th><th>التاريخ</th></tr></thead><tbody>
        {all.map(({ t, n }, i) => <tr key={i} className="click" data-act="task-open" data-id={t.id}><td><b>{t.title}</b></td><td>{a.deptName(t.dept)}</td><td>{n.text}</td><td>{a.uName(n.by)}</td><td>{a.fmtD(n.at)}</td></tr>)}
        {!all.length && <tr><td colSpan="5" className="muted">لا ملاحظات بعد.{a.can('aud.note') ? ' افتح أي مهمة من صفحة «المهام» لتسجيل ملاحظة.' : ''}</td></tr>}
      </tbody></table></div></div>
    </>
  );
}

/* ---------------- سجل التدقيق A-06 ---------------- */
export function Audit() {
  const a = api(); const rows = [...a.S.audit].sort((x, y) => y.at.localeCompare(x.at));
  return (
    <>
      <div className="ph"><div><h1>سجل التدقيق<span className="scr">A-06</span></h1><p>سجل لا يُعدَّل لكل إنشاء وتعديل وقرار</p></div></div>
      <div className="card"><div className="tbl-wrap"><table><thead><tr><th>الوقت</th><th>المنفّذ</th><th>الإجراء</th><th>الكيان</th><th>التفاصيل</th></tr></thead><tbody>
        {rows.map((l, i) => <tr key={i}><td>{a.fmtG(new Date(l.at), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>{l.actor}</td><td><b>{l.action}</b></td><td>{l.entity}</td><td className="muted">{l.detail || ''}</td></tr>)}
      </tbody></table></div></div>
    </>
  );
}
