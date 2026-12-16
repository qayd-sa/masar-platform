// صفحات الإعداد بـReact: الهيكل التنظيمي، والأدوار والصلاحيات، وحسابات الدخول، والمهام المتكررة، والتخزين، والعتبات والمهل.
// النماذج غير متحكَّم بها (defaultValue) لأن المنصة تقرأ حقولها بالمعرّفات عند الحفظ، والإجراءات كلها data-act كما هي.
import { api, N } from './common.jsx';

const H = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
function Stat({ v, l, color }) { return <div className="stat"><span className="v" style={color ? { color } : undefined}>{N(v)}</span><span className="l">{l}</span></div>; }

/* ---------------- الهيكل التنظيمي A-02 ---------------- */
export function Org() {
  const a = api(); const S = a.S, sys = S.users.filter(u => !a.isStaff(u));
  const Node = ({ u, head }) => (
    <div className="orgn" style={head ? undefined : { marginInlineStart: 22 }}>{head ? <b>{u.name}</b> : <span>{u.name}</span>} <span className="tag">{head ? 'مسؤول الإدارة' : 'موظف'}</span>
      <span className="sub muted">{u.title} · {head ? 'يرفع إلى ' : 'المدير المباشر: '}{a.uName(u.manager)}{u.email ? ' · ' + u.email : ''}</span><button className="btn" data-act="org-edit" data-id={u.id}>تعديل</button></div>
  );
  return (
    <>
      <div className="ph"><div><h1>الهيكل التنظيمي والمستخدمون<span className="scr">A-02</span></h1><p>كل مستخدم له إدارة ودور ومدير مباشر، ومنها تُشتق صلاحياته ومن يعتمد طلباته ومن يصله كل إشعار</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" data-act="org-tpl">تنزيل قالب الهيكل</button><label className="btn" htmlFor="orgFile" style={{ cursor: 'pointer' }}>استيراد الهيكل من Excel<input id="orgFile" type="file" accept=".xlsx,.xls,.csv" hidden /></label><button className="btn pri" data-act="org-add">+ مستخدم</button></div></div>
      {S.users.some(u => u.demo) && <div className="warnbox"><b>بيانات افتراضية:</b> الأسماء الحالية للتجربة فقط. استورد ملف الهيكل الفعلي (الاسم، المسمى، الإدارة، الدور، المدير المباشر، البريد) وستُستبدل.</div>}
      <div className="grid g2">{a.DEPTS.map(d => { const h = a.headOf(d.id), st = a.staffOf(d.id); return (
        <div className="card" key={d.id}><h2>{d.name} <small>{N(st.length)} موظفين</small></h2>
          <div className="tree">{h ? <Node u={h} head /> : <div className="warnbox">لا يوجد مسؤول إدارة</div>}{st.filter(u => u.role === 'member').map(u => <Node key={u.id} u={u} />)}</div></div>); })}</div>
      <div className="card"><h2>المستخدمون الآخرون</h2><div className="tbl-wrap"><table><thead><tr><th>الاسم</th><th>الدور</th><th>المسمى</th><th>البريد الرسمي</th><th /></tr></thead><tbody>
        {sys.map(u => <tr key={u.id}><td><b>{u.name}</b></td><td>{a.ROLE7_NAME[u.role]}</td><td>{u.title}</td><td className="num">{u.email || '—'}</td><td><button className="btn" data-act="org-edit" data-id={u.id}>تعديل</button></td></tr>)}
      </tbody></table></div>
        <p className="note" style={{ margin: '12px 0 0' }}>يدخل كل مستخدم باسم مستخدم وكلمة مرور يُصدرها النظام من صفحة «حسابات الدخول»، ويُدخل بريده الرسمي عند أول دخول لتصله الإشعارات.</p></div>
    </>
  );
}

