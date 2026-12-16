// صفحات المهام بـReact: «مهامي» (الموظف)، و«مهام الإدارة» (مسؤول الإدارة)، و«المهام التشغيلية» (المشرف والتنفيذية ومدير النظام والمراجع).
// إنشاء المهام واعتمادها وتوزيعها والتصدير تبقى إجراءات المنصة (data-act ونماذجها)، وReact يعرض ويضيف البحث الفوري.
import { useState } from 'react';
import { api, N } from './common.jsx';
import { TaskTable, UserLabel } from './tasks-common.jsx';

function Stat({ v, l, color }) {
  return <div className="stat"><span className="v" style={color ? { color } : undefined}>{N(v)}</span><span className="l">{l}</span></div>;
}

// M-01 مهامي
export function MyWork() {
  const a = api(); const u = a.curU(), S = a.S;
  const [q, setQ] = useState('');
  const mine = S.tasks.filter(t => t.status !== 'proposed' && t.status !== 'rejected' && [t.asg, ...t.collab, ...t.sup].includes(u.id));
  const cur = mine.filter(t => t.status === 'open').sort((x, y) => x.due.localeCompare(y.due));
  const done = mine.filter(t => t.status === 'done').sort((x, y) => y.doneAt.localeCompare(x.doneAt));
  const ms = a.tStats(mine.filter(t => a.mKey(t.due) === a.CUR_M));
  return (
    <>
      <div className="ph"><div><h1>مهامي<span className="scr">M-01</span></h1><p>{u.name} · {u.title} · {a.deptName(u.dept)} · المدير المباشر: {a.uName(u.manager)}</p></div></div>
      <div className="stats">
        <Stat v={cur.filter(t => a.tState(t) === 'open').length} l="مفتوحة" />
        <Stat v={cur.filter(t => a.tState(t) === 'overdue').length} l="متأخرة" color="var(--over)" />
        <Stat v={ms.done + ' / ' + ms.total} l={'منجزة من مهام ' + a.mShort(a.CUR_M)} />
        <Stat v={mine.filter(t => t.collab.includes(u.id)).length} l="أتعاون فيها" />
        <Stat v={S.reqs.filter(x => x.by === u.id && x.status === 'pending').length} l="طلبات معلقة" color="var(--brand)" />
      </div>
      <div className="card"><h2>المهام الحالية <small>اضغط على المهمة لإنجازها أو رفع شواهدها أو طلب تمديد أو تعاون</small></h2>
        <TaskTable list={cur} empty="لا مهام مفتوحة." q={q} setQ={setQ} /></div>
      <div className="card"><h2>المنجزة <small>{N(done.length)}</small></h2>
        <TaskTable list={done.slice(0, 15)} empty="—" searchable={false} /></div>
    </>
  );
}

