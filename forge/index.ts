import api, { route } from '@forge/api'
import Resolver from '@forge/resolver'

type JiraIssue = {
  key: string
  fields: {
    summary: string
    status?: { name?: string }
    assignee?: { displayName?: string } | null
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

const resolver = new Resolver()

resolver.define('getTeamContext', async ({ context }) => {
  const projectKey = (context as ForgeContext).extension?.project?.key

  if (!projectKey || !/^[A-Z][A-Z0-9_]{0,9}$/.test(projectKey)) {
    throw new Error('Open SignalPath from a Jira project page to load project context.')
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
        maxResults: 20,
        fields: ['summary', 'status', 'assignee', 'updated', 'issuetype'],
      }),
    })

    if (!response.ok) throw new Error(`Jira request failed (${response.status}).`)
    const data = (await response.json()) as JiraSearchResponse

    return (data.issues ?? []).map((issue) => {
      const status = issue.fields.status?.name ?? 'Unknown status'
      const assignee = issue.fields.assignee?.displayName ?? 'Unassigned'
      const issueType = issue.fields.issuetype?.name ?? 'Issue'

      return {
        id: issue.key,
        type: 'issue' as const,
        source: 'Jira' as const,
        sourceUrl: jiraBaseUrl ? toTrustedAtlassianUrl(`/browse/${encodeURIComponent(issue.key)}`, jiraBaseUrl) : undefined,
        title: issue.fields.summary,
        subtitle: `${assignee} · ${issueType}`,
        status,
        updatedAt: issue.fields.updated,
        tone: /done|resolved|closed/i.test(status) ? 'teal' : /blocked/i.test(status) ? 'rose' : 'amber',
        detail: `${issue.key} is ${status.toLowerCase()} and assigned to ${assignee}. Last updated ${issue.fields.updated ?? 'recently'}.`,
      }
    })
  })()

  const confluencePromise = (async () => {
    const cql = `type = page AND text ~ "${projectKey}" ORDER BY lastmodified DESC`
    const response = await api.asUser().requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&limit=8&expand=space,version`,
    )

    if (!response.ok) throw new Error(`Confluence request failed (${response.status}).`)
    const data = (await response.json()) as ConfluenceSearchResponse

    return (data.results ?? []).map((page) => ({
      id: `DOC-${page.id}`,
      type: 'document' as const,
      source: 'Confluence' as const,
      sourceUrl: jiraBaseUrl && page._links?.webui ? toTrustedAtlassianUrl(page._links.webui, jiraBaseUrl) : undefined,
      title: page.title,
      subtitle: page.space?.name ?? 'Confluence page',
      updatedAt: page.version?.when,
      status: 'Reference',
      tone: 'slate',
      detail: `A Confluence page mentioning ${projectKey}${page.version?.when ? `, last updated ${page.version.when}` : ''}.`,
    }))
  })()

  const [jiraResult, confluenceResult] = await Promise.allSettled([jiraPromise, confluencePromise])
  const jiraSignals = jiraResult.status === 'fulfilled' ? jiraResult.value : []
  const confluenceSignals = confluenceResult.status === 'fulfilled' ? confluenceResult.value : []

  if (jiraResult.status === 'rejected' && confluenceResult.status === 'rejected') {
    throw new Error('Could not read Jira or Confluence. Check that the app has access to both products and the required scopes are approved.')
  }

  return {
    projectKey,
    signals: [...jiraSignals, ...confluenceSignals],
    sources: {
      jira: jiraResult.status === 'fulfilled',
      confluence: confluenceResult.status === 'fulfilled',
    },
    updatedAt: new Date().toISOString(),
  }
})

export const handler = resolver.getDefinitions()
