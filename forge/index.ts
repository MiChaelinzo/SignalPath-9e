import api, { route } from '@forge/api'
import Resolver from '@forge/resolver'

 type JiraIssue = {
  key: string
  fields: {
    summary: string
    status?: { name?: string; statusCategory?: { name?: string } }
    assignee?: { accountId?: string; displayName?: string } | null
    priority?: { name?: string } | null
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

resolver.define('getTeamContext', async ({ context }) => {
  const projectKey = (context as ForgeContext).extension?.project?.key

  if (!projectKey || !/^[A-Z][A-Z0-9_]{0,9}$/.test(projectKey)) {
    throw new Error('Open SignalPath from a Jira project page to load live project context.')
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
        fields: ['summary', 'status', 'assignee', 'updated', 'issuetype', 'priority'],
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

export const handler = resolver.getDefinitions()
