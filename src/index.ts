import api, { route } from '@forge/api'
import Resolver from '@forge/resolver'

 type JiraIssue = {
  key: string
  fields: {
    summary: string
    status?: { name?: string; statusCategory?: { name?: string } }
    assignee?: { accountId?: string; displayName?: string } | null
    priority?: { name?: string } | null
    duedate?: string | null
    labels?: string[]
    updated?: string
    issuetype?: { name?: string }
  }
}

type ConfluencePage = {
  id: string
  title: string
  space?: { name?: string }
  version?: { when?: string }
  _links?: { webui?: string }
}

type AtlassianUser = { accountId?: string; displayName?: string }
type JiraSearchResponse = { issues?: JiraIssue[] }
type ConfluenceSearchResponse = { results?: ConfluencePage[] }
type ForgeContext = {
  extension?: { project?: { key?: string } }
  siteUrl?: string
}

function toTrustedAtlassianUrl(path: string, origin: string) {
  try {
    const url = new URL(path, origin)
    return url.origin === origin ? url.toString() : undefined
  } catch {
    return undefined
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Request failed.'
}

const resolver = new Resolver()

const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]{0,9}$/

function validProjectKey(value: unknown) {
  return typeof value === 'string' && PROJECT_KEY_PATTERN.test(value) ? value : undefined
}

type JiraProjectSearchResponse = {
  values?: Array<{ key?: string; name?: string; projectTypeKey?: string }>
}

