// طابور مراجعة الشواهد بـReact. القرار نفسه وفتح نافذة المراجعة والمعاينة تبقى إجراءات المنصة (data-act).
// الجديد هنا: بحث فوري وترتيب داخل الطابور دون إعادة بناء الصفحة.
import { useState } from 'react';
import { api, Legacy, N, HelpBtn } from './common.jsx';

const SORTS = [['old', 'الأقدم أولًا'], ['dept', 'حسب الإدارة'], ['qty', 'الكمية الأكبر']];

export default function Review() {
  const a = api(); const S = a.S, u = a.curU();
  const [qText, setQ] = useState('');
  const [sort, setSort] = useState('old');
  const all = S.ev.filter(e => e.status === 'submitted' && !e.superseded).sort((x, y) => x.at.localeCompare(y.at));
  const over = all.filter(a.evOverdue), limited = ['exec', 'auditor'].includes(u.role);
  const qf = a.qFilter;
  let q = limited || qf === 'over' ? over : all;
  const norm = s => String(s || '').toLowerCase();
  const needle = norm(qText).trim();
  const rows = q.map(e => ({ e, act: a.actById(e.act) || {} }))
    .filter(({ e, act }) => !needle || [act.title, e.file, e.by, a.deptName(act.dept)].some(v => norm(v).includes(needle)));
  if (sort === 'dept') rows.sort((x, y) => a.deptName(x.act.dept).localeCompare(a.deptName(y.act.dept), 'ar') || x.e.at.localeCompare(y.e.at));
  if (sort === 'qty') rows.sort((x, y) => (+y.e.qty || 0) - (+x.e.qty || 0) || x.e.at.localeCompare(y.e.at));
  const code = { exec: 'E-13', auditor: 'R-08', admin: 'S-01', sup: 'S-01' }[u.role] || 'S-01';
  const sla = N(a.slaHours());
  const fileTag = e => e.sp ? <span className="s22-file">مؤرشف</span>
    : (a.DEMO_MODE ? <span className="s22-file">تجريبي</span> : <span className="s22-file miss" title="لم يصل الملف إلى أرشيف SharePoint">لم يُؤرشف</span>);

  return (
    <>
      <div className="ph">
        <div>
          <h1>{limited ? 'الشواهد المتأخرة عن المراجعة' : 'طابور مراجعة الشواهد'}<span className="scr">{code}</span><HelpBtn /></h1>
          <p className="ctx">{limited ? <>مضى عليها أكثر من {sla} ساعة</> : <>الأقدم أولًا · مهلة المراجعة {sla} ساعة</>}</p>
          <p>{limited ? <>الشواهد التي مضى عليها {sla} ساعة دون مراجعة المشرف. يحق لك اعتمادها أو تقييمها</> : <>الأقدم أولًا. إذا مضت {sla} ساعة دون مراجعة يُنبَّه الإدارة التنفيذية والمشرف والمراجع، ويحق لهم المراجعة</>}</p>
        </div>
        {!limited && (
          <div className="seg">
            <button className={qf === 'all' ? 'on' : ''} data-act="qf" data-v="all">الكل {N(all.length)}</button>
            <button className={qf === 'over' ? 'on' : ''} data-act="qf" data-v="over">تجاوز المهلة {N(over.length)}</button>
          </div>
        )}
      </div>
      <div className="card">
        <Legacy html={a.dlvLegend()} />
        {q.length > 3 && (
          <div className="rv-tools" role="search">
            <input type="search" className="rv-search" placeholder="ابحث بالنشاط أو الملف أو الإدارة أو الرافع" aria-label="بحث في الطابور" value={qText} onChange={e => setQ(e.target.value)} />
            <label className="rv-sort">ترتيب
              <select value={sort} onChange={e => setSort(e.target.value)} aria-label="ترتيب الطابور">{SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            </label>
            {needle && <span className="muted rv-count" aria-live="polite">{N(rows.length)} من {N(q.length)}</span>}
          </div>
        )}
        <div className="tbl-wrap"><table><thead><tr><th>الإدارة</th><th>النشاط والملف</th><th>الربع</th><th>الكمية</th><th>التسليم</th><th>الانتظار</th><th></th></tr></thead>
          <tbody>
            {rows.map(({ e, act }) => {
              const h = a.evHours(e), od = a.evOverdue(e), can = a.canReviewEv(e);
              return (
                <tr className="click rv-row" data-act="review" data-id={e.id} key={e.id}>
                  <td>{a.deptName(act.dept)}</td>
                  <td><b>{act.title}</b><span className="sub">{e.file} · النسخة {N(e.ver)} · {e.by || ''}</span></td>
                  <td>ر{N(e.q)}</td>
                  <td>{N(e.qty)}</td>
                  <td dangerouslySetInnerHTML={{ __html: a.evChip(e) }} />
                  <td>{h < 48 ? <>{N(Math.max(1, Math.round(h)))} ساعة</> : <>{N(Math.round(h / 24))} يوم</>}{od && <> <span className="pill s-overdue">تجاوز المهلة</span></>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fileTag(e)} <button className="btn" data-act="s22-ev" data-id={e.id}>معاينة</button> <button className={'btn ' + (can ? 'pri' : '')}>{can ? 'مراجعة' : 'عرض'}</button></td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan="7" className="muted">{needle ? 'لا نتائج مطابقة للبحث.' : limited ? 'لا شواهد متأخرة عن المراجعة.' : 'لا شواهد بانتظار المراجعة.'}</td></tr>}
          </tbody>
        </table></div>
        <p className="note hint" style={{ margin: '12px 0 0' }}><b>فصل المهام:</b> لا يراجع أحد شاهدًا رفعه بنفسه. كل قرار يعيد احتساب النشاط والمبادرة والإدارة فورًا، ويصل الإشعار للإدارة المعنية.</p>
      </div>
    </>
  );
}
