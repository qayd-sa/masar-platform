// صفحات الإدارة والخطة والأداء بـReact: لوحتي الأسبوعية، ومبادراتي، والشبكة الزمنية، وشواهدي، وطلبات التعديل،
// ومتابعة الإدارات، واللوحة التنفيذية، والأبعاد الخمسة، والأنشطة الحرجة، وبناء الخطة، والمؤشرات، والخطة الاستراتيجية،
// واستعراض الخطة، ومراجعة منتصف المدة، واللقطات، وقياس الأثر.
// الإجراءات والحفظ والصلاحيات تبقى في المنصة (data-act ومستمعات التغيير)، والحقول غير متحكَّم بها حتى تقرأها المنصة كما هي.
import { api, N, Legacy } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
const Div = ({ html }) => <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
function Stat({ v, l, color, raw }) {
  return <div className="stat"><span className="v" style={color ? { color } : undefined}>{raw || N(v)}</span><span className="l">{l}</span></div>;
}
const Ph = ({ t, scr, p, children }) => <div className="ph"><div><h1>{t}<span className="scr">{scr}</span></h1><p>{p}</p></div>{children}</div>;

// جدول الأنشطة المشترك (actTable)
function ActTable({ rows, showDept }) {
  const a = api();
  return (
    <div className="tbl-wrap"><table><thead><tr><th>النشاط</th>{showDept && <th>الإدارة</th>}<th>البُعد</th><th>الأسابيع</th><th>المستهدف</th><th>المنجز / المخطط</th><th>الالتزام</th><th>الحالة</th></tr></thead><tbody>
      {rows.map(x => { const ad = a.actById(x.id), P = a.persById(x.p); return (
        <tr key={x.id} className="click" data-act="act" data-id={x.id}><td><b>{x.title}</b><span className="sub">{ad.output}</span></td>{showDept && <td>{a.deptName(x.dept)}</td>}
          <td><span className="chip" style={{ '--pc': P.color }}>{P.name}</span></td><td>{N(x.s + '–' + x.e)}</td><td>{N(ad.t.join(' · '))}</td>
          <td style={{ minWidth: 130 }}>{N(a.pct(x.A) + ' / ' + a.pct(x.P))}<H html={a.dualBar(x.A, x.P, a.STATUS_COLOR[x.st])} /></td><td>{N(a.pct(x.C, 0))}</td><td><H html={a.pill(x.st)} /></td></tr>); })}
    </tbody></table></div>
  );
}

/* ---------------- لوحتي الأسبوعية D-01 ---------------- */
export function Dept() {
  const a = api(), S = a.S, M = a.compute(), d = M.depts.find(x => x.id === S.dept);
  const myActs = S.acts.filter(x => x.dept === S.dept), evs = S.ev.filter(e => myActs.some(x => x.id === e.act) && !e.superseded);
  const pend = evs.filter(e => e.status === 'submitted').length, ret = evs.filter(e => e.status === 'returned').length;
  const tasks = a.deptTasks(S.dept), decisions = evs.filter(e => e.decidedAt).sort((x, y) => y.decidedAt.localeCompare(x.decidedAt)).slice(0, 4);
  const inits = a.INITS.filter(i => i.d === S.dept).map(i => ({ i, m: M.inits.find(x => x.id === i.id) }));
  return (
    <>
      <Ph t="لوحتي الأسبوعية" scr="D-01" p={a.deptName(S.dept) + ' · ما هو مستحق هذا الأسبوع وما تأخر وما أُرجع'}><button className="btn pri" data-act="upload-any">+ رفع شاهد</button></Ph>
      <div className="stats">
        <Stat v={a.pct(d.A)} l="المنجز الفعلي (بالشواهد المقبولة)" /><Stat v={a.pct(d.P)} l={'المخطط له حتى الأسبوع ' + a.CUR_WEEK} />
        <Stat v={a.pct(d.C, 0)} l="الالتزام الزمني" color={a.STATUS_COLOR[a.stOfC(d.C)]} /><Stat v={pend} l="بانتظار المراجعة" /><Stat v={ret} l="مُرجع للتعديل" color="var(--bad)" />
      </div>
      <div className="split">
        <div className="card"><h2>مهام هذا الأسبوع والمتأخرة <small>{N(tasks.length)} مهمة</small></h2>
          <div className="tbl-wrap"><table><thead><tr><th>النشاط والمخرج المطلوب</th><th>الربع</th><th>الكمية</th><th>الحالة</th><th></th></tr></thead><tbody>
            {tasks.map((t, i) => <tr key={i}><td><b>{t.a.title}</b><span className="sub">{t.a.output}</span></td><td>{'ر' + t.q}</td><td>{N(t.qty)}{t.a.unit ? ' ' + t.a.unit : ''}</td><td><H html={t.badge} /></td><td><H html={t.btn} /></td></tr>)}
            {!tasks.length && <tr><td colSpan="5" className="muted">لا مهام مستحقة هذا الأسبوع.</td></tr>}
          </tbody></table></div>
          <p className="note" style={{ margin: '12px 0 0' }}>قواعد الشاشة: لا يرى مسؤول الإدارة إلا أنشطة إدارته، وزر «رفع شاهد» يظهر فقط للأنشطة المستحقة أو المرتجعة، والنسب للقراءة فقط تُحسب من الشواهد المقبولة.</p>
        </div>
        <div className="grid">
          <div className="card"><h2>مبادرات الإدارة</h2>{inits.map(({ i, m }) => (
            <div key={i.id} style={{ marginBottom: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 13 }}>{i.t}</b>{N(a.pct(m.A))}</div><H html={a.dualBar(m.A, m.P)} />
              <span className="muted" style={{ fontSize: 11.5 }}>المخطط {N(a.pct(m.P))} · <H html={m.C == null ? a.pill('notyet') : a.pill(a.stOfC(m.C))} /></span></div>))}</div>
          <div className="card"><h2>آخر قرارات المراجعة</h2><div className="list">{decisions.map(e => { const x = a.actById(e.act); return (
            <div className="it" key={e.id}><span>{e.status === 'returned' ? 'أُرجع' : 'قُبل'} {x.title} · {'ر' + e.q}{e.status === 'returned' ? ' · ' + a.REASONS[e.reason] : ''}</span><H html={a.epill(e.status)} /></div>); })}
            {!decisions.length && <span className="muted">لا قرارات بعد.</span>}</div></div>
        </div>
      </div>
    </>
  );
}

/* ---------------- مبادراتي D-02 ---------------- */
export function Inits() {
  const a = api(), S = a.S, M = a.compute();
  return (
    <>
      <Ph t="مبادراتي" scr="D-02" p={a.deptName(S.dept) + ' · كل نشاط مربوط بمبادرة وبُعد، وكل مبادرة بهدف ومؤشر'} />
      {a.INITS.filter(i => i.d === S.dept).map(i => { const m = M.inits.find(x => x.id === i.id), g = a.GOALS.find(x => x.id === i.g); return (
        <div className="card" key={i.id}><h2><span>{i.t}</span><small>الهدف: {g.t}</small></h2>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 10, fontSize: 13 }}><span>المنجز {N(a.pct(m.A))}</span><span>المخطط له {N(a.pct(m.P))}</span><span>الالتزام {N(a.pct(m.C, 0))}</span><H html={m.C == null ? a.pill('notyet') : a.pill(a.stOfC(m.C))} /></div>
          <ActTable rows={M.acts.filter(x => x.init === i.id)} /></div>); })}
    </>
  );
}

