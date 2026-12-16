// عناصر مشتركة لصفحات المهام: صف المهمة، واسم المكلّف، وشارة الحالة، والبحث الفوري.
import { api, N } from './common.jsx';

export function UserLabel({ id }) {
  const a = api(); const u = a.uById(id);
  if (!u) return '—';
  return <>{u.name}<span className="sub">{u.title}{u.dept ? ' · ' + a.deptName(u.dept) : ''}</span></>;
}

export function TPill({ t }) {
  const a = api(); const [x, c] = a.TSTATE[a.tState(t)];
  return <span className={'pill ' + c}>{x}</span>;
}

// شارة المهام الفرعية بجانب العنوان (☑ المنجز/الكل)
export function CkTag({ t }) {
  const p = api().ckProg(t);
  return p ? <> <span className="ck-tag" title="المهام الفرعية">☑ {p.d}/{p.n}</span></> : null;
}

export function TaskRow({ t, dept }) {
  const a = api(); const files = t.files && t.files.length;
  return (
    <tr className="click rv-row" data-act="task-open" data-id={t.id}>
      <td><b>{t.title}</b><CkTag t={t} />
        {t.act ? <span className="sub">{t.act}{files ? ' · ' + files + ' شاهد' : ''}</span> : files ? <span className="sub">{files} شاهد</span> : null}</td>
      {dept && <td>{a.deptName(t.dept)}</td>}
      <td><UserLabel id={t.asg} /></td>
      <td>{a.fmtD(t.due)}{t.origDue && t.origDue !== t.due && <span className="sub">مُمدّدة</span>}</td>
      <td><span className="tag">{a.TSRC[t.src] || 'مهمة'}</span>{t.collab && t.collab.length ? <> <span className="tag">تعاون</span></> : null}</td>
      <td><TPill t={t} /></td>
    </tr>
  );
}

// بحث فوري داخل قائمة مهام: بالعنوان أو النشاط أو المكلّف أو الإدارة
export function taskMatch(t, needle) {
  if (!needle) return true;
  const a = api(); const u = a.uById(t.asg) || {};
  return [t.title, t.act, u.name, a.deptName(t.dept)].some(v => String(v || '').toLowerCase().includes(needle));
}

export function TaskSearch({ value, onChange, shown, total }) {
  return (
    <div className="rv-tools" role="search">
      <input type="search" className="rv-search" placeholder="ابحث بالمهمة أو النشاط أو المكلّف أو الإدارة" aria-label="بحث في المهام" value={value} onChange={e => onChange(e.target.value)} />
      {value.trim() && <span className="muted rv-count" aria-live="polite">{N(shown)} من {N(total)}</span>}
    </div>
  );
}

export function TaskTable({ list, dept, empty, searchable = true, q, setQ }) {
  const needle = (q || '').trim().toLowerCase();
  const rows = list.filter(t => taskMatch(t, needle));
  return (
    <>
      {searchable && list.length > 5 && <TaskSearch value={q} onChange={setQ} shown={rows.length} total={list.length} />}
      <div className="tbl-wrap"><table><thead><tr><th>المهمة</th>{dept && <th>الإدارة</th>}<th>المكلّف</th><th>الاستحقاق</th><th>المصدر</th><th>الحالة</th></tr></thead>
        <tbody>
          {rows.map(t => <TaskRow key={t.id} t={t} dept={dept} />)}
          {!rows.length && <tr><td colSpan={dept ? 6 : 5} className="muted">{needle ? 'لا نتائج مطابقة للبحث.' : empty}</td></tr>}
        </tbody></table></div>
    </>
  );
}
