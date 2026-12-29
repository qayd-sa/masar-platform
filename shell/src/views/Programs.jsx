// المرحلة 35: البرامج والمشاريع، والمانحون وطلبات الدعم، والأندية، والاستثمار الاجتماعي، وبطاقات الوصف الوظيفي.
// الحساب والحفظ والصلاحيات وتوليد المهام في المنصة (index.html، المرحلة 35)، وهنا العرض فقط.
import { useState } from 'react';
import { api, N, Stat, Ph, AchBar } from './common.jsx';

const Pill = ({ t, c }) => <span className="pill" style={{ color: c, background: `color-mix(in srgb,${c} 13%,transparent)` }}>{t}</span>;
const Tabs = ({ list, on, act }) => <div className="qr-tabs" role="tablist">{list.map(([k, l]) => <button key={k} className={'btn ' + (on === k ? 'pri' : '')} role="tab" aria-selected={on === k} data-act={act} data-t={k}>{l}</button>)}</div>;
const Table = ({ heads, children, empty }) => <div className="tbl-wrap"><table><thead><tr>{heads.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{Array.isArray(children) && !children.length ? <tr><td colSpan={heads.length} className="muted">{empty}</td></tr> : children}</tbody></table></div>;
const Empty = ({ t, children }) => <div className="card empty"><p className="muted" style={{ margin: 0 }}>{t}</p>{children}</div>;
const Due = ({ d }) => { const a = api(); return <span style={d < a.TODAY_S ? { color: 'var(--over)', fontWeight: 700 } : undefined}>{d < a.TODAY_S ? 'متأخر · ' : d === a.TODAY_S ? 'اليوم · ' : ''}{a.fmtD(d)}</span>; };

/* ---------------- البرامج PR-01 ---------------- */
export function Programs() {
  const a = api(), p = a.pgSel.id && a.pgById(a.pgSel.id), [st, setSt] = useState('open');
  if (p) return <Program p={p} />;
  const u = a.curU(), S = a.S, L = (S.programs || []).filter(Boolean), open = x => !['done', 'stopped'].includes(x.stage);
  const lit = x => (a.pgLight(x) || [])[0], F = { open, run: x => x.stage === 'run', risk: x => ['متعثر', 'يحتاج متابعة'].includes(lit(x)), gate: x => !!x.req, all: () => true }, rows = L.filter(F[st]);
  const pick = k => ({ onPick: () => setSt(st === k ? 'open' : k), on: st === k });
  const les = L.flatMap(x => (x.les || []).map(l => ({ l, x }))).reverse();
  return (
    <>
      <Ph t="البرامج والمشاريع" scr="PR-01" ctx={`${L.filter(open).length} برنامج قائم`} p="كل برنامج يمر بمراحل ثابتة: الفكرة، ثم الميثاق والتخطيط، ثم التنفيذ، ثم الإغلاق، ثم قياس ما بعد المشروع. لا ينتقل إلى المرحلة التالية قبل اكتمال بنود البوابة. وعند الانطلاق تتحول الخطة إلى مهام للإدارات.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{a.pgNew(u) && <button className="btn pri" data-act="pg-new">برنامج جديد</button>}{a.mgr5(u) && <button className="btn" data-act="pg-import">استيراد ملف بيانات</button>}</div></Ph>
      <div className="stats"><Stat v={L.filter(F.run).length} l="قيد التنفيذ" {...pick('run')} /><Stat v={L.filter(F.risk).length} l="تحتاج متابعة" color="var(--over)" {...pick('risk')} /><Stat v={L.filter(F.gate).length} l="بانتظار قرار البوابة" color="var(--warn)" {...pick('gate')} />
        <Stat v={a.sar(L.filter(open).reduce((s, x) => s + (+x.budget || 0), 0))} l="موازنة البرامج القائمة" /><Stat v={L.reduce((s, x) => s + (+(x.ben || {}).uniq || 0), 0)} l="مستفيد فريد مسجل" /></div>
      <div className="card"><h2>البرامج {st !== 'open' ? <button className="btn" onClick={() => setSt('open')}>عرض كل البرامج القائمة</button> : L.some(x => !open(x)) && <button className="btn" onClick={() => setSt('all')}>إظهار المكتملة والموقوفة</button>}</h2>
        <Table heads={['البرنامج', 'المرحلة', 'الإنجاز', 'المدة', 'الموازنة', 'المدير']} empty={L.length ? 'لا برامج بهذه الحالة.' : 'لا برامج بعد. ابدأ بإضافة برنامج.'}>
          {rows.map(x => { const g = a.pgProg(x), l = a.pgLight(x); return (
            <tr key={x.id} className="click" data-act="pg-open" data-id={x.id}><td><b>{x.name}</b><span className="sub">{a.deptName(x.dept)}{a.pgFund(x) ? ' · ' + a.pgFund(x) : ''}</span></td>
              <td>{a.PG_ST[x.stage]}{x.req && <span className="sub">بانتظار القرار</span>}{l && <div><Pill t={l[0]} c={l[1]} /></div>}</td>
              <td style={{ minWidth: 130 }}>{['idea', 'charter'].includes(x.stage) ? <span className="muted">لم يبدأ</span> : <AchBar x={g.A} col="var(--brand)" />}</td>
              <td>{x.start ? <>{a.fmtD(x.start)} – {x.end ? a.fmtD(x.end) : ''}</> : '—'}</td><td>{x.budget ? a.sar(x.budget) : '—'}</td><td>{a.uName(x.manager)}</td></tr>); })}</Table></div>
      {les.length > 0 && <div className="card"><h2>الدروس المستفادة <small>من كل البرامج</small></h2><div className="list">{les.slice(0, 8).map(({ l, x }, i) => <div className="it" key={i}><span><b>{l.t}</b><span className="sub">{l.rec ? l.rec + ' · ' : ''}{x.name}</span></span><span className="tag">{l.kind === 'win' ? 'نجاح يُكرر' : 'تحسين مطلوب'}</span></div>)}</div></div>}
    </>
  );
}

function Program({ p }) {
  const a = api(), u = a.curU(), ed = a.pgEdit(p, u), gate = a.pgGate(u), pe = a.pgPlanEdit(p, u), tab = a.pgSel.tab, l = a.pgLight(p), i = a.PG_FLOW.indexOf(p.stage), ck = a.pgCk(p), ready = ck.every(c => c.ok), over = ['done', 'stopped'].includes(p.stage);
  const next = a.PG_ST[a.PG_FLOW[i + 1]];
  return (
    <>
      <Ph t={p.name} ctx={[a.deptName(p.dept), p.start && a.fmtD(p.start) + ' – ' + (p.end ? a.fmtD(p.end) : ''), p.budget ? a.sar(p.budget) : '', p.manager ? 'المدير: ' + a.uName(p.manager) : ''].filter(Boolean).join(' · ')} p="البنود المعلّمة «آليًا» تتحقق منها المنصة من بيانات البرنامج نفسها، والباقي يؤكده مدير البرنامج.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" data-act="pg-back">كل البرامج</button>{ed && !over && <button className="btn" data-act="pg-edit" data-id={p.id}>تعديل البطاقة</button>}{ed && p.stage === 'run' && !p.hold && <button className="btn" data-act="pg-wk" data-id={p.id}>تحديث الأسبوع</button>}</div></Ph>
      <ol className="pg-flow" aria-label="مراحل البرنامج">{a.PG_FLOW.map((k, n) => <li key={k} className={n < i ? 'ok' : n === i ? 'on' : ''} aria-current={n === i ? 'step' : undefined}>{a.PG_ST[k]}</li>)}</ol>
      {p.stage === 'stopped' && <p className="note">أُوقف البرنامج. السبب: {((p.gates || []).filter(g => g.dec === 'stop').pop() || {}).note}</p>}
      {l && l[0] === 'متعثر' && <div className="card pg-red"><b>البرنامج متعثر.</b> {p.treat ? <>خطة المعالجة: {p.treat}</> : 'اكتب خطة المعالجة قبل التقرير القادم.'} {ed && <button className="btn" data-act="pg-treat" data-id={p.id}>{p.treat ? 'تحديث المعالجة' : 'كتابة خطة المعالجة'}</button>}</div>}
      <Tabs act="pg-tab" on={tab} list={[['card', 'الحالة والبوابة'], ['plan', 'الخطة'], ['outs', 'المخرجات والتوثيق'], ['risk', 'المخاطر والتغيير'], ['ben', 'المستفيدون والقياس'], ['close', 'التقرير والدروس']]} />
      {tab === 'card' && <Card p={p} {...{ a, ed, gate, ck, ready, next, over, l }} />}
      {tab === 'plan' && <Plan p={p} {...{ a, pe }} />}
      {tab === 'outs' && <Outs p={p} {...{ a, ed, pe }} />}
      {tab === 'risk' && <Risk p={p} {...{ a, ed, gate, over }} />}
      {tab === 'ben' && <Ben p={p} {...{ a, ed }} />}
      {tab === 'close' && <Close p={p} {...{ a, ed }} />}
    </>
  );
}
function Card({ p, a, ed, gate, ck, ready, next, over, l }) {
  const g = a.pgProg(p), sp = a.pgSpent(p), wk = (p.wk || []).slice(-3).reverse(), T = a.S.tasks.filter(t => t.prog === p.id && t.status === 'open').sort((x, y) => x.due.localeCompare(y.due));
  return (
    <>
      {!['idea', 'charter'].includes(p.stage) && <div className="stats"><Stat keep v={a.pct(g.A, 0)} l="المنجز من الخطة" /><Stat keep v={a.pct(g.P, 0)} l="المخطط حتى اليوم" /><Stat v={g.late} l="خطوة متأخرة" color="var(--over)" /><Stat v={T.length} l="مهمة مفتوحة" />{sp != null && <Stat v={a.pct(p.budget ? sp / p.budget : null, 0)} l="المصروف من الموازنة" />}</div>}
      <div className="grid g2">
        {!over && <div className="card"><h2>بوابة {a.PG_ST[p.stage]} {l && <Pill t={l[0]} c={l[1]} />}</h2>
          <div className="list">{ck.map(c => <div className="it" key={c.k}>{c.auto || !ed ? <span className={'pg-ck' + (c.ok ? ' ok' : '')}><i aria-hidden="true">{c.ok ? '✓' : ''}</i>{c.l}</span> : <button type="button" className={'pg-ck' + (c.ok ? ' ok' : '')} role="checkbox" aria-checked={c.ok} data-act="pg-ck" data-id={p.id} data-k={c.k}><i aria-hidden="true">{c.ok ? '✓' : ''}</i>{c.l}</button>}{c.auto && <span className="muted">آليًا</span>}</div>)}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {gate ? <>{p.hold ? <button className="btn pri" data-act="pg-gate" data-d="resume" data-id={p.id}>استئناف</button> : <button className="btn pri" data-act="pg-gate" data-d="go" data-id={p.id} disabled={!ready}>{next === 'مكتمل' ? 'إقفال البرنامج' : 'انطلق إلى ' + next}</button>}
              <button className="btn" data-act="pg-gate" data-d="recycle" data-id={p.id}>إعادة للمراجعة</button>{!p.hold && <button className="btn" data-act="pg-gate" data-d="hold" data-id={p.id}>تعليق</button>}<button className="btn" data-act="pg-gate" data-d="stop" data-id={p.id}>إيقاف</button></>
              : ed && (p.req ? <span className="muted">رُفع للقرار {a.fmtD(p.req.at)}</span> : <button className="btn pri" data-act="pg-req" data-id={p.id} disabled={!ready}>رفع لقرار البوابة</button>)}</div>
          {!ready && <p className="muted" style={{ margin: '8px 0 0' }}>يبقى {N(ck.filter(c => !c.ok).length)} من بنود البوابة.</p>}</div>}
        <div className="card"><h2>المهام القادمة <small>من كل الإدارات</small></h2><div className="list">{T.slice(0, 7).map(t => <div className="it click" key={t.id} data-act="task-open" data-id={t.id}><span><b>{t.title.replace(' · ' + p.name, '')}</b><span className="sub">{a.deptName(t.dept)} · {a.uName(t.asg)}</span></span><Due d={t.due} /></div>)}{!T.length && <p className="muted">تظهر المهام بعد انطلاق التنفيذ.</p>}</div></div>
      </div>
      {p.why && <div className="card"><h2>الاحتياج والأثر المتوقع</h2><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{p.why}</p></div>}
      {wk.length > 0 && <div className="card"><h2>آخر التحديثات الأسبوعية</h2><div className="list">{wk.map((w, i) => <div className="it" key={i}><span><b>{w.d}</b><span className="sub">{a.fmtD(w.at)} · {a.uName(w.by)}{w.n ? ' · القادم: ' + w.n : ''}</span>{w.b && <span className="sub" style={{ color: 'var(--over)' }}>معوق: {w.b}</span>}</span></div>)}</div></div>}
      {(p.gates || []).length > 0 && <div className="card"><h2>سجل القرارات</h2><div className="list">{p.gates.slice().reverse().map((x, i) => <div className="it" key={i}><span><b>{a.PG_ST[x.stage]}: {a.PG_DEC[x.dec]}</b><span className="sub">{a.uName(x.by)}{x.note ? ' · ' + x.note : ''}</span></span><span>{a.fmtD(x.at)}</span></div>)}</div></div>}
    </>
  );
}
function Plan({ p, a, pe }) {
  const L = p.steps || [], waves = a.pgWeeks(p) > 15;
  return <div className="card"><h2>خطة التنفيذ <small>{L.length ? L.length + ' خطوة' : ''}</small>{pe && <button className="btn" data-act="pg-steps" data-id={p.id}>{L.length ? 'تعديل الخطة' : 'كتابة الخطة'}</button>}</h2>
    {!pe && !['done', 'stopped'].includes(p.stage) && <p className="muted" style={{ margin: '0 0 10px' }}>الخطة معتمدة ومقفلة. لتغييرها ارفع طلب تغيير من تبويب «المخاطر والتغيير».</p>}
    <Table heads={['الخطوة', 'الإدارة والمكلّف', 'من', 'إلى', 'الحالة']} empty="لا خطوات بعد.">
      {L.map(s => { const st = a.PG_SST[a.pgStep(p, s)], t = a.task5(p.id + '|s|' + s.id), w = waves ? a.pgWave(p, s) : 0; return <tr key={s.id} {...(t ? { className: 'click', 'data-act': 'task-open', 'data-id': t.id } : {})}><td><b>{s.t}</b>{w ? <span className="sub">الموجة {w}</span> : null}</td><td>{a.deptName(s.dept || p.dept)}<span className="sub">{t ? a.uName(t.asg) : s.asg ? a.uName(s.asg) : 'مسؤول الإدارة'}{pe && !(t && t.status === 'done') && <> · <button type="button" className="lk5" data-act="pg-asg" data-id={p.id} data-s={s.id}>تغيير</button></>}</span></td><td>{a.fmtD(s.start || s.due)}</td><td>{a.fmtD(s.due)}</td><td><Pill t={st[0]} c={st[1]} /></td></tr>; })}</Table></div>;
}
function Outs({ p, a, ed, pe }) {
  const D = ['idea', 'charter'].includes(p.stage) ? [] : a.pgDocs(p);
  return <><div className="card"><h2>المخرجات {pe && <button className="btn" data-act="pg-row" data-t="out" data-id={p.id}>إضافة مخرج</button>}</h2><Table heads={['المخرج', 'الكمية', 'الموعد', 'التسليم']} empty="لا مخرجات بعد.">{(p.outs || []).map(o => <tr key={o.id}><td><b>{o.t}</b></td><td>{o.qty ? N(o.qty) : '—'}</td><td>{o.due ? (o.done ? a.fmtD(o.due) : <Due d={o.due} />) : '—'}</td><td>{o.done ? <>سُلّم {a.fmtD(o.done)}</> : ed && !['idea', 'charter'].includes(p.stage) ? <button className="btn" data-act="pg-out-done" data-id={p.id} data-r={o.id}>تسجيل التسليم</button> : 'لم يُسلّم'}</td></tr>)}</Table></div>
    <div className="card"><h2>متطلبات التوثيق</h2><Table heads={['المتطلب', 'الموعد', 'الحالة']} empty="تُجدول المتطلبات عند الانطلاق: الخطة التشغيلية، وصور كل شهر، والدروس المستفادة.">{D.map(d => { const t = a.task5(p.id + '|d|' + d.id), ok = t && t.status === 'done'; return <tr key={d.id} {...(t ? { className: 'click', 'data-act': 'task-open', 'data-id': t.id } : {})}><td>{d.t}</td><td>{ok ? a.fmtD(d.due) : <Due d={d.due} />}</td><td>{ok ? 'رُفع' : (t && (t.files || []).length) ? 'مرفق بانتظار الإنجاز' : 'لم يُرفع'}</td></tr>; })}</Table></div></>;
}
function Risk({ p, a, ed, gate, over }) {
  return <><div className="card"><h2>المخاطر {ed && !over && <button className="btn" data-act="pg-row" data-t="risk" data-id={p.id}>إضافة خطر</button>}</h2><Table heads={['الخطر', 'المستوى', 'المعالجة', 'الحالة']} empty="لا مخاطر مسجلة. يُشترط سجل المخاطر قبل اعتماد الميثاق.">{(p.risks || []).slice().sort((x, y) => y.p * y.i - x.p * x.i).map(r => <tr key={r.id}><td><b>{r.t}</b></td><td><span dangerouslySetInnerHTML={{ __html: a.rkLvPill(r.p * r.i) }} /></td><td>{r.resp || '—'}</td><td>{r.st === 'closed' ? 'مغلق' : 'مفتوح'} {ed && <button className="btn" data-act="pg-risk-st" data-id={p.id} data-r={r.id}>{r.st === 'closed' ? 'إعادة فتح' : 'إغلاق'}</button>}</td></tr>)}</Table></div>
    <div className="card"><h2>طلبات التغيير {ed && !over && <button className="btn" data-act="pg-row" data-t="chg" data-id={p.id}>طلب تغيير</button>}</h2><Table heads={['التغيير', 'السبب', 'الأثر', 'القرار']} empty="لا طلبات تغيير.">{(p.chg || []).slice().reverse().map(c => <tr key={c.id}><td><b>{c.t}</b><span className="sub">{a.fmtD(c.at)} · {a.uName(c.by)}</span></td><td>{c.why || '—'}</td><td>{c.impact || '—'}</td><td>{c.st === 'pending' ? gate ? <span style={{ display: 'flex', gap: 6 }}><button className="btn" data-act="pg-chg-ok" data-d="1" data-id={p.id} data-r={c.id}>اعتماد</button><button className="btn" data-act="pg-chg-ok" data-d="0" data-id={p.id} data-r={c.id}>رفض</button></span> : 'بانتظار القرار' : c.st === 'approved' ? 'معتمد' : 'مرفوض'}</td></tr>)}</Table></div></>;
}
function Ben({ p, a, ed }) {
  const b = p.ben || {}, ch = b.pre != null && b.post != null ? b.post - b.pre : null;
  return <div className="card"><h2>المستفيدون والقياس {ed && <button className="btn" data-act="pg-ben" data-id={p.id}>تحديث الأعداد والقياس</button>}</h2>
    <div className="stats"><Stat keep v={b.target || '—'} l="المستهدف" /><Stat keep v={b.uniq == null ? '—' : b.uniq} l="مستفيد فعلي بلا تكرار" /><Stat keep v={b.target && b.uniq != null ? a.pct(b.uniq / b.target, 0) : '—'} l="تحقق المستهدف" /><Stat keep v={b.pre ?? '—'} l="متوسط القياس القبلي" /><Stat keep v={b.post ?? '—'} l="متوسط القياس البعدي" /><Stat keep v={ch == null ? '—' : (ch > 0 ? '+' : '') + Math.round(ch * 10) / 10} l="التغير" color={ch < 0 ? 'var(--over)' : undefined} /></div>
    <p className="muted" style={{ margin: '10px 0 0' }}>{b.chk ? <>آخر فحص تكرار {a.fmtD(b.chk.at)}: {N(b.chk.rows)} سجل، منها {N(b.chk.dup)} مكرر. </> : null}تُحفظ الأعداد فقط، ولا تُحفظ أسماء المستفيدين ولا أرقامهم في المنصة.</p></div>;
}
function Close({ p, a, ed }) {
  return <><div className="card"><h2>مراحل التقرير الختامي</h2><Table heads={['المرحلة', 'الموعد', 'الحالة']} empty="">{a.PG_FIN.map(([t, w], i) => { const k = a.task5(p.id + '|f|' + i), end = p.closeAt || p.end; return <tr key={i} {...(k ? { className: 'click', 'data-act': 'task-open', 'data-id': k.id } : {})}><td>{i + 1}. {t}</td><td>{k ? (k.status === 'done' ? a.fmtD(k.due) : <Due d={k.due} />) : end ? a.fmtD(a.addWD(end, w)) : '—'}</td><td>{k ? k.status === 'done' ? 'تم' : 'مفتوحة' : 'تبدأ عند الإغلاق'}</td></tr>; })}</Table></div>
    <div className="card"><h2>الدروس المستفادة {ed && <button className="btn" data-act="pg-row" data-t="les" data-id={p.id}>إضافة درس</button>}</h2><div className="list">{(p.les || []).map(l => <div className="it" key={l.id}><span><b>{l.t}</b><span className="sub">{l.rec}</span></span><span className="tag">{l.kind === 'win' ? 'نجاح يُكرر' : 'تحسين مطلوب'}</span></div>)}{!(p.les || []).length && <p className="muted">لا دروس بعد. يلزم درسان على الأقل لإغلاق البرنامج.</p>}</div></div></>;
}

/* ---------------- المانحون وطلبات الدعم DN-01 ---------------- */
export function Donors() {
  const a = api(), S = a.S, u = a.curU(), ed = a.grCan(u), t = a.dnSel.tab, y = +a.TODAY_S.slice(0, 4), E = a.dnEq(y), A = (S.apps || []).filter(Boolean), D = (S.donors || []).filter(Boolean), F = a.apFollow(), cnt = s => A.filter(x => s.includes(x.status)).length, [st, setSt] = useState('open'), [q, setQ] = useState('');
  const rows = A.filter(x => st === 'all' || (st === 'open' ? !['supported', 'rejected'].includes(x.status) : x.status === st)), dl = D.filter(d => !q || a.normAr(d.name + ' ' + (d.fields || '')).includes(a.normAr(q)));
  const old = c => !c || !c.chg || c.chg < a.addD(a.TODAY_S, -90);
  return (
    <>
      <Ph t="المانحون وطلبات الدعم" scr="DN-01" p="دليل الجهات المانحة، وطلبات الدعم من المسودة إلى الاعتماد، ومعادلة الدعم والتحصيل المحسوبة من سجل المنح. كلمات المرور لا تُكتب في المنصة، ويُسجل مكان حفظها وحائزها وتاريخ تغييرها فقط.">
        {ed && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className={'btn' + (t === 'dir' ? '' : ' pri')} data-act="ap-new">طلب دعم جديد</button><button className={'btn' + (t === 'dir' ? ' pri' : '')} data-act="dn-new">جهة مانحة</button></div>}</Ph>
      <Tabs act="dn-tab" on={t} list={[['over', 'نظرة عامة'], ['apps', 'طلبات الدعم'], ['dir', 'دليل المانحين']]} />
      {t === 'over' && <>
        <div className="card"><h2>معادلة الدعم والتحصيل <small>{y}</small></h2>
          <div className="eq5">{[['', E.carry, 'مرحّل من سنوات سابقة'], ['+', E.appr, 'دعم معتمد هذه السنة'], ['−', E.got, 'محصّل هذه السنة'], ['=', E.left, 'متبقٍ للتحصيل']].map(([o, v, l]) => <div key={l}>{o && <i>{o}</i>}<span><b>{a.sar(v)}</b><small>{l}</small></span></div>)}</div>
          {E.rate != null && <div style={{ marginTop: 12 }}><AchBar x={E.rate} col="var(--brand)" /></div>}</div>
        <div className="stats"><Stat v={cnt(['draft'])} l="مسودة" /><Stat v={cnt(['submitted', 'study'])} l="بانتظار الرد" /><Stat v={cnt(['promised'])} l="وعد بالدعم" /><Stat v={cnt(['supported'])} l="مدعوم" /><Stat v={cnt(['rejected'])} l="معتذر عنه" /><Stat v={D.length} l="جهة في الدليل" /></div>
        <div className="card"><h2>المتابعات المستحقة <small>خلال أسبوع</small></h2><div className="list">{F.map(({ x, due, what }) => <div className="it click" key={x.id} data-act="ap-open" data-id={x.id}><span><b>{what}</b><span className="sub">{a.dnName(x.donor)} · {x.t} · {a.uName(x.owner)}</span></span><Due d={due} /></div>)}{!F.length && <p className="muted">لا متابعات مستحقة.</p>}</div></div></>}
      {t === 'apps' && <div className="card"><h2>الطلبات <select aria-label="تصفية الطلبات" value={st} onChange={e => setSt(e.target.value)} style={{ maxWidth: 200 }}><option value="open">المفتوحة</option><option value="all">الكل</option>{Object.entries(a.AP_ST).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></h2>
        <Table heads={['الطلب', 'الجهة', 'المطلوب', 'الحالة', 'الخطوة التالية', 'المسؤول']} empty="لا طلبات بهذه الحالة.">{rows.map(x => { const n = a.apNext(x), g = a.apGrant(x); return <tr key={x.id} className="click" data-act="ap-open" data-id={x.id}><td><b>{x.t}</b><span className="sub">{x.prog && a.pgById(x.prog) ? a.pgById(x.prog).name : 'دون برنامج'} · {x.year}</span></td><td>{a.dnName(x.donor)}</td><td>{a.sar(x.ask)}{g && <span className="sub">اعتُمد {a.sar(g.amount)}</span>}</td><td><Pill t={a.AP_ST[x.status]} c={a.AP_COL[x.status]} /></td><td>{n ? <>{n.next}<span className="sub"><Due d={n.nd} /></span></> : '—'}</td><td>{a.uName(x.owner)}</td></tr>; })}</Table></div>}
      {t === 'dir' && <div className="card"><h2>دليل المانحين <input type="search" aria-label="بحث في الدليل" placeholder="بحث بالاسم أو المجال" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 240 }} /></h2>
        <Table heads={['الجهة', 'المنصة', 'مواعيد التقديم', 'بيانات الدخول', 'المسؤول']} empty="لا جهات بعد.">{dl.map(d => { const c = d.cred || {}; return <tr key={d.id}><td><b>{d.name}</b><span className="sub">{a.DN_TYPE[d.type]}{d.fields ? ' · ' + d.fields : ''}</span></td><td>{d.link ? <a href={d.link} target="_blank" rel="noopener noreferrer" dir="ltr">{d.link.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a> : '—'}</td><td>{d.win || '—'}</td>
          <td>{c.holder || c.where ? <>{c.holder ? 'لدى ' + a.uName(c.holder) : ''}<span className="sub">{c.where || ''}</span>{old(c) && <span className="sub" style={{ color: 'var(--over)' }}>{c.chg ? 'مضى على تغييرها أكثر من 90 يومًا' : 'لم يُسجَّل تاريخ التغيير'}</span>}</> : <span className="muted">غير مسجلة</span>}</td><td>{a.uName(d.owner)} {ed && <button className="btn" data-act="dn-edit" data-id={d.id}>تعديل</button>}</td></tr>; })}</Table></div>}
    </>
  );
}

/* ---------------- الأندية CB-01 ---------------- */
export function Clubs() {
  const a = api(), L = (a.S.clubs || []).filter(Boolean), ac = L.filter(c => c.stage === 'active'), late = L.filter(a.clLateRep);
  return (
    <>
      <Ph t="الأندية" scr="CB-01" p="يمر النادي بخمس خطوات تأسيس بمواعيدها، ثم يرفع تقريرًا شهريًا، ويُقيَّم بمعايير النادي الفعال. تُنشأ المهام للمنسق تلقائيًا.">{a.clNew() && <button className="btn pri" data-act="cl-new">نادٍ جديد</button>}</Ph>
      <div className="stats"><Stat v={ac.length} l="نادٍ نشط" /><Stat v={L.filter(c => c.stage === 'found').length} l="قيد التأسيس" /><Stat v={L.reduce((s, c) => s + a.clMem(c), 0)} l="عضو" /><Stat v={L.reduce((s, c) => s + a.clSum(c, 'hrs'), 0)} l="ساعة تطوعية" /><Stat v={L.reduce((s, c) => s + a.clSum(c, 'ini'), 0)} l="مبادرة منفذة" /><Stat v={late.length} l="تقرير شهري لم يُرفع" color="var(--over)" /></div>
      <div className="card"><Table heads={['النادي', 'الجهة المستضيفة', 'الحالة', 'الأعضاء', 'معايير الفاعلية', 'المنسق']} empty="لا أندية بعد. أضف أول نادٍ لتبدأ خطوات تأسيسه.">{L.map(c => <tr key={c.id} className="click" data-act="cl-open" data-id={c.id}><td><b>{c.name}</b><span className="sub">{a.CL_TYPE[c.type]}{c.city ? ' · ' + c.city : ''}</span></td><td>{c.host || '—'}</td><td>{c.stage === 'found' ? <>الخطوة {N(Math.min(5, a.clStep(c) + 1))} من {N(5)}<span className="sub">{(a.CL_FND[a.clStep(c)] || [''])[0]}</span></> : <>{a.CL_ST[c.stage]}{a.clLateRep(c) && <span className="sub" style={{ color: 'var(--over)' }}>ينقصه تقرير {a.mLabel(a.prevM5())}</span>}</>}</td>
        <td>{N(a.clMem(c))}{c.target ? <span className="sub">من {c.target}</span> : null}</td><td style={{ minWidth: 120 }}><AchBar x={a.clScore(c)} col="var(--brand)" /></td><td>{a.uName(c.owner)}</td></tr>)}</Table></div>
    </>
  );
}

/* ---------------- الاستثمار الاجتماعي SI-01 ---------------- */
export function Social() {
  const a = api(), ed = a.grCan() && a.curU().role !== 'auditor', L = (a.S.social || []).filter(Boolean), y = +a.TODAY_S.slice(0, 4), op = L.filter(x => a.SO_OPEN.includes(x.st)), T = a.soToday(), sh = a.soShare(y), exp = op.reduce((s, x) => s + (+x.val || 0) * a.SO_P[x.st], 0), [st, setSt] = useState('');
  const rows = L.filter(x => st ? x.st === st : a.SO_OPEN.includes(x.st));
  return (
    <>
      <Ph t="الاستثمار الاجتماعي" scr="SI-01" ctx="تنمية الموارد المالية" p="فرص الدخل المستدام غير المقيّد: الشراكات والرعايات والخدمات المدفوعة والأصول. لكل فرصة مفتوحة خطوة تالية بموعد، وتتحول إلى مهمة. القيمة المرجّحة = القيمة المتوقعة × احتمال المرحلة.">{ed && <button className="btn pri" data-act="so-new">فرصة جديدة</button>}</Ph>
      <div className="stats"><Stat keep v={a.sar(a.soYear(y))} l={'إيراد ' + y} /><Stat keep v={sh == null ? '—' : a.pct(sh, 0)} l="حصة الدخل غير المقيّد" /><Stat v={op.length} l="فرصة مفتوحة" /><Stat v={a.sar(exp)} l="القيمة المرجّحة" /><Stat v={T.filter(x => x.nd < a.TODAY_S).length} l="خطوة متأخرة" color="var(--over)" /></div>
      <div className="card"><h2>خطوات اليوم والأسبوع</h2><div className="list">{T.map(x => <div className="it click" key={x.id} data-act="so-open" data-id={x.id}><span><b>{x.next}</b><span className="sub">{x.t}{x.partner ? ' · ' + x.partner : ''} · {a.uName(x.owner)}</span></span><Due d={x.nd} /></div>)}{!T.length && <p className="muted">لا خطوات مستحقة هذا الأسبوع.</p>}</div></div>
      <div className="card"><h2>مسار الفرص</h2><div className="so-pipe">{Object.entries(a.SO_ST).map(([k, l]) => { const G = L.filter(x => x.st === k); return <button key={k} type="button" aria-pressed={st === k} className={st === k ? 'on' : ''} onClick={() => setSt(st === k ? '' : k)}><b>{N(G.length)}</b><span>{l}</span><small>{G.length ? a.sar(G.reduce((s, x) => s + (+x.val || 0), 0)) : ''}</small></button>; })}</div>
        <Table heads={['الفرصة', 'النوع', 'المرحلة', 'القيمة', 'العائد المتوقع', 'المحصّل', 'المسؤول']} empty="لا فرص بهذه المرحلة.">{rows.map(x => <tr key={x.id} className={ed ? 'click' : ''} {...(ed ? { 'data-act': 'so-open', 'data-id': x.id } : {})}><td><b>{x.t}</b><span className="sub">{x.partner || 'لم يُحدد الشريك'}</span></td><td>{a.SO_KIND[x.kind]}</td><td>{a.SO_ST[x.st]}</td><td>{a.sar(x.val)}</td><td>{x.cost ? a.pct((x.val - x.cost) / x.cost, 0) : '—'}</td><td>{a.soGot(x) ? a.sar(a.soGot(x)) : '—'}</td><td>{a.uName(x.owner)}</td></tr>)}</Table></div>
    </>
  );
}

/* ---------------- بطاقات الوصف الوظيفي JB-01 ---------------- */
export function Jobs() {
  const a = api(), S = a.S, u = a.curU(), all = a.mgr5(u) || a.jbHR(u), L = (S.jobs || []).filter(j => j && a.jbSee(j, u)), t = a.jbSel.tab, ed = all || u.role === 'head', ds = a.jbDays(5);
  const miss = a.JD_TPL.filter(x => !(S.jobs || []).some(j => j && j.k === x.k)).length, wait = L.filter(j => j.status !== 'active' && (j.users || []).length).length;
  const ppl = [...new Set(L.filter(j => j.status === 'active').flatMap(j => j.users || []))].map(id => a.uById(id)).filter(x => x && a.jbDaily(x.id).length);
  return (
    <>
      <Ph t={ed ? 'بطاقات الوصف الوظيفي' : 'بطاقتي الوظيفية'} scr="JB-01" p="كل بطاقة معتمدة تتحول إلى روتين يومي يظهر في «يومي»، ومهام أسبوعية وشهرية وربعية وسنوية تصل في مواعيدها. مواعيد الأيام اقتراح أولي قابل للتعديل من البطاقة.">
        {ed && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{all && miss > 0 && <button className="btn pri" data-act="jb-tpl">إضافة البطاقات المعتمدة</button>}{all && !miss && wait > 0 && <button className="btn pri" data-act="jb-all">تفعيل الكل</button>}<button className="btn" data-act="jb-new">بطاقة جديدة</button></div>}</Ph>
      {ed && <Tabs act="jb-tab" on={t} list={[['cards', 'البطاقات'], ['daily', 'متابعة الروتين اليومي']]} />}
      {(t === 'cards' || !ed) && <><div className="stats"><Stat v={L.length} l="بطاقة" /><Stat v={L.filter(j => j.status === 'active').length} l="مفعّلة" /><Stat v={wait} l="جاهزة للتفعيل" /><Stat v={L.filter(j => !(j.users || []).length).length} l="بلا شاغل مرتبط" color="var(--warn)" /></div>
        <div className="card"><Table heads={['الوظيفة', 'شاغلها', 'يومي', 'دوري', 'الحالة']} empty={ed ? 'لا بطاقات بعد. أضف البطاقات المعتمدة مرة واحدة ثم راجعها.' : 'لا بطاقة وظيفية مرتبطة بحسابك بعد.'}>{L.map(j => <tr key={j.id} className="click" data-act="jb-open" data-id={j.id}><td><b>{j.title}</b><span className="sub">{j.unit || a.deptName(j.dept)}{j.nw ? ' · بطاقة مقترحة غير معتمدة' : ''}</span></td><td>{(j.users || []).map(a.uName).join('، ') || <span className="muted">لا حساب مرتبط</span>}</td><td>{N((j.items || []).filter(i => i.f === 'd').length)}</td><td>{N((j.items || []).filter(i => i.f !== 'd').length)}</td><td>{j.status === 'active' ? <Pill t="مفعّلة" c="var(--ok)" /> : a.JB_ST[j.status]}</td></tr>)}</Table></div></>}
      {t === 'daily' && ed && <div className="card"><h2>إنجاز الروتين اليومي <small>آخر خمسة أيام عمل</small></h2><Table heads={['الموظف', ...ds.map(d => a.fmtD(d)), 'المتوسط']} empty="تظهر المتابعة بعد تفعيل البطاقات.">{ppl.map(x => <tr key={x.id}><td><b>{x.name}</b><span className="sub">{x.title}</span></td>{ds.map(d => { const v = a.jbRate(x.id, [d]); return <td key={d}>{v ? a.pct(v, 0) : <span className="muted">—</span>}</td>; })}<td style={{ minWidth: 120 }}><AchBar x={a.jbRate(x.id, ds)} col="var(--brand)" /></td></tr>)}</Table></div>}
    </>
  );
}

/* ---------------- «ابدأ بهذه» والروتين اليومي داخل «يومي» ---------------- */
export function Focus() {
  const a = api(); if (typeof a.fFocus !== 'function') return null;
  const L = a.fFocus(a.curU()); if (!L.length) return null;
  return <div className="card fc5" data-focus=""><h2>ابدأ بهذه</h2><ol>{L.map((x, i) => <li key={i}>{x.t ? <button type="button" data-act="task-open" data-id={x.t.id}><b>{x.t.title}</b><small>{x.w}</small></button> : <a href={'#' + x.go}><b>{x.l}</b><small>{x.w}</small></a>}</li>)}</ol></div>;
}
export function Routine() {
  const a = api(), u = a.curU(); if (typeof a.jbDaily !== 'function') return null;
  const L = a.jbDaily(u.id); if (!L.length || a.isWE(a.TODAY_S)) return null;
  const D = a.dkDone(u.id, a.TODAY_S), n = L.filter(i => D.includes(i.key)).length;
  return (
    <div className="card md-card" data-routine=""><h2><span className="md-ic" style={{ background: 'var(--brand)' }}>☰</span>روتيني اليومي<small>{N(n)} من {N(L.length)}</small><a className="btn" href="#jobs">بطاقتي</a></h2>
      <div className="md-prog"><i style={{ width: n / L.length * 100 + '%' }} /></div>
      <div className="md-list">{L.map(i => { const au = a.fAuto(i), ok = au || D.includes(i.key), w = ok ? 0 : a.jbLive(i.go); return (
        <div className={'md-it ' + (ok ? 'done' : '')} key={i.key}><button className="md-chk" role="checkbox" aria-checked={ok} disabled={au} data-act="jb-tick" data-k={i.key} aria-label={i.t}>{ok ? '✓' : ''}</button><span className="tx">{i.t}{au ? <> <span className="tag">لا شيء ينتظرك</span></> : w ? <> <span className="tag">{w} بانتظارك</span></> : null}</span>{i.go && a.navItems().some(x => x[0] === i.go) && <a className="md-x" href={'#' + i.go} aria-label={'فتح صفحة: ' + i.t} title="فتح الصفحة">‹</a>}</div>); })}</div></div>
  );
}
