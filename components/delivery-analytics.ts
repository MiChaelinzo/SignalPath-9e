import { getRecommendedAction, getRiskSignals, riskReasonLabels, type SignalRisk } from './risk-analysis'
import { isResolvedSignal, type Signal } from './signalpath-types'

const DAY_MS = 86_400_000

export type HealthFactor = {
  key: 'blocked' | 'overdue' | 'unassigned' | 'stale' | 'flow'
  label: string
  count: number
  deduction: number
  detail: string
}

export type DeliveryHealth = {
  score: number | null
  grade: string
  openCount: number
  factors: HealthFactor[]
  summary: string
}

export type MovementBucket = {
  key: 'today' | 'week' | 'stale'
  label: string
  signals: Signal[]
}

export type OwnerWorkload = {
  name: string
  open: number
  highAttention: number
  blocked: number
  overdue: number
  isUnassigned: boolean
  share: number
}

export type FocusAction = {
  risk: SignalRisk
  action: string
  reason: string
}

function openIssues(signals: Signal[]) {
  return signals.filter((signal) => signal.type === 'issue' && !isResolvedSignal(signal))
}

function isUnassigned(signal: Signal) {
  return signal.assigneeDisplayName
    ? /unassigned/i.test(signal.assigneeDisplayName)
    : /unassigned/i.test(signal.subtitle)
}

function ownerName(signal: Signal) {
  if (isUnassigned(signal)) return 'Unassigned'
  return signal.assigneeDisplayName?.trim() || signal.subtitle.trim() || 'Unassigned'
}

function updatedAt(signal: Signal) {
  const value = Date.parse(signal.updatedAt ?? '')
  return Number.isFinite(value) ? value : null
}

function shareDeduction(count: number, total: number, maxDeduction: number) {
  if (!total || !count) return 0
  return Math.round((count / total) * maxDeduction)
}

/**
 * Transparent, rule-based health score from the records currently loaded.
 * It describes the visible snapshot only — it is not a forecast.
 * Deductions are proportional to the share of open issues affected,
 * capped per factor so the breakdown always adds up.
 */
export function getDeliveryHealth(signals: Signal[], now = Date.now()): DeliveryHealth {
  const open = openIssues(signals)
  const risks = getRiskSignals(signals, now)
  const countReason = (reason: string) => risks.filter((risk) => risk.reasons.includes(reason as never)).length
  const blocked = countReason('blocked')
  const overdue = countReason('overdue')
  const unassigned = open.filter(isUnassigned).length
  const stale = open.filter((signal) => {
    const updated = updatedAt(signal)
    return updated !== null && now - updated >= 14 * DAY_MS
  }).length
  const inProgress = open.filter((signal) => signal.statusCategory?.toLowerCase() === 'in progress' || /in progress|in review/i.test(signal.status)).length
  // Flow: healthy when some open work is actively moving, poor when nothing is.
  const flowDeduction = open.length === 0 ? 0 : inProgress === 0 ? 10 : inProgress / open.length < 0.15 ? 5 : 0

  const factors: HealthFactor[] = [
    { key: 'blocked', label: 'Blocked work', count: blocked, deduction: shareDeduction(blocked, open.length, 30), detail: blocked ? `${blocked} of ${open.length} open issues are blocked` : 'No blocked open issues' },
    { key: 'overdue', label: 'Overdue work', count: overdue, deduction: shareDeduction(overdue, open.length, 25), detail: overdue ? `${overdue} of ${open.length} open issues are past their due date` : 'No overdue open issues' },
    { key: 'unassigned', label: 'Missing owners', count: unassigned, deduction: shareDeduction(unassigned, open.length, 15), detail: unassigned ? `${unassigned} of ${open.length} open issues have no owner` : 'Every open issue has an owner' },
    { key: 'stale', label: 'Stale work (14d+)', count: stale, deduction: shareDeduction(stale, open.length, 15), detail: stale ? `${stale} of ${open.length} open issues have not moved in 14+ days` : 'No open issue is stale for 14+ days' },
    { key: 'flow', label: 'Flow', count: inProgress, deduction: flowDeduction, detail: open.length === 0 ? 'No open issues in this snapshot' : inProgress === 0 ? 'No open work is in progress' : `${inProgress} of ${open.length} open issues are in progress` },
  ]

  if (open.length === 0) {
    return { score: null, grade: 'No open work', openCount: 0, factors, summary: 'No open issues in the current snapshot, so there is nothing to score.' }
  }

  const score = Math.max(0, 100 - factors.reduce((sum, factor) => sum + factor.deduction, 0))
  const grade = score >= 85 ? 'Healthy' : score >= 70 ? 'Steady' : score >= 50 ? 'At risk' : 'Needs attention'
  const worst = [...factors].sort((a, b) => b.deduction - a.deduction)[0]
  const summary = worst.deduction > 0
    ? `Biggest drag: ${worst.label.toLowerCase()} (−${worst.deduction}). Score covers the ${open.length} open issues currently loaded.`
    : `No health deductions in this snapshot of ${open.length} open issues.`

  return { score, grade, openCount: open.length, factors, summary }
}

