'use client'

import { useState } from 'react'
import { Bot, Check, ClipboardList, Sparkles } from 'lucide-react'
import type { Signal } from './signalpath-types'

type Props = {
  signal: Signal
  isLive: boolean
  isDemo: boolean
}

type RovoBridge = {
  rovo?: {
    open: (options: { type: 'forge'; agentName: string; agentKey: string; prompt: string }) => Promise<void>
  }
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

export function ResolutionAssistant({ signal, isLive, isDemo }: Props) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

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
          <Bot size={15} aria-hidden="true" />{isDemo ? 'Preview Rovo triage' : busy ? 'Opening Rovo…' : 'Ask Rovo to triage'}
        </button>
        <button className="resolution-button" type="button" onClick={copyAutomation}>
          <ClipboardList size={15} aria-hidden="true" />Copy automation draft
        </button>
      </div>
      <p className="resolution-safety">AI proposes; you approve. No Jira fields, comments, or automation rules are changed automatically.</p>
      {message && <p className="resolution-message" role="status" aria-live="polite"><Check size={14} aria-hidden="true" />{message}</p>}
    </section>
  )
}
