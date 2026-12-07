'use client'

import { useMemo, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen,
  Boxes, Check, ChevronDown, CircleHelp, Clock3, Command, GitBranch,
  LayoutDashboard, Link2, MessageSquare, MoreHorizontal, Plus, Search,
  Settings2, ShieldAlert, Sparkles, Target, Users, X,
} from 'lucide-react'

type Signal = {
  id: string
  type: 'decision' | 'issue' | 'release' | 'person'
  title: string
  subtitle: string
  status: string
  tone: string
  detail: string
}

const signals: Signal[] = [
  { id: 'DEC-42', type: 'decision', title: 'Keep v2 API backwards compatible', subtitle: 'Platform RFC · 2 days ago', status: 'Decision', tone: 'teal', detail: 'The platform group agreed that v2 endpoints remain backwards compatible through the Q1 migration window. Any breaking change requires a migration guide and a 14-day notice.' },
  { id: 'PLAT-842', type: 'issue', title: 'Add compatibility layer to gateway', subtitle: 'Maya Chen · In progress', status: 'At risk', tone: 'amber', detail: 'This is the only open implementation task linked to DEC-42. The current gateway branch removes a legacy header before the compatibility layer is applied.' },
  { id: 'PR-318', type: 'release', title: 'Gateway v2.8.0 deployment', subtitle: 'Release pipeline · Today, 16:30', status: 'Blocked', tone: 'rose', detail: 'Release is waiting on PLAT-842. Shipping now would violate the API compatibility decision and may impact two downstream teams.' },
  { id: 'MAYA', type: 'person', title: 'Maya Chen', subtitle: 'Platform · 3 linked work items', status: 'Owner', tone: 'blue', detail: 'Maya owns the compatibility layer. She is also the reviewer on the migration guide and the API contract test suite.' },
  { id: 'DOC-108', type: 'decision', title: 'Migration guide needs a notice period', subtitle: 'Confluence · Updated yesterday', status: 'Related', tone: 'slate', detail: 'The migration guide specifies a 14-day notice period for consumer teams before a breaking API change.' },
]

const iconFor = (type: Signal['type']) => type === 'decision' ? BookOpen : type === 'issue' ? Target : type === 'release' ? GitBranch : Users

