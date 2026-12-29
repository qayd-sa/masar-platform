// «بريدي» و«اجتماعات Teams» بـReact: رأس الصفحة والمؤشرات والمجلدات وقائمة الرسائل والاجتماعات.
// قارئ الرسالة وتفاصيل الاجتماع تبقى من المنصة داخل الإطار (mlReader وtmsDetail)، والمنشئ والنماذج نوافذ المنصة نفسها.
// الربط مع Outlook وTeams، والتحميل، والإرسال، والردود كلها في المنصة دون تغيير.
import { api, N, HelpBtn, Ic } from './common.jsx';

const html = h => ({ __html: h });

function Head({ title, code, desc, tools }) {
  return <div className="ph"><div><h1>{title}<span className="scr">{code}</span><HelpBtn /></h1><p>{desc}</p></div>{tools}</div>;
}
function Connect({ ico, title, desc, err, act, loading, label }) {
  return (
    <div className="card ml-connect"><div className="ml-ic">{ico}</div><div><h2 style={{ margin: '0 0 6px' }}>{title}</h2><p className="muted" style={{ margin: '0 0 10px' }}>{desc}</p>
      {err && <p className="qr-ret" style={{ margin: '0 0 10px' }}>{err}</p>}<button className="btn pri" data-act={act}>{loading ? 'جارٍ الربط…' : label}</button></div></div>
  );
}
function NeedMs({ what }) {
  return <div className="card empty"><p style={{ margin: '0 0 6px' }}><b>{what} مع الدخول بحساب Microsoft.</b></p><p className="muted" style={{ margin: 0 }}>ادخل إلى المنصة بحساب الجمعية في Microsoft 365 لتظهر {what === 'يعمل البريد' ? 'رسائلك' : 'اجتماعاتك'} هنا.</p></div>;
}