// D-08 مهام الإدارة
export function MyTasks() {
  const a = api(); const u = a.curU(), S = a.S, mtF = a.mtF;
  const [q, setQ] = useState('');
  const all = S.tasks.filter(t => a.canSeeTask(t) && (t.dept === S.dept || [t.asg, ...t.collab].some(x => a.subTree(u.id).includes(x) || x === u.id)));
  const cur = all.filter(t => ['open', 'overdue', 'proposed'].includes(a.tState(t))).sort((x, y) => x.due.localeCompare(y.due));
  const done = all.filter(t => t.status === 'done').sort((x, y) => y.due.localeCompare(x.due));
  const list = mtF === 'current' ? cur : mtF === 'done' ? done : [...all].sort((x, y) => y.due.localeCompare(x.due));
  const ms = a.tStats(a.monthTasks(a.CUR_M, S.dept)); const team = [u.id, ...a.subTree(u.id)].map(a.uById);
  return (
    <>
      <div className="ph"><div><h1>مهام الإدارة<span className="scr">D-08</span></h1><p>{a.deptName(S.dept)} · تسند لموظفيك مباشرة، وتقترح مهامًا جديدة يعتمدها مدير النظام أو الإدارة التنفيذية</p></div>
        <button className="btn pri" data-act="task-add">+ إسناد مهمة لفريقي</button></div>
      <DistCard />
      <div className="stats">
        <Stat v={all.filter(t => a.tState(t) === 'open').length} l="مفتوحة" />
        <Stat v={all.filter(t => a.tState(t) === 'overdue').length} l="متأخرة" color="var(--over)" />
        <Stat v={ms.done + ' / ' + ms.total} l={'منجزة من مهام ' + a.mShort(a.CUR_M)} />
        <Stat v={S.reqs.filter(x => a.canDecide(x)).length} l="طلبات بانتظار اعتمادك" color="var(--brand)" />
        <Stat v={all.filter(t => t.status === 'proposed').length} l="مقترحة بانتظار الاعتماد" />
      </div>
      <div className="split">
        <div className="card"><h2>المهام <span className="seg">{[['current', 'الحالية'], ['done', 'المنجزة'], ['all', 'الكل']].map(([k, t]) => <button key={k} className={mtF === k ? 'on' : ''} data-act="mtf" data-v={k}>{t}</button>)}</span></h2>
          <TaskTable list={list} empty="لا مهام هنا." q={q} setQ={setQ} /></div>
        <div className="grid" style={{ alignContent: 'start' }}>
          {/* نموذج الاقتراح غير متحكَّم به: المنصة تقرأ الحقول عند الإرسال */}
          <div className="card"><h2>اقتراح مهمة جديدة <small>تحتاج اعتمادًا</small></h2>
            <form id="propForm" className="grid">
              <div className="field"><label htmlFor="ppTitle">اسم المهمة</label><input id="ppTitle" required /></div>
              <div className="grid g2">
                <div className="field"><label htmlFor="ppDue">التاريخ</label><input id="ppDue" type="date" defaultValue={a.addD(a.TODAY_S, 7)} required /></div>
                <div className="field"><label htmlFor="ppOwner">المكلّف</label><select id="ppOwner">{team.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
              </div>
              <div className="grid g2">
                <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: a.freqFields('pp') }} />
                <div className="field"><label htmlFor="ppAct">النشاط المرتبط</label><select id="ppAct" dangerouslySetInnerHTML={{ __html: a.actOptions(S.dept) }} /></div>
              </div>
              <div><button className="btn pri" type="submit">إرسال للاعتماد</button></div>
            </form></div>
          <div className="card"><h2>عدة مهام دفعة واحدة <small>سطر لكل مهمة</small></h2>
            <div className="field"><label htmlFor="ppBulk">المهمة | التاريخ | المسؤول</label><textarea id="ppBulk" rows="4" placeholder={'ورشة توعوية للمتطوعين | 2026-10-20 | ' + (team[1] ? team[1].name : '')} /></div>
            <div style={{ marginTop: 8 }}><button className="btn" data-act="prop-bulk">إرسال الكل للاعتماد</button></div></div>
        </div>
      </div>
    </>
  );
}

// بطاقة «بانتظار التوزيع» لمسؤول الإدارة
function DistCard() {
  const a = api(); const S = a.S;
  const pend = S.tasks.filter(t => t.dist && t.status === 'open' && t.dept === S.dept).sort((x, y) => x.due.localeCompare(y.due));
  const yd = S.tasks.find(t => t.src === 'dist' && t.dept === S.dept && t.status === 'open');
  if (!pend.length && !yd) return null;
  const head = a.headOf(S.dept);
  const team = [head, ...a.subTree((head || {}).id)].filter(Boolean).map(x => typeof x === 'string' ? a.uById(x) : x).filter(x => x && a.isStaff(x));
  const canDist = a.can('task.distribute');
  return (
    <div className="card" style={{ borderColor: 'var(--brand)' }}><h2>بانتظار التوزيع <small>{N(pend.length)} مهمة · توزيعها من صلاحيتك</small></h2>
      {yd && <div className="note" style={{ marginBottom: 10 }}><b>مهمة بداية السنة:</b> {yd.title} · الاستحقاق {a.fmtD(yd.due)} <button className="btn" data-act="task-open" data-id={yd.id}>فتح</button></div>}
      {pend.length > 0 && (
        <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>الاستحقاق</th><th>المصدر</th><th>التوزيع على</th><th></th></tr></thead><tbody>
          {pend.map(t => (
            <tr key={t.id}><td><b>{t.title}</b>{t.act && <span className="sub">{t.act}</span>}</td><td>{a.fmtD(t.due)}</td><td>{a.TSRC[t.src] || ''}</td>
              <td>{canDist ? <select id={'dist-' + t.id} aria-label={'توزيع ' + t.title}>{team.map(m => <option key={m.id} value={m.id}>{m.name}{m.role === 'head' ? ' (أنا)' : ''}</option>)}</select> : a.uName(t.asg)}</td>
              <td>{canDist && <button className="btn pri" data-act="dist-one" data-id={t.id}>توزيع</button>}</td></tr>
          ))}
        </tbody></table></div>
      )}
    </div>
  );
}

