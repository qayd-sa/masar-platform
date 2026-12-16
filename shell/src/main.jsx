// واجهة منصة مَسار الخارجية بـReact: شريط الأقسام، ولوحة القسم المختار، والمفضلة، وآخر ما زرت، وتبويبات الصفحات المتقاربة.
// تتواصل مع المنصة عبر window.MasarBridge فقط (snapshot / go / subscribe)، فتبقى الشاشات الحالية تعمل كما هي داخلها.
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { Star, Search, PanelRightClose, PanelRightOpen, Ellipsis, X, History } from 'lucide-react';
import { buildNav, sectionOf, entryKeys } from './nav.js';
import { registerViews } from './views/host.jsx';
import './shell.css';

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* التخزين غير متاح */ } },
};
const MOBILE_Q = '(max-width: 820px)';
const sameSnap = (a, b) => a && b && a.uid === b.uid && a.route === b.route && a.landing === b.landing && a.items.length === b.items.length && a.items.every((x, i) => x.k === b.items[i].k && x.t === b.items[i].t);

function useSnapshot(B) {
  const [snap, setSnap] = useState(() => B.snapshot());
  useEffect(() => B.subscribe(() => { const n = B.snapshot(); setSnap(o => (sameSnap(o, n) ? o : n)); }), [B]);
  useEffect(() => { const h = () => { const n = B.snapshot(); setSnap(o => (sameSnap(o, n) ? o : n)); }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, [B]);
  return snap;
}
function useMedia(q) {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q); const h = () => setM(mq.matches); mq.addEventListener('change', h); return () => mq.removeEventListener('change', h); }, [q]);
  return m;
}