/* ---------------- الأدوار والصلاحيات A-01 ---------------- */
const SYM = { Y: <span className="yes">●</span>, P: <span className="part">◐</span>, '-': <span className="no">—</span> };
export function Users() {
  const a = api(); const S = a.S;
  return (
    <>
      <div className="ph"><div><h1>الأدوار والصلاحيات<span className="scr">A-01</span></h1><p>ثمانية أدوار، ومدير النظام يملك كل الصلاحيات ويستطيع العرض بصفة أي دور. المصفوفة أدناه هي نفسها التي تفحص بها المنصة كل إجراء، فلا يختلف المعروض عن المطبّق</p></div></div>
      <div className="stats">{a.ROLES7.map(r => <Stat key={r} v={S.users.filter(u => u.role === r && u.active !== false).length} l={a.ROLE7_NAME[r]} />)}</div>
      <div className="card"><h2>مصفوفة الصلاحيات</h2><div className="tbl-wrap"><table className="matrix"><thead><tr><th>الصلاحية</th>{a.ROLES7.map(r => <th key={r}>{a.ROLE7_NAME[r]}</th>)}</tr></thead><tbody>
        {a.PERMS.map((p, i) => <tr key={i}><td>{p[1]}{p[3] && <span className="sub">{p[3]}</span>}</td>{[...p[2]].map((c, j) => <td key={j}>{SYM[c]}</td>)}</tr>)}
      </tbody></table></div>
        <div className="legend" style={{ marginTop: 10 }}><span><b className="yes">●</b> مسموح</span><span><b className="part">◐</b> ضمن نطاقه: إدارته، أو فريقه في الهيكل، أو المسند إليه، أو المنشور لجهته</span><span><b className="no">—</b> غير مسموح</span></div></div>
      <div className="card"><h2>قواعد الإشعارات <small>من يصله إشعار عند كل إجراء</small></h2><div className="tbl-wrap"><table><thead><tr><th>الإجراء</th><th>المستلمون</th></tr></thead><tbody>
        {a.NOTIF_RULES.map((r, i) => <tr key={i}><td><b>{r[0]}</b></td><td>{r[1]}</td></tr>)}
      </tbody></table></div></div>
      <div className="grid g3">
        <div className="card"><h2>الدخول</h2><p className="muted" style={{ margin: 0 }}>اسم مستخدم وكلمة مرور يولّدهما النظام آليًا. عند أول دخول يغيّر المستخدم كلمة المرور ويُدخل بريده الرسمي إلزاميًا، وتصله كل الإشعارات عليه.</p></div>
        <div className="card"><h2>فصل المهام</h2><p className="muted" style={{ margin: 0 }}>لا يراجع أحد شاهدًا رفعه بنفسه، ولا يعتمد أحد طلبه بنفسه. مدير النظام لا يعدل الإنجاز أو قرارات المراجعة.</p></div>
        <div className="card"><h2>التوجيه</h2><p className="muted" style={{ margin: 0 }}>التوجيه لأي إدارة: الإدارة التنفيذية ومدير النظام. مسؤول الإدارة: لفريقه في الهيكل فقط، وما عدا ذلك بطلب تعتمده الإدارة التنفيذية.</p></div>
      </div>
    </>
  );
}

/* ---------------- حسابات الدخول A-07 ---------------- */
export function Accounts() {
  const a = api(); const S = a.S, FB = a.FB;
  if (FB.mode === 'ms') return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: a.msAccountsView() }} />;
  const list = S.users.slice().sort((x, y) => (x.acct ? 1 : 0) - (y.acct ? 1 : 0)), none = S.users.filter(u => !u.acct && u.active !== false);
  const state = u => u.active === false ? <span className="pill e-returned">موقوف</span> : u.acct ? (u.email ? <span className="pill e-accepted">مفعّل</span> : <span className="pill e-submitted">بانتظار أول دخول</span>) : <span className="pill e-due">بلا حساب</span>;
  return (
    <>
      <div className="ph"><div><h1>حسابات الدخول<span className="scr">A-07</span></h1><p>ينشئ النظام اسم المستخدم وكلمة مرور مؤقتة آليًا. عند أول دخول يغيّر المستخدم كلمة المرور ويُدخل بريده الرسمي إلزاميًا لتصله الإشعارات</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="btn" href="#org">الهيكل التنظيمي</a>{none.length > 0 && <button className="btn pri" data-act="acct-all">إنشاء حسابات لكل من ليس له حساب ({N(none.length)})</button>}</div></div>
      {!FB.on && <div className="warnbox"><b>وضع التجربة:</b> المنصة مفتوحة من ملف محلي، فالحسابات تُنشأ هنا شكليًا فقط. من الرابط المنشور تُنشأ حسابات فعلية في Firebase.</div>}
      <div className="stats"><Stat v={S.users.filter(u => u.acct).length} l="لهم حساب" /><Stat v={none.length} l="بلا حساب" color="var(--over)" /><Stat v={S.users.filter(u => u.email).length} l="أدخلوا بريدهم الرسمي" /></div>
      <div className="card"><h2>المستخدمون</h2><div className="tbl-wrap"><table><thead><tr><th>الاسم</th><th>الدور</th><th>الإدارة</th><th>اسم المستخدم</th><th>البريد الرسمي</th><th>الحالة</th><th /></tr></thead><tbody>
        {list.map(u => (
          <tr key={u.id}><td><b>{u.name}</b><span className="sub">{u.title || ''}</span></td><td>{a.ROLE7_NAME[u.role]}</td><td>{u.dept ? a.uDepts(u).map(a.deptName).join('، ') : '—'}</td>
            <td className="num" dir="ltr">{u.login || '—'}</td><td className="num" dir="ltr">{u.email || '—'}</td><td>{state(u)}</td>
            <td>{u.active === false ? '' : u.acct ? <button className="btn" data-act="acct-reset" data-id={u.id}>إعادة تعيين كلمة المرور</button> : <button className="btn pri" data-act="acct-one" data-id={u.id}>إنشاء حساب</button>}</td></tr>
        ))}
      </tbody></table></div>
        <p className="note" style={{ margin: '12px 0 0' }}>لإضافة موظفين جدد دفعة واحدة: استورد قالب الهيكل التنظيمي من صفحة «الهيكل التنظيمي»، ثم اضغط «إنشاء حسابات لكل من ليس له حساب» ونزّل ملف بيانات الدخول. إيقاف المستخدم من الهيكل يمنعه من الدخول فورًا.</p></div>
    </>
  );
}