export function Mail() {
  const a = api(); const ML = a.ML, avail = a.mlAvail(), f = ML.folder;
  const head = <Head title="بريدي" code="ML-01" desc={<>بريدك في Outlook داخل المنصة: أنشئ الرسائل وأرفق الملفات، ورد على الكل، وأعد التوجيه والإرسال، مع ما ينتظر ردك أولًا وتنبيه بعد {N(a.ML_HOURS)} ساعة عمل</>}
    tools={ML.on && <div className="qr-tools"><button className="btn pri" data-act="mc-open" data-mode="new">رسالة جديدة</button><button className="btn" data-act="mx-reload">{ML.loading || ML.flLoading ? 'جارٍ التحديث…' : 'تحديث'}</button></div>} />;
  if (!avail) return <>{head}<NeedMs what="يعمل البريد" /></>;
  if (!ML.on) return <>{head}<Connect ico="✉️" title="اربط بريدك في Outlook" desc="تُقرأ رسائلك من حسابك مباشرة ولا تُحفظ في المنصة ولا يراها غيرك. يُحفظ فقط ما يلزم لتذكيرك بالرد." err={ML.err} act="ml-connect" loading={ML.loading} label="ربط البريد" /></>;
  const L = ML.list, need = L.filter(a.mlNeeds), late = L.filter(a.mlLate), unread = L.filter(m => m.unread), inbox = f === 'inbox';
  const q = a.normAr(ML.q || ''), flt = ML.filter, src = a.mxCur();
  const list = src.filter(m => (!inbox || flt === 'all' || (flt === 'need' && a.mlNeeds(m)) || (flt === 'late' && a.mlLate(m)) || (flt === 'unread' && m.unread))
    && (!q || a.normAr(m.subject + ' ' + m.fromName + ' ' + m.from + ' ' + m.preview + ' ' + (m.toL || []).map(x => x.name + ' ' + x.address).join(' ')).includes(q)));
  const ago = m => { if (!inbox) return a.fmtG(new Date(m.at), { day: 'numeric', month: 'short' }); const h = a.mlWorkH(m.at); return h < 1 ? 'الآن' : h < 24 ? <>{N(Math.round(h))} س</> : <>{N(Math.floor(h / 24))} ي عمل</>; };
  const who = m => (f === 'sentitems' || f === 'drafts') ? 'إلى: ' + ((m.toL || []).map(x => x.name || x.address).join('، ') || '—') : (m.fromName || m.from);
  const sel = src.find(m => m.id === ML.sel);
  const cnt = k => (k === 'inbox' ? unread.length : k === 'drafts' && ML.fl.drafts ? ML.fl.drafts.length : 0);
  const kpi = (k, label, v, color) => <button className={'card gv-k ml-k ' + (flt === k ? 'on' : '')} data-act="ml-f" data-f={k}><span>{label}</span><b style={color ? { color } : undefined}>{N(v)}</b></button>;
  const fname = (a.MX_FOLDERS.find(x => x[0] === f) || [])[1] || '';
  return (
    <>
      {head}
      {inbox && <div className="grid g4 gv-kpis">
        {kpi('need', 'تنتظر ردك', need.length)}
        {kpi('late', <>تجاوزت {N(a.ML_HOURS)} ساعة</>, late.length, late.length ? 'var(--over)' : 'var(--ok)')}
        {kpi('unread', 'غير مقروءة', unread.length)}
        {kpi('all', 'الوارد', L.length)}
      </div>}
      {ML.err && <p className="qr-ret">{ML.err}</p>}
      <div className={'ml-wrap mx-wrap ' + (sel ? 'has-sel' : '')}>
        <nav className="card mx-fold" aria-label="مجلدات البريد">
          {a.MX_FOLDERS.map(([k, t]) => (
            <button key={k} className={'mx-f ' + (k === f ? 'on' : '')} data-act="mx-folder" data-f={k} aria-current={k === f ? 'true' : undefined}>
              <span style={{ display: 'contents' }} dangerouslySetInnerHTML={html(a.mxIco(k))} /><span>{t}</span>{cnt(k) ? <b>{N(cnt(k))}</b> : null}
            </button>
          ))}
        </nav>
        <div className="card ml-list">
          {/* البحث غير متحكَّم به: المنصة تقرأه وتعيد العرض، وReact يُبقي النص وموضع المؤشر كما هما */}
          <div className="field" style={{ margin: '0 0 8px' }}><label htmlFor="mlQ" className="sr">بحث</label><input id="mlQ" key={'q-' + f} defaultValue={ML.q || ''} placeholder={'بحث في ' + fname} /></div>
          {ML.flLoading === f ? <p className="muted" style={{ padding: 10 }}>جارٍ التحميل…</p> : list.map(m => (
            <button key={m.id} className={`ml-it ${m.unread && inbox ? 'unread' : ''} ${m.id === ML.sel ? 'on' : ''} ${inbox && a.mlLate(m) ? 'late' : ''}`} data-act="ml-open" data-id={m.id}>
              <span className="ml-from">{who(m)}{m.imp ? <> <span className="ml-imp" title="مهمة">!</span></> : null}</span>
              <span className="ml-ago">{m.hasAtt ? <><span title="فيها مرفقات"><Ic n="clip" /></span> </> : null}{m.flag ? <><span className="mx-flg" title="للمتابعة">⚑</span> </> : null}{ago(m)}</span>
              <b className="ml-sub">{f === 'drafts' ? <><span className="mx-dr">مسودة</span> </> : null}{m.subject}</b>
              <span className="ml-pre" dangerouslySetInnerHTML={html(a.esc(m.preview).slice(0, 120))} />
              {inbox ? (a.mlNeeds(m) ? <span className={'ml-tag ' + (a.mlLate(m) ? 'late' : '')}>{a.mlLate(m) ? 'متأخر الرد' : 'بانتظار ردك'}</span> : m.replied || a.mlMeta().replied[m.id] ? <span className="ml-tag ok">رُدّ عليها</span> : null) : null}
            </button>
          ))}
          {ML.flLoading !== f && !list.length && <p className="muted" style={{ padding: 10 }}>لا رسائل هنا.</p>}
        </div>
        <div className="card ml-read" id="mlRead" dangerouslySetInnerHTML={html(sel ? a.mlReader(sel) : '<div class="empty muted">اختر رسالة لقراءتها، أو أنشئ رسالة جديدة.</div>')} />
      </div>
      {inbox && <p className="note hint">الرسالة «تنتظر ردك» إذا وصلتك مباشرة (لا نسخة)، من شخص لا من نظام آلي، ولم تردّ عليها من المنصة أو من Outlook. يُحسب التأخير بساعات العمل دون الجمعة والسبت.</p>}
    </>
  );
}

