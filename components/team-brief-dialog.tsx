'use client'

import { Check, Clipboard, Download, Sparkles, X } from 'lucide-react'
import type { Signal } from './signalpath-types'

type Props = {
  open: boolean
  signals: Signal[]
  projectKey?: string
  isLive: boolean
  copyState: 'idle' | 'copied' | 'error'
  onClose: () => void
  onCopy: () => void
  onDownload: () => void
}

export function TeamBriefDialog({ open, signals, projectKey, isLive, copyState, onClose, onCopy, onDownload }: Props) {
  if (!open) return null

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="brief-modal" role="dialog" aria-modal="true" aria-labelledby="brief-title" aria-describedby="brief-description">
        <button className="modal-close" type="button" onClick={onClose} aria-label="Close team brief"><X size={19} /></button>
        <div className="modal-spark"><Sparkles size={19} aria-hidden="true" /></div>
        <p className="modal-eyebrow">{isLive ? `PROJECT BRIEF · ${projectKey}` : 'SAMPLE BRIEF'}</p>
        <h2 id="brief-title">Your team, in context.</h2>
        <p className="modal-intro" id="brief-description">
          {isLive
            ? `A concise digest of ${signals.length} project signals currently visible in this workspace.`
            : 'This preview uses clearly marked sample signals. Sync from a Jira project page to create a brief from live items.'}
        </p>
        {signals.length ? (
          <ol className="brief-list">
            {signals.slice(0, 5).map((signal) => (
              <li className="brief-item" key={signal.id}>
                <span className={`brief-marker ${signal.tone}`} />
                <div><strong>{signal.id} · {signal.title}</strong><p>{signal.status} · {signal.detail}</p></div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="empty-state brief-empty"><strong>No context to summarize</strong><span>Change your view or search to include project signals.</span></div>
        )}
        <div className="brief-actions">
          <button className="primary-button" type="button" onClick={onCopy} disabled={!signals.length}>
            {copyState === 'copied' ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
            {copyState === 'copied' ? 'Copied' : copyState === 'error' ? 'Copy failed' : 'Copy brief'}
          </button>
          <button className="secondary-button" type="button" onClick={onDownload} disabled={!signals.length}><Download size={16} aria-hidden="true" /> Download .txt</button>
        </div>
        <p className="modal-disclaimer">Built from the context currently loaded; no AI-generated claims.</p>
      </section>
    </div>
  )
}
