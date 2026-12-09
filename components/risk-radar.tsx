'use client'

import { useMemo, useState } from 'react'
import { Activity, ArrowDownToLine, ArrowUpRight, CalendarClock, CircleAlert, Clock3, ShieldAlert, UserRound } from 'lucide-react'
import { getRiskSignals, riskReasonLabels, type RiskReason } from './risk-analysis'
import type { Signal } from './signalpath-types'
import { RelativeTime } from './relative-time'

type RiskFilter = 'All signals' | 'Blocked' | 'Overdue' | 'No owner' | 'Aging'

type Props = {
  signals: Signal[]
  isDemo: boolean
  selectedId: string
  onSelect: (signal: Signal) => void
  onExport: () => void
}

const filters: { label: RiskFilter; reason?: RiskReason }[] = [
  { label: 'All signals' },
  { label: 'Blocked', reason: 'blocked' },
  { label: 'Overdue', reason: 'overdue' },
  { label: 'No owner', reason: 'unassigned' },
  { label: 'Aging', reason: 'stale' },
]

const dueDateLabel = (value?: string) => {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date) : null
}

export function RiskRadar({ signals, isDemo, selectedId, onSelect, onExport }: Props) {
  const [activeFilter, setActiveFilter] = useState<RiskFilter>('All signals')
  const risks = useMemo(() => getRiskSignals(signals), [signals])
  const activeReason = filters.find((filter) => filter.label === activeFilter)?.reason
  const visibleRisks = activeReason ? risks.filter((risk) => risk.reasons.includes(activeReason)) : risks
  const blockedCount = risks.filter((risk) => risk.reasons.includes('blocked')).length
  const timeSensitiveCount = risks.filter((risk) => risk.reasons.includes('overdue') || risk.reasons.includes('dueSoon')).length
  const unassignedCount = risks.filter((risk) => risk.reasons.includes('unassigned')).length
  const highCount = risks.filter((risk) => risk.level === 'High').length
  const leadRisk = risks[0]
  const selectFilter = (label: RiskFilter) => {
    setActiveFilter(label)
    const reason = filters.find((filter) => filter.label === label)?.reason
    const nextRisks = reason ? risks.filter((risk) => risk.reasons.includes(reason)) : risks
    if (nextRisks[0]) onSelect(nextRisks[0].signal)
  }

  return (
    <section className="risk-radar" aria-labelledby="risk-radar-heading">
      <div className="risk-radar-heading">
        <div>
          <p className="risk-kicker"><span />{isDemo ? 'SAMPLE SIGNAL ANALYSIS' : 'LIVE DELIVERY SIGNALS'}</p>
          <h2 id="risk-radar-heading">Risk radar</h2>
          <p>See the work most likely to slow delivery, with the Jira evidence behind every signal.</p>
        </div>
        <button className="export-button risk-export" type="button" onClick={onExport} disabled={visibleRisks.length === 0}>
          <ArrowDownToLine size={16} aria-hidden="true" /><span>Export view</span>
        </button>
      </div>

      <div className="risk-summary-grid" aria-label="Risk signal summary">
        <article className="risk-summary-card risk-summary-primary">
          <div className="risk-summary-top"><span>Needs attention</span><ShieldAlert size={17} aria-hidden="true" /></div>
          <strong>{risks.length}</strong>
          <span className="risk-summary-foot">Open issues with a risk signal</span>
        </article>
        <article className="risk-summary-card">
          <div className="risk-summary-top"><span>Time-sensitive</span><CalendarClock size={17} aria-hidden="true" /></div>
          <strong>{timeSensitiveCount}</strong>
          <span className="risk-summary-foot">Overdue or due within 3 days</span>
        </article>
        <article className="risk-summary-card">
          <div className="risk-summary-top"><span>Blocked</span><CircleAlert size={17} aria-hidden="true" /></div>
          <strong>{blockedCount}</strong>
          <span className="risk-summary-foot">Open issues marked blocked</span>
        </article>
        <article className="risk-summary-card">
          <div className="risk-summary-top"><span>Missing owner</span><UserRound size={17} aria-hidden="true" /></div>
          <strong>{unassignedCount}</strong>
          <span className="risk-summary-foot">Work without an assignee</span>
        </article>
      </div>

      <div className="risk-workbench">
        <div className="risk-list-panel">
          <div className="risk-list-heading">
            <div><div className="risk-list-title"><Activity size={17} aria-hidden="true" /><h3>Attention queue</h3><span className="count-pill">{visibleRisks.length}</span></div><p>Prioritized from status, priority, ownership, due date, and update age.</p></div>
            <span className="risk-level-key"><i />{highCount} high attention</span>
          </div>

          <div className="risk-filter-list" role="group" aria-label="Filter risk signals">
            {filters.map(({ label }) => <button key={label} type="button" className={activeFilter === label ? 'active' : ''} onClick={() => selectFilter(label)} aria-pressed={activeFilter === label}>{label}</button>)}
          </div>

          {visibleRisks.length ? (
            <div className="risk-queue" role="list" aria-label="Prioritized Jira issues">
              {visibleRisks.map(({ signal, score, level, reasons, daysSinceUpdate }) => (
                <article className={`risk-queue-item ${selectedId === signal.id ? 'is-selected' : ''}`} key={signal.id} role="listitem">
                  <button className="risk-queue-main" type="button" onClick={() => onSelect(signal)} aria-pressed={selectedId === signal.id}>
                    <span className={`risk-item-mark risk-${level.toLowerCase()}`}><ShieldAlert size={17} aria-hidden="true" /></span>
                    <span className="risk-item-copy">
                      <span className="risk-item-meta"><span>{signal.id}</span><i>·</i><span>{signal.status}</span>{signal.dueDate && <><i>·</i><span className="risk-due">Due {dueDateLabel(signal.dueDate)}</span></>}</span>
                      <strong>{signal.title}</strong>
                      <span className="risk-item-owner">{signal.assigneeDisplayName ?? signal.subtitle}</span>
                    </span>
                    <span className={`risk-level-pill risk-${level.toLowerCase()}`}>{level}</span>
                    <ArrowUpRight className="risk-open-icon" size={17} aria-hidden="true" />
                  </button>
                  <div className="risk-item-footer">
                    <div className="risk-tags">{reasons.slice(0, 4).map((reason) => <span key={reason} className={`risk-tag ${reason === 'blocked' || reason === 'overdue' || reason === 'highPriority' ? 'is-priority' : ''}`}>{riskReasonLabels[reason]}</span>)}</div>
                    <span className="risk-updated"><Clock3 size={13} aria-hidden="true" />{daysSinceUpdate === null ? 'Update date unavailable' : <RelativeTime value={signal.updatedAt} />}</span>
                    <span className="risk-strength" aria-label={`Relative signal strength ${score} out of 100`}><i style={{ width: `${score}%` }} /></span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="risk-empty"><span><ShieldAlert size={20} aria-hidden="true" /></span><strong>{activeFilter === 'All signals' ? 'No active risk signals' : `No ${activeFilter.toLowerCase()} issues`}</strong><p>{activeFilter === 'All signals' ? 'No open issue in this snapshot is blocked, aging, high priority, overdue, due soon, or missing an owner.' : 'Try another filter to review the remaining delivery signals.'}</p></div>
          )}
        </div>

        <aside className="risk-next-panel" aria-label="Suggested next move">
          <div className="risk-next-icon"><Activity size={17} aria-hidden="true" /></div>
          <p className="risk-next-kicker">SUGGESTED NEXT MOVE</p>
          {leadRisk ? <>
            <h3>{leadRisk.reasons.includes('blocked') ? 'Unblock the highest-impact issue' : leadRisk.reasons.includes('overdue') ? 'Reconfirm the overdue commitment' : leadRisk.reasons.includes('unassigned') ? 'Give the at-risk work an owner' : 'Review the strongest delivery signal'}</h3>
            <p className="risk-next-copy">Start with <strong>{leadRisk.signal.id}</strong> — {leadRisk.signal.title}. The recommendation is based on current Jira fields, not an automated Jira change.</p>
            <button className="risk-next-link" type="button" onClick={() => onSelect(leadRisk.signal)}>Review issue <ArrowUpRight size={15} aria-hidden="true" /></button>
          </> : <>
            <h3>Your delivery picture is clear</h3>
            <p className="risk-next-copy">When an open issue becomes overdue, blocked, unowned, high-priority, or stale, it will appear here.</p>
          </>}
          <div className="risk-method-note"><CircleAlert size={14} aria-hidden="true" /><span>{isDemo ? 'All displayed records are fictional sample data.' : 'Signals are limited to Jira issues your Atlassian account can read.'} This radar is advisory; it does not change Jira.</span></div>
          {risks.length > 0 && <div className="risk-source-line"><Clock3 size={13} aria-hidden="true" />{risks.length} signals from the current project snapshot</div>}
        </aside>
      </div>
    </section>
  )
}
