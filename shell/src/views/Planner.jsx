// «أسبوعي» بـReact. السحب والإفلات يبقى في المنصة (dragstart/drop على .pl-c و.pl-col)، لذا تبقى سماتهما كما هي.
// الجديد: حِمل كل يوم في رأس العمود (عدد العناصر ومجموع الوقت المخطط) ليظهر اليوم المزدحم قبل الجدولة فيه.
import { api, N, HelpBtn } from './common.jsx';

function Card({ i }) {
  const a = api(); const col = a.PL_TCOL[i.type] || a.PL_TCOL.plat;
  const drag = i.plat ? { 'data-task': i.id } : { 'data-item': i.id };
  return (
    <div className={`pl-c ${i.done ? 'done' : ''} ${i.dueOnly ? 'due' : ''}`} draggable="true" {...drag} style={{ '--pc': col }}>
      {i.t ? <span className="pl-t">{a.plHM(i.t)}{i.dur && i.type !== 'rem' ? ' · ' + i.dur + ' د' : ''}</span> : null}
      <span className={'pl-x ' + (i.plat ? 'click' : '')} {...(i.plat ? { 'data-act': 'md-task', 'data-id': i.id } : {})}>{i.x}</span>
      <span className="pl-k">{i.plat ? (i.dueOnly ? 'تستحق اليوم' : 'مهمة المنصة') : a.PL_TYPES[i.type]}
        {i.plat ? <> · <a href="#" data-act="pl-sched" data-id={i.id}>{i.dueOnly ? 'جدولة' : 'تعديل الوقت'}</a></> : <> · <a href="#" data-act="md-edit" data-id={i.id}>تعديل</a></>}</span>
    </div>
  );
}

// حِمل اليوم: الوقت المخطط بالدقائق (ما له وقت ومدة)، دون التذكيرات
function load(list) {
  const mins = list.filter(i => i.t && i.type !== 'rem' && !i.done).reduce((s, i) => s + (+i.dur || 30), 0);
  return { n: list.length, mins };
}
const hours = m => (m >= 60 ? (Math.round(m / 6) / 10) + ' س' : m + ' د');

export default function Planner() {
  const a = api();
  const r = a.plGet(), off = a.plWeekOff, ws = a.plWeekStart(off), days = [...Array(7)].map((_, i) => a.addD(ws, i)), we = days[6], sch = r.sched || {};
  const T = a.TODAY_S;
  const tray = a.myOpenTasks().filter(t => t.due <= we && !(sch[t.id] && sch[t.id].d >= ws && sch[t.id].d <= we) && !(sch[t.id] && sch[t.id].d > we)).sort((x, y) => x.due.localeCompare(y.due));
  const lbl = off === 0 ? 'هذا الأسبوع' : off === 1 ? 'الأسبوع القادم' : off === -1 ? 'الأسبوع الماضي' : '';
  return (
    <>
      <div className="ph"><div><h1>أسبوعي<span className="scr">PL-01</span><HelpBtn /></h1><p>نظّم مهامك بصريًا: اسحب مهام المنصة إلى اليوم المناسب أو حدد لها وقتًا، وأضف اجتماعاتك ومهامك الشخصية وتذكيراتك</p></div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="btn" data-act="pl-week" data-o="-1">‹ السابق</button>
          <b style={{ minWidth: 150, textAlign: 'center' }}>{lbl || a.fmtD(ws) + ' – ' + a.fmtD(we)}<br /><span className="muted num" style={{ fontSize: 12, fontWeight: 400 }}>{a.fmtD(ws)} – {a.fmtD(we)}</span></b>
          <button className="btn" data-act="pl-week" data-o="1">التالي ›</button>
          {off ? <button className="btn" data-act="pl-week" data-o="0">اليوم</button> : null}
        </div></div>
      <div className="card"><h2>بانتظار الجدولة <small>مهام المنصة المستحقة حتى نهاية الأسبوع وغير المجدولة · {N(tray.length)}</small></h2>
        <div className="pl-tray" data-day="">
          {tray.map(t => (
            <div key={t.id} className={'pl-c ' + (t.due < T ? 'late' : '')} draggable="true" data-task={t.id} style={{ '--pc': t.due < T ? 'var(--over)' : a.PL_TCOL.plat }}>
              <span className="pl-x click" data-act="md-task" data-id={t.id}>{t.title}</span>
              <span className="pl-k">{t.due < T ? 'متأخرة · ' : ''}تستحق {a.fmtD(t.due)} · <a href="#" data-act="pl-sched" data-id={t.id}>جدولة</a></span>
            </div>
          ))}
          {!tray.length && <span className="muted">كل مهامك مجدولة. أحسنت.</span>}
        </div></div>
      <div className="pl-week">
        {days.map((d, i) => {
          const D = a.plDay(d), list = D.all.sort(a.plSort), L = load(list);
          return (
            <div key={d} className={`pl-col ${d === T ? 'today' : ''} ${i >= 5 ? 'wkend' : ''}`} data-day={d}>
              <div className="pl-dh"><b>{a.PL_DAYS[i]}</b><span className="num">{a.fmtD(d)}</span>
                {L.n > 0 && <span className={'pl-load' + (L.mins >= 360 ? ' busy' : '')} title={`${L.n} عنصر · ${hours(L.mins)} مخطط لها`}>{hours(L.mins)}</span>}
                <button className="pl-add" data-act="md-add" data-type="task" data-d={d} title="إضافة">+</button></div>
              <div className="pl-body">
                {list.map(x => <Card key={(x.plat ? 'p' : 'i') + x.id} i={x} />)}
                {!list.length && <div className="pl-empty">اسحب مهمة إلى هنا</div>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="note hint">الجدولة خاصة بك ولا تغيّر موعد استحقاق المهمة. يصلك تذكير قبل كل موعد حسب ما تختاره.</p>
    </>
  );
}
