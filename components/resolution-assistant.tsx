'use client'

import { useState } from 'react'
import { Bot, Check, ClipboardList, MessageSquare, ShieldCheck, Sparkles, UserRound, Workflow } from 'lucide-react'
import type { Signal } from './signalpath-types'

type Props = {
  signal: Signal
  isLive: boolean
  isDemo: boolean
  onActionComplete?: () => void
}

type JiraTransition = { id: string; name: string; to: { name: string } }
type JiraActionResponse = { message: string }
type TransitionResponse = { transitions: JiraTransition[] }
type BridgeResponse<T> = T | { body: T }
type RovoBridge = {
  rovo?: {
    open: (options: { type: 'forge'; agentName: string; agentKey: string; prompt: string }) => Promise<void>
  }
}

function unwrap<T>(response: BridgeResponse<T>): T {
  return response && typeof response === 'object' && 'body' in response
    ? (response as { body: T }).body
    : response as T
}

function buildTriagePrompt(signal: Signal) {
  return [
    `Triage Jira issue ${signal.id}: ${signal.title}`,
    `Current status: ${signal.status}. Priority: ${signal.priority ?? 'not set'}. Assignee/context: ${signal.subtitle}.`,
    `SignalPath context: ${signal.detail}`,
    'Use the current Jira issue and project context to identify the likely blocker or risk. Give a concise diagnosis, cite the evidence, and propose the smallest safe next steps. Include a draft comment only if useful. Do not change fields, assign people, transition the issue, or post comments unless I explicitly approve that specific change.',
  ].join('\n')
}

function buildAutomationRecipe(signal: Signal) {
  const isStale = /7\+ days|aging|stale/i.test(signal.detail)
  const trigger = isStale ? 'Scheduled trigger: run daily.' : 'Issue updated trigger: run when this issue changes.'
  const condition = isStale
    ? `JQL condition: key = ${signal.id} AND statusCategory != Done AND updated <= -7d.`
    : `JQL condition: key = ${signal.id} AND statusCategory != Done${signal.priority ? ` AND priority = "${signal.priority.replaceAll('"', '\\"')}"` : ''}.`
  return [
    `Jira Automation draft for ${signal.id}`,
    trigger,
    condition,
    'Action: notify the assignee and project owner with the issue link and ask for a next step and target date.',
    'Safety: review the rule and notification audience before enabling it; this draft does not create or enable a rule.',
  ].join('\n')
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'The approved action could not be completed.'
}

