'use client'

import { useMemo, useState } from 'react'
import { BellRing, CalendarClock, Check, Clipboard, ShieldCheck } from 'lucide-react'
import { isResolvedSignal, type Signal } from './signalpath-types'

type Props = {
  projectKey: string
  signals: Signal[]
  isDemo: boolean
}

type Cadence = 'daily' | 'weekdays' | 'weekly'

const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function makeJql(projectKey: string, staleDays: number) {
  return `project = "${projectKey}" AND statusCategory != Done AND updated <= -${staleDays}d ORDER BY priority DESC, updated ASC`
}

export function ScheduledAutomation({ projectKey, signals, isDemo }: Props) {
  const [cadence, setCadence] = useState<Cadence>('weekdays')
  const [runTime, setRunTime] = useState('09:00')
  const [weekday, setWeekday] = useState('Monday')
  const [staleDays, setStaleDays] = useState(7)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'your Jira site timezone', [])
  const jql = makeJql(projectKey, staleDays)
  const cadenceLabel = cadence === 'daily' ? 'Every day' : cadence === 'weekdays' ? 'Every weekday' : `Every ${weekday}`
  const staleCutoff = Date.now() - staleDays * 24 * 60 * 60 * 1000
  const staleCount = signals.filter((signal) => signal.type === 'issue' && !isResolvedSignal(signal) && Boolean(signal.updatedAt) && Date.parse(signal.updatedAt ?? '') <= staleCutoff).length

  const copySetup = async () => {
    const setup = [
      `SIGNALPATH SCHEDULED AUTOMATION · ${projectKey}`,
      '',
      'TRIGGER',
      `Scheduled · ${cadenceLabel} at ${runTime} (${timeZone})`,
      'Confirm the schedule timezone shown in Jira Automation before enabling the rule.',
      '',
      'CONDITION · paste into the scheduled trigger JQL field',
      jql,
      '',
      'ACTION',
      'Send an email notification to the assignee. Choose any additional recipients explicitly in Jira before enabling.',
      '',
      'APPROVAL GUARDRAIL',
      'This rule only notifies. Do not add Jira field updates, transitions, assignments, or comments to the scheduled rule. Review each proposed change in SignalPath and approve it individually.',
      '',
      'SETUP',
      'In Jira, open Project settings → Automation → Create rule → Scheduled. Configure the trigger and JQL above, add the notification action, review recipients, then enable the rule.',
      'This is a setup draft only. SignalPath has not created or enabled a Jira automation rule.',
    ].join('\n')

    try {
      await navigator.clipboard.writeText(setup)
      setCopied(true)
      setCopyError('')
    } catch {
      setCopied(false)
      setCopyError('Clipboard access is unavailable. Select and copy the JQL and setup details manually.')
    }
  }

  return (
    <section className="automation-page" aria-labelledby="automation-title">
      <div className="automation-intro">
        <div>
          <p className="automation-kicker"><span className="eyebrow-line" />SCHEDULED FOLLOW-UP</p>
          <h2 id="automation-title">Keep stale work from going quiet.</h2>
          <p>Draft a Jira Automation schedule that surfaces aging issues. Notifications are automatic; Jira changes stay behind your explicit approval.</p>
        </div>
        <div className="automation-state"><CalendarClock size={17} aria-hidden="true" /><span>Setup draft · not active</span></div>
      </div>

      {isDemo && <p className="automation-demo-note" role="note">Demo mode: this setup uses sample project context. Nothing is saved to or changed in Jira.</p>}

      <div className="automation-layout">
        <div className="automation-config">
          <div className="automation-section-title"><span>RULE CONFIGURATION</span><span>{projectKey}</span></div>
          <label className="automation-field" htmlFor="automation-cadence">
            <span>Run schedule</span>
            <select id="automation-cadence" value={cadence} onChange={(event) => setCadence(event.target.value as Cadence)}>
              <option value="daily">Every day</option>
              <option value="weekdays">Every weekday</option>
              <option value="weekly">Once a week</option>
            </select>
          </label>
          {cadence === 'weekly' && <label className="automation-field" htmlFor="automation-weekday"><span>Day of week</span><select id="automation-weekday" value={weekday} onChange={(event) => setWeekday(event.target.value)}>{weekdayNames.map((day) => <option key={day}>{day}</option>)}</select></label>}
          <label className="automation-field" htmlFor="automation-time"><span>Run time <small>Browser time · {timeZone}</small></span><input id="automation-time" type="time" value={runTime} onChange={(event) => setRunTime(event.target.value)} /></label>
          <label className="automation-field" htmlFor="automation-stale-days"><span>Flag issues unchanged for</span><span className="automation-number-field"><input id="automation-stale-days" type="number" min={1} max={365} value={staleDays} onChange={(event) => setStaleDays(Math.min(365, Math.max(1, Number(event.target.value) || 1)))} /><span>days</span></span></label>

          <div className="automation-safety"><ShieldCheck size={18} aria-hidden="true" /><p><strong>Human approval stays in control.</strong> This schedule only sends a reminder. Status changes, assignments, and comments must still be reviewed and approved issue by issue.</p></div>
          <button className="automation-copy-button" type="button" onClick={copySetup}><Clipboard size={16} aria-hidden="true" />{copied ? 'Setup copied' : 'Copy Jira setup steps'}{copied && <Check size={16} aria-hidden="true" />}</button>
          {copyError && <p className="automation-copy-error" role="alert">{copyError}</p>}
          {copied && <p className="automation-copy-success" role="status">Configuration copied. Open Jira Automation to review and enable it.</p>}
        </div>

        <div className="automation-preview">
          <div className="automation-section-title"><span>RULE PREVIEW</span><span className="automation-draft-tag">DRAFT</span></div>
          <div className="automation-trigger"><span className="automation-step-icon"><CalendarClock size={17} aria-hidden="true" /></span><div><small>WHEN</small><strong>{cadenceLabel} · {runTime}</strong><span>Confirm timezone in Jira · {timeZone}</span></div></div>
          <div className="automation-connector" />
          <div className="automation-trigger"><span className="automation-step-icon"><Clipboard size={17} aria-hidden="true" /></span><div><small>IF · JQL MATCHES</small><code>{jql}</code></div></div>
          <div className="automation-connector" />
          <div className="automation-trigger"><span className="automation-step-icon"><BellRing size={17} aria-hidden="true" /></span><div><small>THEN</small><strong>Notify issue assignee</strong><span>No Jira fields are changed automatically</span></div></div>
          <div className="automation-jql"><div><span>ESTIMATED MATCHES IN CURRENT VIEW</span><strong>{staleCount}</strong></div><p>Sample estimate from the records currently loaded. Jira evaluates the JQL when its scheduled rule runs.</p></div>
          <p className="automation-notice">SignalPath prepares the rule details, but does not create, schedule, or enable Jira rules. Review the recipients and conditions in Jira before turning it on.</p>
        </div>
      </div>
    </section>
  )
}