/* ---------------- الشبكة الزمنية D-05 ---------------- */
export function Gantt() {
  const a = api(), S = a.S, M = a.compute(), rows = M.acts.filter(x => x.dept === S.dept), W = a.CUR_WEEK, weeks = Array.from({ length: 52 }, (_, i) => i + 1);
  return (
    <>
      <Ph t="الشبكة الزمنية" scr="D-05" p={a.deptName(S.dept) + ' · فترة تنفيذ كل نشاط من أسبوع البداية إلى أسبوع النهاية، ملونة بحالته المحسوبة'} />
      <div className="card"><div className="legend" style={{ marginBottom: 10 }}>{['complete', 'ontrack', 'slight', 'late', 'overdue', 'notyet'].map(k => <span key={k}><i style={{ background: a.STATUS_COLOR[k] }} />{a.STATUS[k]}</span>)}
        <span><i style={{ background: 'color-mix(in srgb,var(--cyan) 30%,transparent)' }} />الأسبوع الحالي ({W})</span><span><i style={{ border: '2px solid var(--fg)', borderRadius: '50%' }} />لقطة نهاية ربع بمستهدف</span></div>
        <div className="tbl-wrap"><div className="gantt">
          <div className="h n" style={{ background: 'var(--surface-2)' }}>النشاط</div>
          {weeks.map(w => <div className="h" key={'h' + w}>{w % 13 === 1 || w === W ? w : ''}</div>)}
          {rows.map(x => { const ad = a.actById(x.id); return [
            <div className="n" key={x.id + 'n'} title={x.title}>{x.title}</div>,
            ...weeks.map(w => { const inR = w >= x.s && w <= x.e, qe = w % 13 === 0, snap = qe && ad.t[w / 13 - 1] > 0 && inR;
              const br = w === x.s ? '0 6px 6px 0' : w === x.e ? '6px 0 0 6px' : undefined;
              return <div key={x.id + w} className={'c ' + (qe ? 'qe' : '') + ' ' + (w === W ? 'now' : '')}>{inR && <span className="run" style={{ background: a.STATUS_COLOR[x.st], borderRadius: w === x.s && w === x.e ? '6px 0 0 6px' : br }} />}{snap && <span className="snap" style={{ background: 'var(--surface)', border: '2px solid var(--fg)' }} />}</div>; })]; })}
        </div></div>
        <p className="note" style={{ margin: '12px 0 0' }}>الأسابيع من الأحد إلى الخميس بتوقيت الرياض، والأسبوع 1 يبدأ {a.fmtG(a.W1, { day: 'numeric', month: 'long', year: 'numeric' })}. الخطوط الرأسية الغامقة نهايات الأرباع (13، 26، 39، 52).</p></div>
    </>
  );
}

/* ---------------- شواهدي D-06 / M-03 ---------------- */
// زر «معاينة» لكل ملف مهمة يحل محل زر المعاينة القديم (كان يُضاف بعد العرض في المرحلة 22)
function noPreview(html) { const t = document.createElement('template'); t.innerHTML = html; t.content.querySelectorAll('[data-act="ev-preview"]').forEach(x => x.remove()); return t.innerHTML; }
function TfTable({ rows, showWho }) {
  const a = api();
  return (
    <div className="tbl-wrap"><table><thead><tr><th>الملف</th><th>المهمة</th>{showWho && <th>رفعه</th>}<th>تاريخ ووقت التسليم</th><th>النسخة</th><th>حالة المهمة</th><th></th></tr></thead><tbody>
      {rows.map(({ t, f }, i) => (
        <tr key={i}><td className="num">{f.name}</td><td className="click" data-act="task-open" data-id={t.id} style={{ cursor: 'pointer' }}><b>{t.title}</b><span className="sub">{a.deptName(t.dept)}{t.act ? ' · ' + t.act : ''}</span></td>
          {showWho && <td>{f.by || ''}</td>}<td><H html={a.fileChip(f, t)} /></td><td>{N(f.ver || 1)}{f.replaced ? <> <span className="tag">سابقة</span></> : ''}</td><td><H html={a.tpill(t)} /></td><td><button className="btn" data-act="s22-tf" data-task={t.id} data-i={t.files.indexOf(f)}>معاينة</button>{' '}<H html={noPreview(a.fileBtn(f.sp, { task: t, dept: t.dept }))} /></td></tr>))}
      {!rows.length && <tr><td colSpan={showWho ? 7 : 6} className="muted">لا شواهد بعد.</td></tr>}
    </tbody></table></div>
  );
}
export function MyEv() {
  const a = api(), S = a.S, u = a.curU();
  if (u.role === 'member') {
    const mine = S.tasks.filter(t => [t.asg, ...(t.collab || []), ...(t.sup || [])].includes(u.id));
    const rows = a.taskFileRows(mine), acts = [...new Set(mine.map(t => t.act).filter(Boolean))];
    const evs = S.ev.filter(e => acts.includes(e.act) && !e.superseded).sort((x, y) => y.at.localeCompare(x.at));
    return (
      <>
        <Ph t="شواهدي" scr="M-03" p="كل الشواهد المرفوعة في مهامك. يمكنك رفع نسخة معدّلة من داخل المهمة حتى تسجيلها منجزة، وتبقى النسخ السابقة محفوظة" />
        <div className="stats"><Stat v={rows.filter(x => !x.f.replaced).length} l="شاهد حالي" /><Stat v={rows.filter(x => x.f.replaced).length} l="نسخة سابقة" /><Stat v={new Set(rows.map(x => x.t.id)).size} l="مهمة فيها شواهد" /></div>
        <div className="card"><h2>شواهد مهامي</h2><Div html={a.dlvLegend()} /><TfTable rows={rows} showWho /></div>
        {evs.length > 0 && <div className="card"><h2>شواهد أنشطة الخطة المرتبطة بمهامي <small>يرفعها مسؤول الإدارة ويراجعها المشرف</small></h2><div className="tbl-wrap"><table><thead><tr><th>النشاط</th><th>الربع</th><th>النسخة</th><th>تاريخ ووقت التسليم</th><th>الحالة</th></tr></thead><tbody>
          {evs.map(e => <tr key={e.id} className="click" data-act="view-ev" data-id={e.id}><td>{a.actById(e.act).title}</td><td>ر{N(e.q)}</td><td>{N(e.ver)}</td><td><H html={a.evChip(e)} /></td><td><H html={a.epill(e.status)} /></td></tr>)}
        </tbody></table></div></div>}
      </>
    );
  }
  const ids = S.acts.filter(x => x.dept === S.dept).map(x => x.id), evs = S.ev.filter(e => ids.includes(e.act)).sort((x, y) => y.at.localeCompare(x.at));
  const rows = a.taskFileRows(S.tasks.filter(t => a.uDepts(u).includes(t.dept) || t.dept === S.dept));
  return (
    <>
      <Ph t="شواهدي" scr="D-06" p="كل إعادة رفع نسخة جديدة، والسابقة محفوظة في السجل" />
      <div className="card"><Div html={a.dlvLegend()} /><div className="tbl-wrap"><table><thead><tr><th>الملف</th><th>النشاط</th><th>الربع</th><th>المرفوع</th><th>المقبول</th><th>النسخة</th><th>تاريخ ووقت التسليم</th><th>الحالة</th></tr></thead><tbody>
        {evs.map(e => <tr key={e.id} className="click" data-act="view-ev" data-id={e.id}><td className="num">{e.file}</td><td>{a.actById(e.act).title}</td><td>{'ر' + e.q}</td><td>{N(e.qty)}</td><td>{N(e.accQty || 0)}</td>
          <td>{N('v' + e.ver)}{e.superseded ? <> <span className="tag">سابقة</span></> : ''}</td><td><H html={a.evChip(e)} /></td><td><H html={a.epill(e.status)} />{e.status === 'returned' && <span className="sub">{e.reason} {a.REASONS[e.reason]}</span>}</td></tr>)}
      </tbody></table></div></div>
      <div className="card"><h2>شواهد مهام الإدارة <small>{N(rows.filter(x => !x.f.replaced).length)} شاهد حالي</small></h2><TfTable rows={rows} showWho /></div>
    </>
  );
}