export function getMovementDigest(signals: Signal[], now = Date.now()): MovementBucket[] {
  const withDates = signals
    .map((signal) => ({ signal, updated: updatedAt(signal) }))
    .filter((entry): entry is { signal: Signal; updated: number } => entry.updated !== null)
    .sort((a, b) => b.updated - a.updated)

  return [
    { key: 'today', label: 'Changed in the last 24 hours', signals: withDates.filter((e) => now - e.updated < DAY_MS).map((e) => e.signal) },
    { key: 'week', label: 'Changed 1–7 days ago', signals: withDates.filter((e) => now - e.updated >= DAY_MS && now - e.updated < 7 * DAY_MS).map((e) => e.signal) },
    { key: 'stale', label: 'Quiet for 14+ days', signals: withDates.filter((e) => e.signal.type === 'issue' && !isResolvedSignal(e.signal) && now - e.updated >= 14 * DAY_MS).sort((a, b) => a.updated - b.updated).map((e) => e.signal) },
  ]
}

export function getOwnerWorkload(signals: Signal[], now = Date.now()): OwnerWorkload[] {
  const open = openIssues(signals)
  const risks = new Map(getRiskSignals(signals, now).map((risk) => [risk.signal.id, risk]))
  const byOwner = new Map<string, OwnerWorkload>()

  for (const signal of open) {
    const name = ownerName(signal)
    const entry = byOwner.get(name) ?? { name, open: 0, highAttention: 0, blocked: 0, overdue: 0, isUnassigned: name === 'Unassigned', share: 0 }
    entry.open += 1
    const risk = risks.get(signal.id)
    if (risk?.level === 'High') entry.highAttention += 1
    if (risk?.reasons.includes('blocked')) entry.blocked += 1
    if (risk?.reasons.includes('overdue')) entry.overdue += 1
    byOwner.set(name, entry)
  }

  const owners = [...byOwner.values()]
  const maxOpen = Math.max(1, ...owners.map((owner) => owner.open))
  for (const owner of owners) owner.share = owner.open / maxOpen
  return owners.sort((a, b) => Number(b.isUnassigned) - Number(a.isUnassigned) || b.highAttention - a.highAttention || b.open - a.open || a.name.localeCompare(b.name))
}

export function getFocusActions(signals: Signal[], now = Date.now(), limit = 3): FocusAction[] {
  return getRiskSignals(signals, now).slice(0, limit).map((risk) => ({
    risk,
    action: getRecommendedAction(risk),
    reason: risk.reasons.map((reason) => riskReasonLabels[reason]).join(' · '),
  }))
}

export function createStandupBrief(signals: Signal[], projectKey: string, isDemo: boolean, now = Date.now()): string {
  const health = getDeliveryHealth(signals, now)
  const movement = getMovementDigest(signals, now)
  const owners = getOwnerWorkload(signals, now)
  const focus = getFocusActions(signals, now)
  const date = new Date(now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const line = (signal: Signal) => `- **${signal.id}** ${signal.title} (${signal.status}${signal.dueDate ? `, due ${signal.dueDate}` : ''})`
  const bucket = (key: MovementBucket['key']) => movement.find((entry) => entry.key === key)?.signals ?? []
  const changed = [...bucket('today'), ...bucket('week')]
  const stale = bucket('stale')
  const needsHelp = owners.filter((owner) => owner.isUnassigned || owner.highAttention > 0 || owner.blocked > 0)

  return [
    `# ${projectKey} standup brief — ${date}`,
    isDemo ? '_Demo data: fictional sample records, not connected to Jira._' : '_From live SignalPath records. Rule-based snapshot, not a forecast._',
    '',
    `## Delivery health: ${health.score === null ? health.grade : `${health.score}/100 · ${health.grade}`}`,
    health.summary,
    ...health.factors.filter((factor) => factor.deduction > 0).map((factor) => `- ${factor.label}: −${factor.deduction} (${factor.detail})`),
    '',
    '## Top 3 today',
    ...(focus.length ? focus.map((item, index) => `${index + 1}. **${item.risk.signal.id}** ${item.risk.signal.title}\n   - ${item.action}\n   - Why: ${item.reason}`) : ['- Nothing flagged. Pick the highest-priority open issue and move it.']),
    '',
    `## Changed in the last 7 days (${changed.length})`,
    ...(changed.length ? [...changed.slice(0, 6).map(line), ...(changed.length > 6 ? [`- …and ${changed.length - 6} more`] : [])] : ['- No records changed in the last 7 days.']),
    '',
    `## Quiet for 14+ days (${stale.length})`,
    ...(stale.length ? [...stale.slice(0, 6).map(line), ...(stale.length > 6 ? [`- …and ${stale.length - 6} more`] : [])] : ['- Nothing has gone quiet.']),
    '',
    '## Owners who may need help',
    ...(needsHelp.length
      ? needsHelp.map((owner) => `- **${owner.name}**: ${owner.open} open${owner.highAttention ? `, ${owner.highAttention} high-attention` : ''}${owner.blocked ? `, ${owner.blocked} blocked` : ''}${owner.overdue ? `, ${owner.overdue} overdue` : ''}`)
      : ['- Workload looks balanced in this snapshot.']),
    '',
    '_Generated by SignalPath. Review before changing Jira — nothing here changes records automatically._',
  ].join('\n')
}
