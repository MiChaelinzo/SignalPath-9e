'use client'

import { Activity, ArrowRight, ArrowUpRight, BookOpen, CircleAlert, Clock3, FileText, ShieldAlert, Sparkles, Target } from 'lucide-react'
import type { Signal } from './signalpath-types'
import { getRiskSignals, riskReasonLabels, type RiskReason } from './risk-analysis'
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

function SignalButton({ signal, onSelect, compact = false, riskReasons = [] }: { signal: Signal; onSelect: (signal: Signal) => void; compact?: boolean; riskReasons?: RiskReason[] }) {
  const isDocument = signal.type === 'document'
  const Icon = isDocument ? FileText : Target
  return (
    <button className={`pulse-record ${compact ? 'pulse-record-compact' : ''}`} type="button" onClick={() => onSelect(signal)}>
      <span className={`pulse-record-icon ${signal.tone}`}><Icon size={16} aria-hidden="true" /></span>
      <span className="pulse-record-copy">
        <strong>{signal.title}</strong>
        <span><span className="pulse-record-id">{signal.id}</span><i>·</i>{signal.status}{riskReasons.length > 0 && <><i>·</i><span className="pulse-reason-labels">{riskReasons.slice(0, 2).map((reason) => riskReasonLabels[reason]).join(' · ')}</span></>}</span>
      </span>
      <span className="pulse-record-meta">{signal.priority && !isDocument ? <span className={`pulse-priority ${priorityScore(signal.priority) >= 4 ? 'is-urgent' : ''}`}>{signal.priority}</span> : <RelativeTime value={signal.updatedAt} />}<ArrowUpRight size={15} aria-hidden="true" /></span>
    </button>
  )
}

export function ProjectPulse({ signals, isDemo, onSelect }: Props) {
  const risks = getRiskSignals(signals)
  const attention = risks.slice(0, 4)
  const recent = [...signals]
    .sort((a, b) => updatedTime(b) - updatedTime(a))
    .slice(0, 4)
  const blockedCount = risks.filter((risk) => risk.reasons.includes('blocked')).length
  const leadRisk = risks[0]

  return (
    <section className="project-pulse" aria-labelledby="pulse-heading">
      <div className="pulse-heading-row">
        <div><span className="pulse-heading-icon"><Activity size={17} aria-hidden="true" /></span><div><p className="pulse-eyebrow">{isDemo ? 'DEMO PROJECT READOUT' : 'LIVE PROJECT READOUT'}</p><h2 id="pulse-heading">Project pulse</h2></div></div>
        <span className="pulse-freshness"><span />Built from {signals.length} {isDemo ? 'sample' : 'live'} records</span>
      </div>
      <section className="decision-brief" aria-label="Evidence-led next decision">
        <div className="decision-brief-main">
              <div className="decision-brief-kicker"><Sparkles size={14} aria-hidden="true" />SIGNAL TO DECISION</div>
              {leadRisk ? <>
                <p className="decision-brief-label">Your highest-priority signal</p>
                <h3>{leadRisk.signal.title}</h3>
                <div className="decision-brief-meta"><span>{leadRisk.signal.id}</span><i>·</i><span>{leadRisk.level} attention</span><i>·</i><span>{leadRisk.score}/100 signal strength</span></div>
                <div className="decision-strength" role="img" aria-label={`Signal strength ${leadRisk.score} out of 100`}><span style={{ width: `${leadRisk.score}%` }} /></div>
                <button className="decision-brief-action" type="button" onClick={() => onSelect(leadRisk.signal)}>Review evidence <ArrowRight size={15} aria-hidden="true" /></button>
              </> : <>
                <p className="decision-brief-label">No active delivery risk detected</p>
                <h3>This project has room to move.</h3>
                <div className="decision-brief-meta">No open issue currently matches the risk signals in this snapshot.</div>
              </>}
        </div>
        <div className="decision-brief-path" aria-label="How SignalPath supports a decision">
              <div className="decision-step"><span className="decision-step-icon"><Target size={16} aria-hidden="true" /></span><span><strong>Jira evidence</strong><small>Fields you can inspect</small></span></div>
              <ArrowRight className="decision-step-arrow" size={15} aria-hidden="true" />
              <div className="decision-step"><span className="decision-step-icon decision-step-ai"><Sparkles size={16} aria-hidden="true" /></span><span><strong>Rovo diagnosis</strong><small>Context-aware next steps</small></span></div>
              <ArrowRight className="decision-step-arrow" size={15} aria-hidden="true" />
              <div className="decision-step"><span className="decision-step-icon decision-step-approve"><ShieldAlert size={16} aria-hidden="true" /></span><span><strong>You approve</strong><small>No silent Jira changes</small></span></div>
              <p className="decision-brief-disclaimer">SignalPath ranks Jira fields, not business outcomes. Rovo can investigate; any Jira action stays behind your explicit approval.</p>
        </div>
      </section>
      <div className="pulse-grid">
        <article className="pulse-card attention-card">
          <div className="pulse-card-heading"><div><CircleAlert size={16} aria-hidden="true" /><h3>Worth a closer look</h3></div><span>{attention.length}</span></div>
          <p className="pulse-card-description">Open work with blockers, due-date pressure, ownership gaps, or aging updates.</p>
          {attention.length ? <div className="pulse-record-list">{attention.map((risk) => <SignalButton key={risk.signal.id} signal={risk.signal} riskReasons={risk.reasons} onSelect={onSelect} />)}</div> : <div className="pulse-empty"><span className="pulse-clear-mark"><Activity size={16} aria-hidden="true" /></span><div><strong>Nothing urgent surfaced</strong><span>No blocked, overdue, high-priority, unowned, or aging open issues in this snapshot.</span></div></div>}
          {blockedCount > 0 && <p className="pulse-blocked-note"><CircleAlert size={14} aria-hidden="true" />{blockedCount} blocked {blockedCount === 1 ? 'issue' : 'issues'} in this project</p>}
        </article>
        <article className="pulse-card movement-card">
          <div className="pulse-card-heading"><div><Clock3 size={16} aria-hidden="true" /><h3>Latest movement</h3></div><span>RECENT</span></div>
          <p className="pulse-card-description">Recently updated Jira work and project Confluence references.</p>
          {recent.length ? <div className="pulse-record-list">{recent.map((signal) => <SignalButton key={signal.id} signal={signal} onSelect={onSelect} compact />)}</div> : <div className="pulse-empty"><BookOpen size={17} aria-hidden="true" /><div><strong>No project records yet</strong><span>Refresh to check the live Jira project and Confluence references.</span></div></div>}
        </article>
      </div>
    </section>
  )
}