// S-09 / E-10 / A-05 / R-02 المهام التشغيلية
export function OpsTasks() {
  const a = api(); const S = a.S, tF = a.tF;
  const [q, setQ] = useState('');
  const props = S.tasks.filter(t => t.status === 'proposed').sort((x, y) => x.at.localeCompare(y.at)); const ap = a.can('task.approveProp');
  let list = S.tasks.filter(t => t.status !== 'proposed' && t.status !== 'rejected');
  if (tF.dept !== 'all') list = list.filter(t => t.dept === tF.dept);
  if (tF.month !== 'all') list = list.filter(t => a.mKey(t.due) === tF.month);
  if (tF.state !== 'all') list = list.filter(t => a.tState(t) === tF.state || (tF.state === 'done' && a.tState(t) === 'donelate'));
  list.sort((x, y) => x.due.localeCompare(y.due));
  const ms = a.tStats(a.monthTasks(a.CUR_M)); const code = { sup: 'S-09', exec: 'E-10', admin: 'A-05', aud: 'R-02' }[S.role] || '';
  const selKey = tF.dept + '|' + tF.month + '|' + tF.state;
  return (
    <>
      <div className="ph"><div><h1>المهام التشغيلية<span className="scr">{code}</span></h1><p>{a.can('task.route') ? 'توجيه المهام لأي موظف في أي إدارة من صلاحيتك' : 'متابعة للقراءة: التوجيه من صلاحية الإدارة التنفيذية ومدير النظام ومسؤولي الإدارات'}</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {a.can('task.import') && S.role === 'admin' && <><a className="btn" href="#import">استيراد من Excel</a><a className="btn" href="#recurring">المهام المتكررة</a></>}
          {a.can('task.create') && <button className="btn pri" data-act="task-add">+ مهمة</button>}
        </div></div>
      <div className="stats">
        <Stat v={ms.total} l={'مستحقة في ' + a.mShort(a.CUR_M)} />
        <Stat v={ms.done} l="منجزة" color="var(--done)" />
        <Stat v={S.tasks.filter(t => a.tState(t) === 'overdue').length} l="متأخرة في كل الإدارات" color="var(--over)" />
        <Stat v={props.length} l="مقترحة بانتظار الاعتماد" color="var(--brand)" />
        <Stat v={S.reqs.filter(x => x.status === 'pending').length} l="طلبات تمديد وتعاون معلقة" />
      </div>
      {props.length > 0 && (
        <div className="card"><h2>مقترحات الإدارات {ap ? <button className="btn ok" data-act="tp-all">اعتماد الكل ({N(props.length)})</button> : <small>يعتمدها مدير النظام أو الإدارة التنفيذية</small>}</h2>
          <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>الإدارة</th><th>المكلّف</th><th>التاريخ</th><th>التكرار</th><th>اقتُرحت</th>{ap && <th />}</tr></thead><tbody>
            {props.map(t => (
              <tr key={t.id} className="rv-row"><td><b>{t.title}</b>{t.act && <span className="sub">{t.act}</span>}</td><td>{a.deptName(t.dept)}</td><td><UserLabel id={t.asg} /></td><td>{a.fmtD(t.due)}</td><td>{a.FREQ[t.freq || 'none']}</td><td>{a.ago(t.at)}</td>
                {ap && <td><button className="btn ok" data-act="tp-ok" data-id={t.id}>اعتماد</button> <button className="btn" data-act="tp-no" data-id={t.id}>رفض</button></td>}</tr>
            ))}
          </tbody></table></div></div>
      )}
      <div className="card"><h2>كل المهام <small>{N(list.length)} مهمة</small></h2>
        {/* قوائم التصفية غير متحكَّم بها: المنصة تقرأ القيم الثلاث عند التغيير ثم تعيد العرض */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'flex-end' }} key={selKey}>
          <div className="field"><label htmlFor="tfDept">الإدارة</label><select id="tfDept" defaultValue={tF.dept}><option value="all">كل الإدارات</option>{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div className="field"><label htmlFor="tfMonth">الشهر</label><select id="tfMonth" defaultValue={tF.month}><option value="all">كل الأشهر</option>{a.taskMonths().map(m => <option key={m} value={m}>{a.mLabel(m)}</option>)}</select></div>
          <div className="field"><label htmlFor="tfState">الحالة</label><select id="tfState" defaultValue={tF.state}><option value="all">الكل</option>{['overdue', 'open', 'done'].map(k => <option key={k} value={k}>{k === 'done' ? 'منجزة' : a.TSTATE[k][0]}</option>)}</select></div>
          <button className="btn" data-act="tasks-csv">تصدير CSV</button>
        </div>
        <TaskTable list={list} dept empty="لا مهام بهذه المعايير." q={q} setQ={setQ} /></div>
    </>
  );
}
