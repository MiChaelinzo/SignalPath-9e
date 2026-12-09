import { isResolvedSignal, type Signal } from './signalpath-types'

export type RiskReason = 'blocked' | 'overdue' | 'dueSoon' | 'highPriority' | 'unassigned' | 'stale'
export type RiskLevel = 'High' | 'Elevated' | 'Watch'

export type SignalRisk = {
  signal: Signal
  score: number
  level: RiskLevel
  reasons: RiskReason[]
  daysSinceUpdate: number | null
}

const DAY_MS = 86_400_000

function priorityScore(priority?: string) {
  const value = priority?.toLowerCase() ?? ''
  if (/highest|critical|blocker/.test(value)) return 34
  if (/high/.test(value)) return 28
  if (/medium/.test(value)) return 10
  return 0
}

function dueDateDistance(dueDate: string | undefined, now: number) {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null
  const dueAt = Date.parse(`${dueDate}T00:00:00Z`)
  if (!Number.isFinite(dueAt)) return null
  const today = Date.parse(new Date(now).toISOString().slice(0, 10) + 'T00:00:00Z')
  return Math.floor((dueAt - today) / DAY_MS)
}

export function getSignalRisk(signal: Signal, now = Date.now()): SignalRisk | null {
  if (signal.type !== 'issue' || isResolvedSignal(signal)) return null

  const reasons: RiskReason[] = []
  const status = `${signal.status} ${signal.statusCategory ?? ''}`.toLowerCase()
  const updatedAt = Date.parse(signal.updatedAt ?? '')
  const daysSinceUpdate = Number.isFinite(updatedAt) ? Math.max(0, Math.floor((now - updatedAt) / DAY_MS)) : null
  const dueInDays = dueDateDistance(signal.dueDate, now)
  const unassigned = signal.assigneeDisplayName
    ? /unassigned/i.test(signal.assigneeDisplayName)
    : /unassigned/i.test(signal.subtitle)

  if (/block|imped/.test(status)) reasons.push('blocked')
  if (dueInDays !== null && dueInDays < 0) reasons.push('overdue')
  else if (dueInDays !== null && dueInDays <= 3) reasons.push('dueSoon')
  if (priorityScore(signal.priority) >= 22) reasons.push('highPriority')
  if (unassigned) reasons.push('unassigned')
  if (daysSinceUpdate !== null && daysSinceUpdate >= 7) reasons.push('stale')
  if (!reasons.length) return null

  const score = Math.min(100,
    (reasons.includes('blocked') ? 55 : 0)
    + (reasons.includes('overdue') ? 34 : 0)
    + (reasons.includes('dueSoon') ? 18 : 0)
    + priorityScore(signal.priority)
    + (reasons.includes('unassigned') ? 18 : 0)
    + (daysSinceUpdate !== null && daysSinceUpdate >= 7 ? Math.min(20, 8 + Math.floor(daysSinceUpdate / 7) * 3) : 0),
  )
  const level: RiskLevel = score >= 55 ? 'High' : score >= 28 ? 'Elevated' : 'Watch'

  return { signal, score, level, reasons, daysSinceUpdate }
}

export function getRiskSignals(signals: Signal[], now = Date.now()) {
  return signals
    .map((signal) => getSignalRisk(signal, now))
    .filter((risk): risk is SignalRisk => Boolean(risk))
    .sort((a, b) => b.score - a.score || (b.daysSinceUpdate ?? 0) - (a.daysSinceUpdate ?? 0))
}

export function getRecommendedAction(risk: SignalRisk) {
  if (risk.reasons.includes('blocked')) return 'Confirm the blocker owner and agree the next unblock step.'
  if (risk.reasons.includes('overdue')) return 'Reconfirm the delivery date and publish a recovery plan.'
  if (risk.reasons.includes('unassigned')) return 'Assign a directly responsible owner before the next review.'
  if (risk.reasons.includes('dueSoon')) return 'Check the remaining work and confirm the near-term milestone.'
  if (risk.reasons.includes('stale')) return 'Request a status update and surface any decision needed.'
  if (risk.reasons.includes('highPriority')) return 'Review scope and confirm the next milestone with the team.'
  return 'Review this signal with the project owner.'
}

export const riskReasonLabels: Record<RiskReason, string> = {
  blocked: 'Blocked',
  overdue: 'Overdue',
  dueSoon: 'Due soon',
  highPriority: 'High priority',
  unassigned: 'No owner',
  stale: 'No recent update',
}
