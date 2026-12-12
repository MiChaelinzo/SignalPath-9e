'use client'

import { Check, Clipboard, Download, Sparkles, X } from 'lucide-react'
import { getRecommendedAction, getRiskSignals, riskReasonLabels } from './risk-analysis'
import type { Signal } from './signalpath-types'
import { getDeliveryHealth, getFocusActions } from './delivery-analytics'

type Props = {
  open: boolean
  signals: Signal[]
  projectKey?: string
  isLive: boolean
  isDemo: boolean
  copyState: 'idle' | 'copied' | 'error'
  onClose: () => void
  onCopy: () => void
  onDownload: () => void
}

export function TeamBriefDialog({ open, signals, projectKey, isLive, isDemo, copyState, onClose, onCopy, onDownload }: Props) {
  if (!open) return null

  const prioritizedRisks = getRiskSignals(signals).slice(0, 3)
  const riskCount = getRiskSignals(signals).length
  const highRiskCount = prioritizedRisks.filter((risk) => risk.level === 'High').length
  const health = getDeliveryHealth(signals)
  const focus = getFocusActions(signals)
  const deliveryPosture = riskCount === 0 ? 'No flagged delivery risks in this view' : highRiskCount > 0 ? `${highRiskCount} high-priority ${highRiskCount === 1 ? 'risk' : 'risks'} need owner attention` : `${riskCount} delivery ${riskCount === 1 ? 'signal' : 'signals'} merit review`

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="brief-modal" role="dialog" aria-modal="true" aria-labelledby="brief-title" aria-describedby="brief-description">
        <button className="modal-close" type="button" onClick={onClose} aria-label="Close project brief"><X size={19} /></button>
        <div className="modal-spark"><Sparkles size={19} aria-hidden="true" /></div>
        <p className="modal-eyebrow">{isDemo ? `DEMO PROJECT BRIEF · ${projectKey}` : isLive ? `LIVE PROJECT BRIEF · ${projectKey}` : 'ATLASSIAN DATA REQUIRED'}</p>
        <h2 id="brief-title">A clear project update.</h2>
        <p className="modal-intro" id="brief-description">
          {isDemo
            ? `A sample digest of ${signals.length} fictional records. It is not connected to an Atlassian project.`
            : isLive
              ? `A source-linked digest of the ${signals.length} live records currently visible in this workspace.`
              : 'Open SignalPath from a Jira project to create a brief from live Atlassian records.'}
        </p>
        {signals.length > 0 && (
          <section className="brief-readout" aria-label="Executive readout">
            <span className="brief-readout-label">EXECUTIVE READOUT</span>
            <strong>{deliveryPosture}</strong>
            <p>{riskCount ? `${riskCount} risk ${riskCount === 1 ? 'signal is' : 'signals are'} ranked from visible issue evidence.` : 'No open issues meet the current risk rules.'} {isDemo ? 'All demo recommendations use fictional sample records.' : 'Recommendations use visible Atlassian fields.'}</p>
            <p>Delivery health: <strong>{health.score === null ? health.grade : `${health.score}/100 · ${health.grade}`}</strong>. {health.summary}</p>
            {focus.length > 0 && <p>Top 3 today: {focus.map((item) => item.risk.signal.id).join(', ')}. Use “Copy standup brief” on the Overview for a paste-ready markdown update.</p>}
          </section>
        )}
        {prioritizedRisks.length > 0 && (
          <section aria-label="Recommended next steps">
            <p className="modal-eyebrow">PRIORITIZED NEXT STEPS</p>
            <ol className="brief-action-list">
              {prioritizedRisks.map((risk, index) => (
                <li className="brief-action-item" key={risk.signal.id}>
                  <span>{index + 1}</span>
                  <div><strong>{risk.signal.id} · {risk.signal.title}</strong><p>{getRecommendedAction(risk)} Evidence: {risk.reasons.map((reason) => riskReasonLabels[reason]).join(', ')}.</p></div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {signals.length ? (
          <ol className="brief-list">
            {signals.slice(0, 8).map((signal) => (
              <li className="brief-item" key={signal.id}>
                <span className={`brief-marker ${signal.tone}`} />
                <div><strong>{signal.id} · {signal.title}</strong><p>{signal.status} · {signal.subtitle}</p>{signal.sourceUrl && <a href={signal.sourceUrl} target="_blank" rel="noopener noreferrer">Open source record</a>}</div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="empty-state brief-empty"><strong>{isDemo ? 'No sample context to include' : 'No live context to include'}</strong><span>Refresh the project data or change the current view and filters.</span></div>
        )}
        <div className="brief-actions">
          <button className="primary-button" type="button" onClick={onCopy} disabled={!signals.length}>
            {copyState === 'copied' ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
            {copyState === 'copied' ? 'Copied' : copyState === 'error' ? 'Copy failed' : 'Copy brief'}
          </button>
          <button className="secondary-button" type="button" onClick={onDownload} disabled={!signals.length}><Download size={16} aria-hidden="true" /> Download .txt</button>
        </div>
        <p className="modal-disclaimer">{isDemo ? 'Fictional sample data. Recommendations are explainable prompts; no Jira actions run.' : 'Recommendations are review prompts based on visible fields. No project records are changed.'}</p>
      </section>
    </div>
  )
}