/* ---------------- المهام المتكررة S-10 ---------------- */
export function Recurring() {
  const a = api(); const S = a.S, T = a.TODAY_S, list = [...S.recur].sort((x, y) => x.dept.localeCompare(y.dept));
  return (
    <>
      <div className="ph"><div><h1>المهام المتكررة<span className="scr">S-10</span></h1><p>عرّف المهمة مرة واحدة، وتتولد مواعيدها تلقائيًا حتى نهاية الشهر الجاري وتظهر للإدارة في «مهام الإدارة»</p></div></div>
      <div className="card"><h2>قالب متكرر جديد</h2>
        {/* نموذج غير متحكَّم به: المنصة تقرأ الحقول عند الإرسال وتحدّث قائمة الأنشطة والتلميح عند تغيير الإدارة أو التكرار */}
        <form id="recForm" className="grid g3">
          <div className="field"><label htmlFor="rcTitle">اسم المهمة</label><input id="rcTitle" required placeholder="مثال: رفع التقرير الشهري للبرامج" /></div>
          <div className="field"><label htmlFor="rcDept">الإدارة</label><select id="rcDept">{a.DEPTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div className="field"><label htmlFor="rcOwner">المسؤول</label><input id="rcOwner" placeholder="مسؤول الإدارة" /></div>
          <div className="field"><label htmlFor="rcFreq">التكرار</label><select id="rcFreq" data-freq="rc">{['monthly', 'weekly', 'quarterly'].map(k => <option key={k} value={k}>{a.FREQ[k]}</option>)}</select><span className="muted" style={{ fontSize: 11.5 }} id="rcFreqHint" dangerouslySetInnerHTML={{ __html: a.FREQ_HINT.monthly }} /></div>
          <div className="field"><label htmlFor="rcDue">أول موعد</label><input id="rcDue" type="date" defaultValue={a.addD(T, 3)} required /></div>
          <div className="field"><label htmlFor="rcAct">النشاط المرتبط</label><select id="rcAct" dangerouslySetInnerHTML={{ __html: a.actOptions(a.DEPTS[0].id) }} /></div>
          <div><button className="btn pri" type="submit">إنشاء وتوليد المواعيد</button></div>
        </form></div>
      <div className="card"><h2>القوالب <small>{N(S.recur.filter(r => r.active).length)} فعّال · {N(S.tasks.filter(t => t.src === 'recurring').length)} مهمة مولّدة</small></h2>
        <div className="tbl-wrap"><table><thead><tr><th>المهمة</th><th>الإدارة</th><th>المسؤول</th><th>التكرار</th><th>الموعد القادم</th><th>المولّد</th><th>المنجز في موعده</th><th /></tr></thead><tbody>
          {list.map(r => { const g = S.tasks.filter(t => t.rec === r.id), st = a.tStats(g.filter(t => t.due < T)), nx = a.nextDue(r); return (
            <tr key={r.id} style={r.active ? undefined : { opacity: 0.55 }}><td><b>{r.title}</b>{r.act && <span className="sub">{r.act}</span>}</td><td>{a.deptName(r.dept)}</td><td>{r.owner}</td>
              <td><H html={a.freqText(r)} /></td><td>{nx ? a.fmtD(nx) : <span className="muted">موقوف</span>}</td><td>{N(g.length)}</td>
              <td>{st.total ? N(Math.round(st.ontime / st.total * 100) + '%') : '—'}</td><td><button className="btn" data-act="rec-toggle" data-id={r.id}>{r.active ? 'إيقاف' : 'استئناف'}</button></td></tr>); })}
        </tbody></table></div>
        <p className="note" style={{ margin: '12px 0 0' }}>الإيقاف لا يحذف المهام المولّدة سابقًا. التوليد يتم يوميًا في التشغيل الفعلي، وفي النموذج الأولي عند كل فتح للمنصة.</p></div>
    </>
  );
}

/* ---------------- التخزين والأرشفة A-04 ---------------- */
export function Storage() {
  const a = api(); const st = a.S.settings.storage, FB = a.FB, sample = { act: 'A07', q: 4, ver: 1, file: 'visit_report.pdf', at: a.TODAY.toISOString() };
  const mgr = a.can('acct.manage'), live = FB.on && FB.user;
  return (
    <>
      <div className="ph"><div><h1>التخزين والأرشفة<span className="scr">A-04</span></h1><p>تُحفظ الشواهد في SharePoint الخاص بالجمعية، مرتبة حسب الإدارة والشهر. الموظف يرفع الملف من المنصة ولا يرى رابط التخزين</p></div></div>
      <form id="stoForm" className="grid" key={st.root + st.order + st.naming}><input type="radio" name="sto" value="sharepoint" defaultChecked hidden />
        <div className="grid g2">
          <div className="card"><h2>الترتيب والتسمية</h2><div className="grid">
            <div className="field"><label htmlFor="stRoot">اسم المجلد الجذر في SharePoint</label><input id="stRoot" defaultValue={st.root} /></div>
            <div className="field"><label htmlFor="stOrder">ترتيب المجلدات</label><select id="stOrder" defaultValue={st.order === 'month' ? 'month' : 'dept'}><option value="dept">الإدارة ثم الشهر (موصى به)</option><option value="month">الشهر ثم الإدارة</option></select></div>
            <div className="field"><label htmlFor="stName">تسمية الملف</label><select id="stName" defaultValue={st.naming === 'original' ? 'original' : 'code'}><option value="code">رمز النشاط + الربع + النسخة + الاسم الأصلي</option><option value="original">الاسم الأصلي</option></select></div>
            <div className="field"><label>مثال على مسار ملف يُرفع اليوم</label><div className="path"><H html={a.pathHTML(a.evFolder(sample))} /> / {a.evDriveName(sample)}</div></div>
          </div></div>
          <div className="card"><h2>من يرى الملفات</h2><div className="list" style={{ fontSize: 12.5 }}>
            <div className="it"><span>الموظف ومسؤول الإدارة</span><b>يرفعان الشاهد فقط، ولا يظهر لهما رابط SharePoint</b></div>
            <div className="it"><span>مدير النظام</span><b>يفتح الملفات من المنصة أو من SharePoint مباشرة</b></div>
            <div className="it"><span>المراجع والإدارة التنفيذية</span><b>فهرس الشواهد ومساراتها</b></div>
            <div className="it"><span>الحذف</span><b>ممنوع من المنصة، والنسخ السابقة محفوظة</b></div></div></div>
        </div>
        <div><button className="btn pri" type="submit">حفظ</button></div></form>
      <div className="card"><h2>خادم المنصة وSharePoint والبريد <span className={'pill ' + (live ? 's-ontrack' : 'e-due')}>{FB.on ? (FB.user ? 'متصل بقاعدة البيانات' : 'بانتظار الدخول') : 'وضع التجربة المحلي'}</span></h2>
        <p className="muted" style={{ margin: '0 0 10px' }}>الرفع إلى SharePoint وإرسال الإشعارات بالبريد يتمان من خادم المنصة (Cloudflare Worker مجاني)، فلا يحتاج الموظف حساب Microsoft ولا يرى مكان الملف.</p>
        {mgr && <div className="field" style={{ maxWidth: 520, marginBottom: 10 }}><label htmlFor="stApi">رابط خادم المنصة {a.API_URL ? '(مثبّت)' : '(للتجربة على هذا الجهاز)'}</label><input id="stApi" form="stoForm" dir="ltr" placeholder="https://masar-api.xxxx.workers.dev" defaultValue={a.apiUrl()} /><span className="muted" style={{ fontSize: 12 }}>للتجربة فقط على جهازك. الرابط الدائم لكل المستخدمين يُثبّت في الكود.</span></div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" data-act="sp-health" disabled={!live}>اختبار الاتصال بـ SharePoint والبريد</button>{mgr && <button className="btn" data-act="data-export">تنزيل نسخة كاملة من البيانات (JSON)</button>}<span id="spHealth" className="muted" style={{ alignSelf: 'center', fontSize: 12.5 }} /></div>
        <details style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer', fontWeight: 700 }}>خطوات الإعداد (مرة واحدة)</summary><ol style={{ fontSize: 12.5, lineHeight: 1.9, margin: '8px 0 0' }}>
          <li>إنشاء حساب Cloudflare مجاني، ثم Worker باسم <span dir="ltr">masar-api</span> ولصق ملف <span dir="ltr">worker/worker.js</span> من المستودع.</li>
          <li>في Microsoft Entra ID: تسجيل تطبيق باسم «Masar Platform» بصلاحيات Application: <span dir="ltr">Sites.ReadWrite.All</span> و<span dir="ltr">Mail.Send</span>، مع Grant admin consent، وإنشاء Client secret.</li>
          <li>إدخال القيم في إعدادات الـ Worker (Variables and Secrets)، والتفاصيل في README.</li>
          <li>الضغط على «اختبار الاتصال» هنا.</li></ol></details></div>
    </>
  );
}

/* ---------------- العتبات والمهل A-03 ---------------- */
export function Config() {
  const a = api(); const s = a.S.settings;
  return (
    <>
      <div className="ph"><div><h1>العتبات والمهل<span className="scr">A-03</span></h1><p>الأبعاد والأوزان والعتبات والمهل تُعدَّل من الإعدادات دون برمجة، استعدادًا لاستراتيجية 2027</p></div></div>
      <form id="cfgForm" className="grid g2" key={JSON.stringify([s.on, s.slight, s.resub, s.weights, a.slaHours()])}>
        <div className="card"><h2>عتبات حالة النشاط (الالتزام الزمني)</h2><div className="grid g2">
          <div className="field"><label htmlFor="cOn">على المسار من (%)</label><input id="cOn" type="number" min="50" max="100" defaultValue={s.on} /></div>
          <div className="field"><label htmlFor="cSl">تأخر طفيف من (%)</label><input id="cSl" type="number" min="10" max="99" defaultValue={s.slight} /></div></div>
          <p className="note" style={{ margin: '10px 0 0' }}>أقل من عتبة «تأخر طفيف» يُعد متأخرًا، وبعد أسبوع النهاية دون اكتمال يصبح متجاوزًا للموعد.</p></div>
        <div className="card"><h2>المهل والتصعيد</h2><div className="grid g2">
          <div className="field"><label htmlFor="cSlaH">مهلة المراجعة والاعتماد قبل التصعيد (ساعة)</label><input id="cSlaH" type="number" min="12" max="240" step="12" defaultValue={a.slaHours()} /></div>
          <div className="field"><label htmlFor="cRes">مهلة إعادة الرفع بعد الإرجاع (أيام عمل)</label><input id="cRes" type="number" min="1" max="15" defaultValue={s.resub} /></div></div>
          <p className="note" style={{ margin: '10px 0 0' }}>إذا مضت المهلة على شاهد أو قيمة مؤشر دون مراجعة أو اعتماد، يُنبَّه تلقائيًا كلٌّ من الإدارة التنفيذية والمشرف والمراجع داخل المنصة وبالبريد، ويحق لهم المراجعة.</p></div>
        <div className="card" style={{ gridColumn: '1/-1' }}><h2>أوزان الأبعاد في مؤشر الجمعية <small>متساوية افتراضيًا كما في ملف الخطة</small></h2><div className="grid g5">
          {a.PERS.map(p => <div className="field" key={p.id}><label htmlFor={'w_' + p.id}>{p.name}</label><input id={'w_' + p.id} type="number" min="0" max="5" step="0.5" defaultValue={s.weights[p.id]} /></div>)}</div></div>
        <div><button className="btn pri" type="submit">حفظ وإعادة الاحتساب</button></div>
      </form>
    </>
  );
}