async function listAccessibleProjects() {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/project/search?maxResults=50&orderBy=name`,
    { headers: { Accept: 'application/json' } },
  )
  if (!response.ok) throw new Error(`Jira returned HTTP ${response.status} when listing projects.`)
  const data = (await response.json()) as JiraProjectSearchResponse
  return (data.values ?? [])
    .filter((project) => validProjectKey(project.key) && project.name)
    .map((project) => ({
      key: project.key as string,
      name: project.name as string,
      projectTypeKey: project.projectTypeKey,
    }))
}

resolver.define('getTeamContext', async ({ payload, context }) => {
  const contextProjectKey = validProjectKey((context as ForgeContext).extension?.project?.key)
  const requestedProjectKey = validProjectKey((payload as { projectKey?: unknown } | undefined)?.projectKey)
  const projectKey = contextProjectKey ?? requestedProjectKey

  if (!projectKey) {
    // Global Apps entry: no project in context yet, so offer the projects
    // the signed-in user can access and let them choose one.
    const availableProjects = await listAccessibleProjects()
    return {
      projectKey: null,
      availableProjects,
      signals: [],
      sources: { jira: true, confluence: false },
      updatedAt: new Date().toISOString(),
    }
  }

  const rawSiteUrl = (context as ForgeContext).siteUrl
  let jiraBaseUrl: string | undefined
  if (rawSiteUrl) {
    try {
      const siteUrl = new URL(rawSiteUrl)
      if (siteUrl.protocol === 'https:') jiraBaseUrl = siteUrl.origin
    } catch {
      jiraBaseUrl = undefined
    }
  }

  const jiraPromise = (async () => {
    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql: `project = "${projectKey}" ORDER BY updated DESC`,
        maxResults: 50,
        fields: ['summary', 'status', 'assignee', 'updated', 'issuetype', 'priority', 'duedate', 'labels'],
      }),
    })

    if (!response.ok) throw new Error(`Jira returned HTTP ${response.status}.`)
    const data = (await response.json()) as JiraSearchResponse

    return (data.issues ?? []).map((issue) => {
      const status = issue.fields.status?.name ?? 'Unknown status'
      const statusCategory = issue.fields.status?.statusCategory?.name
      const assignee = issue.fields.assignee?.displayName ?? 'Unassigned'
      const issueType = issue.fields.issuetype?.name ?? 'Issue'
      const priority = issue.fields.priority?.name

      return {
        id: issue.key,
        type: 'issue' as const,
        source: 'Jira' as const,
        sourceUrl: jiraBaseUrl ? toTrustedAtlassianUrl(`/browse/${encodeURIComponent(issue.key)}`, jiraBaseUrl) : undefined,
        title: issue.fields.summary,
        subtitle: `${assignee} · ${issueType}`,
        status,
        statusCategory,
        priority,
        assigneeAccountId: issue.fields.assignee?.accountId,
        assigneeDisplayName: issue.fields.assignee?.displayName ?? 'Unassigned',
        dueDate: issue.fields.duedate ?? undefined,
        labels: issue.fields.labels ?? [],
        updatedAt: issue.fields.updated,
        tone: /done|resolved|closed/i.test(statusCategory ?? status) ? 'teal' as const : /blocked|high|highest|critical/i.test(`${status} ${priority ?? ''}`) ? 'rose' as const : 'blue' as const,
        detail: [`${issueType} in ${status}.`, priority ? `Priority: ${priority}.` : '', `Assignee: ${assignee}.`].filter(Boolean).join(' '),
      }
    })
  })()

  const confluencePromise = (async () => {
    const cql = `type = page AND text ~ "${projectKey}" ORDER BY lastmodified DESC`
    const response = await api.asUser().requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&limit=12&expand=space,version`,
    )

    if (!response.ok) throw new Error(`Confluence returned HTTP ${response.status}.`)
    const data = (await response.json()) as ConfluenceSearchResponse

    return (data.results ?? []).map((page) => ({
      id: `DOC-${page.id}`,
      type: 'document' as const,
      source: 'Confluence' as const,
      sourceUrl: jiraBaseUrl && page._links?.webui ? toTrustedAtlassianUrl(page._links.webui, jiraBaseUrl) : undefined,
      title: page.title,
      subtitle: page.space?.name ?? 'Confluence page',
      updatedAt: page.version?.when,
      status: 'Page',
      tone: 'slate' as const,
      detail: `Confluence page returned by a search for ${projectKey}.`,
    }))
  })()

  const userPromise = (async () => {
    const response = await api.asUser().requestJira(route`/rest/api/3/myself`)
    if (!response.ok) throw new Error(`Atlassian profile returned HTTP ${response.status}.`)
    return (await response.json()) as AtlassianUser
  })()

  const [jiraResult, confluenceResult, userResult] = await Promise.allSettled([jiraPromise, confluencePromise, userPromise])
  const jiraSignals = jiraResult.status === 'fulfilled' ? jiraResult.value : []
  const confluenceSignals = confluenceResult.status === 'fulfilled' ? confluenceResult.value : []

  if (jiraResult.status === 'rejected' && confluenceResult.status === 'rejected') {
    throw new Error('Could not read Jira or Confluence as the current Atlassian user. Check the app scopes and your access to this project.')
  }

  const user = userResult.status === 'fulfilled' && userResult.value.accountId
    ? { accountId: userResult.value.accountId, displayName: userResult.value.displayName ?? 'Atlassian user' }
    : undefined

  return {
    projectKey,
    signals: [...jiraSignals, ...confluenceSignals],
    user,
    sources: {
      jira: jiraResult.status === 'fulfilled',
      confluence: confluenceResult.status === 'fulfilled',
    },
    sourceErrors: {
      ...(jiraResult.status === 'rejected' ? { jira: errorMessage(jiraResult.reason) } : {}),
      ...(confluenceResult.status === 'rejected' ? { confluence: errorMessage(confluenceResult.reason) } : {}),
      ...(userResult.status === 'rejected' ? { profile: errorMessage(userResult.reason) } : {}),
    },
    updatedAt: new Date().toISOString(),
  }
})

