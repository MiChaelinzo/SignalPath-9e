'use client'

import { ArrowUpRight, BookOpen, Clock3, FileText, GitBranch, Target, UserRound } from 'lucide-react'
import { getSignalSource, type Signal } from './signalpath-types'

type Props = { signal: Signal | null; isLive: boolean }

const typeLabels = {
  decision: 'Decision',
  issue: 'Jira issue',
  release: 'Release signal',
  person: 'Owner',
  document: 'Confluence page',
}

const icons = {
  decision: BookOpen,
  issue: Target,
  release: GitBranch,
  person: UserRound,
  document: FileText,
}

export function SignalDetail({ signal, isLive }: Props) {
  if (!signal) {
    return (
      <aside className="detail-panel empty-detail">
        <div className="detail-empty-mark"><BookOpen size={19} aria-hidden="true" /></div>
        <h2>Select a signal</h2>
        <p>Choose an issue, decision, or source item to see its details here.</p>
      </aside>
    )
  }

  const Icon = icons[signal.type]
  const source = getSignalSource(signal)

  return (
    <aside className="detail-panel" aria-labelledby="detail-title">
      <div className="detail-topline"><span className={`detail-type-icon ${signal.tone}`}><Icon size={18} aria-hidden="true" /></span><span className="detail-type">{typeLabels[signal.type]}</span><span className={`status-chip ${signal.tone}`}>{signal.status}</span></div>
      <p className="detail-id">{signal.id}</p>
      <h2 id="detail-title">{signal.title}</h2>
      <p className="detail-subtitle">{signal.subtitle}</p>
      <div className="detail-rule" />
      <h3>Why it matters</h3>
      <p className="detail-copy">{signal.detail}</p>
      <div className="detail-metadata">
        <div><span>Source</span><strong>{source ?? 'Team context'}</strong></div>
        <div><span>Updated</span><strong><Clock3 size={14} aria-hidden="true" />{signal.updatedAt ?? 'Sample data'}</strong></div>
      </div>
      {signal.sourceUrl ? (
        <a className="source-open-button" href={signal.sourceUrl} target="_blank" rel="noopener noreferrer">
          Open in {source} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      ) : (
        <div className="source-hint" role="note">
          <span>{isLive ? 'No direct source link was returned for this item.' : 'Sample item. Sync from a Jira project page to get a live source link.'}</span>
        </div>
      )}
    </aside>
  )
}
