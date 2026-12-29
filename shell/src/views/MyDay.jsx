// «يومي» بـReact. التخطيط والمؤقت والصلاة والتذكيرات تبقى في محرك المنصة (plGet، plTm…)، وReact يعرضها.
// الساعة والعد التنازلي والمؤقت يحدّثها مؤقّت المنصة مباشرة عبر المعرّفات mdClock وmdCd وmdArc وmdTmVal.
import { api, Legacy, N, Ic } from './common.jsx';
import { Focus, Routine } from './Programs.jsx';

const pad = n => String(n).padStart(2, '0');

export default function MyDay() {
  const a = api();
  const u = a.curU(), r = a.plGet(), day = a.TODAY_S, h = new Date().getHours(), D = a.plDay(day), nm = a.plNowMin();
  const plHM = a.plHM, PL_TCOL = a.PL_TCOL, sched = r.sched || {};
  const greet = h < 12 ? 'صباح الخير والإيجابية' : h < 17 ? 'يومك مليء بالإنجاز' : 'مساء الخير والإيجابية';
  const greet2 = h < 12 ? 'يومٌ جديد… وأثرٌ جميل ننتظره منك' : h < 17 ? 'استمر… فكل خطوة تقرّبنا من الأثر' : 'شكرًا لعطائك اليوم';
  if (a.plQi == null) { const d = new Date(); a.plQi = (d.getDate() * 7 + d.getMonth() * 3) % a.PL_Q.length; }
  const q = a.PL_Q[a.plQi % a.PL_Q.length];

  // مهام اليوم
  const overdue = a.myOpenTasks().filter(t => t.due < day && !(sched[t.id] && sched[t.id].d >= day));
  const pTasks = D.items.filter(i => i.type === 'task'), done = pTasks.filter(i => i.done).length, tot = pTasks.length + D.platSched.length + D.platDue.length;
  const pct0 = tot ? Math.round(done / tot * 100) : 0;
  const PlatRow = ({ x, lbl }) => (
    <div className="md-it plat"><span className="md-dot" style={{ background: PL_TCOL.plat }} /><span className="tx click" data-act="md-task" data-id={x.id}>{x.x} <span className="tag">{lbl}</span></span>
      <button className="md-x" data-act="pl-sched" data-id={x.id} title="جدولة">⏱</button></div>
  );

  // جدول اليوم
  const timed = D.all.filter(i => i.t).sort(a.plSort); const nextI = timed.findIndex(i => a.plMin(i.t) > nm);
  // التذكيرات القادمة
  const rems = (r.items || []).filter(i => !i.done && i.t && (i.rem != null && i.rem !== '' || i.type === 'rem') && (i.d > day || (i.d === day && a.plMin(i.t) >= nm)))
    .sort((x, y) => (x.d + x.t).localeCompare(y.d + y.t)).slice(0, 6);
  const notifAsk = ('Notification' in window) && Notification.permission !== 'granted';
  // الصلاة
  const P = a.plPrayerList(), s = Math.max(0, Math.floor((P.nd - P.now) / 1000));
  // المؤقت
  const tm = a.plTm, C = 2 * Math.PI * 52, sess = (r.focus || {})[day] || 0;
  // الأسبوع
  const ws = a.plWeekStart(0), we = a.addD(ws, 6), wk = a.myOpenTasks().filter(t => t.due >= ws && t.due <= we), wkS = wk.filter(t => sched[t.id]);

  return (
    <>
      <Legacy html={a.startCard()} />
      <Legacy html={a.tmsDaySec()} />
      <Legacy html={a.mlDaySec()} />
      <Legacy html={a.qrBanner()} />
      <Legacy html={a.awBanner()} />
      <div className="md-hero">
        <div className="md-h1">
          <div><h1 className="md-g1">{greet}، {(u.name || '').split(' ')[0]}</h1><div className="md-g2">{greet2}</div></div>
          <div className="md-clock">
            <div className="md-dates"><b>{a.PL_DAYS[a.dOf(day).getUTCDay()]}</b><span>{a.fmtH(a.TODAY)}</span><small>{a.fmtG(a.TODAY, { day: 'numeric', month: 'long', year: 'numeric' })} م</small></div>
            <div className="md-time-big num" id="mdClock">{plHM(pad(h) + ':' + pad(new Date().getMinutes()), false)}<small>{a.plPrefs().fmt === '24' ? '' : h < 12 ? 'ص' : 'م'}</small></div>
          </div>
        </div>
        <div className="md-quote"><span className="md-chip">{q[0]}</span><p>{q[1]}</p>
          <div className="md-qf"><span>{q[2] ? '— ' + q[2] : ''}</span><button className="md-qb" data-act="md-q" aria-label="العبارة التالية">‹</button></div></div>
        <button className="md-set" data-act="md-settings" title="إعدادات يومي">⚙</button>
      </div>
      <Focus />
      <div className="md-grid">
        <Routine />
        {/* مهام اليوم */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--pink)' }}>✓</span>مهام اليوم<small>{N(done)} من {N(tot)}</small><button className="btn" data-act="md-add" data-type="task" data-d={day}>مهمة</button></h2>
          <div className="md-prog"><i style={{ width: pct0 + '%' }} /></div>
          <div className="md-list">
            {[...pTasks].sort(a.plSort).map(i => (
              <div className={'md-it ' + (i.done ? 'done' : '')} key={'t' + i.id}>
                <button className="md-chk" data-act="md-toggle" data-id={i.id} aria-label={i.done ? 'إلغاء الإنجاز' : 'تم'}>{i.done ? '✓' : ''}</button>
                <span className="tx">{i.x}{i.t ? <> <span className="tag">{plHM(i.t)}</span></> : null}</span>
                <button className="md-x" data-act="md-edit" data-id={i.id} title="تعديل">✎</button><button className="md-x" data-act="md-del" data-id={i.id} title="حذف">×</button>
              </div>
            ))}
            {D.platSched.map(x => <PlatRow key={'s' + x.id} x={x} lbl={'مجدولة ' + plHM(x.t)} />)}
            {D.platDue.map(x => <PlatRow key={'d' + x.id} x={x} lbl="تستحق اليوم" />)}
            {overdue.map(t => <PlatRow key={'o' + t.id} x={{ id: t.id, x: t.title }} lbl={'متأخرة منذ ' + a.fmtD(t.due)} />)}
            {!(tot + overdue.length) && <div className="md-empty">لا مهام لليوم… أضف أول مهمة</div>}
          </div></div>
        {/* جدول اليوم */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--orange)' }}>◷</span>جدول اليوم<small>{timed.length ? <>متبقٍ {N(timed.filter(i => a.plMin(i.t) > nm).length)} من {N(timed.length)}</> : ''}</small><button className="btn" data-act="md-add" data-type="meet" data-d={day}>موعد</button></h2>
          <div className="md-list">
            {timed.map((i, k) => {
              const m = a.plMin(i.t), end = m + (+i.dur || (i.type === 'rem' ? 0 : 30)), now = m <= nm && nm < end, past = end <= nm && !now;
              return (
                <div key={(i.plat ? 'p' : 'i') + i.id + '-' + k} className={`md-it ag ${now ? 'now' : ''} ${past ? 'past' : ''} ${k === nextI ? 'next' : ''}`}>
                  <span className="md-time">{plHM(i.t)}</span><span className="md-dot" style={{ background: PL_TCOL[i.type] || PL_TCOL.plat }} />
                  <span className={'tx ' + (i.plat ? 'click' : '')} {...(i.plat ? { 'data-act': 'md-task', 'data-id': i.id } : {})}>{i.x}{i.type && !i.plat ? <> <span className="tag">{a.PL_TYPES[i.type]}</span></> : null}</span>
                  {now ? <span className="md-badge">جارٍ الآن</span> : k === nextI ? <span className="md-badge soft">بعد {m - nm < 60 ? <>{N(m - nm)} د</> : <>{N(Math.floor((m - nm) / 60))} س</>}</span> : null}
                  {!i.plat && <button className="md-x" data-act="md-edit" data-id={i.id} title="تعديل">✎</button>}
                </div>
              );
            })}
            {!timed.length && <div className="md-empty">لا مواعيد مسجّلة اليوم</div>}
          </div></div>
        {/* مواقيت الصلاة */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: '#943793' }}>☾</span>مواقيت الصلاة<small>{a.plPrefs().city}</small></h2>
          <div className="md-next"><div><span className="muted" style={{ fontSize: 12 }}>الصلاة القادمة</span><b>{P.nn}</b></div>
            <span className="num md-cd" id="mdCd">{[Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(pad).join(':')}</span></div>
          <div className="md-pl">{P.l.map(p => <div key={p.n} className={P.next === p ? 'on' : p.d <= P.now ? 'past' : ''}><span>{p.n}</span><b className="num">{plHM(pad(p.d.getHours()) + ':' + pad(p.d.getMinutes()), false)}</b></div>)}</div></div>
        {/* مهام الأسبوع */}
        <div className="card md-card md-week"><h2><span className="md-ic" style={{ background: 'var(--brand-deep)' }}>▦</span>مهام الأسبوع الحالي<small>{a.fmtD(ws)} – {a.fmtD(we)}</small><a className="btn" href="#planner">افتح أسبوعي</a></h2>
          <div className="md-wk"><div><b>{N(wk.length)}</b><span>تستحق هذا الأسبوع</span></div><div><b>{N(wkS.length)}</b><span>مجدولة في وقت محدد</span></div><div><b style={{ color: 'var(--over)' }}>{N(overdue.length)}</b><span>متأخرة</span></div></div>
          <div className="md-list">
            {[...wk].sort((x, y) => x.due.localeCompare(y.due)).slice(0, 6).map(t => (
              <div className="md-it plat" key={t.id}><span className="md-time">{a.PL_DAYS[a.dOf(t.due).getUTCDay()]}</span><span className="tx click" data-act="md-task" data-id={t.id}>{t.title}</span>
                {sched[t.id] ? <span className="tag">{a.fmtD(sched[t.id].d)} {plHM(sched[t.id].t)}</span> : <button className="btn" data-act="pl-sched" data-id={t.id}>جدولة</button>}</div>
            ))}
            {!wk.length && <div className="md-empty">لا مهام مستحقة هذا الأسبوع</div>}
          </div></div>
        {/* التذكيرات */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--cyan)' }}><Ic n="bell" /></span>التذكيرات<button className="btn" data-act="md-add" data-type="rem" data-d={day}>تذكير</button></h2>
          <div className="md-list">
            {rems.map(i => <div className="md-it" key={i.id}><span className="md-time">{i.d === day ? 'اليوم' : a.fmtD(i.d)} {plHM(i.t)}</span><span className="tx">{i.x}</span><button className="md-x" data-act="md-edit" data-id={i.id}>✎</button></div>)}
            {!rems.length && <div className="md-empty">لا تذكيرات قادمة</div>}
          </div>
          <p className="muted" style={{ fontSize: 11.5, margin: '8px 0 0' }}>يصلك التذكير في المنصة بصوت خافت{notifAsk ? <> · <a href="#" data-act="md-notif-perm">فعّل تنبيهات المتصفح</a></> : null}.</p></div>
        {/* ملاحظات اليوم: غير متحكَّم بها حتى لا يُقاطع الحفظ التلقائي الكتابة */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--green)' }}>✎</span>ملاحظات اليوم<small id="mdNoteSt" /></h2>
          <textarea id="mdNotes" key={'n-' + day} className="md-notes" rows="6" placeholder="اكتب ملاحظاتك… تُحفظ تلقائيًا" defaultValue={(r.notes || {})[day] || ''} /></div>
        {/* مؤقت التركيز */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--green)' }}>⏲</span>مؤقت التركيز<small>جلسات اليوم: {N(sess)}</small></h2>
          <div className="md-tm">
            <div className="md-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--soft)" strokeWidth="9" />
              <circle id="mdArc" cx="60" cy="60" r="52" fill="none" stroke="var(--green)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C.toFixed(2)} strokeDashoffset={(C * (1 - tm.left / tm.total)).toFixed(2)} transform="rotate(-90 60 60)" /></svg>
              <div><b className="num" id="mdTmVal">{pad(Math.floor(Math.ceil(tm.left) / 60))}:{pad(Math.ceil(tm.left) % 60)}</b><span>{tm.lbl}</span></div></div>
            <div className="md-tmc">
              <div className="md-modes">{[['25', 'تركيز', 'جلسة تركيز'], ['45', 'عميق', 'عمل عميق'], ['5', 'استراحة', 'استراحة قصيرة']].map(([m, t, l]) => <button key={m} className={'btn ' + (tm.mode === m ? 'pri' : '')} data-act="md-tm-mode" data-m={m} data-l={l}>{t} {N(m)} د</button>)}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn pri" data-act="md-tm-go" id="mdTmGo" style={{ flex: 1 }}>{tm.run ? 'إيقاف مؤقت' : tm.left < tm.total ? 'متابعة' : 'ابدأ'}</button>
                <button className="btn" data-act="md-tm-reset">إعادة</button>
                {tm.mode === '5' && <button className="btn" data-act="md-pz" title="لعبة الاستراحة">لعبة الاستراحة</button>}
              </div>
            </div>
          </div></div>
        {/* المواقع المثبتة */}
        <div className="card md-card"><h2><span className="md-ic" style={{ background: 'var(--brand)' }}>⌂</span>مواقعي المثبتة<button className="btn" data-act="md-settings">تعديل</button></h2>
          <div className="md-links">
            {(r.links || []).filter(l => l.u).map((l, i) => <a key={i} href={l.u} target="_blank" rel="noopener"><span dangerouslySetInnerHTML={{ __html: a.plIco(l.u) }} />{l.n}</a>)}
            {!(r.links || []).some(l => l.u) && <div className="md-empty">أضف روابطك من «تعديل»</div>}
          </div></div>
      </div>
    </>
  );
}