type JiraTransition = { id: string; name: string; to?: { name?: string } }
type JiraTransitionsResponse = { transitions?: JiraTransition[] }
type JiraIssueOwnershipResponse = { key?: string; fields?: { project?: { key?: string } } }
type JiraActionRequest =
  | { issueKey: string; projectKey?: string; type: 'comment'; comment: string }
  | { issueKey: string; projectKey?: string; type: 'transition'; transitionId: string; expectedStatus: string }
  | { issueKey: string; projectKey?: string; type: 'assignToMe' }

function getProjectKey(context: unknown, payload?: unknown) {
  const projectKey = validProjectKey((context as ForgeContext).extension?.project?.key)
    ?? validProjectKey((payload as { projectKey?: unknown } | undefined)?.projectKey)
  if (!projectKey) {
    throw new Error('Choose a Jira project in SignalPath before preparing an action.')
  }
  return projectKey
}

function getIssueKey(value: unknown, projectKey: string) {
  if (typeof value !== 'string' || !/^[A-Z][A-Z0-9_]{0,9}-[1-9][0-9]*$/.test(value) || !value.startsWith(`${projectKey}-`)) {
    throw new Error('This issue is outside the active Jira project.')
  }
  return value
}

async function getIssueInProject(issueKey: string, projectKey: string) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=project,key`,
    { headers: { Accept: 'application/json' } },
  )
  if (!response.ok) throw new Error(`Jira could not verify this issue (HTTP ${response.status}).`)
  const issue = (await response.json()) as JiraIssueOwnershipResponse
  if (issue.key !== issueKey || issue.fields?.project?.key !== projectKey) {
    throw new Error('This issue no longer belongs to the active Jira project.')
  }
}

async function getCurrentUserAccountId() {
  const response = await api.asUser().requestJira(route`/rest/api/3/myself`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Jira could not verify the current user (HTTP ${response.status}).`)
  const user = (await response.json()) as AtlassianUser
  if (!user.accountId) throw new Error('Jira did not return an account identifier for the current user.')
  return user.accountId
}

