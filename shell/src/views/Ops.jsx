// صفحات التشغيل والفريق بـReact: المنح، ومنحتي، والمصروفات، والتكريم، والنشاط على المنصة، ومركز التدريب، وفريق الإدارة،
// وتقييم التنفيذ ورضا المانحين، والدعم الفني.
// الإجراءات والحفظ والصلاحيات تبقى في المنصة (data-act ومستمعات التغيير)، والحقول غير متحكَّم بها حتى تقرأها المنصة كما هي.
// أجزاء المصروفات الداخلية (التبويبات وتفاصيل البند) وبطاقات المنح والإجازات والتحضير ما زالت تُبنى بالمنصة داخل الإطار.
import { api, N } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Div = ({ html }) => <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
function Stat({ v, l, color, raw }) {
  return <div className="stat"><span className="v" style={color ? { color } : undefined}>{raw || N(v)}</span><span className="l">{l}</span></div>;
}
const Ph = ({ t, scr, p, children }) => <div className="ph"><div><h1>{t}<span className="scr">{scr}</span></h1><p>{p}</p></div>{children}</div>;

/* ---------------- المنح GR-01 ومنحتي GR-02 ---------------- */
export function Grants() {
  const a = api(), u = a.curU(), L = a.grList(u), ed = a.grCan(u) && u.role !== 'auditor', act = L.filter(g => g.status === 'active');
  const tot = act.reduce((s, g) => s + (+g.amount || 0), 0), rv = act.reduce((s, g) => s + a.grRecv(g), 0);
  const late = L.flatMap(g => a.grLateR(g).map(r => ({ g, r }))), soon = L.flatMap(g => a.grSoonR(g, 30).map(r => ({ g, r }))).sort((x, y) => x.r.due.localeCompare(y.r.due));
  return (
    <>
      <Ph t="إدارة المنح" scr="GR-01" p="اتفاقية كل منحة ومؤشراتها ومواعيد تقاريرها ودفعاتها في مكان واحد، ولكل مانح لوحة يرى فيها منحته فقط">{ed && <button className="btn pri" data-act="gr-new">+ منحة جديدة</button>}</Ph>
      <div className="stats"><Stat v={act.length} l="منحة سارية" /><Stat v={a.sar(tot)} l="قيمة المنح السارية" /><Stat v={a.pct(tot ? rv / tot : null, 0)} l="المستلم منها" /><Stat v={late.length} l="تقارير متأخرة للمانحين" color={late.length ? 'var(--over)' : 'var(--ok)'} /></div>
      {(soon.length > 0 || late.length > 0) && <div className="card"><h2>تقارير المانحين القادمة <small>خلال 30 يومًا</small></h2><div className="list">{[...late, ...soon].map(({ g, r }, i) => (
        <div className="it" key={i}><span><b>{r.t}</b><span className="sub">{g.name} · {a.grDonorName(g)}</span></span><span>{r.due < a.TODAY_S && <b style={{ color: 'var(--over)' }}>متأخر · </b>}{a.fmtD(r.due)}</span></div>))}</div></div>}
      <div className="gr-grid">{L.map(g => <Div key={g.id} html={a.grCard(g)} />)}{!L.length && <div className="card empty"><p className="muted" style={{ margin: 0 }}>لا منح مسجلة بعد.</p></div>}</div>
    </>
  );
}
export function MyGrant() {
  const a = api(), S = a.S, L = a.grList(a.curU());
  return (
    <>
      <Ph t="منحتي" scr="GR-02" p="ما تحقق من مؤشرات منحتكم، ومواعيد التقارير، والدفعات" />
      {L.map(g => { const k = (g.kpis || []).map(id => (S.kpis || []).find(x => x.id === id)).filter(Boolean); return (
        <div className="card" key={g.id}><h2>{g.name} <small>{a.sar(g.amount)} · {g.start ? a.fmtD(g.start) : ''} – {g.end ? a.fmtD(g.end) : ''}</small></h2>
          <div className="grid g3"><div className="gv-k"><span>المدة المنقضية</span><H html={a.achBar(a.grTime(g), 'var(--idle)')} /></div><div className="gv-k"><span>تحقق مؤشرات المنحة</span><H html={a.achBar(a.grKpiAch(g))} /></div><div className="gv-k"><span>الدفعات المستلمة</span><H html={a.achBar(g.amount ? a.grRecv(g) / g.amount : null, 'var(--cyan)')} /></div></div>
          {k.length > 0 && <><h3 style={{ margin: '14px 0 6px' }}>المؤشرات</h3><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>المستهدف</th><th>المتحقق</th><th>الإنجاز</th></tr></thead><tbody>
            {k.map(x => { const c = a.kpiCalc(x); return <tr key={x.id}><td>{x.t}</td><td>{a.kfmtN(x.target, x)}</td><td>{a.kfmtN(c.actual, x)}</td><td style={{ minWidth: 140 }}><H html={a.achBar(c.ach)} /></td></tr>; })}</tbody></table></div></>}
          <h3 style={{ margin: '14px 0 6px' }}>التقارير</h3><div className="list">{(g.reports || []).map((r, i) => (
            <div className="it" key={i}><span><b>{r.t}</b><span className="sub">{a.fmtD(r.due)}</span></span><H html={a.g15Pill(a.GRR_ST[r.status], r.status === 'accepted' ? 'var(--ok)' : r.status === 'submitted' ? 'var(--brand)' : r.due < a.TODAY_S ? 'var(--over)' : 'var(--idle)')} /></div>))}
            {!(g.reports || []).length && <p className="muted">—</p>}</div></div>); })}
      {!L.length && <div className="card empty"><p className="muted" style={{ margin: 0 }}>لا منح مرتبطة بحسابكم بعد. تتواصل معكم الجمعية لربطها.</p></div>}
      <p className="note">التقارير الربعية المعتمدة والمنشورة لكم في <a href="#qrep">التقارير الربعية</a>.</p>
    </>
  );
}

