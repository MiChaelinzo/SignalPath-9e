'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { Activity, ArrowRight, BookOpen, Check, CircleHelp, FileText, Link2, Search, Sparkles, Target } from 'lucide-react'
import { ContextExplorer } from './context-explorer'
import { ProjectPulse } from './project-pulse'
import { SignalDetail } from './signal-detail'
import { SignalPathSidebar } from './signalpath-sidebar'
import { formatRelativeDate, isResolvedSignal, type ForgeTeamContext, type Signal, type StatusFilter, type WorkspaceView } from './signalpath-types'
import { TeamBriefDialog } from './team-brief-dialog'

async function fetchTeamContext() {
  const { invoke } = await import('@forge/bridge')
  const response = await invoke<ForgeTeamContext>('getTeamContext')
  const context = response && typeof response === 'object' && 'body' in response ? response.body : response
  if (!context?.projectKey || !Array.isArray(context.signals) || !context.sources) {
    throw new Error('SignalPath needs to be opened from a Jira project page to read live context.')
  }
  return context
}

function createBrief(signals: Signal[], projectKey: string, updatedAt: string) {
  return [
    `SignalPath project brief · ${projectKey}`,
    `Retrieved ${new Date(updatedAt).toLocaleString()}`,
    `Live Atlassian records: ${signals.length}`,
    '',
    ...signals.map((signal) => `${signal.id} — ${signal.title}\n${signal.status} · ${signal.subtitle}\n${signal.detail}${signal.sourceUrl ? `\n${signal.sourceUrl}` : ''}`),
  ].join('\n')
}

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (/Custom UI bridge|Forge apps only work/i.test(message)) {
    return 'This standalone preview is outside Jira. Open SignalPath from a Jira project to use your signed-in Atlassian account.'
  }
  if (/Jira project page/i.test(message)) return 'Open SignalPath from a Jira project page to load live project records.'
  if (/Could not read Jira or Confluence/i.test(message)) {
    return 'Jira and Confluence data could not be read. Check that the app scopes are approved and that your account can access this project.'
  }
  return 'SignalPath could not load Atlassian data. Check your project access and try again.'
}

function isOpenWork(signal: Signal) {
  return signal.type === 'issue' && !isResolvedSignal(signal)
}

