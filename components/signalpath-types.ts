export type SignalType = 'issue' | 'document'
export type SignalSource = 'Jira' | 'Confluence'

export type Signal = {
  id: string
  type: SignalType
  source: SignalSource
  sourceUrl?: string
  title: string
  subtitle: string
  status: string
  statusCategory?: string
  priority?: string
  assigneeAccountId?: string
  assigneeDisplayName?: string
  dueDate?: string
  labels?: string[]
  tone: 'teal' | 'amber' | 'rose' | 'blue' | 'slate'
  detail: string
  updatedAt?: string
}

export type JiraProjectOption = {
  key: string
  name: string
  projectTypeKey?: string
}

export type ForgeTeamContext = {
  projectKey: string | null
  availableProjects?: JiraProjectOption[]
  signals: Signal[]
  user?: { accountId: string; displayName: string }
  sources: { jira: boolean; confluence: boolean }
  sourceErrors?: { jira?: string; confluence?: string; profile?: string }
  updatedAt: string
}

export type WorkspaceView = 'Overview' | 'Risk radar' | 'Work items' | 'Documents' | 'Automations'

export type StatusFilter = 'All work' | 'Open work' | 'Resolved' | 'Assigned to me'

export const navigationItems: { label: WorkspaceView; description: string }[] = [
  { label: 'Overview', description: 'Live project context' },
  { label: 'Risk radar', description: 'Delivery risks and next actions' },
  { label: 'Work items', description: 'Jira issues' },
  { label: 'Documents', description: 'Confluence pages' },
  { label: 'Automations', description: 'Scheduled Jira follow-up' },
]

export function getSignalSource(signal: Signal): SignalSource {
  return signal.source
}

export function isResolvedSignal(signal: Signal) {
  return signal.statusCategory?.toLowerCase() === 'done' || /done|closed|resolved|complete/i.test(signal.status)
}

export function formatRelativeDate(value?: string) {
  if (!value) return 'Date unavailable'
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return 'Date unavailable'

  const seconds = Math.round((timestamp - Date.now()) / 1000)
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ]
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit)
  }
  return formatter.format(seconds, 'second')
}

export function initialsForName(name?: string) {
  if (!name) return 'A'
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'
}
