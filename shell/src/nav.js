// تنظيم صفحات المنصة في أقسام (شريط الأيقونات) ومجموعات تبويبات (صفحات متقاربة تُعرض كصفحة واحدة بتبويبات).
// كل دور يرى فقط الصفحات المتاحة له، كما تحددها المنصة نفسها (MasarBridge.snapshot().items).
import { Sun, ChartColumn, Target, ListChecks, Wallet, Landmark, FileText, Settings, LifeBuoy } from 'lucide-react';

export const SECTIONS = [
  { id: 'today', title: 'عملي اليوم', short: 'اليوم', Icon: Sun, keys: ['myday', 'planner', 'mywork', 'inbox', 'myev', 'mail', 'teams', 'tools'] },
  { id: 'perf', title: 'المتابعة والأداء', short: 'الأداء', Icon: ChartColumn, keys: ['dash', 'exec', 'dept', 'depts', 'pers', 'critical', 'kpis', 'impact', 'attendance'] },
  { id: 'plan', title: 'الخطة والمبادرات', short: 'الخطة', Icon: Target, keys: ['planview', 'strategy', 'midreview', 'plan', 'import', 'inits', 'gantt', 'changes', 'surveys', 'survey'] },
  { id: 'ops', title: 'البرامج والتشغيل', short: 'التشغيل', Icon: ListChecks, keys: ['programs', 'clubs', 'tasks', 'mytasks', 'review', 'archive', 'team', 'snaps', 'jobs'] },
  { id: 'fin', title: 'المالية وتنمية الموارد', short: 'المالية', Icon: Wallet, keys: ['expenses', 'donors', 'grants', 'social', 'mygrant'] },
  { id: 'gov', title: 'الحوكمة والمجلس', short: 'الحوكمة', Icon: Landmark, keys: ['gov', 'meetings', 'decisions', 'risks', 'coi', 'ia', 'revnotes', 'audit'] },
  { id: 'reports', title: 'التقارير', short: 'التقارير', Icon: FileText, keys: ['board', 'boardarch', 'reports', 'qrep', 'annual', 'exports'] },
  { id: 'admin', title: 'الإعداد والإدارة', short: 'الإعداد', Icon: Settings, keys: ['org', 'users', 'accounts', 'recurring', 'storage', 'config'], bottom: true },
  { id: 'help', title: 'الدعم والتحفيز', short: 'المساعدة', Icon: LifeBuoy, keys: ['profile', 'training', 'support', 'awards'], bottom: true },
];

// صفحات متقاربة تظهر في اللوحة كعنصر واحد، وتتنقل بينها بتبويبات أعلى الصفحة
export const HUBS = [
  { id: 'planhub', title: 'الخطة الاستراتيجية', keys: ['planview', 'strategy', 'midreview', 'plan', 'import'] },
  { id: 'kpihub', title: 'المؤشرات والأثر', keys: ['kpis', 'impact'] },
  { id: 'rephub', title: 'التقارير الدورية', keys: ['reports', 'qrep', 'annual', 'exports'] },
  { id: 'boardrep', title: 'تقارير المجلس', keys: ['board', 'boardarch'] },
  { id: 'boardhub', title: 'اجتماعات المجلس وقراراته', keys: ['meetings', 'decisions'] },
  { id: 'acchub', title: 'المستخدمون والصلاحيات', keys: ['org', 'users', 'accounts'] },
];

const SECTION_OF = {};
SECTIONS.forEach(s => s.keys.forEach(k => { SECTION_OF[k] = s.id; }));
export const sectionOf = k => SECTION_OF[k] || 'ops';

// يبني ما يراه هذا المستخدم: الأقسام غير الفارغة، وفي كل قسم عناصر (صفحة أو مجموعة تبويبات)
export function buildNav(items) {
  const title = {}; items.forEach(i => { title[i.k] = i.t; });
  const avail = new Set(items.map(i => i.k));
  const hubOf = {};
  const hubs = HUBS.map(h => ({ ...h, keys: h.keys.filter(k => avail.has(k)) })).filter(h => h.keys.length >= 2);
  hubs.forEach(h => h.keys.forEach(k => { hubOf[k] = h; }));
  const bySec = {};
  items.forEach(i => { (bySec[sectionOf(i.k)] = bySec[sectionOf(i.k)] || []).push(i.k); });
  const sections = SECTIONS.map(s => {
    const keys = (bySec[s.id] || []).slice().sort((a, b) => order(s, a) - order(s, b));
    const entries = []; const seen = new Set();
    keys.forEach(k => {
      const h = hubOf[k];
      if (h) { if (!seen.has(h.id)) { seen.add(h.id); entries.push({ type: 'hub', id: h.id, title: h.title, keys: h.keys, tabs: h.keys.map(x => ({ k: x, t: title[x] })) }); } }
      else entries.push({ type: 'page', id: k, k, title: title[k] });
    });
    return { ...s, entries, keys };
  }).filter(s => s.entries.length);
  return { sections, title, hubOf, avail };
}
function order(s, k) { const i = s.keys.indexOf(k); return i < 0 ? 99 : i; }
export const entryKeys = e => (e.type === 'hub' ? e.keys : [e.k]);
