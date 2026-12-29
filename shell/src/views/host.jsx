// تسجيل شاشات React في المنصة. كل شاشة لها حاوية ثابتة وجذر React واحد يبقى طوال الجلسة،
// فتنتقل الحاوية إلى مكان الشاشة بعد كل عرض وتُحدَّث فورًا (flushSync) لتكون جاهزة قبل أي كود يقرأ الصفحة.
import { Component } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Review from './Review.jsx';
import Dash from './Dash.jsx';
import MyDay from './MyDay.jsx';
import { MyWork, MyTasks, OpsTasks } from './Tasks.jsx';
import Planner from './Planner.jsx';
import { Mail, Teams } from './Mail.jsx';
import { Gov, Decisions, Meetings, Risks, Coi, Ia, RevNotes, Audit } from './Gov.jsx';
import { Reports, Board, BoardArch, QRep, Annual, Exports } from './Reports.jsx';
import { Org, Users, Accounts, Recurring, Storage, Config } from './Settings.jsx';
import { Legacy } from './common.jsx';
import { Dept, Inits, Gantt, MyEv, Changes, Depts, Exec, Pers, Critical, Plan, Snaps, Kpis, Strategy, PlanView, MidReview, Impact } from './Plan.jsx';
import { Grants, MyGrant, Expenses, Awards, Attendance, Training, Team, Survey, Surveys, Support } from './Ops.jsx';
import { Programs, Donors, Clubs, Social, Jobs } from './Programs.jsx';
import Tools from './Tools.jsx';
import { Archive, Import, Inbox, Profile } from './Misc.jsx';

export const REACT_VIEWS = { myday: MyDay, review: Review, dash: Dash, mywork: MyWork, mytasks: MyTasks, tasks: OpsTasks, planner: Planner, mail: Mail, teams: Teams,
  gov: Gov, decisions: Decisions, meetings: Meetings, risks: Risks, coi: Coi, ia: Ia, revnotes: RevNotes, audit: Audit,
  reports: Reports, board: Board, boardarch: BoardArch, qrep: QRep, annual: Annual, exports: Exports,
  org: Org, users: Users, accounts: Accounts, recurring: Recurring, storage: Storage, config: Config,
  dept: Dept, inits: Inits, gantt: Gantt, myev: MyEv, changes: Changes, depts: Depts, exec: Exec, pers: Pers, critical: Critical,
  plan: Plan, snaps: Snaps, kpis: Kpis, strategy: Strategy, planview: PlanView, midreview: MidReview, impact: Impact,
  grants: Grants, mygrant: MyGrant, expenses: Expenses, awards: Awards, attendance: Attendance, training: Training, team: Team, survey: Survey, surveys: Surveys, support: Support,
  archive: Archive, import: Import, inbox: Inbox, profile: Profile,
  programs: Programs, donors: Donors, clubs: Clubs, social: Social, jobs: Jobs, tools: Tools };

// إن تعطلت شاشة React لأي سبب تُعرض الشاشة السابقة بدلها ويُسجَّل الخطأ
class Boundary extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { console.error('[masar] React view failed:', this.props.view, err); }
  componentDidUpdate(prev) { if (this.state.err && prev.tick !== this.props.tick) this.setState({ err: null }); }
  render() {
    if (this.state.err) return <Legacy html={window.MasarBridge.legacyHTML(this.props.view)} />;
    return this.props.children;
  }
}

export function registerViews(B) {
  const roots = {}; let tick = 0;
  Object.entries(REACT_VIEWS).forEach(([key, View]) => {
    B.registerView(key, slot => {
      let r = roots[key];
      if (!r) { const el = document.createElement('div'); el.className = 'rv-root'; el.dataset.view = key; r = roots[key] = { el, root: createRoot(el) }; }
      if (r.el.parentNode !== slot) slot.appendChild(r.el);
      const t = ++tick;
      flushSync(() => r.root.render(<Boundary view={key} tick={t}><View tick={t} /></Boundary>));
    });
  });
  B.render(true);   // الصفحة الحالية عُرضت قبل تحميل React؛ تُعرض الآن بنسختها الجديدة
}
