// أدوات مساعدة للموظف (TL-01). الحساب في دوال المنصة (calc5، g2h5، h2g5، fx5…) لتُختبر وحدها، وهنا العرض.
import { useEffect, useState } from 'react';
import { api, Ph } from './common.jsx';

const nf = (v, d = 2) => v == null ? '—' : (+v).toLocaleString('en', { maximumFractionDigits: d });
const Field = ({ id, l, children }) => <div className="field"><label htmlFor={id}>{l}</label>{children}</div>;
function Copy({ v }) { const [ok, s] = useState(false); if (!v || v === '—') return null; return <button type="button" className="btn" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(String(v)).then(() => { s(true); setTimeout(() => s(false), 1500); }).catch(() => { }); }}>{ok ? 'نُسخ' : 'نسخ'}</button>; }
const Out = ({ v, sub, copy }) => <div className="tl-out" aria-live="polite"><span><b>{v}</b>{sub && <small>{sub}</small>}</span><Copy v={copy === undefined ? v : copy} /></div>;

function Calc() {
  const a = api(), [x, setX] = useState(''), [h, setH] = useState([]), r = a.calc5(x);
  const run = () => { if (r == null) return; setH([[x, r], ...h].slice(0, 4)); setX(String(r)); };
  const key = k => { if (k === '=') run(); else if (k === 'C') setX(''); else if (k === '⌫') setX(x.slice(0, -1)); else setX(x + k); };
  return <div className="card tl"><h2>الحاسبة</h2>
    <div className="tl-row"><input className="tl-disp" dir="ltr" inputMode="decimal" aria-label="العملية الحسابية" placeholder="0" value={x} onChange={e => setX(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); run(); } }} /><button type="button" className="btn" aria-label="حذف رقم" onClick={() => key('⌫')}>⌫</button></div>
    <Out v={x ? (r == null ? '…' : nf(r, 6)) : '0'} copy={r} />
    <div className="tl-keys" dir="ltr">{['(', ')', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', 'C', '0', '.', '='].map(k => <button type="button" key={k} className={'btn' + (/[÷×−+=]/.test(k) ? ' op' : '')} aria-label={{ C: 'مسح الكل', '=': 'النتيجة' }[k]} onClick={() => key(k)}>{k}</button>)}</div>
    {h.length > 0 && <div className="list">{h.map(([q, v], i) => <div className="it" key={i}><span dir="ltr">{q}</span><b dir="ltr">{nf(v, 6)}</b></div>)}</div>}</div>;
}
function Dates() {
  const a = api(), [g, setG] = useState(a.TODAY_S), t = a.g2h5(a.TODAY_S) || { y: 1448, m: 1, d: 1 }, [H, setH] = useState(t), out = a.g2h5(g), back = a.h2g5(H.y, H.m, H.d), wd = s => a.WDAYS[a.dOf(s).getUTCDay()];
  return <div className="card tl"><h2>تحويل التاريخ <small>تقويم أم القرى</small></h2>
    <Field id="tlG" l="من ميلادي إلى هجري"><input id="tlG" type="date" value={g} onChange={e => setG(e.target.value)} /></Field>
    <Out v={out ? `${out.d} ${a.HM5[out.m - 1]} ${out.y} هـ` : '—'} sub={out && `${wd(g)} · ${out.y}/${out.m}/${out.d}`} />
    <div className="grid g3"><Field id="tlHd" l="اليوم"><input id="tlHd" type="number" min="1" max="30" value={H.d} onChange={e => setH({ ...H, d: e.target.value })} /></Field>
      <Field id="tlHm" l="الشهر الهجري"><select id="tlHm" value={H.m} onChange={e => setH({ ...H, m: +e.target.value })}>{a.HM5.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field>
      <Field id="tlHy" l="السنة"><input id="tlHy" type="number" min="1318" max="1500" value={H.y} onChange={e => setH({ ...H, y: e.target.value })} /></Field></div>
    <Out v={back ? a.fmtG(a.dOf(back), { day: 'numeric', month: 'long', year: 'numeric' }) + ' م' : 'التاريخ الهجري غير موجود'} sub={back && `${wd(back)} · ${back}`} copy={back || null} /></div>;
}
function Fx() {
  const a = api(), [c, setC] = useState(null), [v, setV] = useState('100'), [f, setF] = useState('USD'), [t, setT] = useState('SAR');
  useEffect(() => { let on = true; a.fx5Load().then(x => on && setC(x)); return () => { on = false; }; }, []);
  const r = (c && c.r) || a.CU5_PEG, keys = Object.keys(a.CU5).filter(k => r[k]), n = +a.toEn(v).replace(/,/g, ''), res = a.fx5(n, f, t, r), one = a.fx5(1, f, t, r);
  const Sel = (id, val, set, l) => <Field id={id} l={l}><select id={id} value={val} onChange={e => set(e.target.value)}>{keys.map(k => <option key={k} value={k}>{a.CU5[k]}</option>)}</select></Field>;
  return <div className="card tl"><h2>تحويل العملات</h2>
    <Field id="tlV" l="المبلغ"><input id="tlV" inputMode="decimal" dir="ltr" value={v} onChange={e => setV(e.target.value)} /></Field>
    <div className="grid g2">{Sel('tlF', f, setF, 'من')}{Sel('tlT', t, setT, 'إلى')}</div>
    <Out v={isNaN(n) ? '—' : `${nf(res)} ${a.CU5[t]}`} sub={one != null && `1 ${a.CU5[f]} = ${nf(one, 4)} ${a.CU5[t]}`} copy={isNaN(n) || res == null ? null : Math.round(res * 100) / 100} />
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button type="button" className="btn" onClick={() => { setF(t); setT(f); }}>تبديل العملتين</button>
      <small className="muted">{!c ? 'جارٍ جلب سعر اليوم…' : c.live ? <>سعر استرشادي بتاريخ {c.at} · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates By Exchange Rate API</a></> : 'تعذّر جلب سعر اليوم. المعروض العملات المربوطة بالدولار بسعرها الرسمي.'}</small></div></div>;
}
function Days() {
  const a = api(), [s, setS] = useState(a.TODAY_S), [e, setE] = useState(a.addD(a.TODAY_S, 30)), [n, setN] = useState('10'), b = s && e ? a.wdBetween5(s, e) : null, d = s && +n > 0 && +n < 1000 ? a.addWD(s, +n) : null;
  return <div className="card tl"><h2>أيام العمل</h2>
    <div className="grid g2"><Field id="tlS" l="من"><input id="tlS" type="date" value={s} onChange={x => setS(x.target.value)} /></Field><Field id="tlE" l="إلى"><input id="tlE" type="date" value={e} onChange={x => setE(x.target.value)} /></Field></div>
    <Out v={b ? `${b.work} يوم عمل` : '—'} sub={b && `من ${b.all} يومًا، شاملة الطرفين`} copy={b && b.work} />
    <Field id="tlN" l="الموعد بعد عدد من أيام العمل"><input id="tlN" type="number" min="1" max="999" value={n} onChange={x => setN(x.target.value)} /></Field>
    <Out v={d ? a.fmtG(a.dOf(d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '—'} copy={d} /><small className="muted">لا تُستثنى الإجازات الرسمية.</small></div>;
}
function Vat() {
  const a = api(), [v, setV] = useState('1000'), [r, setR] = useState('15'), [inc, setInc] = useState(false), n = +a.toEn(v).replace(/,/g, '') || 0, q = (+r || 0) / 100, net = inc ? n / (1 + q) : n, tax = net * q;
  return <div className="card tl"><h2>ضريبة القيمة المضافة</h2>
    <div className="grid g2"><Field id="tlX" l="المبلغ (ريال)"><input id="tlX" inputMode="decimal" dir="ltr" value={v} onChange={e => setV(e.target.value)} /></Field><Field id="tlR" l="النسبة %"><input id="tlR" type="number" min="0" max="100" value={r} onChange={e => setR(e.target.value)} /></Field></div>
    <label className="qr-chk"><input type="checkbox" checked={inc} onChange={e => setInc(e.target.checked)} /> المبلغ شامل الضريبة</label>
    <div className="list"><div className="it"><span>قبل الضريبة</span><b>{nf(net)}</b></div><div className="it"><span>الضريبة</span><b>{nf(tax)}</b></div></div><Out v={nf(net + tax) + ' ريال'} sub="الإجمالي" copy={Math.round((net + tax) * 100) / 100} /></div>;
}
function Words() {
  const a = api(), [v, setV] = useState('12500.75'), n = +a.toEn(v).replace(/,/g, '');
  return <div className="card tl"><h2>كتابة المبلغ بالحروف</h2><Field id="tlW" l="المبلغ (ريال)"><input id="tlW" inputMode="decimal" dir="ltr" value={v} onChange={e => setV(e.target.value)} /></Field>
    <Out v={(isNaN(n) ? '' : a.TF5(n)) || '—'} /><small className="muted">للسندات والشيكات والخطابات. راجع النص قبل التوقيع.</small></div>;
}
export default function Tools() {
  return <><Ph t="أدوات مساعدة" scr="TL-01" p="أدوات سريعة تعمل داخل متصفحك. لا يُحفظ ما تكتبه فيها، ولا تُرسل المبالغ إلى أي جهة عند جلب أسعار العملات." /><div className="tl-grid"><Calc /><Dates /><Fx /><Days /><Vat /><Words /></div></>;
}
