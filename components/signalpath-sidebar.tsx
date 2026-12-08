'use client'

import { Activity, BookOpen, Boxes, FileText, LayoutDashboard, Link2 } from 'lucide-react'
import { navigationItems, type ForgeTeamContext, type WorkspaceView } from './signalpath-types'

type Props = {
  activeView: WorkspaceView
  context: ForgeTeamContext | null
  isConnected: boolean
  onNavigate: (view: WorkspaceView) => void
}

const navIcons = {
  Overview: LayoutDashboard,
  'Work items': Activity,
  Decisions: BookOpen,
  Documents: FileText,
}

export function SignalPathSidebar({ activeView, context, isConnected, onNavigate }: Props) {
  const issueCount = context?.signals.filter((signal) => signal.type === 'issue' || signal.type === 'release').length
  const decisionCount = context?.signals.filter((signal) => signal.type === 'decision').length
  const documentCount = context?.signals.filter((signal) => signal.type === 'document').length
  const counts: Partial<Record<WorkspaceView, number>> = {
    'Work items': issueCount,
    Decisions: decisionCount,
    Documents: documentCount,
  }

  return (
    <aside className="sidebar" aria-label="SignalPath workspace">
      <a href="#overview" className="brand" aria-label="SignalPath home">
        <span className="brand-mark"><Activity size={18} strokeWidth={2.5} /></span>
        <span className="brand-word">signal<span>path</span></span>
      </a>

      <div className="workspace-switcher">
        <span className="workspace-avatar">{context?.projectKey?.slice(0, 1) ?? 'S'}</span>
        <span className="workspace-meta"><strong>{context?.projectKey ? `${context.projectKey} project` : 'Team workspace'}</strong><small>{context ? 'Atlassian project' : 'SignalPath preview'}</small></span>
        <span className={`connection-indicator ${isConnected ? 'is-connected' : ''}`} title={isConnected ? 'Atlassian connected' : 'Sample context'} />
      </div>

      <p className="side-label">WORKSPACE</p>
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
        <p className="side-label">SOURCES</p>
        <div className="source-item"><span className="source-icon jira">J</span><span>Jira</span><span className={`source-state ${context?.sources.jira ? 'is-connected' : ''}`}>{context?.sources.jira ? 'Connected' : 'Preview'}</span></div>
        <div className="source-item"><span className="source-icon confluence">C</span><span>Confluence</span><span className={`source-state ${context?.sources.confluence ? 'is-connected' : ''}`}>{context?.sources.confluence ? 'Connected' : 'Preview'}</span></div>
      </div>

      <div className="sidebar-footnote"><Link2 size={15} aria-hidden="true" /><span>Context stays read-only. Open source records in Atlassian.</span></div>
    </aside>
  )
}
