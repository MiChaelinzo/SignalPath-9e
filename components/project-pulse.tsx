'use client'

import { Activity, ArrowUpRight, BookOpen, CircleAlert, Clock3, FileText, Target } from 'lucide-react'
import { isResolvedSignal, type Signal } from './signalpath-types'
import { RelativeTime } from './relative-time'

type Props = {
  signals: Signal[]
  isDemo: boolean
  onSelect: (signal: Signal) => void
}

const priorityScore = (priority?: string) => {
  const value = priority?.toLowerCase() ?? ''
  if (/highest|critical|blocker/.test(value)) return 5
  if (/high/.test(value)) return 4
  if (/medium/.test(value)) return 3
  if (/low/.test(value)) return 2
  return 0
}

function updatedTime(signal: Signal) {
  const value = Date.parse(signal.updatedAt ?? '')
  return Number.isFinite(value) ? value : 0
}

function ageInDays(signal: Signal) {
  const timestamp = Date.parse(signal.updatedAt ?? '')
  return Number.isFinite(timestamp) ? Math.max(0, (Date.now() - timestamp) / 86_400_000) : 0
}

function reviewScore(signal: Signal) {
  const status = `${signal.status} ${signal.statusCategory ?? ''}`.toLowerCase()
  const ageDays = ageInDays(signal)
  return (/block|imped/.test(status) ? 100 : 0) + priorityScore(signal.priority) * 10 + (ageDays >= 7 ? Math.min(ageDays, 60) / 10 : 0)
}

function isWorthReviewing(signal: Signal) {
  if (signal.type !== 'issue' || isResolvedSignal(signal)) return false
  const status = `${signal.status} ${signal.statusCategory ?? ''}`.toLowerCase()
  return /block|imped/.test(status) || priorityScore(signal.priority) >= 4 || ageInDays(signal) >= 7
}

function SignalButton({ signal, onSelect, compact = false }: { signal: Signal; onSelect: (signal: Signal) => void; compact?: boolean }) {
  const isDocument = signal.type === 'document'
  const Icon = isDocument ? FileText : Target
  return (
    <button className={`pulse-record ${compact ? 'pulse-record-compact' : ''}`} type="button" onClick={() => onSelect(signal)}>
      <span className={`pulse-record-icon ${signal.tone}`}><Icon size={16} aria-hidden="true" /></span>
      <span className="pulse-record-copy">
        <strong>{signal.title}</strong>
        <span><span className="pulse-record-id">{signal.id}</span><i>·</i>{signal.status}</span>
      </span>
      <span className="pulse-record-meta">{signal.priority && !isDocument ? <span className={`pulse-priority ${priorityScore(signal.priority) >= 4 ? 'is-urgent' : ''}`}>{signal.priority}</span> : <RelativeTime value={signal.updatedAt} />}<ArrowUpRight size={15} aria-hidden="true" /></span>
    </button>
  )
}

export function ProjectPulse({ signals, isDemo, onSelect }: Props) {
  const attention = signals
    .filter(isWorthReviewing)
    .sort((a, b) => reviewScore(b) - reviewScore(a) || updatedTime(a) - updatedTime(b))
    .slice(0, 4)
  const recent = [...signals]
    .sort((a, b) => updatedTime(b) - updatedTime(a))
    .slice(0, 4)
  const blockedCount = signals.filter((signal) => signal.type === 'issue' && !isResolvedSignal(signal) && /block|imped/i.test(`${signal.status} ${signal.statusCategory ?? ''}`)).length

  return (
    <section className="project-pulse" aria-labelledby="pulse-heading">
      <div className="pulse-heading-row">
        <div><span className="pulse-heading-icon"><Activity size={17} aria-hidden="true" /></span><div><p className="pulse-eyebrow">{isDemo ? 'DEMO PROJECT READOUT' : 'LIVE PROJECT READOUT'}</p><h2 id="pulse-heading">Project pulse</h2></div></div>
        <span className="pulse-freshness"><span />Built from {signals.length} {isDemo ? 'sample' : 'live'} records</span>
      </div>
      <div className="pulse-grid">
        <article className="pulse-card attention-card">
          <div className="pulse-card-heading"><div><CircleAlert size={16} aria-hidden="true" /><h3>Worth a closer look</h3></div><span>{attention.length}</span></div>
          <p className="pulse-card-description">Open work with elevated priority, blockers, or no update in 7+ days.</p>
          {attention.length ? <div className="pulse-record-list">{attention.map((signal) => <SignalButton key={signal.id} signal={signal} onSelect={onSelect} />)}</div> : <div className="pulse-empty"><span className="pulse-clear-mark"><Activity size={16} aria-hidden="true" /></span><div><strong>Nothing urgent surfaced</strong><span>No blocked, high-priority, or aging open issues in this snapshot.</span></div></div>}
          {blockedCount > 0 && <p className="pulse-blocked-note"><CircleAlert size={14} aria-hidden="true" />{blockedCount} blocked {blockedCount === 1 ? 'issue' : 'issues'} in this project</p>}
        </article>
        <article className="pulse-card movement-card">
          <div className="pulse-card-heading"><div><Clock3 size={16} aria-hidden="true" /><h3>Latest movement</h3></div><span>RECENT</span></div>
          <p className="pulse-card-description">Recently updated Jira work and linked Confluence references.</p>
          {recent.length ? <div className="pulse-record-list">{recent.map((signal) => <SignalButton key={signal.id} signal={signal} onSelect={onSelect} compact />)}</div> : <div className="pulse-empty"><BookOpen size={17} aria-hidden="true" /><div><strong>No project records yet</strong><span>Refresh to check the live Jira project and Confluence references.</span></div></div>}
        </article>
      </div>
    </section>
  )
}
