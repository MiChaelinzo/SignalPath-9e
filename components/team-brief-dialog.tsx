'use client'

import { Check, Clipboard, Download, Sparkles, X } from 'lucide-react'
import type { Signal } from './signalpath-types'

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
        <p className="modal-disclaimer">{isDemo ? 'Fictional sample content for demonstration only; not live Atlassian data.' : 'Built directly from Atlassian fields. No generated or fabricated project claims.'}</p>
      </section>
    </div>
  )
}
