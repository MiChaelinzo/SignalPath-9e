'use client'

import { useState } from 'react'
import { Activity, ArrowUpRight, CircleAlert, Network, Sparkles } from 'lucide-react'
import { getRiskSignals, riskReasonLabels, type RiskReason } from './risk-analysis'
import type { Signal } from './signalpath-types'

const primaryReason = (reasons: RiskReason[]) => reasons[0]

export function SignalConstellation({
  projectKey,
  signals,
  isDemo,
  selectedId,
  onSelect,
}: {
  projectKey: string
  signals: Signal[]
  isDemo: boolean
  selectedId?: string
  onSelect: (signal: Signal) => void
}) {
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const risks = getRiskSignals(signals)
  const visibleRisks = risks.slice(0, 4)
  const jiraCount = signals.filter((signal) => signal.source === 'Jira').length
  const confluenceCount = signals.filter((signal) => signal.source === 'Confluence').length
  const lead = visibleRisks[0]
  const focusedRisk = visibleRisks.find((risk) => risk.signal.id === focusedId)

  return (
    <section className="constellation-section" aria-labelledby="constellation-title">
      <div className="constellation-heading">
        <div>
          <span className="constellation-heading-mark"><Network size={16} aria-hidden="true" /></span>
          <div>
            <p className="constellation-kicker">{isDemo ? 'SAMPLE SIGNAL FIELD' : 'LIVE SIGNAL FIELD'}</p>
            <h3 id="constellation-title">Project constellation</h3>
          </div>
        </div>
        <span className="constellation-live-label"><i />{isDemo ? 'DEMO SNAPSHOT' : 'CURRENT SNAPSHOT'}</span>
      </div>

      <div className={`constellation-map ${visibleRisks.length === 0 ? 'is-clear' : ''}`} role="group" aria-label={`${visibleRisks.length} highest-attention Jira signals in project ${projectKey}`}>
        <span className="constellation-ray ray-nw" aria-hidden="true" />
        <span className="constellation-ray ray-ne" aria-hidden="true" />
        <span className="constellation-ray ray-sw" aria-hidden="true" />
        <span className="constellation-ray ray-se" aria-hidden="true" />
        <div className={`constellation-hub ${focusedRisk ? 'has-focus' : ''}`}>
          <span className="constellation-hub-orb"><Activity size={17} aria-hidden="true" /></span>
          <strong>{projectKey}</strong>
          {focusedRisk ? (
            <span className="constellation-hub-focus" aria-live="polite">{focusedRisk.signal.id}<i />{focusedRisk.score}</span>
          ) : (
            <span>{jiraCount} Jira <i /> {confluenceCount} pages</span>
          )}
        </div>

        {visibleRisks.map((risk, index) => (
          <button
            className={`constellation-node node-${index} risk-${risk.level.toLowerCase()} ${selectedId === risk.signal.id ? 'is-selected' : ''}`}
            key={risk.signal.id}
            type="button"
            aria-pressed={selectedId === risk.signal.id}
            aria-label={`Review ${risk.signal.id}: ${risk.signal.title}. ${risk.level} attention, relative signal strength ${risk.score} out of 100.`}
            onClick={() => {
              setFocusedId(risk.signal.id)
              onSelect(risk.signal)
            }}
          >
            <span className="constellation-node-top">
              <span className="constellation-node-source"><i />{risk.signal.id}</span>
              <span className="constellation-node-level">{risk.level}</span>
            </span>
            <strong>{risk.signal.title}</strong>
            <span className="constellation-node-bottom">
              <span>{riskReasonLabels[primaryReason(risk.reasons)]}</span>
              <span className="constellation-strength"><i style={{ width: `${risk.score}%` }} /></span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </span>
          </button>
        ))}

        {visibleRisks.length === 0 && (
          <div className="constellation-clear-state">
            <span><Sparkles size={16} aria-hidden="true" /></span>
            <strong>No active signals in this snapshot</strong>
            <small>Open Jira work has no matching risk fields right now.</small>
          </div>
        )}
      </div>

      <div className="constellation-insight" aria-live="polite">
        <span className="constellation-insight-icon"><CircleAlert size={15} aria-hidden="true" /></span>
        {focusedRisk ? (
          <p><strong>Signal in focus · {focusedRisk.signal.id}</strong><span>{focusedRisk.signal.title} · {focusedRisk.reasons.map((reason) => riskReasonLabels[reason].toLowerCase()).join(' · ')} · {focusedRisk.score}/100 relative field score.</span></p>
        ) : lead ? (
          <p><strong>{lead.level} attention</strong><span>{lead.signal.id} is the strongest current signal, based on {lead.reasons.map((reason) => riskReasonLabels[reason].toLowerCase()).join(' · ')}.</span></p>
        ) : (
          <p><strong>Clear at this moment</strong><span>SignalPath will surface a record when its Jira fields match a delivery-risk rule.</span></p>
        )}
        <span className="constellation-insight-count">{risks.length} {risks.length === 1 ? 'signal' : 'signals'}</span>
      </div>

      <div className="constellation-footnote">
        <span><i className="legend-high" />High attention</span>
        <span><i className="legend-elevated" />Elevated</span>
        <span className="constellation-method">{jiraCount} Jira issues · {confluenceCount} Confluence pages · Relative field score; not a prediction or dependency map.</span>
      </div>
    </section>
  )
}
