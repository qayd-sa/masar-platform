// لوحة المؤشرات بـReact. الأرقام من نموذج المنصة نفسه (dashModel)، والتصفية تبقى في dashF كما هي.
// قوائم التصفية غير متحكَّم بها: المنصة تقرأ القيمة عند التغيير ثم تعيد العرض، وReact يبني القائمة بالقيمة الجديدة.
import { api, Legacy, AchBar, KPill, DualBar, Donut, MiniBars, sum, N, HelpBtn } from './common.jsx';

const STAFF_WEEK = ['admin', 'exec', 'sup', 'head', 'auditor'];

export default function Dash() {
  const a = api(); const u = a.curU();
  if (u.role === 'member') return <><Legacy html={a.awBanner()} /><MemberDash /><Legacy html={a.qrBanner()} /></>;
  const ext = ['board', 'donor'].includes(u.role), sc = a.dashScope(), D = a.dashModel(sc), st = a.S.strategy || {}, dashF = a.dashF;
  const code = { admin: 'A-00', exec: 'E-00', sup: 'S-00', head: 'D-00', auditor: 'R-00', board: 'P-00', donor: 'P-00' }[u.role] || '';
  const KC = a.KST_COLOR, pct = a.pct;
  const missingAll = sum(D.dRows.map(r => r.missing));
  const color = (v, f, map) => (v == null ? 'var(--muted)' : map[f(v)]);
  return (
    <>
      <div className="ph">
        <div><h1>لوحة المؤشرات الاستراتيجية<span className="scr">{code}</span><HelpBtn /></h1>
          <p className="ctx">{st.name || 'الخطة الاستراتيجية'} · {sc.label} · قراءة حية حتى {a.fmtG(a.TODAY, { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
        {!ext && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="field"><label htmlFor="dfP">البُعد</label>
              <select id="dfP" key={'p-' + dashF.p} defaultValue={dashF.p}><option value="all">كل الأبعاد</option>{a.PERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="field"><label htmlFor="dfD">الإدارة</label>
              <select id="dfD" key={'d-' + dashF.dept} defaultValue={dashF.dept}><option value="all">{u.role === 'head' ? 'كل إداراتي' : 'كل الإدارات'}</option>{(sc.depts || a.DEPTS.map(d => d.id)).map(d => <option key={d} value={d}>{a.deptName(d)}</option>)}</select></div>
            <button className="btn no-print" data-act="dash-print">طباعة / PDF</button>
          </div>
        )}
      </div>
      <div className="grid g4">
        <div className="card"><h2>مؤشر الأداء الاستراتيجي</h2>
          <div className="rv-big" style={{ fontSize: 40, fontWeight: 800, color: color(D.idx, a.stOfK, KC) }}>{D.idx == null ? '—' : N(pct(D.idx, 0))}</div>
          <div className="muted" style={{ fontSize: 12 }}>متوسط إنجاز المؤشرات بأوزان الأبعاد{D.idx == null ? ' · لا قيم معتمدة بعد' : ''}</div></div>
        <div className="card"><h2>الالتزام التشغيلي</h2>
          <div className="rv-big" style={{ fontSize: 40, fontWeight: 800, color: color(D.opC, a.stOfC, a.STATUS_COLOR) }}>{D.opC == null ? '—' : N(pct(D.opC, 0))}</div>
          <div className="muted" style={{ fontSize: 12 }}>المنجز {N(pct(D.opA))} من المخطط له {N(pct(D.opP))} في الأنشطة الجارية</div></div>
        <div className="card"><h2>حالة المؤشرات</h2>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Donut size={120} label="مؤشرًا" parts={[{ v: D.cnt.ontrack, col: KC.ontrack, t: a.KST.ontrack }, { v: D.cnt.slight, col: KC.slight, t: a.KST.slight }, { v: D.cnt.late, col: KC.late, t: a.KST.late }, { v: D.cnt.notyet + D.cnt.nodef, col: 'var(--line)', t: 'لم يُقس' }]} />
            <div className="legend" style={{ flexDirection: 'column', alignItems: 'flex-start', fontSize: 12 }}>
              <span><i style={{ background: KC.ontrack }} />محقق {N(D.cnt.ontrack)}</span><span><i style={{ background: KC.slight }} />قريب {N(D.cnt.slight)}</span>
              <span><i style={{ background: KC.late }} />دون المستهدف {N(D.cnt.late)}</span><span><i style={{ background: 'var(--line)' }} />لم يُقس {N(D.cnt.notyet + D.cnt.nodef)}</span>
            </div>
          </div></div>
        <div className="card"><h2>{ext ? 'ملخص التنفيذ' : 'بانتظار القرار'}</h2>
          {ext ? (
            <div className="list" style={{ fontSize: 13 }}>
              <div className="it"><span>المبادرات</span><b>{N(D.inits.length)}</b></div>
              <div className="it"><span>الأنشطة الجارية</span><b>{N(D.acts.filter(x => x.st !== 'notyet').length)}</b></div>
              <div className="it"><span>مكتملة</span><b>{N(D.acts.filter(x => x.st === 'complete').length)}</b></div>
            </div>
          ) : (
            <div className="list" style={{ fontSize: 13 }}>
              <a className="it" href="#kpis"><span>قيم مؤشرات بانتظار الاعتماد</span><b>{N(D.pendKV.length)}</b></a>
              <a className="it" href="#review"><span>شواهد بانتظار المراجعة</span><b>{N(D.pendEv.length)}</b></a>
              <div className="it"><span>فترات قياس بلا قيمة</span><b style={{ color: missingAll ? 'var(--bad)' : 'inherit' }}>{N(missingAll)}</b></div>
            </div>
          )}</div>
      </div>
      {/* المحتوى الرئيسي أولًا، ثم التنبيهات وبطاقة البداية */}
      <Legacy html={a.startCard()} />
      <Legacy html={a.awBanner()} />
      <Legacy html={a.qrBanner()} />
      {STAFF_WEEK.includes(u.role) && <WeekTasks />}
      <div className="card"><h2>الأبعاد</h2><div className="grid g5">
        {D.pers.map(x => (
          <div className="pcard" key={x.p.id} style={{ '--pc': x.p.color }}>
            <div className="t">{x.p.name}<span className="chip">{x.ks.length} مؤشر</span></div>
            <div className="v" style={{ color: x.kAch == null ? 'var(--muted)' : KC[a.stOfK(x.kAch)] }}>{x.kAch == null ? '—' : N(pct(x.kAch, 0))}</div>
            <div className="m">إنجاز المؤشرات</div>
            {x.A != null && <><DualBar A={x.A} P={x.P} col={x.p.color} /><div className="m">الأنشطة: {N(pct(x.A, 0))} من مخطط {N(pct(x.P, 0))}</div></>}
          </div>
        ))}
      </div></div>
      {!ext && D.risks.length ? <div className="split"><Goals D={D} /><Risks D={D} /></div> : <Goals D={D} />}
      <div className="card"><h2>المؤشرات <small>{N(D.kp.length)}</small>{!ext && <> <a className="btn" href="#kpis" style={{ marginInlineStart: 'auto' }}>السجل الكامل</a></>}</h2>
        <div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>الإدارة</th><th>المستهدف حتى الآن</th><th>الفعلي</th><th style={{ minWidth: 170 }}>الإنجاز</th><th>الحالة</th></tr></thead><tbody>
          {[...D.kp].sort((x, y) => (x.ach ?? 9) - (y.ach ?? 9)).map(c => (
            <tr className="click" data-act="kpi-open" data-id={c.k.id} key={c.k.id}>
              <td><b>{c.k.t}</b><span className="sub">{c.k.id} · {a.KFREQ[c.k.freq] || ''}</span></td><td>{c.k.dept ? a.deptName(c.k.dept) : '—'}</td>
              <td>{a.kfmtN(c.target, c.k)}</td><td><b>{a.kfmtN(c.actual, c.k)}</b></td><td><AchBar x={c.ach} /></td><td><KPill st={c.st} /></td>
            </tr>
          ))}
          {!D.kp.length && <tr><td colSpan="6" className="muted">لا مؤشرات في هذا النطاق.</td></tr>}
        </tbody></table></div></div>
      {!ext && (
        <div className="card"><h2>الإدارات <small>المؤشرات والأنشطة والمهام والشواهد</small></h2>
          <div className="tbl-wrap"><table><thead><tr><th>الإدارة</th><th style={{ minWidth: 150 }}>إنجاز المؤشرات</th><th style={{ minWidth: 150 }}>الالتزام التشغيلي</th><th style={{ minWidth: 130 }}>مهام مستحقة منجزة</th><th>مهام متأخرة</th><th>شواهد بانتظار المراجعة</th><th>فترات بلا قياس</th></tr></thead><tbody>
            {D.dRows.map(r => {
              const click = ['admin', 'exec', 'sup', 'auditor'].includes(u.role);
              return (
                <tr key={r.d} {...(click ? { className: 'click', 'data-act': 'dept-open', 'data-id': r.d } : {})}>
                  <td><b>{a.deptName(r.d)}</b><span className="sub">{N(r.nK)} مؤشر</span></td>
                  <td><AchBar x={r.kAch} /></td>
                  <td>{r.C == null ? <span className="muted">—</span> : <AchBar x={Math.min(1.5, r.C)} col={a.STATUS_COLOR[a.stOfC(r.C)]} />}</td>
                  <td><AchBar x={r.tasks} col="var(--brand)" /></td>
                  <td>{r.overdue ? <b style={{ color: 'var(--over)' }}>{N(r.overdue)}</b> : N(0)}</td>
                  <td>{N(r.pendEv)}</td>
                  <td>{r.missing ? <b style={{ color: 'var(--bad)' }}>{N(r.missing)}</b> : N(0)}</td>
                </tr>
              );
            })}
          </tbody></table></div></div>
      )}
      <div className="card"><h2>المبادرات <small>إنجاز الأنشطة مقابل المخطط له</small></h2>
        {D.inits.map(x => (
          <div className="hbar" key={x.i.id} style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,2fr) auto' }}>
            <span><b>{x.i.t}</b><br /><span className="muted" style={{ fontSize: 11.5 }}>{a.deptName(x.i.d)} · {N(x.n)} نشاط{x.late ? <> · <b style={{ color: 'var(--bad)' }}>{N(x.late)} متأخر</b></> : ''}</span></span>
            <DualBar A={x.A || 0} P={x.P || 0} /><span className="num">{pct(x.A, 0)}</span>
          </div>
        ))}
        {!D.inits.length && <p className="muted">لا مبادرات في هذا النطاق.</p>}
      </div>
      {D.trend.length > 1 && <div className="card"><h2>اتجاه الالتزام التشغيلي <small>من اللقطات المقفلة</small></h2><MiniBars list={D.trend} /></div>}
      <p className="note hint">مؤشر الأداء الاستراتيجي يُحسب من قيم المؤشرات المعتمدة فقط (إنجاز كل مؤشر بحد 100%، ثم متوسط البُعد، ثم أوزان الأبعاد). الالتزام التشغيلي من الشواهد المقبولة للأنشطة. {ext ? '' : 'اضغط أي مؤشر أو نشاط لتفاصيله.'}</p>
    </>
  );
}

function Goals({ D }) {
  const a = api();
  return (
    <div className="card"><h2>الأهداف الاستراتيجية <small>إنجاز مؤشرات كل هدف</small></h2>
      <div className="tbl-wrap"><table><thead><tr><th>الهدف</th><th>البُعد</th><th>المؤشرات</th><th style={{ minWidth: 180 }}>الإنجاز</th></tr></thead><tbody>
        {D.goals.map(x => (
          <tr key={x.g.id}>
            <td><b>{x.g.id}</b> {x.g.t}</td><td>{(a.persById(x.g.p) || {}).name || ''}</td>
            <td>{x.ks.length ? x.ks.map(c => <span key={c.k.id} className="click" data-act="kpi-open" data-id={c.k.id} style={{ cursor: 'pointer', display: 'inline-block', margin: 2 }}><KPill st={c.st} suffix={c.k.id} /></span>) : <span className="muted">—</span>}</td>
            <td><AchBar x={x.ach} /></td>
          </tr>
        ))}
      </tbody></table></div></div>
  );
}

function Risks({ D }) {
  const a = api();
  return (
    <div className="card" style={{ borderColor: 'var(--bad)' }}><h2>يحتاج انتباهًا <small>{N(D.risks.length)}</small></h2>
      <div className="list">{D.risks.slice(0, 12).map((r, i) => (
        <div key={i} className="it click" data-act={r.act} data-id={r.id} style={{ cursor: 'pointer' }}>
          <span><b>{r.n}</b><span className="sub muted">{r.t} · {a.deptName(r.d)}</span></span>
          <span className="num" style={{ color: 'var(--bad)' }}>{r.v == null ? '—' : a.pct(r.v, 0)}</span>
        </div>
      ))}</div></div>
  );
}

function WeekTasks() {
  const a = api(); const u = a.curU(), S = a.S, T = a.TODAY_S;
  const ws = a.plWeekStart(0), we = a.addD(ws, 6), deps = u.role === 'head' ? a.uDepts(u) : null;
  const inScope = t => t.status !== 'proposed' && t.status !== 'rejected' && (!deps || deps.includes(t.dept));
  const wk = S.tasks.filter(t => inScope(t) && t.due >= ws && t.due <= we), late = S.tasks.filter(t => inScope(t) && t.status === 'open' && t.due < T);
  const dn = wk.filter(t => t.status === 'done').length;
  const rows = [...late, ...wk.filter(t => t.status === 'open')].sort((x, y) => x.due.localeCompare(y.due));
  const byDept = (deps || a.DEPTS.map(d => d.id)).map(d => ({ d, w: wk.filter(t => t.dept === d).length, dn: wk.filter(t => t.dept === d && t.status === 'done').length, l: late.filter(t => t.dept === d).length })).filter(x => x.w || x.l);
  return (
    <div className="card"><h2>مهام الأسبوع الحالي <small>{a.fmtD(ws)} – {a.fmtD(we)} · {deps ? 'إداراتي' : 'كل الإدارات'}</small></h2>
      <div className="md-wk"><div><b>{N(wk.length)}</b><span>تستحق هذا الأسبوع</span></div><div><b style={{ color: 'var(--ok)' }}>{N(dn)}</b><span>أُنجزت</span></div><div><b>{N(wk.length - dn)}</b><span>مفتوحة</span></div><div><b style={{ color: 'var(--over)' }}>{N(late.length)}</b><span>متأخرة من قبل</span></div></div>
      <div className="split" style={{ marginTop: 10 }}>
        <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>الإدارة</th><th>المكلّف</th><th>الاستحقاق</th></tr></thead><tbody>
          {rows.slice(0, 10).map(t => (
            <tr className="click" data-act="md-task" data-id={t.id} key={t.id}><td><b>{t.title}</b></td><td>{a.deptName(t.dept)}</td><td>{a.uName(t.asg) || t.owner || '—'}</td><td>{t.due < T ? <span style={{ color: 'var(--over)' }}>{a.fmtD(t.due)}</span> : a.fmtD(t.due)}</td></tr>
          ))}
          {!rows.length && <tr><td colSpan="4" className="muted">لا مهام مفتوحة هذا الأسبوع.</td></tr>}
        </tbody></table></div>
        <div className="list" style={{ fontSize: 13 }}>
          {byDept.map(x => <div className="it" key={x.d}><span>{a.deptName(x.d)}</span><span>{N(x.dn)}/{N(x.w)}{x.l ? <> · <span style={{ color: 'var(--over)' }}>{N(x.l)} متأخرة</span></> : ''}</span></div>)}
          {!byDept.length && <span className="muted">لا مهام هذا الأسبوع.</span>}
        </div>
      </div></div>
  );
}

function MemberDash() {
  const a = api(); const u = a.curU(), S = a.S, T = a.TODAY_S;
  const mine = S.tasks.filter(t => t.status !== 'proposed' && t.status !== 'rejected' && [t.asg, ...(t.collab || []), ...(t.sup || [])].includes(u.id));
  const open = mine.filter(t => t.status === 'open'), od = open.filter(t => a.tState(t) === 'overdue'), week = open.filter(t => t.due <= a.addD(T, 7) && t.due >= T);
  const ys = a.tStats(mine.filter(t => t.due <= T && t.due.slice(0, 4) === T.slice(0, 4))), ks = (S.kpis || []).filter(k => k.owner === u.id && !k.archived).map(a.kpiCalc);
  const files = sum(mine.map(t => (t.files || []).filter(f => !f.replaced).length));
  const prio = [...od, ...open.filter(t => !od.includes(t))].slice(0, 10);
  const months = a.taskMonths().filter(m => m <= a.CUR_M).slice(-6).map(m => { const s = a.tStats(mine.filter(t => a.mKey(t.due) === m)); return { l: a.mShort(m), C: s.total ? s.done / s.total : 0 }; });
  return (
    <>
      <div className="ph"><div><h1>لوحتي<span className="scr">M-00</span><HelpBtn /></h1><p className="ctx">{u.name} · {u.title || ''} · {a.deptName(u.dept)}</p></div></div>
      <Legacy html={a.startCard()} />
      <div className="stats">
        <div className="stat"><span className="v">{N(open.length)}</span><span className="l">مهام مفتوحة</span></div>
        <div className="stat"><span className="v" style={{ color: 'var(--over)' }}>{N(od.length)}</span><span className="l">متأخرة</span></div>
        <div className="stat"><span className="v">{N(week.length)}</span><span className="l">تستحق خلال 7 أيام</span></div>
        <div className="stat"><span className="v">{ys.total ? N(Math.round(ys.done / ys.total * 100) + '%') : '—'}</span><span className="l">إنجاز المستحق هذه السنة</span></div>
        <div className="stat"><span className="v">{N(files)}</span><span className="l">شواهد مرفوعة</span></div>
      </div>
      <div className="split">
        <div className="card"><h2>الأولويات <small>المتأخر ثم الأقرب استحقاقًا</small></h2>
          <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>المكلّف</th><th>الاستحقاق</th><th>المصدر</th><th>الحالة</th></tr></thead>
            <tbody dangerouslySetInnerHTML={{ __html: prio.map(t => a.taskRow(t, [])).join('') || '<tr><td colspan="5" class="muted">لا مهام مفتوحة.</td></tr>' }} /></table></div>
          <a className="btn" href="#mywork" style={{ marginTop: 10 }}>كل مهامي</a></div>
        <div className="card"><h2>إنجازي حسب الشهر</h2><MiniBars list={months} /></div>
      </div>
      {ks.length > 0 && (
        <div className="card"><h2>مؤشراتي</h2><div className="tbl-wrap"><table><thead><tr><th>المؤشر</th><th>المستهدف</th><th>الفعلي</th><th style={{ minWidth: 160 }}>الإنجاز</th><th>الحالة</th></tr></thead><tbody>
          {ks.map(c => <tr className="click" data-act="kpi-open" data-id={c.k.id} key={c.k.id}><td><b>{c.k.t}</b></td><td>{a.kfmtN(c.target, c.k)}</td><td>{a.kfmtN(c.actual, c.k)}</td><td><AchBar x={c.ach} /></td><td><KPill st={c.st} /></td></tr>)}
        </tbody></table></div></div>
      )}
    </>
  );
}
