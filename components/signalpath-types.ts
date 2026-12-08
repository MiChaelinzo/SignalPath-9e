export type SignalType = 'decision' | 'issue' | 'release' | 'person' | 'document'
export type SignalSource = 'Jira' | 'Confluence'

export type Signal = {
  id: string
  type: SignalType
  source?: SignalSource
  sourceUrl?: string
  title: string
  subtitle: string
  status: string
  tone: 'teal' | 'amber' | 'rose' | 'blue' | 'slate'
  detail: string
  updatedAt?: string
}

export type ForgeTeamContext = {
  projectKey: string
  signals: Signal[]
  sources: { jira: boolean; confluence: boolean }
  updatedAt: string
}

export type WorkspaceView = 'Overview' | 'Work items' | 'Decisions' | 'Documents'

export const demoSignals: Signal[] = [
  {
    id: 'DEC-42',
    type: 'decision',
    source: 'Confluence',
    title: 'Keep v2 API backwards compatible',
    subtitle: 'Platform RFC · 2 days ago',
    status: 'Decision',
    tone: 'teal',
    detail: 'The platform group agreed that v2 endpoints remain backwards compatible through the Q1 migration window. Any breaking change requires a migration guide and a 14-day notice.',
  },
  {
    id: 'PLAT-842',
    type: 'issue',
    source: 'Jira',
    title: 'Add compatibility layer to gateway',
    subtitle: 'Maya Chen · In progress',
    status: 'In progress',
    tone: 'amber',
    detail: 'This sample work item is linked to the compatibility decision. Sync from a Jira project page to load real issue details and a direct Jira link.',
  },
  {
    id: 'REL-28',
    type: 'release',
    source: 'Jira',
    title: 'Gateway v2.8.0 deployment',
    subtitle: 'Release pipeline · Today, 16:30',
    status: 'Blocked',
    tone: 'rose',
    detail: 'This illustrative release signal is waiting on the compatibility-layer work item. Live Jira project data replaces this example after a successful sync.',
  },
  {
    id: 'MAYA',
    type: 'person',
    title: 'Maya Chen',
    subtitle: 'Platform · 3 linked work items',
    status: 'Owner',
    tone: 'blue',
    detail: 'This example owner is associated with the compatibility layer and migration guide. People are not queried from Jira in this preview.',
  },
  {
    id: 'DOC-108',
    type: 'document',
    source: 'Confluence',
    title: 'Migration guide notice period',
    subtitle: 'Platform · Updated yesterday',
    status: 'Reference',
    tone: 'slate',
    detail: 'This sample Confluence reference describes a 14-day notice period for consumer teams before a breaking API change.',
  },
]

export const navigationItems: { label: WorkspaceView; description: string }[] = [
  { label: 'Overview', description: 'All project context' },
  { label: 'Work items', description: 'Issues and releases' },
  { label: 'Decisions', description: 'Agreements and choices' },
  { label: 'Documents', description: 'Confluence references' },
]

export function getSignalSource(signal: Signal): SignalSource | undefined {
  if (signal.source) return signal.source
  if (signal.type === 'issue' || signal.type === 'release') return 'Jira'
  if (signal.type === 'decision' || signal.type === 'document') return 'Confluence'
  return undefined
}