export function SignalPathWorkspace() {
  const [activeView, setActiveView] = useState<WorkspaceView>('Overview')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All work')
  const [selectedId, setSelectedId] = useState('')
  const [syncMessage, setSyncMessage] = useState('')
  const [briefOpen, setBriefOpen] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [exportMessage, setExportMessage] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const { data: forgeContext, error, isLoading, isValidating, mutate } = useSWR<ForgeTeamContext, Error>(
    'signalpath:live-project-context',
    fetchTeamContext,
    { revalidateOnReconnect: true, shouldRetryOnError: false },
  )

  const currentSignals = forgeContext?.signals ?? []
  const isLive = Boolean(forgeContext)
  const projectKey = forgeContext?.projectKey
  const connectedSourceLabels = forgeContext
    ? Object.entries(forgeContext.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ') || 'no readable sources'
    : ''

  const visibleSignals = useMemo(() => currentSignals.filter((signal) => {
    const haystack = `${signal.id} ${signal.title} ${signal.subtitle} ${signal.status} ${signal.priority ?? ''} ${signal.detail}`.toLowerCase()
    const matchesQuery = haystack.includes(query.trim().toLowerCase())
    const matchesView = activeView === 'Overview'
      || (activeView === 'Work items' && signal.type === 'issue')
      || (activeView === 'Documents' && signal.type === 'document')
    const matchesStatus = activeView === 'Documents' || statusFilter === 'All work'
      || (statusFilter === 'Open work' && isOpenWork(signal))
      || (statusFilter === 'Resolved' && signal.type === 'issue' && isResolvedSignal(signal))
      || (statusFilter === 'Assigned to me' && signal.type === 'issue' && Boolean(forgeContext?.user?.accountId) && signal.assigneeAccountId === forgeContext?.user?.accountId)
    return matchesView && matchesQuery && matchesStatus
  }), [activeView, currentSignals, forgeContext?.user?.accountId, query, statusFilter])

  const selectedSignal = visibleSignals.find((signal) => signal.id === selectedId) ?? visibleSignals[0] ?? null
  const jiraCount = currentSignals.filter((signal) => signal.source === 'Jira').length
  const confluenceCount = currentSignals.filter((signal) => signal.source === 'Confluence').length
  const assignedCount = currentSignals.filter((signal) => signal.type === 'issue' && signal.assigneeAccountId === forgeContext?.user?.accountId && Boolean(forgeContext?.user?.accountId)).length
  const inProgressCount = currentSignals.filter((signal) => signal.type === 'issue' && (signal.statusCategory?.toLowerCase() === 'in progress' || /in progress/i.test(signal.status))).length
  const errorMessage = refreshError || (error ? errorText(error) : '')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape') {
        setBriefOpen(false)
        setQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (selectedSignal && selectedSignal.id !== selectedId) setSelectedId(selectedSignal.id)
  }, [selectedId, selectedSignal])

  const syncAtlassian = async () => {
    setRefreshError('')
    setSyncMessage('Refreshing this project from Atlassian…')
    try {
      const context = await fetchTeamContext()
      await mutate(context, { revalidate: false })
      setSyncMessage(`Refreshed ${context.signals.length} records from ${Object.entries(context.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ') || 'Atlassian'}.`)
    } catch (refreshFailure) {
      setRefreshError(errorText(refreshFailure))
      setSyncMessage(forgeContext ? 'Refresh failed. Existing project data is still available.' : '')
    }
  }

  const exportContext = () => {
    const columns = ['ID', 'Type', 'Title', 'Source', 'Status', 'Assignee or location', 'Priority', 'Details', 'Source URL', 'Updated']
    const escapeCsv = (value: string) => {
      const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
      return `"${safeValue.replaceAll('"', '""')}"`
    }
    const rows = visibleSignals.map((signal) => [
      signal.id,
      signal.type,
      signal.title,
      signal.source,
      signal.status,
      signal.subtitle,
      signal.priority ?? '',
      signal.detail,
      signal.sourceUrl ?? '',
      signal.updatedAt ?? '',
    ])
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n')
    const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey ?? 'project'}-context.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportMessage(`Exported ${rows.length} live ${rows.length === 1 ? 'record' : 'records'}.`)
  }

  const copyBrief = async () => {
    if (!forgeContext || !projectKey) return
    try {
      await navigator.clipboard.writeText(createBrief(visibleSignals, projectKey, forgeContext.updatedAt))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const downloadBrief = () => {
    if (!forgeContext || !projectKey) return
    const content = createBrief(visibleSignals, projectKey, forgeContext.updatedAt)
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey}-brief.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const openBrief = () => {
    setCopyState('idle')
    setBriefOpen(true)
  }

  return (
    <main className="app-shell" id="overview">
      <SignalPathSidebar activeView={activeView} context={forgeContext ?? null} isConnected={isLive} onNavigate={setActiveView} />
      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeView}</strong></div>
          <div className="top-actions">
            <div className={`sync-state ${isLive ? 'is-live' : error ? 'is-unavailable' : ''}`} role="status" aria-live="polite"><span />{isLive ? `Live · ${projectKey}` : isLoading ? 'Connecting…' : error ? 'Open in Jira' : 'Loading…'}</div>
            {forgeContext?.user && <div className="account-chip" title="Authenticated through your Atlassian account"><span className="account-avatar">{forgeContext.user.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span className="account-name">{forgeContext.user.displayName}<small>Atlassian account</small></span></div>}
            <button className="icon-button" type="button" aria-label="Focus context search" title={isLive ? 'Search (⌘K)' : 'Search becomes available after loading Jira records'} disabled={!isLive} onClick={() => searchRef.current?.focus()}><Search size={17} /></button>
            <button className="help-chip" type="button" onClick={() => setSyncMessage('SignalPath uses the Atlassian session you are already signed into. Open this page from a Jira project; search with ⌘K or Ctrl+K.')}><CircleHelp size={16} /><span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          <nav className="mobile-nav" aria-label="Workspace navigation">
            {(['Overview', 'Work items', 'Documents'] as WorkspaceView[]).map((view) => (
              <button key={view} type="button" className={activeView === view ? 'active' : ''} onClick={() => setActiveView(view)} aria-current={activeView === view ? 'page' : undefined}>{view}</button>
            ))}
          </nav>

          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> LIVE PROJECT WORKSPACE</div>
              <h1>{projectKey ? `${projectKey} project workspace` : 'Project context, in one place.'}</h1>
              <p className="welcome-subtitle">{projectKey ? `Your Atlassian identity, Jira work, and Confluence references for ${projectKey}.` : 'Open SignalPath from a Jira project to load records with your Atlassian account.'}</p>
            </div>
            <div className="welcome-actions">
              <button className="secondary-button" type="button" onClick={syncAtlassian} disabled={isValidating}><Link2 size={16} />{isValidating ? 'Refreshing…' : 'Refresh data'}</button>
              <button className="primary-button" type="button" onClick={openBrief} disabled={!isLive || visibleSignals.length === 0}><Sparkles size={16} />Create project brief<ArrowRight size={16} /></button>
            </div>
          </section>
          {syncMessage && <p className={`forge-sync-message ${errorMessage ? 'unavailable' : 'connected'}`} role="status">{syncMessage}</p>}

          {forgeContext ? (
            <section className="signal-banner banner-live" aria-label="Atlassian connection status">
              <div className="banner-icon"><Check size={20} /></div>
              <div className="banner-copy">
                <div className="banner-kicker">AUTHENTICATED ATLASSIAN CONTEXT <span>·</span> {projectKey}</div>
                <strong>{currentSignals.length} live records from {connectedSourceLabels}.</strong>
                <p>Requests use your Atlassian identity and project permissions. Last refreshed {formatRelativeDate(forgeContext.updatedAt)}.</p>
              </div>
            </section>
          ) : (
            <section className={`signal-banner ${error ? 'banner-error' : ''}`} aria-label="Atlassian connection status" aria-live="polite">
              <div className="banner-icon">{error ? <CircleHelp size={20} /> : <Activity size={20} />}</div>
              <div className="banner-copy">
                <div className="banner-kicker">{error ? 'ATLASSIAN CONNECTION REQUIRED' : 'CONNECTING TO ATLASSIAN'}</div>
                <strong>{error ? 'No sample records are shown.' : 'Loading your project workspace…'}</strong>
                <p>{error ? errorText(error) : 'SignalPath uses the account already signed into Jira. Open this page from a Jira project to access live records.'}</p>
              </div>
              {error && <button className="banner-link" type="button" onClick={syncAtlassian}>Try again <ArrowRight size={16} /></button>}
            </section>
          )}

          {forgeContext?.sourceErrors?.profile && <p className="forge-sync-message unavailable" role="status">Project records are live, but your profile name is unavailable. Approve the Jira <code>read:jira-user</code> scope to show the signed-in account.</p>}

          {forgeContext && (
            <>
              <section className="metrics-grid" aria-label="Live project summary">
                <article className="metric-card"><div className="metric-top"><span>Jira issues</span><Target size={17} /></div><div className="metric-value">{jiraCount}</div><div className="metric-foot">Most recently updated · up to 50</div></article>
                <article className="metric-card"><div className="metric-top"><span>In progress</span><Activity size={17} /></div><div className="metric-value">{inProgressCount}</div><div className="metric-foot">From Jira status categories</div></article>
                <article className="metric-card"><div className="metric-top"><span>Assigned to you</span><Target size={17} /></div><div className="metric-value">{assignedCount}</div><div className="metric-foot">Matched to your Atlassian account</div></article>
                <article className="metric-card"><div className="metric-top"><span>Confluence pages</span><BookOpen size={17} /></div><div className="metric-value">{confluenceCount}</div><div className="metric-foot">Project search · up to 12 pages</div></article>
              </section>

              {activeView === 'Overview' && <ProjectPulse signals={currentSignals} onSelect={(signal) => {
                setActiveView('Overview')
                setStatusFilter('All work')
                setSelectedId(signal.id)
              }} />}

              <section className="workspace-grid" aria-label="Live project records">
                <div className="explorer-column">
                  {activeView !== 'Documents' && <div className="view-toolbar">
                    <div className="view-tabs" role="group" aria-label="Filter Jira work items">
                      {(['All work', 'Open work', 'Resolved', 'Assigned to me'] as StatusFilter[]).map((filter) => <button key={filter} type="button" className={statusFilter === filter ? 'active' : ''} aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)}>{filter}</button>)}
                    </div>
                  </div>}
                  <ContextExplorer
                    signals={visibleSignals}
                    selectedId={selectedSignal?.id ?? ''}
                    query={query}
                    activeView={activeView}
                    searchRef={searchRef}
                    onQueryChange={setQuery}
                    onSelect={(signal) => setSelectedId(signal.id)}
                    onExport={exportContext}
                    currentAccountId={forgeContext.user?.accountId}
                  />
                  {exportMessage && <p className="export-status" role="status">{exportMessage}</p>}
                  <div className="explorer-footer"><span><span className="freshness-dot" />{isValidating ? 'Refreshing live data…' : `Synced ${formatRelativeDate(forgeContext.updatedAt)}`}</span><span>{visibleSignals.length} shown</span></div>
                </div>
                <SignalDetail signal={selectedSignal} isLive={isLive} />
              </section>

              <section className="source-summary" aria-label="Live data source status">
                <div className="source-summary-heading"><div><span className="eyebrow-line" /><h2>Connected Atlassian data</h2></div><span>AS YOUR ACCOUNT</span></div>
                <div className="source-summary-grid">
                  <article className="coverage-item"><div className="coverage-title"><span className="source-icon jira">J</span><strong>Jira</strong><span>{forgeContext.sources.jira ? `${jiraCount} issues` : 'Unavailable'}</span></div><div className="coverage-track"><i style={{ width: `${forgeContext.sources.jira ? 100 : 0}%` }} /></div><p>{forgeContext.sources.jira ? 'Live issues are filtered by your Jira access.' : forgeContext.sourceErrors?.jira ?? 'Jira data is not available for this project.'}</p></article>
                  <article className="coverage-item"><div className="coverage-title"><span className="source-icon confluence">C</span><strong>Confluence</strong><span>{forgeContext.sources.confluence ? `${confluenceCount} pages` : 'Unavailable'}</span></div><div className="coverage-track"><i style={{ width: `${forgeContext.sources.confluence ? 100 : 0}%` }} /></div><p>{forgeContext.sources.confluence ? 'Live pages matching the project key, filtered by your access.' : forgeContext.sourceErrors?.confluence ?? 'Confluence data is not available for this project.'}</p></article>
                </div>
              </section>
            </>
          )}

          <footer className="page-footer"><span>SignalPath <span className="footer-separator">/</span> Your project, with its context</span><span>{isLive ? `Read-only · ${projectKey}` : 'Waiting for Jira project context'} <span className={`footer-live ${isLive ? '' : 'is-pending'}`} /></span></footer>
        </div>
      </section>

      <TeamBriefDialog open={briefOpen} signals={visibleSignals} projectKey={projectKey} isLive={isLive} copyState={copyState} onClose={() => setBriefOpen(false)} onCopy={copyBrief} onDownload={downloadBrief} />
    </main>
  )
}