function MeetingItem({ e }) {
  const a = api(); const pend = a.tmsPending(e), lv = a.tmsLive(e), TMS = a.TMS;
  return (
    <div className={`tms-it ${e.id === TMS.sel ? 'on' : ''} ${e.cancel ? 'cx' : ''} ${pend ? 'pend' : ''} ${lv ? 'live' : ''}`}>
      <button className="tms-it-b" data-act="tms-open" data-id={e.id}>
        <span className="tms-tm">{e.allDay ? 'طوال اليوم' : <>{a.tmsHM(e.s)}<small>{a.tmsHM(e.e)}</small></>}</span>
        <span className="tms-it-m"><b>{e.cancel ? <><span className="tms-cx">أُلغي</span> </> : null}{e.subj}</b>
          <span className="sub">{e.isOrg ? 'أنت المنظِّم' : (e.org.name || e.org.address)}{e.loc && !/Microsoft Teams/i.test(e.loc) ? ' · ' + e.loc : ''} · {N(e.att.length)} مدعو</span>
          <span className="tms-tags">{e.online ? <span className="tms-teams">Teams</span> : null}<span style={{ display: 'contents' }} dangerouslySetInnerHTML={html(a.tmsPill(e.isOrg ? 'organizer' : e.resp))} />{e.series ? <span className="tms-pill" style={{ '--c': 'var(--muted)' }}>متكرر</span> : null}</span>
        </span>
      </button>
      {e.join && lv ? <a className="btn pri tms-join sm" href={e.join} target="_blank" rel="noopener">انضم</a> : null}
    </div>
  );
}