function App({ B, hosts }) {
  const snap = useSnapshot(B);
  const mobile = useMedia(MOBILE_Q);
  const uid = snap.uid || 'anon';
  const nav = useMemo(() => buildNav(snap.items), [snap.items]);
  const route = snap.route;
  const routeSec = sectionOf(route);
  const [picked, setPicked] = useState(null);           // القسم الذي اختاره المستخدم من الشريط
  const [collapsed, setCollapsed] = useState(() => LS.get('masar-shell-collapsed', false));
  const [favs, setFavs] = useState([]);
  const [recent, setRecent] = useState([]);
  const [hubLast, setHubLast] = useState({});
  const [sheet, setSheet] = useState(null);             // على الجوال: 'all' أو معرّف قسم

  useEffect(() => { setFavs(LS.get('masar-fav-' + uid, [])); setRecent(LS.get('masar-recent-' + uid, [])); setHubLast(LS.get('masar-hub-' + uid, {})); setPicked(null); }, [uid]);
  useEffect(() => { setPicked(null); setSheet(null); }, [route]);
  useEffect(() => {
    if (!route || !snap.uid) return;
    setRecent(r => { const n = [route, ...r.filter(x => x !== route)].slice(0, 8); LS.set('masar-recent-' + uid, n); return n; });
    const h = nav.hubOf[route];
    if (h) setHubLast(m => { const n = { ...m, [h.id]: route }; LS.set('masar-hub-' + uid, n); return n; });
  }, [route, uid]);
  useEffect(() => { document.querySelector('.app')?.classList.toggle('shell-collapsed', !!collapsed && !mobile); LS.set('masar-shell-collapsed', collapsed); }, [collapsed, mobile]);

  const shownId = picked || routeSec;
  const shown = nav.sections.find(s => s.id === shownId) || nav.sections.find(s => s.id === routeSec) || nav.sections[0];
  const allEntries = useMemo(() => nav.sections.flatMap(s => s.entries), [nav]);
  const entryById = useMemo(() => Object.fromEntries(allEntries.map(e => [e.id, e])), [allEntries]);
  const entryOfKey = useCallback(k => allEntries.find(e => entryKeys(e).includes(k)), [allEntries]);
  const target = e => (e.type === 'hub' ? (e.keys.includes(hubLast[e.id]) ? hubLast[e.id] : e.keys[0]) : e.k);
  const favEntries = favs.map(id => entryById[id]).filter(Boolean);
  const recentEntries = [];
  const shownIds = new Set((nav.sections.find(s => s.id === (picked || routeSec))?.entries || []).map(e => e.id));
  recent.forEach(k => { const e = entryOfKey(k); if (e && !entryKeys(e).includes(route) && !favs.includes(e.id) && !shownIds.has(e.id) && !recentEntries.includes(e)) recentEntries.push(e); });
  const toggleFav = id => setFavs(f => { const n = f.includes(id) ? f.filter(x => x !== id) : [...f, id].slice(-8); LS.set('masar-fav-' + uid, n); return n; });

  const onRail = s => {
    if (s.entries.length === 1) { const t = target(s.entries[0]); setPicked(null); B.go(t); if (mobile) setSheet(null); return; }
    if (mobile) { setSheet(sheet === s.id ? null : s.id); return; }
    setPicked(s.id === routeSec ? null : s.id);
    if (collapsed) setCollapsed(false);
  };

  if (!snap.uid || snap.landing) return null;
  const primary = nav.sections.filter(s => !s.bottom);
  const bottom = nav.sections.filter(s => s.bottom);
  const mobilePrimary = primary.slice(0, 4);
  const hub = nav.hubOf[route];

  const railBtn = s => (
    <button type="button" key={s.id} className={'mrail-btn' + (s.id === routeSec ? ' on' : '') + (!mobile && s.id === shown?.id && s.id !== routeSec ? ' shown' : '')}
      data-sec={s.id} aria-current={s.id === routeSec ? 'true' : undefined} aria-label={s.title} title={s.title} onClick={() => onRail(s)}>
      <s.Icon size={20} strokeWidth={1.8} aria-hidden="true" /><span>{s.short}</span>
    </button>
  );
  const row = (e, opts = {}) => {
    const on = entryKeys(e).includes(route); const fav = favs.includes(e.id);
    return (
      <li key={(opts.prefix || '') + e.id} className="mpan-row">
        <a href={'#' + target(e)} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} data-entry={e.id} onClick={() => setSheet(null)}>
          {opts.icon}<span className="mpan-t">{e.title}</span>{e.type === 'hub' && <span className="mpan-count" title={e.keys.length + ' صفحات بتبويبات'}>{e.keys.length}</span>}
        </a>
        {!opts.noStar && <button type="button" className={'mpan-star' + (fav ? ' on' : '')} aria-pressed={fav} aria-label={(fav ? 'إزالة من مفضلتي: ' : 'تثبيت في مفضلتي: ') + e.title} title={fav ? 'إزالة من مفضلتي' : 'تثبيت في مفضلتي'} onClick={() => toggleFav(e.id)}>
          <Star size={14} aria-hidden="true" fill={fav ? 'currentColor' : 'none'} />
        </button>}
      </li>
    );
  };

  const panel = (
    <div className="mpan">
      <div className="mpan-head">
        <span className="mpan-role">{snap.roleName}</span>
        <button type="button" className="mpan-icon" onClick={() => setCollapsed(true)} aria-label="إخفاء اللوحة" title="إخفاء اللوحة"><PanelRightClose size={18} aria-hidden="true" /></button>
      </div>
      <button type="button" className="mpan-search" data-act="cmdk"><Search size={16} aria-hidden="true" /><span>ابحث في المنصة</span><kbd>Ctrl K</kbd></button>
      {favEntries.length > 0 && (
        <nav className="mpan-group" aria-label="مفضلتي"><div className="mpan-h">مفضلتي</div><ul>{favEntries.map(e => row(e, { prefix: 'f-' }))}</ul></nav>
      )}
      {shown && (
        <nav className="mpan-group mpan-anim" key={shown.id} aria-label={shown.title} data-sec={shown.id}>
          <div className="mpan-h">{shown.title}</div>
          <ul>{shown.entries.map(e => row(e))}</ul>
          {favEntries.length === 0 && <p className="mpan-tip">ثبّت الصفحات التي تستخدمها كثيرًا بالنجمة لتظهر هنا أولًا.</p>}
        </nav>
      )}
      {recentEntries.length > 0 && (
        <nav className="mpan-group mpan-recent" aria-label="آخر ما زرت"><div className="mpan-h">آخر ما زرت</div>
          <ul>{recentEntries.slice(0, 3).map(e => row(e, { prefix: 'r-', noStar: true, icon: <History size={14} aria-hidden="true" className="mpan-ri" /> }))}</ul></nav>
      )}
    </div>
  );

  const rail = (
    <div className="mrail">
      <div className="mrail-top">{(mobile ? mobilePrimary : primary).map(railBtn)}</div>
      {mobile ? (
        <button type="button" className={'mrail-btn' + (sheet === 'all' ? ' shown' : '')} onClick={() => setSheet(sheet === 'all' ? null : 'all')} aria-label="كل الأقسام" aria-expanded={sheet === 'all'}>
          <Ellipsis size={20} aria-hidden="true" /><span>المزيد</span>
        </button>
      ) : (
        <div className="mrail-bottom">
          {bottom.map(railBtn)}
          {collapsed && <button type="button" className="mrail-btn mrail-toggle" onClick={() => setCollapsed(false)} aria-label="إظهار اللوحة" title="إظهار اللوحة"><PanelRightOpen size={20} aria-hidden="true" /><span>اللوحة</span></button>}
        </div>
      )}
    </div>
  );

  const tabs = hub ? (
    <div className="mtabs" role="tablist" aria-label={hub.title}>
      <span className="mtabs-title">{hub.title}</span>
      {hub.keys.map(k => <Tab key={k} k={k} t={nav.title[k]} sel={k === route} keys={hub.keys} go={B.go} />)}
    </div>
  ) : null;

  const sheetSections = sheet === 'all' ? nav.sections : nav.sections.filter(s => s.id === sheet);
  return (
    <>
      {createPortal(rail, hosts.rail)}
      {createPortal(panel, hosts.panel)}
      {createPortal(tabs, hosts.tabs)}
      {mobile && sheet && createPortal(<Sheet onClose={() => setSheet(null)} title={sheet === 'all' ? 'كل الأقسام' : sheetSections[0]?.title}>
        {favEntries.length > 0 && sheet === 'all' && <><div className="mpan-h">مفضلتي</div><ul>{favEntries.map(e => row(e, { prefix: 'f-' }))}</ul></>}
        {sheetSections.map(s => <div key={s.id}>{sheet === 'all' && <div className="mpan-h">{s.title}</div>}<ul>{s.entries.map(e => row(e))}</ul></div>)}
      </Sheet>, hosts.sheet)}
    </>
  );
}