/* ---------------- طلبات التعديل D-07 / E-06 ---------------- */
export function Changes() {
  const a = api(), S = a.S, isExec = ['exec', 'admin'].includes(S.role), list = S.changes.filter(c => isExec || c.dept === S.dept), myActs = S.acts.filter(x => x.dept === S.dept);
  const st = s => s === 'pending' ? <span className="pill e-submitted">بانتظار الاعتماد</span> : s === 'approved' ? <span className="pill e-accepted">معتمد</span> : <span className="pill e-returned">مرفوض</span>;
  return (
    <>
      <Ph t={isExec ? 'اعتماد طلبات التعديل' : 'طلبات التعديل'} scr={isExec ? 'E-06' : 'D-07'} p="أي تغيير على خطة معتمدة يمر بطلب تعديل تعتمده الإدارة التنفيذية، ويبقى أثره في السجل" />
      {!isExec && <div className="card"><h2>طلب تعديل جديد</h2><form id="crForm" className="grid g3" key={'cr' + S.changes.length}>
        <div className="field"><label htmlFor="crAct">النشاط</label><select id="crAct">{myActs.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></div>
        <div className="field"><label htmlFor="crField">نوع التعديل</label><select id="crField"><option value="end">تمديد أسبوع النهاية</option><option value="suspend">تعليق / إلغاء النشاط</option></select></div>
        <div className="field"><label htmlFor="crVal">أسبوع النهاية الجديد</label><input id="crVal" type="number" min="1" max="52" defaultValue="48" /></div>
        <div className="field" style={{ gridColumn: '1/-1' }}><label htmlFor="crWhy">المبرر</label><textarea id="crWhy" rows="2" required placeholder="اذكر سبب التعديل وأثره على المخرج" /></div>
        <div><button className="btn pri" type="submit">إرسال للإدارة التنفيذية</button></div></form></div>}
      <div className="card"><h2>الطلبات</h2><div className="tbl-wrap"><table><thead><tr><th>النشاط</th><th>الإدارة</th><th>التعديل</th><th>المبرر</th><th>التاريخ</th><th>الحالة</th>{isExec && <th></th>}</tr></thead><tbody>
        {list.map(c => <tr key={c.id}><td>{a.actById(c.act).title}</td><td>{a.deptName(c.dept)}</td><td>{c.field}: {N(c.old)} ← {N(c.neu)}</td><td>{c.why}</td><td>{a.fmtG(new Date(c.at))}</td><td>{st(c.status)}</td>
          {isExec && <td>{c.status === 'pending' && <><button className="btn ok" data-act="cr-ok" data-id={c.id}>اعتماد</button> <button className="btn" data-act="cr-no" data-id={c.id}>رفض</button></>}</td>}</tr>)}
        {!list.length && <tr><td colSpan="7" className="muted">لا طلبات.</td></tr>}
      </tbody></table></div></div>
    </>
  );
}

/* ---------------- متابعة الإدارات E-03 / S-03 ---------------- */
export function Depts() {
  const a = api(), S = a.S, M = a.compute(), rows = [...M.depts].sort((x, y) => (y.C || 0) - (x.C || 0)), gapRows = M.depts.map(d => ({ d, gap: d.gap || 0 })).sort((x, y) => y.gap - x.gap), ex = S.role === 'exec';
  return (
    <>
      <Ph t={ex ? 'ترتيب الإدارات' : 'متابعة الإدارات'} scr={ex ? 'E-03' : 'S-03'} p={'الإدارات حسب الالتزام الزمني (المنجز ÷ المخطط له)، والأسبوع ' + a.CUR_WEEK} />
      <div className="split"><div className="card"><h2>الإدارات حسب الالتزام الزمني</h2>
        <div className="tbl-wrap"><table><thead><tr><th>الإدارة</th><th>المنجز</th><th>المخطط له</th><th>الالتزام</th><th>الأنشطة الجارية</th><th>الحالة</th></tr></thead><tbody>
          {rows.map(d => { const c = a.STATUS_COLOR[a.stOfC(d.C)]; return (
            <tr key={d.id} className="click" data-act="dept-open" data-id={d.id}><td><b>{a.deptName(d.id)}</b></td><td>{N(a.pct(d.A))}</td><td>{N(a.pct(d.P))}</td>
              <td style={{ minWidth: 120 }}><b style={{ color: c }}>{N(a.pct(d.C, 0))}</b><div className="bar"><i style={{ width: Math.min(100, (d.C || 0) * 100) + '%', background: c }} /></div></td><td>{N(d.n + ' / ' + d.all)}</td><td><H html={a.pill(a.stOfC(d.C))} /></td></tr>); })}
        </tbody></table></div></div>
        <div className="card"><h2>فجوة التحقق <small>المرفوع مقابل المقبول</small></h2>
          {gapRows.map(({ d, gap }) => <div className="hbar" key={d.id}><span>{a.deptName(d.id)}</span><div className="bar"><i style={{ width: Math.min(100, gap * 400) + '%', background: 'var(--orange)' }} /></div><span className="num">{a.pct(gap)}</span></div>)}
          <p className="note" style={{ margin: '10px 0 0' }}>الفجوة = نسبة المرفوع − نسبة المقبول. تقيس ما ينتظر المراجعة أو أُرجع، وتكشف أي «منجز مسجّل» أعلى من الفعلي.</p></div></div>
    </>
  );
}

/* ---------------- اللوحة التنفيذية E-01 ---------------- */
export function Exec() {
  const a = api(), S = a.S, per = a.execPeriod, snap = S.snapshots.find(s => s.id === per), M = snap ? snap.model : a.compute(), o = M.org, total = M.acts.length;
  const crit = M.acts.filter(x => x.st === 'overdue' || x.st === 'late').sort((x, y) => (x.A - x.P) - (y.A - y.P)).slice(0, 6);
  const ranked = [...M.depts].sort((x, y) => (y.C || 0) - (x.C || 0)), order = ['complete', 'ontrack', 'slight', 'late', 'overdue', 'notyet', 'suspended'];
  return (
    <>
      <Ph t="اللوحة التنفيذية" scr="E-01" p={(snap ? `لقطة ${snap.label} (مقفلة في ${a.fmtG(new Date(snap.lockedAt), { day: 'numeric', month: 'long' })})` : 'قراءة حيّة حتى الأسبوع ' + a.CUR_WEEK) + ' · الخطة التشغيلية 2026'}>
        <div className="seg" role="group" aria-label="الفترة">{[['live', 'الأسبوع الحالي']].concat(S.snapshots.map(s => [s.id, s.label])).map(([k, t]) => <button key={k} className={per === k ? 'on' : ''} data-act="period" data-v={k}>{t}</button>)}</div></Ph>
      <div className="split">
        <div className="card"><h2>الجمعية ككل</h2><div className="ring"><H html={a.ring(o.A, o.P)} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><div className="legend"><span><i style={{ background: 'var(--brand)' }} />المنجز الفعلي {N(a.pct(o.A))}</span><span><i style={{ background: 'var(--cyan)' }} />المخطط له {N(a.pct(o.P))}</span></div>
            <div style={{ fontSize: 28, fontWeight: 800, color: a.STATUS_COLOR[a.stOfC(o.C)] }}>{N(a.pct(o.C, 0))}</div><div className="muted" style={{ fontSize: 12 }}>الالتزام الزمني · <H html={a.pill(a.stOfC(o.C))} /></div>
            <div className="note" style={{ maxWidth: 340 }}>طريقة احتساب واحدة معلنة: متوسط الأنشطة حسب حقل البُعد في كل نشاط، ثم متوسط الأبعاد الخمسة بالأوزان المعتمدة.</div></div></div></div>
        <div className="card"><h2>حالات الأنشطة <small>{N(total)} نشاطًا</small></h2>
          <div className="stack">{order.map(k => M.counts[k] ? <i key={k} style={{ width: M.counts[k] / total * 100 + '%', background: a.STATUS_COLOR[k] }} title={a.STATUS[k] + ' ' + M.counts[k]} /> : null)}</div>
          <div className="legend" style={{ marginTop: 10 }}>{order.filter(k => M.counts[k]).map(k => <span key={k}><i style={{ background: a.STATUS_COLOR[k] }} />{a.STATUS[k]} {N(M.counts[k])}</span>)}</div>
          <h2 style={{ marginTop: 16 }}>قراءات تولّدها المنصة آليًا</h2><Div html={a.insights(M)} /></div>
      </div>
      <Legacy html={a.qrBanner()} />
      <div className="grid g5">{M.pers.map(p => { const P = a.persById(p.id); return (
        <div className="pcard" key={p.id} style={{ '--pc': P.color }}><div className="t">{P.name}<span className="chip">{N(a.pct(p.C, 0))}</span></div><div className="v">{N(a.pct(p.A))}</div><H html={a.dualBar(p.A, p.P, P.color)} /><div className="m">المخطط {N(a.pct(p.P))} · {N(p.n)} نشاطًا جاريًا</div></div>); })}</div>
      <div className="grid g2">
        <div className="card"><h2>الإدارات حسب الالتزام الزمني</h2>{ranked.map(d => { const c = a.STATUS_COLOR[a.stOfC(d.C)]; return <div className="hbar" key={d.id}><span>{a.deptName(d.id)}</span><div className="bar"><i style={{ width: Math.min(100, (d.C || 0) * 100) + '%', background: c }} /></div><b className="num" style={{ color: c }}>{a.pct(d.C, 0)}</b></div>; })}
          <div className="legend" style={{ marginTop: 8 }}><span><i style={{ background: 'var(--ok)' }} />{N(S.settings.on + '%')} فأكثر</span><span><i style={{ background: 'var(--warn)' }} />{N(S.settings.slight + '%')} إلى أقل من {N(S.settings.on + '%')}</span><span><i style={{ background: 'var(--bad)' }} />أقل من {N(S.settings.slight + '%')}</span></div></div>
        <div className="card"><h2>أبرز الأنشطة الحرجة <small>المنجز / المخطط</small></h2><div className="list">{crit.map(x => (
          <div key={x.id} className="it click" data-act="act" data-id={x.id} style={{ cursor: 'pointer' }}><span><b>{x.title}</b><span className="sub muted" style={{ display: 'block', fontSize: 11.5 }}>{a.deptName(x.dept)}</span></span>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{N(a.pct(x.A, 0) + ' / ' + a.pct(x.P, 0))}<H html={a.pill(x.st)} /></span></div>))}</div></div>
      </div>
    </>
  );
}

/* ---------------- الأبعاد الخمسة E-02 والأنشطة الحرجة E-04 ---------------- */
export function Pers() {
  const a = api(), S = a.S, M = a.compute();
  return (
    <>
      <Ph t="الأبعاد الخمسة" scr="E-02" p="بطاقة الأداء المتوازن: البُعد يؤخذ من النشاط نفسه، فلا يُحتسب بُعدان بمعادلة واحدة" />
      {M.pers.map(p => { const P = a.persById(p.id); return (
        <div className="card" key={p.id} style={{ borderTop: '4px solid ' + P.color }}><h2><span>{P.name}</span><small>المنجز {N(a.pct(p.A))} · المخطط {N(a.pct(p.P))} · الالتزام {N(a.pct(p.C, 0))} · الوزن {N(S.settings.weights[p.id])}</small></h2>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>الأهداف: {a.GOALS.filter(g => g.p === p.id).map(g => g.t).join(' · ')}</div><ActTable rows={M.acts.filter(x => x.p === p.id)} showDept /></div>); })}
    </>
  );
}
export function Critical() {
  const a = api(), M = a.compute(), o = { overdue: 0, late: 1, slight: 2 };
  const rows = M.acts.filter(x => x.st in o).sort((x, y) => (o[x.st] - o[y.st]) || (x.C - y.C));
  return (
    <>
      <Ph t="الأنشطة الحرجة" scr="E-04" p={<>{N(rows.length)} نشاطًا متجاوزًا للموعد أو متأخرًا أو بتأخر طفيف، مرتبة بالأولوية</>} />
      <div className="card"><ActTable rows={rows} showDept /></div>
    </>
  );
}

/* ---------------- بناء الخطة S-04 ---------------- */
export function Plan() {
  const a = api(), S = a.S, M = a.compute(), K = a.KPIS;
  return (
    <>
      <Ph t="بناء الخطة" scr="S-04" p="من الرؤية إلى الشاهد: سلسلة واحدة غير منقطعة · دورة الخطة 2026 (مفتوحة) · 2027 (جاهزة للتحميل)">
        <div className="legend"><span>{N(a.PERS.length)} أبعاد</span><span>{N(a.GOALS.length)} أهداف</span><span>{N(K.length)} مؤشرًا</span><span>{N(a.INITS.length)} مبادرة</span><span>{N(S.acts.length)} نشاطًا</span></div></Ph>
      <div className="warnbox">لا يُفعَّل مؤشر قبل تعريف أداة قياسه وخط أساسه. {N(K.filter(k => !k.tool || !k.base).length)} مؤشرات غير مفعّلة بانتظار الاستكمال.</div>
      <div className="card tree">{a.PERS.map(p => (
        <details open key={p.id}><summary><span className="lvl">البُعد</span><span className="chip" style={{ '--pc': p.color }}>{p.name}</span></summary>
          {a.GOALS.filter(g => g.p === p.id).map(g => (
            <details key={g.id}><summary><span className="lvl">الهدف {g.id}</span><b>{g.t}</b></summary>
              {K.filter(k => k.g === g.id).map(k => (
                <div key={k.c + k.t} style={{ padding: '6px 0', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5 }}><span className="lvl">المؤشر {k.c}</span>{k.t} <span className="tag">المعادلة: {k.f}</span><span className="tag">الأداة: {k.tool || '—'}</span><span className="tag">خط الأساس: {k.base || '—'}</span>
                  {k.tool && k.base ? <span className="pill s-ontrack">مفعّل</span> : <span className="pill s-slight">غير مفعّل</span>}</div>))}
              {a.INITS.filter(i => i.g === g.id).map(i => { const m = M.inits.find(x => x.id === i.id); return (
                <details key={i.id}><summary><span className="lvl">المبادرة</span>{i.t} <span className="tag">{a.deptName(i.d)}</span>{N(a.pct(m.A))}</summary>
                  {S.acts.filter(x => x.init === i.id).map(x => (
                    <div key={x.id} style={{ padding: '5px 0', fontSize: 12.5, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><span className="lvl">النشاط</span>{x.title} <span className="tag">المخرج: {x.output}</span><span className="tag">الشاهد: {x.ev}</span><span className="tag num">ر1–ر4: {x.t.join(' · ')}</span><span className="tag num">أ{x.s}–أ{x.e}</span></div>))}
                </details>); })}
            </details>))}
        </details>))}</div>
    </>
  );
}

/* ---------------- اللقطات والإقفال S-06 ---------------- */
export function Snaps() {
  const a = api(), S = a.S;
  return (
    <>
      <Ph t="اللقطات والإقفال" scr="S-06" p="يُجمَّد كل أسبوع وشهر وربع في لقطة لا تتغير، فلا تتبدل نسب فترة مقفلة مع تاريخ فتح الملف"><button className="btn pri" data-act="lock">إقفال لقطة الأسبوع {a.CUR_WEEK}</button></Ph>
      <div className="card"><div className="tbl-wrap"><table><thead><tr><th>اللقطة</th><th>النوع</th><th>تاريخ الإقفال</th><th>المنجز</th><th>المخطط له</th><th>الالتزام</th><th>مكتمل</th><th>متأخر + متجاوز</th></tr></thead><tbody>
        {[...S.snapshots].reverse().map(s => { const m = s.model; return (
          <tr key={s.id}><td><b>{s.label}</b></td><td>{{ quarter: 'ربعية', week: 'أسبوعية', month: 'شهرية' }[s.type]}</td><td>{a.fmtG(new Date(s.lockedAt), { day: 'numeric', month: 'short', year: 'numeric' })}</td>
            <td>{N(a.pct(m.org.A))}</td><td>{N(a.pct(m.org.P))}</td><td>{N(a.pct(m.org.C, 0))}</td><td>{N(m.counts.complete)}</td><td>{N(m.counts.late + m.counts.overdue)}</td></tr>); })}
      </tbody></table></div><p className="note" style={{ margin: '12px 0 0' }}>تقنيًا: جدول snapshots بقيم JSON موقعة بتاريخ الإقفال. بعد إقفال الشهر لا يُعدَّل قرار إلا بإعادة فتح معتمدة.</p></div>
      <div className="card"><h2>الإيقاع التشغيلي</h2><div className="grid g5" style={{ fontSize: 12.5 }}>
        {[['الأحد 08:00', 'إشعار «مهام الأسبوع» لكل إدارة'], ['الاثنين–الأربعاء', 'تنفيذ ورفع الشواهد، ومراجعة المشرف'], ['الثلاثاء 10:00', 'تذكير بالشواهد المستحقة'], ['الخميس 14:00', 'تذكير أخير ثم إقفال الأسبوع 23:59'], ['اليوم 5 من الشهر', 'توليد مسودة التقرير الشهري آليًا']].map(([t, d]) => <div key={t}><b>{t}</b><div className="muted">{d}</div></div>)}</div></div>
    </>
  );
}

/* ---------------- المؤشرات ---------------- */
export function Kpis() {
  const a = api(), S = a.S, u = a.curU(), kF = a.kF, all = a.kpiScope().map(a.kpiCalc); let list = all;
  if (kF.p !== 'all') list = list.filter(c => (a.goalById(c.k.g) || {}).p === kF.p);
  if (kF.dept !== 'all') list = list.filter(c => c.k.dept === kF.dept);
  if (kF.st !== 'all') list = list.filter(c => c.st === kF.st);
  const cnt = s => all.filter(c => c.st === s).length;
  const pend = (S.kpiVals || []).filter(v => v.status === 'submitted' && !v.superseded && all.some(c => c.k.id === v.kpi)).sort((x, y) => x.at.localeCompare(y.at));
  const approver = a.KPI_APPROVERS.includes(u.role), owner = ['head', 'member'].includes(u.role), sla = a.slaHours();
  const code = { admin: 'A-09', exec: 'E-14', sup: 'S-13', head: 'D-12', auditor: 'R-09', member: 'M-04' }[u.role] || '';
  const need = owner ? all.filter(c => c.missing || c.rows.some(r => r.v && r.v.status === 'returned')) : [];
  return (
    <>
      <Ph t={owner ? (u.role === 'head' ? 'مؤشرات إدارتي' : 'مؤشراتي') : 'المؤشرات الاستراتيجية'} scr={code} p={owner ? 'حدّث القيمة الفعلية لكل مؤشر في نهاية فترة قياسه مع الشاهد، فتُعتمد ويُحسب الإنجاز تلقائيًا مقابل المستهدف' : 'نتائج مؤشرات الخطة مقابل مستهدفاتها. القيم المعتمدة فقط تدخل في الحساب'}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{a.canEditPlan() && <><a className="btn" href="#strategy">الخطة الاستراتيجية</a><a className="btn" href="#import">الاستيراد من Excel</a></>}</div></Ph>
      <div className="stats"><Stat v={all.length} l="مؤشرًا" /><Stat v={cnt('ontrack')} l="محقق" color="var(--ok)" /><Stat v={cnt('slight')} l="قريب من المستهدف" color="var(--warn)" /><Stat v={cnt('late')} l="دون المستهدف" color="var(--bad)" /><Stat v={cnt('notyet') + cnt('nodef')} l="لم يُقس أو تعريفه ناقص" /><Stat v={pend.length} l="قيم بانتظار الاعتماد" color="var(--brand)" /></div>
      {approver && pend.length > 0 && <div className="card" style={{ borderColor: 'var(--brand)' }}><h2>قيم بانتظار الاعتماد <small>الأقدم أولًا · مهلة {N(sla)} ساعة</small></h2><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>الفترة</th><th>القيمة</th><th>أدخلها</th><th>منذ</th><th></th></tr></thead><tbody>
        {pend.map(v => { const k = a.kpiById(v.kpi), h = a.evHours(v), ok = a.canApproveKv(v); return (
          <tr key={v.id} className="click" data-act="kpi-open" data-id={k.id}><td><b>{k.t}</b><span className="sub">{k.id} · {a.deptName(k.dept)}</span></td><td>{a.kpiPeriodLabel(k, v.period)}</td>
            <td><b>{a.kfmtN(a.numOr(v.value), k)}</b>{(v.files || []).length > 0 && <span className="sub">{N(v.files.length)} شاهد</span>}</td><td><H html={a.uLabel(v.by)} /></td>
            <td>{h < 48 ? <>{N(Math.max(1, Math.round(h)))} ساعة</> : <>{N(Math.round(h / 24))} يوم</>}{h >= sla && <> <span className="pill s-overdue">تجاوز المهلة</span></>}</td><td><button className={'btn ' + (ok ? 'pri' : '')}>{ok ? 'اعتماد أو إرجاع' : 'عرض'}</button></td></tr>); })}
      </tbody></table></div></div>}
      {need.length > 0 && <div className="card" style={{ borderColor: 'var(--warn)' }}><h2>بحاجة لتحديثك <small>فترات انتهت دون قيمة، أو قيم مُرجعة للتصحيح</small></h2><div className="list">{need.map(c => (
        <div key={c.k.id} className="it click" data-act="kpi-open" data-id={c.k.id} style={{ cursor: 'pointer' }}><span><b>{c.k.t}</b><span className="sub muted">{c.missing ? <>{N(c.missing)} فترة بلا قيمة</> : ''}{c.rows.some(r => r.v && r.v.status === 'returned') ? ' · قيمة مُرجعة' : ''}</span></span><button className="btn pri">تحديث</button></div>))}</div></div>}
      <div className="card"><h2>المؤشرات <small>{N(list.length)}</small></h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'flex-end' }} key={'kf' + kF.p + kF.dept + kF.st}>
          <div className="field"><label htmlFor="kfP">البُعد</label><select id="kfP" defaultValue={kF.p}><option value="all">كل الأبعاد</option>{a.PERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          {!(owner && u.role === 'member') && <div className="field"><label htmlFor="kfD">الإدارة</label><select id="kfD" defaultValue={kF.dept}><option value="all">كل الإدارات</option>{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>}
          <div className="field"><label htmlFor="kfS">الحالة</label><select id="kfS" defaultValue={kF.st}><option value="all">الكل</option>{Object.entries(a.KST).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div></div>
        <div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>الإدارة</th><th>الدورية</th><th>خط الأساس</th><th>المستهدف حتى الآن</th><th>الفعلي</th><th style={{ minWidth: 130 }}>الإنجاز</th><th>الحالة</th></tr></thead><tbody>
          {list.map(c => { const k = c.k, g = a.goalById(k.g); return (
            <tr key={k.id} className="click" data-act="kpi-open" data-id={k.id}><td><b>{k.t}</b><span className="sub">{k.id}{g ? ' · ' + g.t : ''}</span></td><td>{k.dept ? a.deptName(k.dept) : '—'}</td><td>{a.KFREQ[k.freq] || '—'}</td>
              <td>{a.kfmtN(a.numOr(k.base), k)}</td><td>{a.kfmtN(c.target, k)}</td><td><b>{a.kfmtN(c.actual, k)}</b>{c.pending ? <span className="sub">{N(c.pending)} بانتظار الاعتماد</span> : null}</td>
              <td>{c.ach != null ? <>{N(a.pct(c.ach, 0))}<div className="bar"><i style={{ width: Math.min(100, c.ach * 100) + '%', background: a.KST_COLOR[c.st] }} /></div></> : <span className="muted">—</span>}</td><td><H html={a.kpill(c.st)} /></td></tr>); })}
          {!list.length && <tr><td colSpan="8" className="muted">لا مؤشرات بهذه المعايير.</td></tr>}
        </tbody></table></div>
        <p className="note" style={{ margin: '12px 0 0' }}><b>طريقة الحساب:</b> الإنجاز = الفعلي ÷ المستهدف (أو المستهدف ÷ الفعلي إذا كان الأقل أفضل)، بحد أقصى 150%. التراكمي يجمع الفترات ويقارنها بمستهدفات الأرباع حتى آخر فترة مقيسة، و«آخر قيمة» يقارن أحدث قيمة بمستهدف فترتها. الحالة: محقق من {N(S.settings.on + '%')}، قريب من {N(S.settings.slight + '%')}.</p></div>
    </>
  );
}

/* ---------------- الخطة الاستراتيجية ---------------- */
export function Strategy() {
  const a = api(), S = a.S, st = S.strategy || {}, M = a.compute(), calcs = (S.kpis || []).filter(k => !k.archived).map(a.kpiCalc), byG = g => calcs.filter(c => c.k.g === g);
  const W = S.settings.weights || {}, ed = a.canEditPlan(), vals = st.values || [];
  return (
    <>
      <Ph t="الخطة الاستراتيجية" scr={{ admin: 'A-08', exec: 'E-15', sup: 'S-14', auditor: 'R-10' }[a.curU().role] || ''} p={<>{st.name || 'الخطة الاستراتيجية'}{st.from ? <> · {N(st.from)}–{N(st.to || '')}</> : ''} · من الرؤية إلى المهمة في سلسلة واحدة</>}>
        {ed && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="btn" href="assets/masar-plan-template.xlsx" download>تنزيل القالب الفارغ</a><button className="btn" data-act="plan-export">تصدير الخطة الحالية (Excel)</button><a className="btn pri" href="#import">استيراد الخطة من Excel</a></div>}</Ph>
      {st.vision || st.mission || vals.length ? <div className="grid g3">
        {st.vision && <div className="card"><h2>الرؤية</h2><p style={{ margin: 0 }}>{st.vision}</p></div>}
        {st.mission && <div className="card"><h2>الرسالة</h2><p style={{ margin: 0 }}>{st.mission}</p></div>}
        {vals.length > 0 && <div className="card"><h2>القيم</h2><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{vals.map((v, i) => <span className="tag" key={i}>{v}</span>)}</div></div>}</div>
        : <div className="note">{ed ? 'لم تُستورد بيانات الخطة (الرؤية والرسالة والقيم) بعد. استخدم «استيراد الخطة من Excel».' : 'لم تُستورد بيانات الخطة بعد.'}</div>}
      <div className="stats"><Stat v={a.PERS.length} l="أبعاد" /><Stat v={a.GOALS.length} l="أهداف" /><Stat v={calcs.length} l="مؤشرات" /><Stat v={a.INITS.length} l="مبادرات" /><Stat v={S.acts.length} l="أنشطة" /><Stat v={S.tasks.filter(t => t.act).length} l="مهام مرتبطة بالأنشطة" /></div>
      <div className="card tree">{a.PERS.map(p => { const pm = M.pers.find(x => x.id === p.id) || {}; return (
        <details open key={p.id}><summary><span className="lvl">البُعد</span><span className="chip" style={{ '--pc': p.color }}>{p.name}</span><span className="tag">الوزن {N(W[p.id] ?? 1)}</span><span className="tag">إنجاز الأنشطة {N(a.pct(pm.A))}</span></summary>
          {a.GOALS.filter(g => g.p === p.id).map(g => { const ks = byG(g.id); return (
            <details key={g.id}><summary><span className="lvl">الهدف {g.id}</span><b>{g.t}</b>{ks.length > 0 && <> <span className="tag">{N(ks.filter(c => c.st === 'ontrack').length)} من {N(ks.length)} مؤشرات محققة</span></>}</summary>
              {ks.map(c => <div key={c.k.id} className="click" data-act="kpi-open" data-id={c.k.id} style={{ cursor: 'pointer', padding: '6px 0', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5 }}><span className="lvl">المؤشر {c.k.id}</span>{c.k.t} <span className="tag">المستهدف {a.kfmtN(a.numOr(c.k.target), c.k)}</span><span className="tag">الفعلي {a.kfmtN(c.actual, c.k)}</span><H html={a.kpill(c.st)} /></div>)}
              {a.INITS.filter(i => i.g === g.id).map(i => { const m = M.inits.find(x => x.id === i.id) || {}; return (
                <details key={i.id}><summary><span className="lvl">المبادرة</span>{i.t} <span className="tag">{a.deptName(i.d)}</span>{N(a.pct(m.A))}</summary>
                  {i.desc && <p className="muted" style={{ fontSize: 12, margin: '4px 0' }}>{i.desc}</p>}
                  {S.acts.filter(x => x.init === i.id).map(x => <div key={x.id} className="click" data-act="act" data-id={x.id} style={{ cursor: 'pointer', padding: '5px 0', fontSize: 12.5, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><span className="lvl">النشاط {x.id}</span>{x.title} <span className="tag">المخرج: {x.output || '—'}</span><span className="tag">{N(S.tasks.filter(t => t.act === x.id).length)} مهمة</span></div>)}
                </details>); })}
            </details>); })}
        </details>); })}</div>
    </>
  );
}

/* ---------------- استعراض الخطة PV-01 ---------------- */
function PvInitCard({ i }) {
  const a = api(), g = a.goalById(i.g) || {}, p = a.PERS.find(x => x.id === g.p) || {}, acts = a.pvActs(i), F = a.PV_F, filled = F.filter(([k]) => i[k]).length;
  return (
    <button className="pv-init" data-act="pv-init" data-id={i.id} style={{ '--c': p.color || 'var(--brand)' }}><span className="pv-code">{i.id}</span><b>{i.t}</b><span className="muted">{a.deptName(i.d)}{(i.partners || []).length ? ' · بالشراكة مع ' + i.partners.map(a.deptName).join('، ') : ''}</span>
      {i.why ? <p>{i.why}</p> : i.desc ? <p>{i.desc}</p> : null}<span className="pv-meta"><span>{N(acts.length)} أنشطة</span>{i.budget ? <span>{N(Number(i.budget).toLocaleString('en-US'))} ريال</span> : null}<span className="pv-fill" title="اكتمال شرح المبادرة">{N(filled)}/{F.length}</span></span></button>
  );
}
export function PlanView() {
  const a = api(), S = a.S, st = S.strategy || {}, sel = a.pvSel, tabs = [['map', 'خريطة الخطة'], ['inits', 'المبادرات'], ['kpis', 'دليل المؤشرات'], ['docs', 'ملفات الخطة']];
  let body;
  if (sel.tab === 'map') body = <div className="pv-map">{a.PERS.map(p => { const gs = a.GOALS.filter(g => g.p === p.id); return (
    <div className="pv-per" key={p.id} style={{ '--c': p.color }}><h3>{p.name}</h3>{p.desc && <p className="muted">{p.desc}</p>}
      {gs.map(g => { const ks = a.pvKpis(g.id), is = a.INITS.filter(i => i.g === g.id), open = sel.goal === g.id; return (
        <div key={g.id} className={'pv-goal ' + (open ? 'open' : '')}><button data-act="pv-goal" data-id={g.id} aria-expanded={open}><span className="pv-code">{g.id}</span><b>{g.t}</b><span className="muted">{N(ks.length)} مؤشرات · {N(is.length)} مبادرات</span></button>
          {open && <div className="pv-gd">{g.desc && <p>{g.desc}</p>}{ks.map(k => { const c = a.kpiCalc(k); return <div className="pv-k" key={k.id}><span>{k.id} · {k.t}</span><H html={a.achBar(c.ach == null ? null : Math.min(1.5, c.ach))} /></div>; })}
            <div className="pv-inits sm">{is.map(i => <PvInitCard key={i.id} i={i} />)}</div></div>}</div>); })}
    </div>); })}</div>;
  else if (sel.tab === 'inits') { const q = a.normAr(sel.q || ''), list = a.INITS.filter(i => !q || a.normAr(i.t + ' ' + (i.desc || '') + ' ' + a.deptName(i.d)).includes(q));
    body = <><div className="card no-print"><div className="field" style={{ margin: 0 }}><label htmlFor="pvQ">بحث في المبادرات</label><input id="pvQ" defaultValue={sel.q || ''} placeholder="اسم المبادرة أو الإدارة" /></div></div>
      <div className="pv-inits">{list.map(i => <PvInitCard key={i.id} i={i} />)}{!list.length && <p className="muted">لا نتائج.</p>}</div></>; }
  else if (sel.tab === 'kpis') body = <><div className="qr-acts no-print"><button className="btn" data-act="pv-print">طباعة دليل المؤشرات</button></div>
    <article className="report pv-guide" id="pvGuide"><h2>دليل المؤشرات</h2>{a.GOALS.map(g => { const ks = a.pvKpis(g.id); if (!ks.length) return null; return (
      <section className="qr-sec" key={g.id}><h3>{g.id} · {g.t}</h3>{ks.map(k => { const c = a.kpiCalc(k);
        const rows = [['التعريف', k.def], ['معادلة الاحتساب', k.f], ['وحدة القياس', k.unit], ['الاتجاه', { up: 'الأعلى أفضل', down: 'الأقل أفضل' }[k.dir]], ['التجميع', { sum: 'تراكمي', last: 'آخر قيمة', avg: 'متوسط' }[k.agg]],
          ['الدورية', (typeof a.KFREQ === 'object' && a.KFREQ[k.freq]) || k.freq], ['خط الأساس', k.base != null ? k.base + (k.baseYear ? ' (' + k.baseYear + ')' : '') : ''], ['المستهدف السنوي', k.target],
          ['مستهدفات الأرباع', (k.tq || []).some(x => x != null) ? (k.tq || []).map(x => x ?? '—').join(' · ') : ''], ['مصدر البيانات', k.src], ['الشاهد المطلوب', k.ev],
          ['المسؤول', (k.dept ? a.deptName(k.dept) : '') + (k.owner ? ' · ' + a.uName(k.owner) : '')], ['الإنجاز الحالي', c.ach != null ? a.pct(Math.min(1.5, c.ach), 0) : '']].filter(x => x[1] != null && x[1] !== '');
        return <div className="pv-kcard" key={k.id}><div className="pv-kh"><b>{k.id} · {k.t}</b><H html={a.kpill(c.st)} /></div><dl>{rows.map(([x, y]) => <div key={x}><dt>{x}</dt><dd>{String(y)}</dd></div>)}</dl></div>; })}</section>); })}</article></>;
  else { const docs = (st.docs || []).slice().sort((x, y) => (x.order || 0) - (y.order || 0)), can = a.pvCanDocs();
    body = <>{can && <div className="qr-acts"><button className="btn pri" data-act="pv-doc-add">＋ إضافة ملف أو رابط</button></div>}<div className="pv-docs">{docs.map(d => (
      <div className="pv-doc" key={d.id}><span className="pv-dico">{{ plan: '📘', kpi: '📊', ops: '🗂️', gov: '🏛️', other: '📄' }[d.kind] || '📄'}</span><div><b>{d.title}</b><span className="muted">{a.PV_DK[d.kind] || 'ملف'}{d.size ? ' · ' + Math.max(1, Math.round(d.size / 1024)).toLocaleString('en-US') + ' ك.ب' : ''}{d.at ? ' · ' + a.fmtD(d.at) : ''}</span>{d.note && <p>{d.note}</p>}</div>
        <span className="pv-dact">{d.url ? <a className="btn" href={d.url} target="_blank" rel="noopener">فتح</a> : d.sp ? <button className="btn" data-act="pv-doc-open" data-path={d.sp}>فتح</button> : <span className="tag">محفوظ محليًا</span>}{can && <button className="btn" data-act="pv-doc-del" data-id={d.id} aria-label="حذف">×</button>}</span></div>))}
      {!docs.length && <div className="card empty">لا ملفات بعد. يضيف المشرف وثيقة الخطة الاستراتيجية ودليل المؤشرات والخطة التشغيلية هنا ليطّلع عليها الجميع.</div>}</div></>; }
  return (
    <>
      <Ph t="استعراض الخطة" scr="PV-01" p="الخطة الاستراتيجية بمحتوى منظم: الأبعاد والأهداف ومؤشراتها، والمبادرات بشرح متكامل، ودليل المؤشرات، وملفات الخطة" />
      <div className="pv-hero"><div><span className="pv-org">{st.org || 'جمعية التنمية الإيجابية'}</span><h2>{st.name || 'الخطة الاستراتيجية'}</h2>{st.from && <span>{N(st.from)} – {N(st.to || '')}</span>}</div>
        {(st.vision || st.mission) && <div className="pv-vm">{st.vision && <div><small>الرؤية</small><p>{st.vision}</p></div>}{st.mission && <div><small>الرسالة</small><p>{st.mission}</p></div>}</div>}
        {(st.values || []).length > 0 && <div className="pv-vals">{st.values.map((v, i) => <span key={i}>{v}</span>)}</div>}
        <div className="pv-nums"><div><b>{N(a.PERS.length)}</b><span>أبعاد</span></div><div><b>{N(a.GOALS.length)}</b><span>أهداف</span></div><div><b>{N((S.kpis || []).filter(k => !k.archived).length)}</b><span>مؤشرات</span></div><div><b>{N(a.INITS.length)}</b><span>مبادرات</span></div><div><b>{N((S.acts || []).length)}</b><span>أنشطة</span></div></div></div>
      <div className="qr-tabs no-print" role="tablist">{tabs.map(([k, l]) => <button key={k} className={'btn ' + (sel.tab === k ? 'pri' : '')} role="tab" aria-selected={sel.tab === k} data-act="pv-tab" data-t={k}>{l}</button>)}</div>
      {body}
    </>
  );
}

/* ---------------- مراجعة منتصف المدة MR-01 ---------------- */
export function MidReview() {
  const a = api(), S = a.S, u = a.curU(), mgr = a.mrMgr(u), L = a.mrList(), y = a.planYear(), c = a.compute(), d = a.dOf;
  const el = Math.max(0, Math.min(1, (d(a.TODAY_S) - d(y + '-01-01')) / (d(y + '-12-31') - d(y + '-01-01'))));
  const v = L.find(x => x.id === a.mrSel) || L[0], K = (S.kpis || []).filter(k => !k.archived).map(k => ({ k, r: a.kpiCalc(k) })), mrAll = a.mrAll;
  const behind = K.filter(x => x.r.ach != null && x.r.ach < .6).sort((x, z) => x.r.ach - z.r.ach), nom = K.filter(x => x.r.ach == null);
  const cmp = v ? K.map(({ k, r }) => { const o = v.kpis.find(z => z.id === k.id); return { k, r, o, chg: !o ? 'new' : JSON.stringify([o.target, o.tq]) !== JSON.stringify([k.target, k.tq]) ? 'chg' : '' }; }) : [];
  const gone = v ? v.kpis.filter(o => !K.some(x => x.k.id === o.id)) : [], iAdd = v ? a.INITS.filter(i => !v.inits.some(z => z.id === i.id)) : [], iGone = v ? v.inits.filter(z => !a.INITS.some(i => i.id === z.id)) : [];
  const shown = cmp.filter(x => x.chg || mrAll);
  return (
    <>
      <Ph t="مراجعة الخطة منتصف المدة" scr="MR-01" p="احفظ نسخة مؤرّخة من الخطة قبل أي تعديل، وقارن المخطط بالمنجز، وتابع ما تغيّر بين النسخ">{mgr && <button className="btn pri" data-act="mr-snap">حفظ نسخة مؤرّخة الآن</button>}</Ph>
      <div className="stats"><Stat v={a.pct(el, 0)} l={'من سنة الخطة ' + y + ' انقضت'} /><Stat v={a.pct(c.org.P, 0)} l="المخطط له حتى اليوم" />
        <Stat v={a.pct(c.org.A, 0)} l="المنجز الفعلي" color={c.org.A >= c.org.P * .9 ? 'var(--ok)' : 'var(--warn)'} /><Stat v={behind.length} l="مؤشر دون 60% من مستهدفه" color={behind.length ? 'var(--over)' : 'var(--ok)'} /></div>
      <div className="grid g2"><div className="card"><h2>المخطط مقابل المنجز حسب البُعد</h2>{(c.pers || []).map(p => { const pp = a.PERS.find(x => x.id === p.id) || { name: p.id }; return (
        <div className="mr-row" key={p.id}><span>{pp.name}</span><div className="mr-bars"><div className="bar"><i style={{ width: (p.P || 0) * 100 + '%', background: 'var(--idle)' }} /></div><div className="bar"><i style={{ width: (p.A || 0) * 100 + '%' }} /></div></div><small className="muted">{N(a.pct(p.A, 0))} / {N(a.pct(p.P, 0))}</small></div>); })}
        <p className="note" style={{ margin: '8px 0 0' }}>الشريط الرمادي المخطط له حتى اليوم، والملون المنجز الفعلي.</p></div>
        <div className="card"><h2>مرشحة للمراجعة <small>المؤشرات الأبعد عن مستهدفها{nom.length ? <> · و{N(nom.length)} لم تُقس بعد</> : ''}</small></h2><div className="list">
          {behind.slice(0, 8).map(({ k, r }) => <div className="it" key={k.id}><span><b>{k.t}</b><span className="sub">{a.deptName(k.dept)} · المستهدف {a.kfmtN(k.target, k)} · المتحقق {a.kfmtN(r.actual, k)}</span></span><H html={a.achBar(r.ach)} /></div>)}
          {!behind.length && <p className="muted">كل المؤشرات المقيسة فوق 60%.</p>}</div></div></div>
      <div className="card"><h2>النسخ المؤرّخة <small>{N(L.length)}</small></h2>{L.length ? <div className="tbl-wrap"><table><thead><tr><th>النسخة</th><th>التاريخ</th><th>بواسطة</th><th>المنجز وقتها</th><th></th></tr></thead><tbody>
        {L.map(x => { const on = v && v.id === x.id; return <tr key={x.id} className={on ? 'mr-on' : ''}><td><b>{x.label}</b>{x.note && <span className="sub">{x.note}</span>}</td><td>{a.fmtD(x.at)}</td><td>{a.uName(x.by)}</td><td>{N(a.pct(x.org && x.org.A, 0))} من {N(a.pct(x.org && x.org.P, 0))}</td><td><button className={'btn ' + (on ? 'pri' : '')} data-act="mr-sel" data-id={x.id}>مقارنة بالحالية</button></td></tr>; })}
      </tbody></table></div> : <p className="muted" style={{ margin: 0 }}>لا نسخ بعد. {mgr ? 'احفظ نسخة قبل أول تعديل على المستهدفات.' : ''}</p>}</div>
      {v && <div className="card"><h2>المقارنة: «{v.label}» والخطة الحالية <small>{N(cmp.filter(x => x.chg === 'chg').length)} مستهدف تغيّر · {N(cmp.filter(x => x.chg === 'new').length)} مؤشر جديد · {N(gone.length)} حُذف · المبادرات +{N(iAdd.length)} / −{N(iGone.length)}</small></h2>
        <div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>المستهدف في النسخة</th><th>المستهدف الآن</th><th>المتحقق وقتها</th><th>المتحقق الآن</th><th>التغيير</th></tr></thead><tbody>
          {shown.map(({ k, r, o, chg }) => <tr key={k.id}><td>{k.t}<span className="sub">{k.id}</span></td><td>{o ? a.kfmtN(o.target, k) : '—'}</td><td><b>{a.kfmtN(k.target, k)}</b></td><td>{o ? a.kfmtN(o.actual, k) : '—'}</td><td>{a.kfmtN(r.actual, k)}</td>
            <td>{chg === 'new' ? <H html={a.g15Pill('جديد', 'var(--brand)')} /> : chg === 'chg' ? <H html={a.g15Pill('عُدّل', 'var(--orange)')} /> : <span className="muted">—</span>}</td></tr>)}
          {!shown.length && <tr><td colSpan="6" className="muted">لم يتغير أي مستهدف منذ هذه النسخة.</td></tr>}
          {gone.map(o => <tr key={'g' + o.id}><td>{o.t}<span className="sub">{o.id}</span></td><td>{o.target ?? '—'}</td><td>—</td><td>{o.actual ?? '—'}</td><td>—</td><td><H html={a.g15Pill('حُذف', 'var(--over)')} /></td></tr>)}
        </tbody></table></div>
        <label className="qr-chk" style={{ marginTop: 8 }}><input type="checkbox" data-act="mr-all" key={'all' + mrAll} defaultChecked={mrAll} /> عرض كل المؤشرات لا المتغير فقط</label></div>}
    </>
  );
}

/* ---------------- قياس الأثر IM-01 ---------------- */
export function Impact() {
  const a = api(), u = a.curU(), mgr = a.imMgr(u), ed = mgr || ['head', 'member'].includes(u.role), ext = ['board', 'donor'].includes(u.role), tab = a.imTab;
  const I = a.imInds().filter(x => !['head', 'member'].includes(u.role) || a.uDepts(u).includes(x.dept) || mgr), St = a.imStories().filter(s => !ext || s.status === 'approved');
  const meas = I.filter(x => a.imChange(x) != null), ach = meas.map(a.imAch).filter(x => x != null);
  return (
    <>
      <Ph t="قياس الأثر" scr="IM-01" p="ما تغيّر فعلًا لدى المستفيدين: قياس قبلي وبعدي لكل برنامج، وقصص نجاح موثقة بموافقة أصحابها">
        {ed && !ext && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className={'btn ' + (tab === 'ind' ? 'pri' : '')} data-act="im-new">+ مؤشر أثر</button><button className={'btn ' + (tab === 'story' ? 'pri' : '')} data-act="im-snew">+ قصة نجاح</button></div>}</Ph>
      <div className="stats"><Stat v={I.length} l="مؤشر أثر" /><Stat v={meas.length} l="قِيس قبلي وبعدي" /><Stat v={a.pct(ach.length ? a.avg(ach.map(x => Math.min(1, x))) : null, 0)} l="متوسط تحقق المستهدف" /><Stat v={St.filter(s => s.status === 'approved').length} l="قصة نجاح معتمدة" /></div>
      <div className="qr-tabs" role="tablist">{[['ind', 'مؤشرات الأثر'], ['story', 'قصص النجاح']].map(([k, l]) => <button key={k} className={'btn ' + (tab === k ? 'pri' : '')} role="tab" aria-selected={tab === k} data-act="im-tab" data-t={k}>{l}</button>)}</div>
      {tab === 'story' ? <>
        <div className="im-stories">{St.map(s => (
          <article className="card im-story" key={s.id}><span className="im-q">{a.awLabel(s.q)} · {a.deptName(s.dept)}</span><h3>{s.t}</h3><p>{s.body}</p>
            <footer><span className="muted">{s.who || 'مستفيد'}</span><H html={a.g15Pill(a.IM_ST[s.status], s.status === 'approved' ? 'var(--ok)' : 'var(--warn)')} />
              {!ext && mgr && s.status !== 'approved' && <button className="btn pri" data-act="im-app" data-id={s.id}>اعتماد للنشر</button>}
              {!ext && a.imCanDept(s.dept, u) && (s.status !== 'approved' || mgr) && <button className="btn" data-act="im-sedit" data-id={s.id}>تعديل</button>}</footer></article>))}
          {!St.length && <div className="card empty"><p className="muted" style={{ margin: 0 }}>لا قصص بعد.</p></div>}</div>
        <p className="note">القصص المعتمدة تدخل تلقائيًا في التقرير الربعي لربعها، وفي التقرير السنوي. لا تُنشر قصة دون موافقة المستفيد، ويُستخدم اسم مستعار عند الحاجة.</p></>
      : <div className="card"><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>الفئة المستفيدة</th><th>قبل</th><th>بعد</th><th>التغير</th><th>تحقق المستهدف</th></tr></thead><tbody>
          {I.map(x => { const c = a.imChange(x), ini = a.INITS.find(i => i.id === x.init), click = !ext && a.imCanDept(x.dept, u); return (
            <tr key={x.id} {...(click ? { className: 'click', 'data-act': 'im-edit', 'data-id': x.id } : {})}><td><b>{x.t}</b><span className="sub">{a.deptName(x.dept)}{ini ? ' · ' + ini.t : ''}{x.method ? ' · ' + x.method : ''}</span></td>
              <td>{x.pop || '—'}{x.n ? <span className="sub">العينة {N(x.n)}</span> : null}</td><td>{a.imFmt(a.numOr(x.pre), x)}</td><td>{a.imFmt(a.numOr(x.post), x)}</td>
              <td>{c == null ? <span className="muted">لم يُقس بعد</span> : <b style={{ color: (c > 0) === (x.dir !== 'down') ? 'var(--ok)' : 'var(--bad)' }}>{c > 0 ? '+' : ''}{a.imFmt(c, x)}</b>}</td><td style={{ minWidth: 140 }}><H html={a.achBar(a.imAch(x))} /></td></tr>); })}
          {!I.length && <tr><td colSpan="6" className="muted">لا مؤشرات أثر بعد.</td></tr>}
        </tbody></table></div>
        <p className="note" style={{ margin: '10px 0 0' }}>مؤشر الأثر يقيس التغير على المستفيد نفسه: قياس قبل البرنامج وقياس بعده بالأداة نفسها. تحقق المستهدف = (بعد − قبل) ÷ (المستهدف − قبل).</p></div>}
    </>
  );
}
