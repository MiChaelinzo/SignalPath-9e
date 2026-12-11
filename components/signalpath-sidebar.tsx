'use client'

import { Activity, CalendarClock, FileText, LayoutDashboard, Link2, Radar } from 'lucide-react'
import { initialsForName, navigationItems, type ForgeTeamContext, type WorkspaceView } from './signalpath-types'
import { getRiskSignals } from './risk-analysis'

type Props = {
  activeView: WorkspaceView
  context: ForgeTeamContext | null
  isConnected: boolean
  isDemo: boolean
  onNavigate: (view: WorkspaceView) => void
}

const navIcons = {
  Overview: LayoutDashboard,
  'Risk radar': Radar,
  'Work items': Activity,
  Documents: FileText,
  Automations: CalendarClock,
}

export function SignalPathSidebar({ activeView, context, isConnected, isDemo, onNavigate }: Props) {
  const counts: Partial<Record<WorkspaceView, number>> = {
    'Risk radar': context ? getRiskSignals(context.signals).length : undefined,
    'Work items': context?.signals.filter((signal) => signal.type === 'issue').length,
    Documents: context?.signals.filter((signal) => signal.type === 'document').length,
  }

  return (
    <aside className="sidebar" aria-label="SignalPath workspace">
      <a href="#overview" className="brand" aria-label="SignalPath home">
        <span className="brand-mark"><Activity size={18} strokeWidth={2.5} /></span>
        <span className="brand-word">signal<span>path</span></span>
      </a>

      <div className="workspace-switcher">
        <span className="workspace-avatar">{context?.projectKey?.slice(0, 1) ?? 'S'}</span>
        <span className="workspace-meta"><strong>{context?.projectKey ? `${context.projectKey} project` : 'Jira project'}</strong><small>{isDemo ? 'Sample project' : context ? 'Live project context' : 'Waiting for Atlassian'}</small></span>
        <span className={`connection-indicator ${isConnected ? 'is-connected' : ''} ${isDemo ? 'is-demo' : ''}`} title={isDemo ? 'Sample project data' : isConnected ? 'Atlassian connected' : 'Waiting for Jira project context'} />
      </div>

      {context?.user && !isDemo && <div className="sidebar-account"><span className="account-avatar">{initialsForName(context.user.displayName)}</span><span className="account-name">{context.user.displayName}<small>Signed in with Atlassian</small></span></div>}

      <p className="side-label">PROJECT</p>
      <nav className="side-nav" aria-label="Workspace navigation">
        {navigationItems.map(({ label, description }) => {
          const Icon = navIcons[label]
          return (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(label)}
              className={`nav-item ${activeView === label ? 'active' : ''}`}
              aria-current={activeView === label ? 'page' : undefined}
              aria-label={`${label}${counts[label] === undefined ? '' : `, ${counts[label]} items`}`}
              title={description}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {counts[label] !== undefined && <span className="nav-count">{counts[label]}</span>}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-sources">
        <p className="side-label">ATLASSIAN DATA</p>
        <div className="source-item"><span className="source-icon jira">J</span><span>Jira</span><span className={`source-state ${context?.sources.jira ? 'is-connected' : ''}`}>{isDemo ? 'Sample' : context ? context.sources.jira ? 'Live' : 'Limited' : 'Waiting'}</span></div>
        <div className="source-item"><span className="source-icon confluence">C</span><span>Confluence</span><span className={`source-state ${context?.sources.confluence ? 'is-connected' : ''}`}>{isDemo ? 'Sample' : context ? context.sources.confluence ? 'Live' : 'Limited' : 'Waiting'}</span></div>
      </div>

      <div className="sidebar-footnote"><Link2 size={15} aria-hidden="true" /><span>{isDemo ? 'Fictional sample data for demonstration. No Atlassian account is connected.' : 'Project signals respect your Jira access. Jira changes always require your explicit approval.'}</span></div>
    </aside>
  )
}