/* ---------------- متابعة المصروفات F-01 ---------------- */
export function Expenses() {
  const a = api(), me = a.curU(), FS = a.FS;
  if (!a.finScope(me)) return <div className="card"><p className="muted">لا تملك صلاحية عرض هذه الصفحة.</p></div>;
  const b = FS.sel && a.bgById(FS.sel); if (FS.sel && (!b || !a.canSeeBg(b))) FS.sel = null;
  if (FS.sel) return <Div html={a.fxDetail(b)} />;
  const ys = a.fxYears(), y = a.fxYear(), sc = a.finScope(me), ud = a.uDepts(me), FX = a.FX(), BG = a.BG();
  const pendN = FX.filter(x => a.canApproveFx(x) && a.canSeeBg(a.bgById(x.bg))).length, payN = FX.filter(x => a.canPayFx(x)).length, multi = sc === 'all' || ud.length > 1;
  const tabs = [['over', 'نظرة عامة']].concat(multi ? [['depts', 'الإدارات']] : []).concat([['bgs', sc === 'all' ? 'بنود الموازنة' : 'بنود الإدارة'], ['req', 'طلبات الصرف' + (pendN + payN ? ` (${pendN + payN})` : '')], ['feed', 'تغذية الحساب'], ['tx', 'الحركات'], ['month', 'التقرير الشهري']]);
  const scopeTxt = sc === 'all' ? 'الجمعية كلها' : sc === 'dept' ? 'ميزانيات ' + ud.map(a.deptName).join('، ') : 'الميزانيات المسندة إليك';
  const ttl = sc === 'dept' ? 'الأداء المالي · ' + ud.map(a.deptName).join('، ') : sc === 'own' ? 'متابعة المصروفات · بنودي' : 'متابعة المصروفات';
  const bud = a.canBudget(), body = ({ over: a.fxOverview, depts: a.fxDepts, bgs: a.fxBudgets, req: a.fxRequests, feed: a.fxFeed, tx: a.fxLedger, month: a.fxMonthly }[FS.tab] || a.fxOverview)();
  return (
    <>
      <Ph t={ttl} scr="F-01" p={(sc === 'dept' ? 'موازنة الإدارة المعتمدة وما صُرف منها وطلبات الصرف' : 'الموازنة المعتمدة للبرامج والأنشطة والمصاريف التشغيلية: المرصود والإيراد والمصروف الفعلي') + ' · ' + scopeTxt + ' · المبالغ بالريال السعودي'}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{bud && <button className="btn pri" data-act="fx-annual">رفع الموازنة السنوية</button>}
          {BG.some(x => a.canSeeBg(x) && a.canRequest(x)) && <button className={'btn' + (bud ? '' : ' pri')} data-act="fx-feed">رفع تغذية الحساب</button>}
          {bud && <button className="btn" data-act="fx-newbg">+ بند</button>}{(FX.length || BG.length) ? <button className="btn" data-act="fx-xlsx">تصدير Excel</button> : null}</div></Ph>
      <div className="fx-tools" key={'fx' + y + '|' + FS.dept + '|' + FS.type}>
        <div className="seg" role="tablist" aria-label="أقسام متابعة المصروفات">{tabs.map(([k, t]) => <button key={k} className={FS.tab === k ? 'on' : ''} data-act="fx-tab" data-v={k} role="tab" aria-selected={FS.tab === k}>{t}</button>)}</div>
        <span style={{ flex: 1 }} />
        <label className="fx-flt">السنة المالية <select id="fxYear" defaultValue={y}><option value="all">كل السنوات</option>{ys.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
        {multi && <label className="fx-flt">الإدارة <select id="fxDept" defaultValue={FS.dept || ''}><option value="">الكل</option>{a.DEPTS.filter(d => sc === 'all' || ud.includes(d.id)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
        <label className="fx-flt">النوع <select id="fxType" defaultValue={FS.type || ''}><option value="">الكل</option>{Object.entries(a.BTYPE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      </div>
      <Div html={body} />
    </>
  );
}

/* ---------------- التكريم AW-01 ---------------- */
export function Awards() {
  const a = api(), S = a.S, u = a.curU(), P = a.awPeriods(), sel = a.awSel;
  if (!sel.p || a.awType(sel.p) !== sel.t) sel.p = P[sel.t][sel.t === 'm' && P.m.length > 1 ? 1 : 0];
  const p = sel.p, ext = ['board', 'donor'].includes(u.role), all = a.awCanSeeAll(u), head = u.role === 'head', ae = a.awFind('emp', p), ad = a.awFind('dept', p), L = a.AW_LBL, appr = a.awCanApprove(u);
  const kindL = k => k === 'emp' ? 'الموظف المثالي' : 'الإدارة المثالية';
  const Win = ({ x, kind }) => x ? <div className="aw-win"><div className="aw-medal">🏆</div><div><span className="aw-k">{kindL(kind)} · {a.awLabel(p)}</span><b>{kind === 'emp' ? a.uName(x.uid) : a.deptName(x.dept)}</b>
    <span className="aw-s">{kind === 'emp' && x.dept ? a.deptName(x.dept) + ' · ' : ''}{x.score != null ? 'النتيجة ' + Math.round(x.score * 100) + '%' : ''}{x.note ? ' · ' + x.note : ''}</span></div></div>
    : <div className="aw-win empty"><div className="aw-medal">🏅</div><div><span className="aw-k">{kindL(kind)} · {a.awLabel(p)}</span><b className="muted">لم يُعلن بعد</b></div></div>;
  const wall = (S.awards || []).slice().sort((x, y) => y.at.localeCompare(x.at)).slice(0, 8), nm = a.nmCard();
  const total = r => <><b>{r.total == null ? '—' : N(Math.round(r.total * 100) + '%')}</b></>;
  const hl = on => on ? { background: 'color-mix(in srgb,var(--orange) 12%,transparent)' } : undefined;
  let body = null;
  if (ext) body = null;
  else if (all || head) {
    const ws = a.awW('emp'), wd = a.awW('dept'), emps = a.awRankEmp(p).filter(r => all || a.uDepts(u).includes(r.u.dept)), depts = a.awRankDept(p);
    const rankD = depts.findIndex(x => a.uDepts(u).includes(x.d)) + 1, ec = Object.keys(ws), dc = Object.keys(wd);
    body = <>
      <div className="card"><h2>المرشحون للموظف المثالي <small>{a.awLabel(p)} · {all ? 'كل الإدارات' : 'إداراتي'} · الحد الأدنى {N(a.AW_MIN[a.awType(p)])} مهام مستحقة</small>{appr && <span style={{ marginInlineStart: 'auto', display: 'flex', gap: 6 }}>{u.role === 'admin' && <button className="btn" data-act="aw-weights">الأوزان</button>}</span>}</h2>
        <div className="tbl-wrap"><table><thead><tr><th>#</th><th>الموظف</th>{ec.map(k => <th key={k}>{L[k]}<span className="sub">{N(ws[k])}%</span></th>)}<th>النتيجة</th><th></th></tr></thead><tbody>
          {emps.slice(0, all ? 15 : 30).map((r, i) => (
            <tr key={r.u.id} style={hl(ae && ae.uid === r.u.id)}><td>{r.ok ? N(i + 1) : '—'}</td><td><b>{r.u.name}</b><span className="sub">{a.deptName(r.u.dept)} · {N(r.n)} مهمة</span></td>{ec.map(k => <td key={k}><H html={a.awPct(r.c[k])} /></td>)}
              <td>{total(r)}{!r.ok && <span className="sub">غير مؤهل</span>}</td>
              <td>{appr && r.ok && r.total != null ? (ae && ae.uid === r.u.id ? <span className="tag">المعلن</span> : <button className={'btn ' + (i === 0 ? 'pri' : '')} data-act="aw-pick" data-type="emp" data-id={r.u.id}>اعتماد وإعلان</button>) : null}</td></tr>))}
          {!emps.length && <tr><td colSpan={ec.length + 4} className="muted">لا بيانات للفترة.</td></tr>}</tbody></table></div></div>
      <div className="card"><h2>المرشحات للإدارة المثالية <small>{a.awLabel(p)}{head ? <> · ترتيب إدارتك: {rankD ? <>{N(rankD)} من {N(depts.length)}</> : '—'}</> : ''}</small></h2>
        <div className="tbl-wrap"><table><thead><tr><th>#</th><th>الإدارة</th>{dc.map(k => <th key={k}>{L[k]}<span className="sub">{N(wd[k])}%</span></th>)}<th>النتيجة</th><th></th></tr></thead><tbody>
          {depts.filter(r => all || a.uDepts(u).includes(r.d)).map(r => { const i = depts.indexOf(r); return (
            <tr key={r.d} style={hl(ad && ad.dept === r.d)}><td>{r.ok ? N(i + 1) : '—'}</td><td><b>{a.deptName(r.d)}</b><span className="sub">{N(r.n)} مهمة</span></td>{dc.map(k => <td key={k}><H html={a.awPct(r.c[k])} /></td>)}
              <td>{total(r)}{!r.ok && <span className="sub">غير مؤهلة</span>}</td>
              <td>{appr && r.ok && r.total != null ? (ad && ad.dept === r.d ? <span className="tag">المعلنة</span> : <button className={'btn ' + (i === 0 ? 'pri' : '')} data-act="aw-pick" data-type="dept" data-id={r.d}>اعتماد وإعلان</button>) : null}</td></tr>); })}</tbody></table></div></div>
    </>;
  } else {
    const r = a.awEmp(u, p), ws = a.awW('emp');
    body = <div className="card"><h2>نتيجتي <small>{a.awLabel(p)} · خاصة بك</small></h2><div className="aw-mine">{Object.keys(ws).map(k => <div key={k}><span>{L[k]} <small className="muted">({ws[k]}%)</small></span>{r.c[k] == null ? <b className="muted">—</b> : <H html={a.achBar(r.c[k])} />}</div>)}</div>
      <p style={{ margin: '10px 0 0' }}><b>النتيجة: {r.total == null ? '—' : N(Math.round(r.total * 100) + '%')}</b> {!r.ok && <span className="muted">· تحتاج {N(a.AW_MIN[a.awType(p)])} مهام مستحقة على الأقل في الفترة لتدخل المنافسة</span>}</p></div>;
  }
  return (
    <>
      <Ph t="التكريم" scr="AW-01" p="الموظف المثالي والإدارة المثالية للشهر والربع والسنة، بمعادلة شفافة من الأداء والالتزام التشغيلي، تعتمدها الإدارة التنفيذية">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>{[['m', 'الشهر'], ['q', 'الربع'], ['y', 'السنة']].map(([k, l]) => <button key={k} className={'btn ' + (sel.t === k ? 'pri' : '')} data-act="aw-t" data-t={k}>{l}</button>)}
          <div className="field"><label htmlFor="awP">الفترة</label><select id="awP" key={'p' + p} defaultValue={p}>{P[sel.t].map(x => <option key={x} value={x}>{a.awLabel(x)}</option>)}</select></div></div></Ph>
      {nm && <Div html={nm} />}
      <div className="grid g2"><Win x={ae} kind="emp" /><Win x={ad} kind="dept" /></div>{body}
      <div className="card"><h2>لوحة الشرف <small>آخر التكريمات المعلنة</small></h2><div className="aw-wall">{wall.map((x, i) => (
        <div className="aw-chip" key={i}><span>{x.type === 'emp' ? '👤' : '🏢'}</span><div><b>{x.type === 'emp' ? a.uName(x.uid) : a.deptName(x.dept)}</b><small>{kindL(x.type)} · {a.awLabel(x.period)}</small></div></div>))}
        {!wall.length && <span className="muted">لا تكريمات معلنة بعد.</span>}</div></div>
      {!ext && <p className="note">المعادلة: {Object.entries(a.awW('emp')).map(([k, v]) => L[k] + ' ' + v + '%').join('، ')} للموظف؛ و{Object.entries(a.awW('dept')).map(([k, v]) => L[k] + ' ' + v + '%').join('، ')} للإدارة. المكوّن الذي لا تتوفر بياناته لا يُحتسب وتُوزّع أوزانه على البقية. الإنجاز في الموعد من المهام المستحقة في الفترة، وجودة الشواهد من قبولها من أول مرة وإرفاقها، والانتظام من سجل الدخول للمنصة بعد استبعاد العطل والإجازات.</p>}
    </>
  );
}

/* ---------------- النشاط على المنصة ---------------- */
function CheckIns() {
  const a = api(), u = a.curU();
  if (!['admin', 'exec', 'auditor', 'head'].includes(u.role)) return null;
  const d = a.rDateC(a.attNow()), list = a.attScope().filter(x => x.id !== u.id || u.role === 'head');
  const rows = list.map(x => ({ x, c: a.ckRec(x.id, d), p: a.pfRec(x.id) })).sort((p, q) => (!!q.c - !!p.c) || ((p.c && p.c.in) || '').localeCompare((q.c && q.c.in) || ''));
  return (
    <div className="card"><h2>التحضير اليومي <small>{a.fmtD(d)} · {N(rows.filter(r => r.c).length)} من {N(rows.length)} سجّلوا حضورهم</small></h2><div className="tbl-wrap"><table><thead><tr><th>الموظف</th><th>الحضور</th><th>الانصراف</th><th>المدة</th><th>الحالة</th></tr></thead><tbody>
      {rows.map(r => { const s = r.p && a.PF_ST[r.p.status]; return (
        <tr key={r.x.id}><td><span className="pf-row"><H html={a.pfAv(r.x.id, 'sm')} /><span><b>{r.x.name}</b><span className="sub">{r.x.title || ''}</span></span></span></td>
          <td className="num">{r.c ? a.hhmm(r.c.in) : '—'}</td><td className="num">{r.c && r.c.out ? a.hhmm(r.c.out) : '—'}</td><td className="num">{r.c ? a.ckFmt(a.ckDur(r.c)) : '—'}</td>
          <td>{s ? <span style={{ color: s[1] }}>● {s[0]}</span> : a.onLeaveC(r.x.id, d) ? 'إجازة' : <span className="muted">—</span>}</td></tr>); })}
      {!rows.length && <tr><td colSpan="5" className="muted">لا أحد ضمن نطاقك.</td></tr>}</tbody></table></div></div>
  );
}
export function Attendance() {
  const a = api(), S = a.S, u = a.curU(), nowMs = a.attNow(), c = a.attCfg(), list = a.attScope(), mgr = ['admin', 'exec'].includes(u.role);
  const self = list.length === 1 && list[0].id === u.id && !['admin', 'exec', 'auditor', 'head'].includes(u.role);
  if (!a.attMonth) a.attMonth = a.rDateC(nowMs).slice(0, 7);
  const am = a.attMonth;
  const rows = list.map(x => { const td = a.attToday(x, nowMs), last = a.attLast(x.id), wh = last ? a.whSince(x.id, last, nowMs) : null, rt = a.attRate(x, am); return { x, td, last, wh, rt, alert: wh != null && wh >= c.hours && c.roles.includes(x.role) }; })
    .sort((p, q) => (q.alert - p.alert) || ((q.wh || 0) - (p.wh || 0)));
  const cnt = k => rows.filter(r => r.td.k === k).length;
  const months = [...new Set((S.attendance || []).map(x => x.d && x.d.slice(0, 7)).filter(Boolean))].sort().reverse(); if (!months.includes(am)) months.unshift(am);
  const code = self ? 'M-07' : u.role === 'head' ? 'D-12' : 'E-13';
  const lastTxt = r => a.fmtD(a.rDateC(r.last));
  if (self) { const r = rows[0]; return (
    <>
      <Ph t="نشاطي على المنصة" scr={code} p="يُسجَّل نشاطك تلقائيًا عند دخولك المنصة، وآخر ظهور لك أثناء العمل (مؤشر على الاستخدام لا بديل عن نظام الحضور الرسمي)" />
      <div className="stats"><Stat raw={r.td.t} l={'اليوم ' + (r.td.sub ? '· ' + r.td.sub : '')} color={r.td.col} /><Stat raw={r.rt.r == null ? '—' : N(a.pct(r.rt.r, 0))} l={<>نسبة أيام النشاط هذا الشهر ({N(r.rt.p)} من {N(r.rt.n)} يوم عمل)</>} /><Stat raw={r.last ? lastTxt(r) + ' ' + a.hhmm(new Date(r.last).toISOString()) : '—'} l="آخر ظهور" /></div>
      <Div html={a.attUserDetail(u, nowMs)} />
    </>); }
  return (
    <>
      <Ph t={u.role === 'head' ? 'نشاط الفريق على المنصة' : 'النشاط على المنصة'} scr={code} p={<>يُسجَّل النشاط تلقائيًا في الخادم عند الدخول للمنصة (مؤشر على الاستخدام، لا بديل عن نظام الحضور الرسمي)، ويصل تنبيه إذا مضت {N(c.hours)} ساعة عمل دون دخول (لا تُحتسب {c.weekend.map(w => a.ATT_DAYS[w]).join(' و')} والعطل والإجازات)</>}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{mgr && <button className="btn" data-act="att-leave">+ إجازة</button>}{u.role === 'admin' && <button className="btn" data-act="att-settings">إعدادات النشاط</button>}</div></Ph>
      <div className="stats"><Stat v={rows.length} l="مشمولون بالمتابعة" /><Stat v={cnt('in')} l="حاضرون اليوم" color="var(--ok)" /><Stat v={cnt('out')} l="لم يدخلوا بعد" color="var(--orange)" /><Stat v={cnt('leave')} l="في إجازة" color="var(--cyan)" /><Stat v={rows.filter(r => r.alert).length} l={<>بلا دخول {N(c.hours)} ساعة عمل فأكثر</>} color="var(--over)" /></div>
      <div className="card"><div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 8 }}><h2 style={{ margin: 0, flex: 1 }}>الموظفون</h2>
        <div className="field"><label htmlFor="attM">الشهر</label><select id="attM" key={'m' + am} defaultValue={am}>{months.map(m => <option key={m} value={m}>{a.fmtG(a.dOf(m + '-01'), { month: 'long', year: 'numeric' })}</option>)}</select></div></div>
        <div className="tbl-wrap"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>اليوم</th><th>آخر ظهور</th><th>منذ آخر دخول</th><th style={{ minWidth: 150 }}>أيام النشاط في الشهر</th><th></th></tr></thead><tbody>
          {rows.map(r => (
            <tr key={r.x.id} style={r.alert ? { background: 'color-mix(in srgb,var(--over) 7%,transparent)' } : undefined}><td><b>{r.x.name}</b><span className="sub">{r.x.title || a.ROLE7_NAME[r.x.role] || ''}</span></td><td>{r.x.dept ? a.deptName(r.x.dept) : '—'}</td>
              <td><span style={{ color: r.td.col, fontWeight: 700 }}>{r.td.t}</span>{r.td.sub && <span className="sub">{r.td.sub}</span>}</td>
              <td>{r.last ? <>{lastTxt(r)} · <span className="num">{a.hhmm(new Date(r.last).toISOString())}</span></> : <span className="muted">لم يدخل بعد</span>}</td>
              <td>{r.wh == null ? '—' : r.alert ? <b style={{ color: 'var(--over)' }}>{a.fmtWh(r.wh)} ⚠</b> : a.fmtWh(r.wh)}</td>
              <td>{r.rt.r == null ? <span className="muted">—</span> : <><H html={a.achBar(r.rt.r)} /><span className="sub">{N(r.rt.p)} من {N(r.rt.n)} يوم عمل</span></>}</td>
              <td><button className="btn" data-act="att-user" data-id={r.x.id}>السجل</button></td></tr>))}
          {!rows.length && <tr><td colSpan="7" className="muted">لا موظفين مشمولين.</td></tr>}</tbody></table></div></div>
      <Div html={a.attLeavesCard(list, mgr)} />
      <p className="note">النشاط يسجله الخادم من دخول الموظف الفعلي للمنصة، ولا يمكن تعديله من المتصفح. يُنبَّه {c.alertTo.map(r => ({ exec: 'الإدارة التنفيذية', admin: 'مدير النظام', head: 'مسؤول الإدارة', sup: 'المشرف' }[r] || r)).join(' و')} داخل المنصة وبالبريد{c.email ? '، ويصل الموظف بريد تذكير' : ''}، مرة واحدة لكل غياب.</p>
      <CheckIns />
    </>
  );
}

/* ---------------- مركز التدريب H-02 ---------------- */
export function Training() {
  const a = api(), u = a.curU(), r = a.plGet(), done = r.train || {}, keys = a.navItems().filter(x => x[0] && x[0] !== 'training').map(x => x[0]);
  const lessons = keys.map((k, i) => ({ k, i, t: a.pageTitle(k), g: a.GUIDE[k] || { p: 'صفحة من صفحات دورك.', s: ['افتح الصفحة واستعرض محتواها.'], tip: '' } }));
  const n = lessons.filter(l => done[l.k]).length, pc = lessons.length ? Math.round(n / lessons.length * 100) : 0, q = (a.trF || '').trim();
  const show = lessons.filter(l => !q || (l.t + l.g.p + l.g.s.join(' ')).includes(q)), first = lessons.find(x => !done[x.k]);
  return (
    <>
      <Ph t="مركز التدريب" scr="H-02" p={'دليل إجرائي خطوة بخطوة لكل صفحة في دورك: ' + (a.ROLE7_NAME[u.role] || '')}><button className="btn" data-act="tk-new" data-page="مركز التدريب">سؤال لم تجد إجابته؟</button></Ph>
      <div className="card"><div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}><div style={{ flex: 1, minWidth: 240 }}><h2 style={{ margin: '0 0 6px' }}>مسار تعلمك</h2><p className="muted" style={{ margin: 0 }}>{a.ROLE_INTRO[u.role] || ''}</p></div>
        <div style={{ minWidth: 220 }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>التقدم</span><b>{N(n)} / {N(lessons.length)} · {N(pc + '%')}</b></div><div className="md-prog" style={{ margin: '6px 0 0' }}><i style={{ width: pc + '%' }} /></div></div></div>
        <div className="field" style={{ marginTop: 12 }}><label htmlFor="trQ">ابحث في الدليل</label><input id="trQ" defaultValue={q} placeholder="مثال: رفع شاهد، تمديد، اعتماد" /></div></div>
      <div className="tr-list">{show.map(l => (
        <details key={l.k + (q ? '|q' : '')} className="card tr-l" open={(!q && !done[l.k] && first === l) || !!q}><summary><span className={'tr-n ' + (done[l.k] ? 'ok' : '')}>{done[l.k] ? '✓' : N(l.i + 1)}</span><b>{l.t}</b><span className="muted">{l.g.p}</span></summary>
          <ol>{l.g.s.map((s, i) => <li key={i}>{s}</li>)}</ol>{l.g.tip && <p className="note" style={{ margin: '8px 0' }}>💡 {l.g.tip}</p>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><a className="btn" href={'#' + l.k}>انتقل إلى الصفحة</a><button className={'btn ' + (done[l.k] ? '' : 'pri')} data-act="tr-done" data-k={l.k}>{done[l.k] ? 'إلغاء الإتمام' : 'أتممت هذا الدرس'}</button></div></details>))}
        {!show.length && <p className="muted">لا نتائج.</p>}</div>
    </>
  );
}

/* ---------------- فريق الإدارة D-10 ---------------- */
export function Team() {
  const a = api(), S = a.S, u = a.curU(), team = [u.id, ...a.subTree(u.id)].map(a.uById).filter(Boolean), cm = a.CUR_M;
  return (
    <>
      <Ph t="فريق الإدارة" scr="D-10" p={a.deptName(u.dept) + ' · الموظفون تحت إدارتك في الهيكل، ولك توجيه المهام إليهم مباشرة'}><button className="btn pri" data-act="task-add">+ إسناد مهمة</button></Ph>
      <div className="card"><div className="tbl-wrap"><table><thead><tr><th>الموظف</th><th>المسمى</th><th>المدير المباشر</th><th>مفتوحة</th><th>متأخرة</th><th>منجزة في {a.mShort(cm)}</th><th>يتعاون في</th></tr></thead><tbody>
        {team.map(m => { const ts = S.tasks.filter(t => t.asg === m.id && t.status !== 'proposed'); return (
          <tr key={m.id}><td><b>{m.name}</b>{m.id === u.id && <> <span className="tag">أنت</span></>}</td><td>{m.title}</td><td>{a.uName(m.manager)}</td>
            <td>{N(ts.filter(t => a.tState(t) === 'open').length)}</td><td>{N(ts.filter(t => a.tState(t) === 'overdue').length)}</td><td>{N(ts.filter(t => t.status === 'done' && a.mKey(t.doneAt) === cm).length)}</td><td>{N(S.tasks.filter(t => t.collab && t.collab.includes(m.id)).length)}</td></tr>); })}
      </tbody></table></div></div>
    </>
  );
}

/* ---------------- تقييم التنفيذ P-04 ورضا المانحين E-09 ---------------- */
export function Survey() {
  const a = api(), S = a.S, u = a.curU(), months = a.sharedFor('donors'); if (!months.includes(a.svMonth)) a.svMonth = months[months.length - 1];
  const sv = a.svMonth, Q = a.SURVEY_Q, mine = S.surveys.filter(s => s.by === u.id).sort((x, y) => y.month.localeCompare(x.month)), ex = S.surveys.find(s => s.by === u.id && s.month === sv);
  return (
    <>
      <Ph t="تقييم التنفيذ" scr="P-04" p={u.name + ' · قيّم تنفيذ الشهر من 1 (ضعيف جدًا) إلى 10 (ممتاز). يصل تقييمك للإدارة التنفيذية مباشرة'} />
      {months.length ? <div className="card"><h2>تقييم شهر <span className="seg">{months.map(m => <button key={m} className={m === sv ? 'on' : ''} data-act="sv-m" data-v={m}>{a.mLabel(m)}</button>)}</span></h2>
        {ex && <div className="note" style={{ marginBottom: 12 }}>قيّمت هذا الشهر في {a.fmtD(ex.at)}. يمكنك تعديل التقييم.</div>}
        <form id="svForm" className="grid" key={sv + '|' + (ex ? ex.at : '')}>{Q.map((q, i) => (
          <div className="sq" key={i}><div className="sq-t">{N(i + 1)}. {q}</div><div className="scale" role="radiogroup" aria-label={q}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => <label key={v}><input type="radio" name={'q' + i} value={v} defaultChecked={!!ex && ex.a[i] === v} required /><span>{N(v)}</span></label>)}</div></div>))}
          <div className="field"><label htmlFor="svC">ملاحظات واقتراحات (اختياري)</label><textarea id="svC" rows="3" defaultValue={ex ? ex.comment : ''} /></div>
          <div><button className="btn pri" type="submit">{ex ? 'تحديث التقييم' : 'إرسال التقييم'}</button></div></form></div>
        : <div className="card empty">لا تقارير منشورة لتقييمها بعد.</div>}
      {mine.length > 0 && <div className="card"><h2>تقييماتي السابقة</h2><div className="tbl-wrap"><table><thead><tr><th>الشهر</th><th>المتوسط</th>{Q.map((q, i) => <th key={i} title={q}>س{N(i + 1)}</th>)}</tr></thead><tbody>
        {mine.map(s => <tr key={s.month}><td>{a.mLabel(s.month)}</td><td><b>{N(a.avg(s.a).toFixed(1))}</b></td>{s.a.map((v, i) => <td key={i}>{N(v)}</td>)}</tr>)}</tbody></table></div></div>}
    </>
  );
}
export function Surveys() {
  const a = api(), all = a.S.surveys, Q = a.SURVEY_Q, months = [...new Set(all.map(s => s.month))].sort();
  const qa = Q.map((q, i) => a.avg(all.map(s => s.a[i]))), overall = a.avg(all.map(s => a.avg(s.a)));
  const col = v => v >= 8.5 ? 'var(--ok)' : v >= 7 ? 'var(--warn)' : 'var(--bad)', comments = all.filter(s => s.comment).slice().reverse();
  return (
    <>
      <Ph t="رضا المانحين" scr="E-09" p="تقييم الجهات المانحة للتنفيذ من 1 إلى 10، يُجمع شهريًا بعد نشر التقرير لهم" />
      <div className="stats"><Stat raw={all.length ? N(overall.toFixed(1)) : '—'} l="متوسط الرضا العام من 10" color={col(overall)} /><Stat v={all.length} l="تقييمًا" /><Stat v={new Set(all.map(s => s.by)).size} l="جهة مانحة قيّمت" />
        {months.slice(-2).map(m => { const x = all.filter(s => s.month === m); return <Stat key={m} v={a.avg(x.map(s => a.avg(s.a))).toFixed(1)} l={'متوسط ' + a.mShort(m)} />; })}</div>
      <div className="split"><div className="card"><h2>المتوسط لكل سؤال</h2>{Q.map((q, i) => <div className="hbar" key={i} style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) 46px' }}><span>{q}</span><div className="bar"><i style={{ width: qa[i] * 10 + '%', background: col(qa[i]) }} /></div><b className="num">{qa[i].toFixed(1)}</b></div>)}</div>
        <div className="card"><h2>الملاحظات</h2><div className="list">{comments.map((s, i) => <div className="it" key={i}><span>{s.comment}<span className="sub muted">{a.uName(s.by)} · {a.mLabel(s.month)}</span></span><b className="num">{a.avg(s.a).toFixed(1)}</b></div>)}
          {!comments.length && <span className="muted">لا ملاحظات.</span>}</div></div></div>
      <div className="card"><h2>التقييمات</h2><div className="tbl-wrap"><table><thead><tr><th>الجهة</th><th>الشهر</th><th>المتوسط</th>{Q.map((q, i) => <th key={i} title={q}>س{N(i + 1)}</th>)}</tr></thead><tbody>
        {all.slice().sort((x, y) => y.month.localeCompare(x.month)).map((s, j) => <tr key={j}><td>{a.uName(s.by)}</td><td>{a.mLabel(s.month)}</td><td><b style={{ color: col(a.avg(s.a)) }}>{N(a.avg(s.a).toFixed(1))}</b></td>{s.a.map((v, i) => <td key={i}>{N(v)}</td>)}</tr>)}</tbody></table></div></div>
    </>
  );
}

/* ---------------- الدعم الفني H-01 ---------------- */
export function Support() {
  const a = api(), u = a.curU(), sup = a.isSupport(u), tkF = a.tkF, l = a.tkList().slice().sort((x, y) => (y.up || y.at).localeCompare(x.up || x.at)), open = a.tkOpen;
  const f = l.filter(t => (tkF.st === 'all' || (tkF.st === 'open' ? open(t) : !open(t))) && (tkF.type === 'all' || t.type === tkF.type));
  const first = t => (t.thread || []).find(m => m.by !== t.by), resp = l.filter(first).map(t => (Date.parse(first(t).at) - Date.parse(t.at)) / 36e5);
  return (
    <>
      <Ph t="الدعم الفني" scr="H-01" p={sup ? 'طابور طلبات المستخدمين: المشكلات التقنية وطلبات التعديل واقتراحات التطوير' : 'أبلغ عن مشكلة، أو اطلب تعديلًا، أو اقترح تطويرًا للمنصة، وتابع الرد هنا'}>
        <div style={{ display: 'flex', gap: 6 }}>{sup && u.role === 'admin' && <button className="btn" data-act="tk-team">فريق الدعم</button>}<button className="btn pri" data-act="tk-new">+ طلب جديد</button></div></Ph>
      {sup && <div className="stats"><Stat v={l.filter(open).length} l="طلبات مفتوحة" /><Stat v={l.filter(t => t.status === 'new').length} l="جديدة بلا رد" color="var(--orange)" /><Stat v={l.filter(t => open(t) && ['high', 'urgent'].includes(t.prio)).length} l="أولوية عالية أو عاجلة" color="var(--over)" />
        <Stat v={l.filter(t => t.status === 'done').length} l="مكتملة" /><Stat raw={resp.length ? <>{N(Math.round(a.avg(resp)))} س</> : '—'} l="متوسط زمن الرد الأول" /></div>}
      <div className="card"><div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 10 }} key={'tk' + tkF.st + tkF.type}>
        <div className="field"><label htmlFor="tkFst">الحالة</label><select id="tkFst" defaultValue={tkF.st}><option value="open">المفتوحة</option><option value="closed">المغلقة</option><option value="all">الكل</option></select></div>
        <div className="field"><label htmlFor="tkFty">النوع</label><select id="tkFty" defaultValue={tkF.type}><option value="all">كل الأنواع</option>{Object.entries(a.TK_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>
        <div className="tbl-wrap"><table><thead><tr><th>الطلب</th><th>النوع</th>{sup && <th>مقدّم الطلب</th>}<th>الأولوية</th><th>آخر تحديث</th><th>الحالة</th></tr></thead><tbody>
          {f.map(t => (
            <tr key={t.id} className="click" data-act="tk-open" data-id={t.id}><td><b>{t.title}</b><span className="sub">{t.id}{t.page ? ' · صفحة: ' + t.page : ''} · {N((t.thread || []).length)} رسالة</span></td><td>{a.TK_TYPE[t.type] || t.type}</td>
              {sup && <td>{a.uName(t.by)}<span className="sub">{a.ROLE7_NAME[(a.uById(t.by) || {}).role] || ''}</span></td>}
              <td>{t.prio === 'urgent' || t.prio === 'high' ? <b style={{ color: 'var(--over)' }}>{a.TK_PRIO[t.prio]}</b> : a.TK_PRIO[t.prio] || 'عادية'}</td><td>{a.fmtD((t.up || t.at).slice(0, 10))}</td><td><span className={'pill ' + (a.TK_STC[t.status] || '')}>{a.TK_ST[t.status] || t.status}</span></td></tr>))}
          {!f.length && <tr><td colSpan={sup ? 6 : 5} className="muted">لا طلبات{tkF.st === 'open' ? ' مفتوحة' : ''}.</td></tr>}</tbody></table></div></div>
      <p className="note">يصل كل طلب جديد إلى {sup ? 'فريق الدعم' : 'فريق الدعم الفني (مدير النظام ومن يكلّفه)'} بإشعار وبريد، ويصلك إشعار عند كل رد أو تغيير في الحالة. لا يرى طلبك غيرك وفريق الدعم.</p>
    </>
  );
}