function Tab({ k, t, sel, keys, go }) {
  const onKey = e => {
    const i = keys.indexOf(k); let n = -1;
    if (e.key === 'ArrowLeft') n = (i + 1) % keys.length;          // الاتجاه من اليمين لليسار
    else if (e.key === 'ArrowRight') n = (i - 1 + keys.length) % keys.length;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = keys.length - 1;
    if (n >= 0) { e.preventDefault(); go(keys[n]); setTimeout(() => document.querySelector(`#shellTabs [data-k="${keys[n]}"]`)?.focus(), 60); }
  };
  return <button type="button" role="tab" data-k={k} aria-selected={sel} tabIndex={sel ? 0 : -1} className={'mtabs-tab' + (sel ? ' on' : '')} onClick={() => go(k)} onKeyDown={onKey}>{t}</button>;
}

function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement; ref.current?.querySelector('a,button')?.focus();
    const h = e => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    document.addEventListener('keydown', h, true);
    return () => { document.removeEventListener('keydown', h, true); if (prev && prev.focus) prev.focus(); };
  }, []);
  return (
    <div className="msheet-back" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="msheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="msheet-head"><b>{title}</b><button type="button" className="mpan-icon" onClick={onClose} aria-label="إغلاق"><X size={18} aria-hidden="true" /></button></div>
        <div className="msheet-body">{children}</div>
      </div>
    </div>
  );
}

function mount() {
  const B = window.MasarBridge;
  if (!B || B.off || document.getElementById('shellRoot')) return;
  const app = document.querySelector('.app'), side = document.querySelector('.side'), nav = document.getElementById('nav'), view = document.getElementById('view');
  if (!app || !side || !nav || !view) return;
  const mk = (tag, id, attrs = {}) => { const el = document.createElement(tag); el.id = id; Object.entries(attrs).forEach(([a, v]) => el.setAttribute(a, v)); return el; };
  const rail = mk('nav', 'shellRail', { 'aria-label': 'أقسام المنصة' });
  app.insertBefore(rail, app.firstChild);
  const panel = mk('div', 'shellPanel'); nav.after(panel);
  const tabs = mk('div', 'shellTabs'); view.parentNode.insertBefore(tabs, view);
  const sheet = mk('div', 'shellSheet'); document.body.appendChild(sheet);
  const root = mk('div', 'shellRoot', { hidden: '' }); document.body.appendChild(root);
  app.classList.add('shell-on');
  createRoot(root).render(<App B={B} hosts={{ rail, panel, tabs, sheet }} />);
  try { registerViews(B); } catch (e) { console.error('[masar] React views', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
