'use client'

import { ArrowUpRight, BookOpen, Clock3, FileText, Target } from 'lucide-react'
import { getSignalSource, type Signal } from './signalpath-types'
import { RelativeTime } from './relative-time'
import { ResolutionAssistant } from './resolution-assistant'

type Props = { signal: Signal | null; isLive: boolean; isDemo: boolean; onActionComplete?: () => void }

const typeLabels = {
  issue: 'Jira issue',
  document: 'Confluence page',
}

const icons = {
  issue: Target,
  document: FileText,
}

export function SignalDetail({ signal, isLive, isDemo, onActionComplete }: Props) {
  if (!signal) {
    return (
      <aside className="detail-panel empty-detail">
        <div className="detail-empty-mark"><BookOpen size={19} aria-hidden="true" /></div>
        <h2>Select a record</h2>
        <p>Choose a Jira issue or Confluence page to review its live fields and source link.</p>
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
      <h3>Record details</h3>
      <p className="detail-copy">{signal.detail}</p>
      {signal.priority && <div className="detail-priority"><span>Priority</span><strong>{signal.priority}</strong></div>}
      {signal.dueDate && <div className="detail-priority"><span>Due date</span><strong>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${signal.dueDate}T00:00:00Z`))}</strong></div>}
      {signal.labels && signal.labels.length > 0 && <div className="detail-label-list" aria-label="Issue labels">{signal.labels.slice(0, 5).map((label) => <span key={label}>{label}</span>)}</div>}
      {signal.type === 'issue' && <ResolutionAssistant key={signal.id} signal={signal} isLive={isLive} isDemo={isDemo} onActionComplete={onActionComplete} />}
      <div className="detail-metadata">
        <div><span>Source</span><strong>{source}</strong></div>
        <div><span>Updated</span><strong><Clock3 size={14} aria-hidden="true" /><RelativeTime value={signal.updatedAt} /></strong></div>
      </div>
      {signal.sourceUrl ? (
        <a className="source-open-button" href={signal.sourceUrl} target="_blank" rel="noopener noreferrer">
          Open in {source} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      ) : (
        <div className="source-hint" role="note">
          <span>{isDemo ? 'Fictional sample record; it is not linked to Jira.' : isLive ? 'The source did not return a direct link for this record.' : 'Open SignalPath from Jira to load a live source link.'}</span>
        </div>
      )}
    </aside>
  )
}