export default function Page() {
  const [activeNav, setActiveNav] = useState('Overview')
  const [filter, setFilter] = useState('All context')
  const [selected, setSelected] = useState(signals[1])
  const [query, setQuery] = useState('')
  const [showBrief, setShowBrief] = useState(false)
  const [resolved, setResolved] = useState(false)
  const visibleSignals = useMemo(() => signals.filter((signal) => {
    const matchesQuery = `${signal.id} ${signal.title} ${signal.subtitle}`.toLowerCase().includes(query.toLowerCase())
    const matchesFilter = filter === 'All context' || (filter === 'Decisions' ? signal.type === 'decision' : filter === 'Work items' ? signal.type === 'issue' : signal.type === 'release')
    return matchesQuery && matchesFilter
  }), [filter, query])

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a href="#overview" className="brand" aria-label="SignalPath home">
          <span className="brand-mark"><Activity size={19} strokeWidth={2.4} /></span>
          <span>signal<span className="brand-light">path</span></span>
          <span className="brand-beta">BETA</span>
        </a>
        <div className="workspace-switcher">
          <div className="workspace-avatar">A</div>
          <div className="workspace-meta"><strong>Acme Platform</strong><span>Team workspace</span></div>
          <ChevronDown size={15} />
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Workspace navigation">
          {[
            { label: 'Overview', icon: LayoutDashboard },
            { label: 'Context graph', icon: Boxes },
            { label: 'Decisions', icon: BookOpen, count: '12' },
            { label: 'Delivery signals', icon: Activity, count: '3' },
          ].map(({ label, icon: Icon, count }) => (
            <button key={label} onClick={() => setActiveNav(label)} className={`nav-item ${activeNav === label ? 'active' : ''}`}>
              <Icon size={17} /><span>{label}</span>{count && <span className="nav-count">{count}</span>}
            </button>
          ))}
        </nav>
        <div className="side-label sources-label">CONNECTED SOURCES</div>
        <div className="source-item"><span className="source-icon jira">J</span><span>Jira Software</span><span className="connected-dot" /></div>
        <div className="source-item"><span className="source-icon confluence">C</span><span>Confluence</span><span className="connected-dot" /></div>
        <div className="source-item"><span className="source-icon bitbucket">B</span><span>Bitbucket</span><span className="connected-dot" /></div>
        <button className="connect-source"><Plus size={15} /> Connect a source</button>
        <div className="sidebar-bottom">
          <button className="nav-item"><Settings2 size={17} /><span>Settings</span></button>
          <button className="nav-item"><CircleHelp size={17} /><span>Help & feedback</span></button>
          <div className="user-profile"><div className="profile-avatar">JD</div><div className="profile-meta"><strong>Jordan Davis</strong><span>Product lead</span></div><MoreHorizontal size={18} /></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeNav}</strong></div>
          <div className="top-actions">
            <div className="sync-state"><span className="sync-dot" /> Synced 4 min ago</div>
            <button className="icon-button" aria-label="Notifications"><Bell size={17} /><span className="notification-dot" /></button>
            <div className="top-divider" />
            <button className="help-chip"><Command size={13} /> K</button>
            <button className="top-avatar" aria-label="Account">JD</button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> TUESDAY, DECEMBER 8, 2026</div>
              <h1>Good morning, Jordan<span className="title-period">.</span></h1>
              <p className="welcome-subtitle">Here&apos;s the context your team needs to move forward.</p>
            </div>
            <button className="primary-button" onClick={() => setShowBrief(true)}><Sparkles size={16} /> Generate team brief <ArrowRight size={15} /></button>
          </section>

          <section className="signal-banner" aria-label="Priority signal">
            <div className="banner-icon"><ShieldAlert size={18} /></div>
            <div className="banner-copy"><div className="banner-kicker">DELIVERY SIGNAL <span>·</span> HIGH CONFIDENCE</div><strong>Gateway v2.8.0 is at risk of breaking a team decision</strong><p>Release plan conflicts with the API compatibility agreement made 2 days ago.</p></div>
            <button className="banner-link" onClick={() => { setSelected(signals[2]); document.getElementById('context-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>Explore signal <ArrowRight size={15} /></button>
            <div className="banner-glow" />
          </section>

          <div className="section-heading"><div><h2>Team pulse</h2><span className="section-note">Your connected work, in context</span></div><button className="period-select">This week <ChevronDown size={14} /></button></div>
          <section className="metrics-grid" aria-label="Team pulse metrics">
            <article className="metric-card"><div className="metric-top"><span>Open decisions</span><BookOpen size={16} /></div><div className="metric-value">12 <span className="metric-change positive"><ArrowDownRight size={13} /> 3</span></div><div className="metric-foot">3 resolved this week</div><div className="metric-bar"><i style={{ width: '62%' }} /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Work at risk</span><Activity size={16} /></div><div className="metric-value">03 <span className="metric-change caution"><ArrowUpRight size={13} /> 1</span></div><div className="metric-foot">1 needs attention today</div><div className="metric-bar amber-bar"><i style={{ width: '36%' }} /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Cross-team links</span><Link2 size={16} /></div><div className="metric-value">28 <span className="metric-change positive"><ArrowUpRight size={13} /> 8%</span></div><div className="metric-foot">Across 4 teams</div><div className="metric-bar blue-bar"><i style={{ width: '78%' }} /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Decisions found</span><Sparkles size={16} /></div><div className="metric-value">06 <span className="metric-period">this week</span></div><div className="metric-foot">From Jira + Confluence</div><div className="metric-bar violet-bar"><i style={{ width: '54%' }} /></div></article>
          </section>

          <section className="work-grid">
            <article className="panel context-panel">
              <div className="panel-heading"><div><div className="panel-title-row"><h2>Context map</h2><span className="live-tag"><span /> LIVE</span></div><p>How work, decisions, and people connect</p></div><button className="more-button" aria-label="More context map options"><MoreHorizontal size={19} /></button></div>
              <div className="graph-legend"><span><i className="legend-dot decision-dot" /> Decision</span><span><i className="legend-dot issue-dot" /> Work item</span><span><i className="legend-dot release-dot" /> Release</span><span><i className="legend-dot person-dot" /> Person</span></div>
              <div className="graph-canvas">
                <svg className="graph-lines" viewBox="0 0 640 294" preserveAspectRatio="none" aria-hidden="true"><path d="M320 55 C320 90 175 77 175 118"/><path d="M320 55 C320 88 478 80 478 118"/><path d="M175 159 C175 198 319 190 319 229"/><path d="M478 159 C478 196 320 191 319 229"/><path d="M319 250 C245 280 135 265 102 211"/></svg>
                <button className={`graph-node decision-node ${selected.id === 'DEC-42' ? 'node-selected' : ''}`} onClick={() => setSelected(signals[0])}><span className="node-symbol"><BookOpen size={15} /></span><span><strong>DEC-42</strong><small>API compatibility</small></span><span className="node-dot teal-node-dot" /></button>
                <button className={`graph-node issue-node ${selected.id === 'PLAT-842' ? 'node-selected' : ''}`} onClick={() => setSelected(signals[1])}><span className="node-symbol"><Target size={15} /></span><span><strong>PLAT-842</strong><small>Gateway layer</small></span><span className="node-dot amber-node-dot" /></button>
                <button className={`graph-node release-node ${selected.id === 'PR-318' ? 'node-selected' : ''}`} onClick={() => setSelected(signals[2])}><span className="node-symbol"><GitBranch size={15} /></span><span><strong>v2.8.0</strong><small>Deployment</small></span><span className="node-dot rose-node-dot" /></button>
                <button className={`graph-node person-node ${selected.id === 'MAYA' ? 'node-selected' : ''}`} onClick={() => setSelected(signals[3])}><span className="person-node-avatar">MC</span><span><strong>Maya Chen</strong><small>Owner · Platform</small></span></button>
                <button className={`graph-node doc-node ${selected.id === 'DOC-108' ? 'node-selected' : ''}`} onClick={() => setSelected(signals[4])}><span className="node-symbol"><BookOpen size={14} /></span><span><strong>DOC-108</strong><small>Migration guide</small></span></button>
                <div className="graph-center-label"><span className="center-pulse" /> 5 connected signals</div>
                <div className="graph-scale">DRAG TO EXPLORE <span>·</span> CLICK A NODE</div>
              </div>
              <div className="panel-footer"><span><span className="footer-sync-dot" /> Graph updated 4 minutes ago</span><button onClick={() => setActiveNav('Context graph')}>Open full graph <ArrowRight size={14} /></button></div>
            </article>

            <article className="panel brief-panel" id="context-card">
              <div className="panel-heading"><div><div className="panel-title-row"><h2>What needs you</h2><span className="count-pill">3</span></div><p>Prioritized by impact, not recency</p></div><button className="more-button" aria-label="More actions"><MoreHorizontal size={19} /></button></div>
              <div className="priority-card">
                <div className="priority-tag"><span /> NEEDS A DECISION</div>
                <h3>Pause the gateway release until the compatibility layer lands.</h3>
                <p>The current release plan conflicts with <button className="inline-link" onClick={() => setSelected(signals[0])}>DEC-42</button>. Shipping as-is could break clients in 2 downstream teams.</p>
                <div className="priority-meta"><div className="avatar-stack"><span>MC</span><span>AR</span></div><span>Maya Chen <i>·</i> Platform</span><span className="impact-pill">HIGH IMPACT</span></div>
                <div className="priority-actions"><button className={`resolve-button ${resolved ? 'is-resolved' : ''}`} onClick={() => setResolved(!resolved)}>{resolved ? <Check size={14} /> : <Check size={14} />}{resolved ? 'Marked resolved' : 'Mark resolved'}</button><button className="open-button" onClick={() => setSelected(signals[1])}>Open issue <ArrowUpRight size={14} /></button></div>
              </div>
              <div className="next-signal"><div className="next-signal-icon"><MessageSquare size={15} /></div><div><span>FYI · DECISION UPDATE</span><strong>Design aligned on the new onboarding flow</strong><small>3 teams affected <i>·</i> 1 hour ago</small></div><ArrowRight size={15} /></div>
            </article>
          </section>

          <section className="activity-panel panel">
            <div className="activity-header"><div><h2>Recent context</h2><p>The latest signals across your team</p></div><div className="activity-tools"><label className="search-box"><Search size={15} /><input aria-label="Search context" placeholder="Search context" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>⌘ K</kbd></label><button className="filter-button" onClick={() => setFilter(filter === 'All context' ? 'Decisions' : filter === 'Decisions' ? 'Work items' : filter === 'Work items' ? 'Releases' : 'All context')}>{filter}<ChevronDown size={14} /></button></div></div>
            <div className="activity-table"><div className="table-head"><span>CONTEXT</span><span>SOURCE</span><span>STATUS</span><span>UPDATED</span><span /></div>
              {visibleSignals.slice(0, 4).map((signal) => { const Icon = iconFor(signal.type); return <button className={`activity-row ${selected.id === signal.id ? 'row-selected' : ''}`} key={signal.id} onClick={() => setSelected(signal)}><span className="context-cell"><span className={`row-icon ${signal.tone}`}><Icon size={15} /></span><span className="context-name"><strong>{signal.title}</strong><small>{signal.id} <i>·</i> {signal.subtitle}</small></span></span><span className="source-cell">{signal.type === 'issue' || signal.type === 'release' ? <><span className="source-icon jira mini">J</span> Jira</> : <><span className="source-icon confluence mini">C</span> Confluence</>}</span><span><span className={`status-chip ${signal.tone}`}>{signal.status}</span></span><span className="updated-cell"><Clock3 size={13} /> {signal.type === 'release' ? 'Today' : signal.type === 'decision' ? '2 days ago' : '4 hours ago'}</span><span className="row-arrow"><ArrowRight size={15} /></span></button> })}
              {visibleSignals.length === 0 && <div className="no-results">No context matches that search.</div>}
            </div>
            <button className="view-all" onClick={() => setActiveNav('Context graph')}>View all context <ArrowRight size={14} /></button>
          </section>
          <footer className="page-footer"><span>SignalPath <span className="footer-separator">/</span> Context that moves work forward</span><span>Connected to Jira, Confluence & Bitbucket <span className="footer-live" /></span></footer>
        </div>
      </section>

      {showBrief && <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowBrief(false) }}><section className="brief-modal" role="dialog" aria-modal="true" aria-labelledby="brief-title"><button className="modal-close" onClick={() => setShowBrief(false)} aria-label="Close brief"><X size={18} /></button><div className="modal-spark"><Sparkles size={19} /></div><div className="modal-eyebrow">YOUR TEAM BRIEF · OCT 20</div><h2 id="brief-title">A clear path through today.</h2><p className="modal-intro">I connected the dots across your team&apos;s work. Here&apos;s what matters most right now.</p><div className="modal-insight"><span className="modal-insight-number">01</span><p><strong>Hold the gateway deployment.</strong> Its current plan conflicts with the compatibility decision in DEC-42. PLAT-842 is the remaining blocker.</p></div><div className="modal-insight"><span className="modal-insight-number">02</span><p><strong>Maya is the key owner.</strong> She owns the compatibility layer and can confirm whether today&apos;s 16:30 release window is still viable.</p></div><div className="modal-insight"><span className="modal-insight-number">03</span><p><strong>Two teams are downstream.</strong> A short heads-up now prevents a breaking change from reaching client integrations.</p></div><div className="modal-recommendation"><Sparkles size={16} /><span><strong>Suggested next step</strong> · Ask Maya to confirm the fix ETA before approving the release.</span></div><button className="modal-done" onClick={() => setShowBrief(false)}>Got it <ArrowRight size={15} /></button><div className="modal-disclaimer">Built from 5 connected signals across Jira and Confluence</div></section></div>}
    </main>
  )
}
