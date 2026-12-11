'use client'

import { ArrowDownToLine, ArrowUpRight, Clock3, FileText, Search, Target } from 'lucide-react'
import type { RefObject } from 'react'
import { getSignalSource, type Signal, type WorkspaceView } from './signalpath-types'
import { RelativeTime } from './relative-time'

type Props = {
  signals: Signal[]
  selectedId: string
  query: string
  activeView: WorkspaceView
  searchRef: RefObject<HTMLInputElement | null>
  onQueryChange: (value: string) => void
  onSelect: (signal: Signal) => void
  onExport: () => void
  currentAccountId?: string
  isDemo: boolean
}

const viewTitles: Record<WorkspaceView, string> = {
  Overview: 'Project records',
  'Risk radar': 'Jira risk signals',
  'Work items': 'Jira issues',
  Documents: 'Confluence pages',
  Automations: 'Scheduled Jira automation',
}

export function ContextExplorer({ signals, selectedId, query, activeView, searchRef, onQueryChange, onSelect, onExport, currentAccountId, isDemo }: Props) {
  return (
    <section className="panel context-panel" aria-labelledby="context-heading">
      <div className="panel-heading context-heading">
        <div>
          <div className="panel-title-row"><h2 id="context-heading">{viewTitles[activeView]}</h2><span className="count-pill">{signals.length}</span></div>
          <p>{isDemo ? `${signals.length} sample ${signals.length === 1 ? 'record' : 'records'}` : signals.length === 1 ? 'One live record' : `${signals.length} live records`}</p>
        </div>
        <button className="export-button" type="button" onClick={onExport} disabled={signals.length === 0}>
          <ArrowDownToLine size={16} aria-hidden="true" /><span>Export</span>
        </button>
      </div>

      <label className="search-box">
        <Search size={17} aria-hidden="true" />
        <input
          ref={searchRef}
          aria-label="Search Jira and Confluence records"
          placeholder="Search issues, assignees, pages…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? <button type="button" onClick={() => onQueryChange('')} aria-label="Clear search" className="clear-search">×</button> : <kbd>⌘ K</kbd>}
      </label>

      {signals.length ? (
        <div className="context-list" role="list" aria-label={isDemo ? 'Sample project records' : 'Live project records'}>
          {signals.map((signal) => {
            const SourceIcon = signal.type === 'document' ? FileText : Target
            const source = getSignalSource(signal)
            const assignedToMe = Boolean(currentAccountId && signal.assigneeAccountId === currentAccountId)
            return (
              <article className={`context-row ${selectedId === signal.id ? 'is-selected' : ''}`} key={signal.id} role="listitem">
                <button className="context-main" type="button" onClick={() => onSelect(signal)} aria-pressed={selectedId === signal.id}>
                  <span className={`row-icon ${signal.tone}`}><SourceIcon size={17} aria-hidden="true" /></span>
                  <span className="context-name"><strong>{signal.title}</strong><span>{signal.id} <i>·</i> {signal.subtitle}</span></span>
                </button>
                <span className="source-cell"><span className={`source-icon mini ${source === 'Jira' ? 'jira' : 'confluence'}`}>{source === 'Jira' ? 'J' : 'C'}</span>{source}</span>
                <span className={`status-chip ${signal.tone}`}>{signal.status}</span>
                {assignedToMe ? <span className="assigned-chip">{isDemo ? 'Sample' : 'Mine'}</span> : <span className="updated-cell"><Clock3 size={14} aria-hidden="true" /><RelativeTime value={signal.updatedAt} /></span>}
                {signal.sourceUrl ? (
                  <a className="source-link" href={signal.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${signal.id} in ${source}`}>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                ) : (
                  <button className="source-link source-link-disabled" type="button" onClick={() => onSelect(signal)} aria-label={`View details for ${signal.id}`}>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </button>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state"><Search size={21} aria-hidden="true" /><strong>{query ? 'No matching records' : 'No records in this view'}</strong><span>{query ? 'Try a different search term.' : 'This view is empty for the current project or filter. Refresh the data or choose another view.'}</span></div>
      )}
    </section>
  )
}
