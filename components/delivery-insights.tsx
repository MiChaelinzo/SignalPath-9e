'use client'

import { useMemo, useState } from 'react'
import { ArrowUpRight, Check, Clipboard, Crosshair, HeartPulse, History, Users } from 'lucide-react'
import { createStandupBrief, getDeliveryHealth, getFocusActions, getMovementDigest, getOwnerWorkload } from './delivery-analytics'
import type { Signal } from './signalpath-types'
import { RelativeTime } from './relative-time'

type Props = {
  signals: Signal[]
  projectKey: string
  isDemo: boolean
  onSelect: (signal: Signal) => void
}

export function DeliveryInsights({ signals, projectKey, isDemo, onSelect }: Props) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const { health, movement, owners, focus } = useMemo(() => ({
    health: getDeliveryHealth(signals),
    movement: getMovementDigest(signals),
    owners: getOwnerWorkload(signals),
    focus: getFocusActions(signals),
  }), [signals])

  const copyStandup = async () => {
    const brief = createStandupBrief(signals, projectKey, isDemo)
    try {
      await navigator.clipboard.writeText(brief)
      setCopyState('copied')
    } catch {
      // Clipboard can be unavailable inside some Forge iframes; fall back to a download.
      try {
        const url = URL.createObjectURL(new Blob([brief], { type: 'text/markdown;charset=utf-8' }))
        const link = document.createElement('a')
        link.href = url
        link.download = `signalpath-${projectKey}-${isDemo ? 'demo-' : ''}standup-brief.md`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        setCopyState('copied')
      } catch {
        setCopyState('error')
      }
    }
    window.setTimeout(() => setCopyState('idle'), 3000)
  }

  return (
    <section className="delivery-insights" aria-labelledby="insights-heading">
      <div className="pulse-heading-row">
        <div><span className="pulse-heading-icon"><HeartPulse size={17} aria-hidden="true" /></span><div><p className="pulse-eyebrow">{isDemo ? 'DEMO DELIVERY INSIGHTS' : 'LIVE DELIVERY INSIGHTS'}</p><h2 id="insights-heading">Delivery insights</h2></div></div>
        <button className="secondary-button insights-standup-button" type="button" onClick={() => void copyStandup()}>
          {copyState === 'copied' ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
          {copyState === 'copied' ? 'Standup brief ready' : copyState === 'error' ? 'Copy failed' : 'Copy standup brief'}
        </button>
      </div>

      <div className="insights-grid">
        <article className="pulse-card health-card" aria-label="Delivery health score">
          <div className="pulse-card-heading"><div><HeartPulse size={16} aria-hidden="true" /><h3>Delivery health</h3></div><span>{health.grade}</span></div>
          <p className="pulse-card-description">A transparent score from the records loaded now — not a forecast.</p>
          <div className="health-score-row">
            <strong className="health-score" aria-label={health.score === null ? 'No score, no open work' : `Health score ${health.score} out of 100`}>{health.score === null ? '—' : health.score}<small>/100</small></strong>
            <p>{health.summary}</p>
          </div>
          {health.score !== null && <div className="decision-strength health-bar" role="img" aria-label={`Health ${health.score} out of 100`}><span style={{ width: `${health.score}%` }} /></div>}
          <ul className="health-factors">
            {health.factors.map((factor) => (
              <li key={factor.key}>
                <span>{factor.label}<small>{factor.detail}</small></span>
                <strong className={factor.deduction > 0 ? 'is-deduction' : 'is-clear'}>{factor.deduction > 0 ? `−${factor.deduction}` : '0'}</strong>
              </li>
            ))}
          </ul>
        </article>

        <article className="pulse-card focus-card" aria-label="Top three focus actions for today">
          <div className="pulse-card-heading"><div><Crosshair size={16} aria-hidden="true" /><h3>Top 3 today</h3></div><span>{focus.length}</span></div>
          <p className="pulse-card-description">The smallest moves that unstick the most delivery risk.</p>
          {focus.length ? (
            <ol className="focus-list">
              {focus.map((item, index) => (
                <li key={item.risk.signal.id}>
                  <button type="button" onClick={() => onSelect(item.risk.signal)} aria-label={`Review ${item.risk.signal.id}: ${item.risk.signal.title}`}>
                    <span className="focus-rank">{index + 1}</span>
                    <span className="focus-copy"><strong>{item.risk.signal.id} · {item.risk.signal.title}</strong><span>{item.action}</span><small>{item.reason}</small></span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          ) : <p className="insights-empty">Nothing flagged. Pick the highest-priority open issue and move it.</p>}
        </article>

        <article className="pulse-card movement-digest-card" aria-label="What changed digest">
          <div className="pulse-card-heading"><div><History size={16} aria-hidden="true" /><h3>What changed</h3></div><span>{movement[0].signals.length + movement[1].signals.length}</span></div>
          <p className="pulse-card-description">Movement across Jira issues and Confluence pages in this snapshot.</p>
          {movement.map((bucket) => (
            <div className="movement-bucket" key={bucket.key}>
              <div className="movement-bucket-heading"><strong>{bucket.label}</strong><span>{bucket.signals.length}</span></div>
              {bucket.signals.length ? (
                <div className="pulse-record-list">
                  {bucket.signals.slice(0, 3).map((signal) => (
                    <button className="pulse-record pulse-record-compact" type="button" key={signal.id} onClick={() => onSelect(signal)}>
                      <span className="pulse-record-copy"><strong>{signal.title}</strong><span><span className="pulse-record-id">{signal.id}</span><i>·</i>{signal.status}</span></span>
                      <span className="pulse-record-meta"><RelativeTime value={signal.updatedAt} /><ArrowUpRight size={15} aria-hidden="true" /></span>
                    </button>
                  ))}
                  {bucket.signals.length > 3 && <p className="insights-showing">Showing 3 of {bucket.signals.length}</p>}
                </div>
              ) : <p className="insights-empty">Nothing here.</p>}
            </div>
          ))}
        </article>

        <article className="pulse-card workload-card" aria-label="Owner workload balance">
          <div className="pulse-card-heading"><div><Users size={16} aria-hidden="true" /><h3>Owner workload</h3></div><span>{owners.length}</span></div>
          <p className="pulse-card-description">Open work per owner. Unassigned and high-attention load surface first.</p>
          {owners.length ? (
            <ul className="workload-list">
              {owners.slice(0, 8).map((owner) => (
                <li key={owner.name} className={owner.isUnassigned ? 'is-unassigned' : ''}>
                  <div className="workload-row">
                    <strong>{owner.name}</strong>
                    <span>{owner.open} open{owner.highAttention ? ` · ${owner.highAttention} high` : ''}{owner.blocked ? ` · ${owner.blocked} blocked` : ''}{owner.overdue ? ` · ${owner.overdue} overdue` : ''}</span>
                  </div>
                  <div className="workload-track" role="img" aria-label={`${owner.name}: ${owner.open} open issues`}><i style={{ width: `${Math.max(6, owner.share * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="insights-empty">No open issues to balance.</p>}
          {owners.length > 8 && <p className="insights-showing">Showing 8 of {owners.length} owners</p>}
          {owners.length > 0 && owners.length <= 2 && <p className="workload-tip">Tip: one named owner per issue makes stale and overdue work far easier to chase in standup.</p>}
          {owners.some((owner) => owner.isUnassigned) && <p className="pulse-blocked-note">Unassigned work has no one to move it — give it an owner first.</p>}
        </article>
      </div>
    </section>
  )
}