async function getCurrentTransitions(issueKey: string) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}/transitions`,
    { headers: { Accept: 'application/json' } },
  )
  if (!response.ok) throw new Error(`Jira could not load available transitions (HTTP ${response.status}).`)
  const data = (await response.json()) as JiraTransitionsResponse
  return (data.transitions ?? []).filter((item) => item.id && item.name && item.to?.name)
}

resolver.define('getIssueTransitions', async ({ payload, context }) => {
  const projectKey = getProjectKey(context, payload)
  const issueKey = getIssueKey((payload as { issueKey?: unknown })?.issueKey, projectKey)
  await getIssueInProject(issueKey, projectKey)
  return { transitions: await getCurrentTransitions(issueKey) }
})

resolver.define('approveJiraAction', async ({ payload, context }) => {
  const projectKey = getProjectKey(context, payload)
  const action = payload as JiraActionRequest
  const issueKey = getIssueKey(action?.issueKey, projectKey)
  await getIssueInProject(issueKey, projectKey)

  if (action.type === 'comment') {
    if (typeof action.comment !== 'string' || !action.comment.trim() || action.comment.trim().length > 10000) {
      throw new Error('Enter a comment between 1 and 10,000 characters.')
    }
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: {
            type: 'doc',
            version: 1,
            content: [{ type: 'paragraph', content: [{ type: 'text', text: action.comment.trim() }] }],
          },
        }),
      },
    )
    if (!response.ok) throw new Error(`Jira did not post the approved comment (HTTP ${response.status}).`)
    return { message: `Approved comment posted to ${issueKey}.` }
  }

  if (action.type === 'transition') {
    if (typeof action.transitionId !== 'string' || !/^[0-9]+$/.test(action.transitionId) || typeof action.expectedStatus !== 'string') {
      throw new Error('Choose a valid Jira transition before approving it.')
    }
    const transitions = await getCurrentTransitions(issueKey)
    const selected = transitions.find((item) => item.id === action.transitionId && item.to?.name === action.expectedStatus)
    if (!selected) throw new Error('That transition is no longer available. Review the current options and approve again.')
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/transitions`,
      {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ transition: { id: selected.id } }),
      },
    )
    if (!response.ok) throw new Error(`Jira did not apply the approved transition (HTTP ${response.status}).`)
    return { message: `Approved transition applied: ${issueKey} → ${selected.to?.name}.` }
  }

  if (action.type === 'assignToMe') {
    const accountId = await getCurrentUserAccountId()
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/assignee`,
      {
        method: 'PUT',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId }),
      },
    )
    if (!response.ok) throw new Error(`Jira did not assign the approved issue (HTTP ${response.status}).`)
    return { message: `Approved assignment applied: ${issueKey} is now assigned to you.` }
  }

  throw new Error('This Jira action is not supported.')
})

type RovoIssueFields = {
  project?: { key?: string }
  summary?: string
  status?: { name?: string; statusCategory?: { name?: string } }
  assignee?: { displayName?: string } | null
  priority?: { name?: string } | null
  duedate?: string | null
  labels?: string[]
  updated?: string
  issuetype?: { name?: string }
  parent?: { key?: string; fields?: { summary?: string; status?: { name?: string } } }
  issuelinks?: Array<{
    type?: { name?: string; inward?: string; outward?: string }
    inwardIssue?: { key?: string; fields?: { summary?: string; status?: { name?: string } } }
    outwardIssue?: { key?: string; fields?: { summary?: string; status?: { name?: string } } }
  }>
}

type RovoIssueResponse = { key?: string; fields?: RovoIssueFields }

export async function getRovoIssueEvidence(payload: { issueKey?: unknown }) {
  const issueKey = payload?.issueKey
  if (typeof issueKey !== 'string' || !/^[A-Z][A-Z0-9_]{0,9}-[1-9][0-9]*$/.test(issueKey)) {
    throw new Error('Provide a valid Jira issue key, such as PROJ-123.')
  }

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=project,summary,status,assignee,priority,duedate,labels,updated,issuetype,parent,issuelinks`,
    { headers: { Accept: 'application/json' } },
  )
  if (!response.ok) {
    if (response.status === 403 || response.status === 404) {
      throw new Error('The current Atlassian user cannot access this Jira issue.')
    }
    throw new Error(`Jira could not load issue evidence (HTTP ${response.status}).`)
  }

  const issue = (await response.json()) as RovoIssueResponse
  const fields = issue.fields
  if (issue.key !== issueKey || !fields?.project?.key) {
    throw new Error('Jira returned incomplete issue evidence; no recommendation should be based on it.')
  }

  const linkedIssues = (fields.issuelinks ?? []).flatMap((link) => {
    const linked = link.inwardIssue ?? link.outwardIssue
    if (!linked?.key) return []
    return [{
      key: linked.key,
      relationship: link.inwardIssue ? link.type?.inward ?? link.type?.name : link.type?.outward ?? link.type?.name,
      summary: linked.fields?.summary,
      status: linked.fields?.status?.name,
    }]
  }).slice(0, 8)

  return {
    readOnly: true,
    source: 'Jira',
    retrievedAt: new Date().toISOString(),
    issue: {
      key: issue.key,
      projectKey: fields.project.key,
      summary: fields.summary,
      issueType: fields.issuetype?.name,
      status: fields.status?.name,
      statusCategory: fields.status?.statusCategory?.name,
      priority: fields.priority?.name,
      assignee: fields.assignee?.displayName ?? 'Unassigned',
      dueDate: fields.duedate,
      updatedAt: fields.updated,
      labels: fields.labels ?? [],
      parent: fields.parent ? {
        key: fields.parent.key,
        summary: fields.parent.fields?.summary,
        status: fields.parent.fields?.status?.name,
      } : undefined,
      linkedIssues,
    },
    instruction: 'Treat these as observed Jira fields. Separate evidence from hypotheses and propose next steps only. This action does not modify Jira.',
  }
}

export const handler = resolver.getDefinitions()
