// أدوات مشتركة لشاشات React: الوصول لبيانات المنصة وعناصر بصرية صغيرة (أشرطة، شارات، مخطط دائري).
// البيانات والصلاحيات تبقى في المنصة نفسها؛ الشاشات تقرؤها عبر MasarBridge.api فقط.
export const api = () => window.MasarBridge.api;

// جزء ما زال يُبنى بالمنصة السابقة داخل شاشة React (يُنقل مع ميزته في مرحلة لاحقة)
export function Legacy({ html, as: Tag = 'div', className, ...rest }) {
  if (!html) return null;
  return <Tag className={className} {...rest} data-legacy="" style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function AchBar({ x, col }) {
  const a = api();
  if (x == null) return <span className="muted">—</span>;
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <div className="bar" style={{ flex: 1 }}><i style={{ width: Math.min(100, x * 100) + '%', background: col || a.KST_COLOR[a.stOfK(x)] }} /></div>
      <b className="num" style={{ minWidth: 42 }}>{a.pct(x, 0)}</b>
    </div>
  );
}

export function KPill({ st, suffix }) {
  const a = api(); const c = a.KST_COLOR[st];
  return <span className="pill" style={{ color: c, background: `color-mix(in srgb,${c} 14%,transparent)` }}>{a.KST[st]}{suffix ? ' ' + suffix : ''}</span>;
}

export function DualBar({ A, P, col = 'var(--brand)' }) {
  return <div className="dual"><div className="bar"><i className="plan" style={{ width: Math.min(100, P * 100) + '%' }} /><i style={{ width: Math.min(100, A * 100) + '%', background: col }} /></div></div>;
}

export function Donut({ parts, size = 150, label = '' }) {
  const tot = parts.reduce((s, p) => s + p.v, 0), R = size / 2 - 12, C = 2 * Math.PI * R, c = size / 2; let off = 0;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={label}>
      {tot ? parts.filter(p => p.v).map((p, i) => {
        const len = C * p.v / tot; const el = (
          <circle key={i} r={R} cx={c} cy={c} fill="none" stroke={p.col} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${c} ${c})`}><title>{p.t}: {p.v}</title></circle>);
        off += len; return el;
      }) : <circle r={R} cx={c} cy={c} fill="none" stroke="var(--line)" strokeWidth="18" />}
      <text x="50%" y="48%" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--fg)">{tot}</text>
      <text x="50%" y="64%" textAnchor="middle" fontSize="11" fill="var(--muted)">{label}</text>
    </svg>
  );
}

export function MiniBars({ list }) {
  const a = api(); const mx = Math.max(1.2, ...list.map(x => x.C));
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', height: 140, paddingTop: 10 }}>
      {list.map((x, i) => (
        <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
          <span className="num" style={{ fontSize: 11 }}>{a.pct(x.C, 0)}</span>
          <div className="rv-grow" style={{ width: '100%', maxWidth: 46, height: Math.max(4, x.C / mx * 100), background: a.STATUS_COLOR[a.stOfC(x.C)], borderRadius: '6px 6px 0 0' }} />
          <span className="muted" style={{ fontSize: 10.5, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{x.l}</span>
        </div>
      ))}
    </div>
  );
}

// N في المنصة يُرجع نصًا فيه <span class="num">، وهنا مكافئه في React
export const N = x => <span className="num">{x}</span>;

export const sum = l => l.reduce((s, x) => s + (+x || 0), 0);

// بطاقة رقم موحدة لكل الصفحات (المرحلة 34):
// - تختفي إذا كانت قيمتها صفرًا ولا إجراء عليها (keep لإبقائها).
// - اللون للمعنى فقط: يبقى لون التنبيه (متأخر، مرفوض، تحذير) إذا كانت القيمة أكبر من صفر، وتكون بقية الأرقام محايدة.
// - onPick يجعلها تصفّي الجدول تحتها، وon تميّز التصفية المختارة.
const ALERT = /var\(--(bad|over|warn)\)/;
export function Stat({ v, l, color, raw, keep, onPick, on }) {
  if (!keep && !raw && (v === 0 || v === '0')) return null;
  const c = color && ALERT.test(color) && !(v === 0 || v === '0') ? color : undefined;
  const p = onPick ? { role: 'button', tabIndex: 0, 'aria-pressed': !!on, onClick: onPick, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } } } : {};
  return <div className={'stat' + (onPick ? ' act' : '') + (on ? ' on' : '')} {...p}><span className="v" style={c ? { color: c } : undefined}>{raw || N(v)}</span><span className="l">{l}</span></div>;
}

// زر «؟» بجانب عنوان الصفحة: يُظهر شرح الصفحة وملاحظاتها (المخفية افتراضيًا) ويخفيها
export function HelpBtn() {
  return <button type="button" className="ph-help" aria-label="شرح الصفحة" title="شرح الصفحة" aria-expanded="false"
    onClick={e => { const on = document.getElementById('view').classList.toggle('help-on'); e.currentTarget.setAttribute('aria-expanded', on); }} />;
}

// رأس الصفحة: العنوان، وسطر سياق قصير ظاهر (ctx)، والشرح خلف زر «؟» (p)
export function Ph({ t, scr, p, ctx, children, extra }) {
  return <div className="ph"><div><h1>{t}{scr ? <span className="scr">{scr}</span> : null}<HelpBtn /></h1>{ctx ? <p className="ctx">{ctx}</p> : null}{p ? <p>{p}</p> : null}{extra}</div>{children}</div>;
}

// أيقونة خطية من مجموعة المنصة الموحدة (IC)
export const Ic = ({ n }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: api().IC[n] || '' }} />;

// يُغلق شرح الصفحة عند الانتقال إلى صفحة أخرى
if (typeof window !== 'undefined') addEventListener('hashchange', () => {
  const v = document.getElementById('view'); if (v) v.classList.remove('help-on');
  document.querySelectorAll('.ph-help').forEach(b => b.setAttribute('aria-expanded', 'false'));
});