export function ResolutionAssistant({ signal, isLive, isDemo, onActionComplete }: Props) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [actionType, setActionType] = useState<'comment' | 'transition' | 'assignToMe'>('comment')
  const [comment, setComment] = useState('')
  const [transitions, setTransitions] = useState<JiraTransition[]>([])
  const [selectedTransitionId, setSelectedTransitionId] = useState('')
  const [transitionsLoading, setTransitionsLoading] = useState(false)
  const [actionError, setActionError] = useState('')

  const copyAutomation = async () => {
    try {
      await navigator.clipboard.writeText(buildAutomationRecipe(signal))
      setMessage('Automation draft copied. Review its conditions and recipients before enabling it in Jira.')
    } catch {
      setMessage('Clipboard access is unavailable in this browser.')
    }
  }

  const askRovo = async () => {
    const prompt = buildTriagePrompt(signal)
    if (isDemo || !isLive) {
      try {
        await navigator.clipboard.writeText(prompt)
        setMessage('Demo prompt copied. Open the live Jira project to send it to Rovo.')
      } catch {
        setMessage('Rovo triage is available from the live Jira project workspace.')
      }
      return
    }

    setBusy(true)
    setMessage('Opening Rovo with this issue context…')
    try {
      const bridge = await import('@forge/bridge') as unknown as RovoBridge
      if (!bridge.rovo) throw new Error('Rovo bridge unavailable')
      await bridge.rovo.open({
        type: 'forge',
        agentName: 'SignalPath Triage',
        agentKey: 'signalpath-triage',
        prompt,
      })
      setMessage('Rovo is ready to triage this issue. Review its proposal before making changes.')
    } catch {
      setMessage('Rovo could not open here. Try again from the Jira project page after the app is installed.')
    } finally {
      setBusy(false)
    }
  }

  const loadTransitions = async () => {
    if (transitions.length || transitionsLoading) return
    setTransitionsLoading(true)
    setActionError('')
    try {
      const { invoke } = await import('@forge/bridge')
      const response = await invoke<BridgeResponse<TransitionResponse>>('getIssueTransitions', { issueKey: signal.id })
      const data = unwrap(response as unknown as BridgeResponse<TransitionResponse>)
      setTransitions(data.transitions ?? [])
      setSelectedTransitionId(data.transitions?.[0]?.id ?? '')
    } catch (error) {
      setActionError(errorText(error))
    } finally {
      setTransitionsLoading(false)
    }
  }

  const openReview = () => {
    setReviewOpen((open) => !open)
    setActionError('')
    setMessage('')
  }

  const chooseActionType = (type: 'comment' | 'transition' | 'assignToMe') => {
    setActionType(type)
    setActionError('')
    if (type === 'transition') void loadTransitions()
  }

  const approveAction = async () => {
    setBusy(true)
    setActionError('')
    try {
      const { invoke } = await import('@forge/bridge')
      const payload = actionType === 'comment'
        ? { issueKey: signal.id, type: 'comment' as const, comment }
        : actionType === 'transition'
          ? {
              issueKey: signal.id,
              type: 'transition' as const,
              transitionId: selectedTransitionId,
              expectedStatus: transitions.find((transition) => transition.id === selectedTransitionId)?.to.name ?? '',
            }
          : { issueKey: signal.id, type: 'assignToMe' as const }
      const response = await invoke<BridgeResponse<JiraActionResponse>>('approveJiraAction', payload)
      setMessage(unwrap(response as unknown as BridgeResponse<JiraActionResponse>).message)
      setComment('')
      setReviewOpen(false)
      onActionComplete?.()
    } catch (error) {
      setActionError(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const validComment = comment.trim().length > 0 && comment.trim().length <= 10000
  const selectedTransition = transitions.find((transition) => transition.id === selectedTransitionId)
  const canApprove = actionType === 'comment' ? validComment : actionType === 'transition' ? Boolean(selectedTransition) : isLive && !isDemo

  return (
    <section className="resolution-assistant" aria-labelledby="resolution-heading">
      <div className="resolution-heading">
        <span className="resolution-icon"><Sparkles size={16} aria-hidden="true" /></span>
        <div>
          <h3 id="resolution-heading">Move this issue forward</h3>
          <p>Turn this signal into a reviewed next step.</p>
        </div>
      </div>
      <div className="resolution-actions">
        <button className="resolution-button resolution-primary" type="button" onClick={askRovo} disabled={busy}>
          <Bot size={15} aria-hidden="true" />{isDemo ? 'Preview Rovo triage' : busy ? 'Working…' : 'Ask Rovo to triage'}
        </button>
        <button className="resolution-button" type="button" onClick={copyAutomation}>
          <ClipboardList size={15} aria-hidden="true" />Copy automation draft
        </button>
        {isLive && !isDemo && (
          <button className="resolution-button" type="button" onClick={openReview} aria-expanded={reviewOpen}>
            <ShieldCheck size={15} aria-hidden="true" />{reviewOpen ? 'Close action review' : 'Review Jira action'}
          </button>
        )}
      </div>
      <p className="resolution-safety">AI proposes; you approve. Jira changes only after you review the exact action and approve it.</p>

      {reviewOpen && isLive && !isDemo && (
        <div className="jira-action-review" aria-label={`Review action for ${signal.id}`}>
          <div className="jira-action-tabs" role="group" aria-label="Jira action type">
            <button type="button" className={actionType === 'comment' ? 'active' : ''} onClick={() => chooseActionType('comment')} aria-pressed={actionType === 'comment'}>
              <MessageSquare size={14} aria-hidden="true" />Comment
            </button>
            <button type="button" className={actionType === 'transition' ? 'active' : ''} onClick={() => chooseActionType('transition')} aria-pressed={actionType === 'transition'}>
              <Workflow size={14} aria-hidden="true" />Change status
            </button>
            <button type="button" className={actionType === 'assignToMe' ? 'active' : ''} onClick={() => chooseActionType('assignToMe')} aria-pressed={actionType === 'assignToMe'}>
              <UserRound size={14} aria-hidden="true" />Assign to me
            </button>
          </div>

          {actionType === 'comment' ? (
            <label className="jira-action-field" htmlFor={`jira-comment-${signal.id}`}>
              <span>Comment for {signal.id}</span>
              <textarea
                id={`jira-comment-${signal.id}`}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={10000}
                rows={4}
                placeholder="Write the exact comment you want to post…"
              />
              <small>{comment.length}/10,000 characters</small>
            </label>
          ) : actionType === 'transition' ? (
            <label className="jira-action-field" htmlFor={`jira-transition-${signal.id}`}>
              <span>Available status transition</span>
              {transitionsLoading ? <p role="status">Loading current Jira transitions…</p> : transitions.length ? (
                <select id={`jira-transition-${signal.id}`} value={selectedTransitionId} onChange={(event) => setSelectedTransitionId(event.target.value)}>
                  {transitions.map((transition) => <option key={transition.id} value={transition.id}>{transition.name}: {signal.status} → {transition.to.name}</option>)}
                </select>
              ) : (
                <p role="status">{actionError ? 'Could not load transitions.' : 'No available status transitions for this issue.'}</p>
              )}
              {selectedTransition && <small>Review: {signal.id} will move from {signal.status} to {selectedTransition.to.name}.</small>}
            </label>
          ) : (
            <div className="assign-review-note"><span className="resolution-icon"><UserRound size={15} aria-hidden="true" /></span><p><strong>Assign this issue to your signed-in Atlassian account.</strong><br />SignalPath verifies your account and checks this issue belongs to the current Jira project before applying the change.</p></div>
          )}

          <div className="jira-action-approval">
            <p><strong>Approval required.</strong> This will {actionType === 'comment' ? 'post the comment above' : actionType === 'transition' ? `move ${signal.id} to ${selectedTransition?.to.name ?? 'the selected status'}` : `assign ${signal.id} to your Atlassian account`}.</p>
            <button className="resolution-button resolution-primary" type="button" onClick={approveAction} disabled={busy || !canApprove || (actionType === 'transition' && transitionsLoading)}>
              <Check size={15} aria-hidden="true" />{busy ? 'Applying approved action…' : actionType === 'comment' ? 'Approve & post comment' : actionType === 'transition' ? 'Approve & change status' : 'Approve & assign to me'}
            </button>
          </div>
          {actionError && <p className="resolution-message resolution-error" role="alert">{actionError}</p>}
        </div>
      )}

      {message && <p className="resolution-message" role="status" aria-live="polite"><Check size={14} aria-hidden="true" />{message}</p>}
    </section>
  )
}