export function Teams() {
  const a = api(); const TMS = a.TMS, avail = a.mlAvail();
  const head = <Head title="اجتماعات Teams" code="TM-01" desc="استقبل دعوات الاجتماعات ورد عليها، وانضم إلى اجتماع Teams بضغطة، وجدول اجتماعًا جديدًا يصل الحضور برابط Teams من تقويمك في Outlook"
    tools={TMS.on && <div className="qr-tools"><button className="btn pri" data-act="tms-new">جدولة اجتماع</button><button className="btn" data-act="tms-refresh">{TMS.loading ? 'جارٍ التحديث…' : 'تحديث'}</button></div>} />;
  if (!avail) return <>{head}<NeedMs what="تعمل الاجتماعات" /></>;
  if (!TMS.on) return <>{head}<Connect ico={<Ic n="cal" />} title="اربط تقويمك في Outlook وTeams" desc="تُقرأ اجتماعاتك من حسابك مباشرة ولا تُحفظ في المنصة ولا يراها غيرك. الدعوات التي ترسلها من هنا تخرج من تقويمك كما لو أرسلتها من Outlook." err={TMS.err} act="tms-connect" loading={TMS.loading} label="ربط التقويم" /></>;
  const L = TMS.list, t = a.tmsTodayL(), [ws, we] = a.tmsRange('week'), live = L.filter(e => !e.cancel && !e.allDay), now = a.tmsNowL();
  const today = live.filter(e => e.s.slice(0, 10) === t), week = live.filter(e => e.s.slice(0, 10) >= ws && e.s.slice(0, 10) <= we), pend = L.filter(a.tmsPending), teams = week.filter(e => e.online);
  const next = live.filter(e => e.e > now && e.resp !== 'declined').sort((x, y) => x.s.localeCompare(y.s))[0];
  const r = TMS.range;
  const list = (r === 'pending' ? pend : (() => { const [x, y] = a.tmsRange(r); return L.filter(e => e.s.slice(0, 10) >= x && e.s.slice(0, 10) <= y && (r !== 'up' || e.e >= now)); })())
    .slice().sort((x, y) => (r === 'past' ? y.s.localeCompare(x.s) : x.s.localeCompare(y.s)));
  const days = [...new Set(list.map(e => e.s.slice(0, 10)))], sel = L.find(e => e.id === TMS.sel);
  const nm = next && a.tmsMin(next.s);
  const when = next ? (nm <= 0 ? 'جارٍ الآن' : nm < 60 ? <>بعد {N(nm)} دقيقة</> : a.tmsDay(next.s.slice(0, 10)) + ' ' + a.tmsHM(next.s)) : '';
  const kpi = (k, label, v, color) => <button className={'card gv-k ml-k ' + (r === k ? 'on' : '')} data-act="tms-r" data-r={k}><span>{label}</span><b style={color ? { color } : undefined}>{N(v)}</b></button>;
  return (
    <>
      {head}
      {next && (
        <div className={'card tms-next ' + (a.tmsLive(next) ? 'live' : '')}>
          <div className="tms-nx-t"><span className="muted">{a.tmsLive(next) ? 'الاجتماع الحالي' : 'اجتماعك التالي'}</span><b>{next.subj}</b>
            <span>{when} · {a.tmsHM(next.s)}–{a.tmsHM(next.e)}{next.org.name && !next.isOrg ? ' · ' + next.org.name : ''}</span></div>
          <div className="ml-acts">
            {next.join ? <a className={'btn ' + (a.tmsLive(next) ? 'pri' : '') + ' tms-join'} href={next.join} target="_blank" rel="noopener"><span style={{ display: 'contents' }} dangerouslySetInnerHTML={html(a.tmsIcoV())} /> انضم إلى Teams</a> : null}
            <button className="btn" data-act="tms-open" data-id={next.id}>التفاصيل</button></div>
        </div>
      )}
      <div className="grid g4 gv-kpis">
        {kpi('today', 'اجتماعات اليوم', today.length)}
        {kpi('week', 'هذا الأسبوع', week.length)}
        {kpi('pending', 'دعوات بانتظار ردك', pend.length, pend.length ? 'var(--warn)' : 'var(--ok)')}
        <div className="card gv-k ml-k tms-k"><span>عبر Teams هذا الأسبوع</span><b>{N(teams.length)}</b></div>
      </div>
      {TMS.err && <p className="qr-ret">{TMS.err}</p>}
      <div className="seg tms-seg" role="tablist">
        {a.TMS_RL.map(([k, l]) => <button key={k} role="tab" aria-selected={k === r} className={k === r ? 'on' : ''} data-act="tms-r" data-r={k}>{l}{k === 'pending' && pend.length ? <> ({N(pend.length)})</> : null}</button>)}
      </div>
      <div className={'ml-wrap tms-wrap ' + (sel ? 'has-sel' : '')}>
        <div className="card ml-list tms-list">
          {days.map(d => (
            <div className="tms-day" key={d}><h3>{a.tmsDay(d)}<small>{a.fmtG(a.dOf(d), { day: 'numeric', month: 'short' })}</small></h3>
              {list.filter(e => e.s.slice(0, 10) === d).map(e => <MeetingItem key={e.id} e={e} />)}</div>
          ))}
          {!days.length && <p className="muted" style={{ padding: 10 }}>{r === 'pending' ? 'لا دعوات تنتظر ردك.' : 'لا اجتماعات في هذه الفترة.'}</p>}
        </div>
        <div className="card ml-read" id="tmsRead" dangerouslySetInnerHTML={html(sel ? a.tmsDetail(sel) : '<div class="empty muted">اختر اجتماعًا لعرض تفاصيله والرد عليه، أو جدول اجتماعًا جديدًا.</div>')} />
      </div>
      <p className="note hint">الاجتماعات من تقويمك في Outlook لأسبوعين ماضيين وخمسة أسابيع قادمة. تُحدَّث كل 5 دقائق، ويصلك تنبيه قبل كل اجتماع بعشر دقائق ما دامت المنصة مفتوحة.</p>
    </>
  );
}
