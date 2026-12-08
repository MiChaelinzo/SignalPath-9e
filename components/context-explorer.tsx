'use client'

import { ArrowDownToLine, ArrowUpRight, Clock3, FileText, Search, Target } from 'lucide-react'
import type { RefObject } from 'react'
import { getSignalSource, type Signal, type WorkspaceView } from './signalpath-types'

type Props = {
  signals: Signal[]
  selectedId: string
  query: string
  activeView: WorkspaceView
  searchRef: RefObject<HTMLInputElement | null>
  onQueryChange: (value: string) => void
  onSelect: (signal: Signal) => void
  onExport: () => void
}

const viewTitles: Record<WorkspaceView, string> = {
  Overview: 'Project context',
  'Work items': 'Work items',
  Decisions: 'Decisions',
  Documents: 'Documents',
}

export function ContextExplorer({ signals, selectedId, query, activeView, searchRef, onQueryChange, onSelect, onExport }: Props) {
  return (
    <section className="panel context-panel" aria-labelledby="context-heading">
      <div className="panel-heading context-heading">
        <div>
          <div className="panel-title-row"><h2 id="context-heading">{viewTitles[activeView]}</h2><span className="count-pill">{signals.length}</span></div>
          <p>{signals.length === 1 ? 'One signal in this view' : `${signals.length} signals in this view`}</p>
        </div>
        <button className="export-button" type="button" onClick={onExport} disabled={signals.length === 0}>
          <ArrowDownToLine size={16} aria-hidden="true" /><span>Export</span>
        </button>
      </div>

      <label className="search-box">
        <Search size={17} aria-hidden="true" />
        <input
          ref={searchRef}
          aria-label="Search project context"
          placeholder="Search issues, decisions, documents…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? <button type="button" onClick={() => onQueryChange('')} aria-label="Clear search" className="clear-search">×</button> : <kbd>⌘ K</kbd>}
      </label>

      {signals.length ? (
        <div className="context-list" role="list" aria-label="Project context signals">
          {signals.map((signal) => {
            const SourceIcon = signal.type === 'document' || signal.type === 'decision' ? FileText : Target
            const source = getSignalSource(signal)
            return (
              <article className={`context-row ${selectedId === signal.id ? 'is-selected' : ''}`} key={signal.id} role="listitem">
                <button className="context-main" type="button" onClick={() => onSelect(signal)} aria-pressed={selectedId === signal.id}>
                  <span className={`row-icon ${signal.tone}`}><SourceIcon size={17} aria-hidden="true" /></span>
                  <span className="context-name"><strong>{signal.title}</strong><span>{signal.id} <i>·</i> {signal.subtitle}</span></span>
                </button>
                <span className="source-cell">{source && <span className={`source-icon mini ${source === 'Jira' ? 'jira' : 'confluence'}`}>{source === 'Jira' ? 'J' : 'C'}</span>}{source ?? 'Team'}</span>
                <span className={`status-chip ${signal.tone}`}>{signal.status}</span>
                <span className="updated-cell"><Clock3 size={14} aria-hidden="true" />{signal.updatedAt ?? 'Sample'}</span>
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
        <div className="empty-state"><Search size={21} aria-hidden="true" /><strong>No matching context</strong><span>Try a different search or choose another workspace view.</span></div>
      )}
    </section>
  )
}
