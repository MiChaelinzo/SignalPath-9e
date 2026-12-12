'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { Activity, ArrowRight, BookOpen, Check, CircleHelp, Link2, Search, ShieldAlert, Sparkles, Target } from 'lucide-react'
import { createDemoContext } from './demo-context'
import { ContextExplorer } from './context-explorer'
import { ProjectPulse } from './project-pulse'
import { SignalConstellation } from './signal-constellation'
import { SignalDetail } from './signal-detail'
import { SignalPathSidebar } from './signalpath-sidebar'
import { formatRelativeDate, isResolvedSignal, type ForgeTeamContext, type Signal, type StatusFilter, type WorkspaceView } from './signalpath-types'
import { TeamBriefDialog } from './team-brief-dialog'
import { RelativeTime } from './relative-time'
import { getRecommendedAction, getRiskSignals, getSignalRisk, riskReasonLabels } from './risk-analysis'
import { RiskRadar } from './risk-radar'
import { ScheduledAutomation } from './scheduled-automation'
import { DeliveryInsights } from './delivery-insights'

async function fetchTeamContext(projectKey?: string) {
  const { invoke } = await import('@forge/bridge')
  const response = await invoke<ForgeTeamContext>('getTeamContext', projectKey ? { projectKey } : undefined)
  const context = response && typeof response === 'object' && 'body' in response ? response.body : response
  if (!context || !Array.isArray(context.signals) || !context.sources || (!context.projectKey && !Array.isArray(context.availableProjects))) {
    throw new Error('SignalPath could not load live context from Jira.')
  }
  return context
}

function createBrief(signals: Signal[], projectKey: string, updatedAt: string, isDemo: boolean) {
  const risks = getRiskSignals(signals)
  const highRiskCount = risks.filter((risk) => risk.level === 'High').length
  const posture = risks.length === 0
    ? 'No flagged delivery risks in the current view.'
    : highRiskCount > 0
      ? `${highRiskCount} high-priority ${highRiskCount === 1 ? 'risk needs' : 'risks need'} owner attention.`
      : `${risks.length} delivery ${risks.length === 1 ? 'signal merits' : 'signals merit'} review.`
  return [
    `SIGNALPATH ${isDemo ? 'DEMO ' : ''}EXECUTIVE BRIEF · ${projectKey}`,
    `Prepared ${new Date(updatedAt).toLocaleString()}`,
    `Evidence: ${isDemo ? 'fictional sample records' : 'live Atlassian records'} · ${signals.length} records in the current view`,
    '',
    'EXECUTIVE READOUT',
    posture,
    `${risks.length} flagged delivery ${risks.length === 1 ? 'signal' : 'signals'}; recommendations below are rule-based prompts for review, not automated Jira actions.`,
    '',
    'PRIORITIZED NEXT STEPS',
    ...(risks.length ? risks.slice(0, 5).map((risk, index) => `${index + 1}. ${risk.signal.id} — ${getRecommendedAction(risk)}\n   Evidence: ${riskReasonLabels[risk.reasons[0]]}${risk.reasons.length > 1 ? `; ${risk.reasons.slice(1).map((reason) => riskReasonLabels[reason]).join('; ')}` : ''}. ${risk.signal.title}`) : ['No risk-triggered next steps for the current view.']),
    '',
    'RECORDS IN SCOPE',
    ...signals.map((signal) => `${signal.id} — ${signal.title}\n${signal.status}${signal.priority ? ` · ${signal.priority}` : ''}${signal.dueDate ? ` · due ${signal.dueDate}` : ''} · ${signal.subtitle}${signal.labels?.length ? `\nLabels: ${signal.labels.join(', ')}` : ''}\n${signal.detail}${signal.sourceUrl ? `\n${signal.sourceUrl}` : ''}`),
    '',
    'Review recommendations with the accountable team before changing project records.',
  ].join('\n')
}

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (/Custom UI bridge|Forge apps only work/i.test(message)) {
    return 'This standalone preview is outside Jira. Open SignalPath from the Jira Apps menu or a Jira project to use your signed-in Atlassian account.'
  }
  if (/Jira project/i.test(message)) return 'Choose a Jira project in SignalPath to load live project records.'
  if (/Could not read Jira or Confluence/i.test(message)) {
    return 'Jira and Confluence data could not be read. Check that the app scopes are approved and that your account can access this project.'
  }
  return 'SignalPath could not load Atlassian data. Check your project access and try again.'
}

function isOpenWork(signal: Signal) {
  return signal.type === 'issue' && !isResolvedSignal(signal)
}

export function SignalPathWorkspace({ initialMode = 'live', demoReference }: { initialMode?: 'live' | 'demo'; demoReference?: number }) {
  const [activeView, setActiveView] = useState<WorkspaceView>('Overview')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All work')
  const [selectedId, setSelectedId] = useState('')
  const [syncMessage, setSyncMessage] = useState('')
  const [briefOpen, setBriefOpen] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [exportMessage, setExportMessage] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [pickerProjectKey, setPickerProjectKey] = useState('')
  const [isDemoMode, setIsDemoMode] = useState(initialMode === 'demo')
  const [demoContext, setDemoContext] = useState(() => createDemoContext(demoReference))
  const searchRef = useRef<HTMLInputElement>(null)
  const { data: forgeContext, error, isLoading, isValidating, mutate } = useSWR<ForgeTeamContext, Error>(
    'signalpath:live-project-context',
    initialMode === 'demo' ? null : fetchTeamContext,
    { revalidateOnReconnect: true, shouldRetryOnError: false },
  )

  const workspaceContext = isDemoMode ? demoContext : forgeContext ?? null
  const currentSignals = workspaceContext?.signals ?? []
  const isLive = Boolean(forgeContext?.projectKey) && !isDemoMode
  const isDemo = isDemoMode
  const hasContext = Boolean(workspaceContext?.projectKey)
  const projectKey = workspaceContext?.projectKey ?? undefined
  const availableProjects = !isDemoMode && forgeContext && !forgeContext.projectKey ? forgeContext.availableProjects ?? [] : []
  const connectedSourceLabels = workspaceContext
    ? Object.entries(workspaceContext.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ') || 'no readable sources'
    : ''

  const visibleSignals = useMemo(() => currentSignals.filter((signal) => {
    const haystack = `${signal.id} ${signal.title} ${signal.subtitle} ${signal.assigneeDisplayName ?? ''} ${signal.status} ${signal.priority ?? ''} ${signal.dueDate ?? ''} ${(signal.labels ?? []).join(' ')} ${signal.detail}`.toLowerCase()
    const matchesQuery = haystack.includes(query.trim().toLowerCase())
    const matchesView = activeView === 'Overview'
      || (activeView === 'Risk radar' && Boolean(getSignalRisk(signal)))
      || (activeView === 'Work items' && signal.type === 'issue')
      || (activeView === 'Documents' && signal.type === 'document')
    const matchesStatus = activeView === 'Documents' || statusFilter === 'All work'
      || (statusFilter === 'Open work' && isOpenWork(signal))
      || (statusFilter === 'Resolved' && signal.type === 'issue' && isResolvedSignal(signal))
      || (statusFilter === 'Assigned to me' && signal.type === 'issue' && Boolean(workspaceContext?.user?.accountId) && signal.assigneeAccountId === workspaceContext?.user?.accountId)
    return matchesView && matchesQuery && matchesStatus
  }), [activeView, currentSignals, query, statusFilter, workspaceContext?.user?.accountId])

  const selectedSignal = visibleSignals.find((signal) => signal.id === selectedId) ?? visibleSignals[0] ?? null
  const jiraCount = currentSignals.filter((signal) => signal.source === 'Jira').length
  const confluenceCount = currentSignals.filter((signal) => signal.source === 'Confluence').length
  const assignedCount = currentSignals.filter((signal) => signal.type === 'issue' && signal.assigneeAccountId === workspaceContext?.user?.accountId && Boolean(workspaceContext?.user?.accountId)).length
  const inProgressCount = currentSignals.filter((signal) => signal.type === 'issue' && (signal.statusCategory?.toLowerCase() === 'in progress' || /in progress/i.test(signal.status))).length
  const errorMessage = isDemo ? '' : refreshError || (error ? errorText(error) : '')

  useEffect(() => {
    if (availableProjects.length && !availableProjects.some((project) => project.key === pickerProjectKey)) {
      setPickerProjectKey(availableProjects[0].key)
    }
  }, [availableProjects, pickerProjectKey])

  useEffect(() => {
    if (initialMode !== 'demo') return
    const nextDemoContext = createDemoContext(Date.now())
    setDemoContext(nextDemoContext)
    setSelectedId(nextDemoContext.signals[0]?.id ?? '')
  }, [initialMode])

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

  const enterDemoMode = () => {
    const nextDemoContext = createDemoContext(Date.now())
    setDemoContext(nextDemoContext)
    setIsDemoMode(true)
    setActiveView('Overview')
    setStatusFilter('All work')
    setQuery('')
    setSelectedId(nextDemoContext.signals[0]?.id ?? '')
    setSyncMessage('')
    setRefreshError('')
  }

  const exitDemoMode = () => {
    setIsDemoMode(false)
    setActiveView('Overview')
    setStatusFilter('All work')
    setQuery('')
    setSelectedId('')
    setSyncMessage('')
    setRefreshError('')
  }

  const syncAtlassian = async (requestedProjectKey?: string) => {
    setRefreshError('')
    setSyncMessage(requestedProjectKey ? `Loading ${requestedProjectKey} from Atlassian…` : 'Refreshing this project from Atlassian…')
    try {
      const context = await fetchTeamContext(requestedProjectKey ?? forgeContext?.projectKey ?? undefined)
      await mutate(context, { revalidate: false })
      setIsDemoMode(false)
      setSyncMessage(context.projectKey ? `Loaded ${context.signals.length} records for ${context.projectKey} from ${Object.entries(context.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ') || 'Atlassian'}.` : 'Choose a Jira project to load its live records.')
    } catch (refreshFailure) {
      setRefreshError(errorText(refreshFailure))
      setSyncMessage(forgeContext ? 'Refresh failed. Existing project data is still available.' : '')
    }
  }

  const exportContext = () => {
    const columns = ['ID', 'Type', 'Title', 'Source', 'Status', 'Assignee or location', 'Priority', 'Due date', 'Labels', 'Details', 'Source URL', 'Updated']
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
      signal.dueDate ?? '',
      signal.labels?.join('; ') ?? '',
      signal.detail,
      signal.sourceUrl ?? '',
      signal.updatedAt ?? '',
    ])
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n')
    const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey ?? 'project'}-${isDemo ? 'demo-' : ''}context.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportMessage(`Exported ${rows.length} ${isDemo ? 'sample' : 'live'} ${rows.length === 1 ? 'record' : 'records'}.`)
  }

  const copyBrief = async () => {
    if (!workspaceContext || !projectKey) return
    try {
      await navigator.clipboard.writeText(createBrief(visibleSignals, projectKey, workspaceContext.updatedAt, isDemo))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const downloadBrief = () => {
    if (!workspaceContext || !projectKey) return
    const content = createBrief(visibleSignals, projectKey, workspaceContext.updatedAt, isDemo)
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey}-${isDemo ? 'demo-' : ''}brief.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const openBrief = () => {
    setCopyState('idle')
    setBriefOpen(true)
  }

  return (
    <main className="app-shell" id="overview">
      <SignalPathSidebar activeView={activeView} context={workspaceContext} isConnected={isLive} isDemo={isDemo} onNavigate={setActiveView} />
      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeView}</strong></div>
          <div className="top-actions">
            <div className={`sync-state ${isDemo ? 'is-demo' : isLive ? 'is-live' : error ? 'is-unavailable' : ''}`} role="status" aria-live="polite"><span />{isDemo ? 'Demo · ATLAS' : isLive ? `Live · ${projectKey}` : isLoading ? 'Connecting…' : error ? 'Open in Jira' : 'Loading…'}</div>
            {isLive && workspaceContext?.user && <div className="account-chip" title="Authenticated through your Atlassian account"><span className="account-avatar">{workspaceContext.user.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span className="account-name">{workspaceContext.user.displayName}<small>Atlassian account</small></span></div>}
            {isDemo && initialMode === 'demo' ? <a className="demo-mode-button is-active" href="/" aria-label="Open live workspace"><Sparkles size={15} aria-hidden="true" />Live workspace</a> : <button className={`demo-mode-button ${isDemo ? 'is-active' : ''}`} type="button" onClick={isDemo ? exitDemoMode : enterDemoMode} aria-pressed={isDemo}><Sparkles size={15} aria-hidden="true" />{isDemo ? 'Exit demo' : 'Explore demo'}</button>}
            <button className="icon-button" type="button" aria-label="Focus context search" title={hasContext ? 'Search (⌘K)' : 'Search becomes available after loading project records'} disabled={!hasContext} onClick={() => searchRef.current?.focus()}><Search size={17} /></button>
            <button className="help-chip" type="button" onClick={() => setSyncMessage(isDemo ? 'Demo mode uses clearly labeled sample records. Open SignalPath from the Jira Apps menu or a Jira project to see records from your Atlassian account.' : 'SignalPath uses the Atlassian session you are already signed into. Choose a project here or open SignalPath from a Jira project; search with ⌘K or Ctrl+K.')}><CircleHelp size={16} /><span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          <nav className="mobile-nav" aria-label="Workspace navigation">
            {(['Overview', 'Risk radar', 'Work items', 'Documents', 'Automations'] as WorkspaceView[]).map((view) => (
              <button key={view} type="button" className={activeView === view ? 'active' : ''} onClick={() => setActiveView(view)} aria-current={activeView === view ? 'page' : undefined}>{view}</button>
            ))}
          </nav>

          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" />{isDemo ? 'SIGNALPATH MISSION CONTROL · DEMO' : 'SIGNALPATH MISSION CONTROL · LIVE'}</div>
              <h1>{projectKey ? activeView === 'Overview' ? `${projectKey} delivery, in focus` : `${projectKey} ${activeView.toLowerCase()}` : 'Delivery intelligence, in the moment.'}</h1>
              <p className="welcome-subtitle">{isDemo ? 'Explore a fictional Jira project, from risk signal to approved next step.' : projectKey ? `A current read on ${projectKey}, grounded in the Jira issues and Confluence references your Atlassian account can access.` : 'Choose a Jira project to turn your Atlassian context into evidence-led next steps.'}</p>
            </div>
            <div className="welcome-actions">
              <button className={`secondary-button ${isDemo ? 'demo-load-live' : ''}`} type="button" onClick={() => void syncAtlassian()} disabled={isValidating}><Link2 size={16} />{isValidating ? 'Refreshing…' : isDemo ? 'Load live project' : 'Refresh data'}</button>
              <button className="primary-button" type="button" onClick={openBrief} disabled={!hasContext || visibleSignals.length === 0}><Sparkles size={16} />Create project brief<ArrowRight size={16} /></button>
            </div>
          </section>
          {syncMessage && <p className={`forge-sync-message ${errorMessage ? 'unavailable' : 'connected'}`} role="status">{syncMessage}</p>}

          {isDemo ? (
            <section className="signal-banner banner-demo" aria-label="Demo data notice">
              <div className="banner-icon"><Sparkles size={20} aria-hidden="true" /></div>
              <div className="banner-copy">
                <div className="banner-kicker">DEMO PROJECT · SAMPLE DATA</div>
                <strong>Explore the workspace without connecting Jira.</strong>
                <p>These fictional Jira issues and Confluence pages demonstrate Project Pulse, search, filters, record details, and project briefs. No live Atlassian data is shown.</p>
              </div>
              {initialMode === 'demo' ? <a className="banner-link" href="/">Open live workspace <ArrowRight size={16} /></a> : <button className="banner-link" type="button" onClick={exitDemoMode}>Exit demo <ArrowRight size={16} /></button>}
            </section>
          ) : availableProjects.length ? (
            <section className="signal-banner banner-live" aria-label="Choose a Jira project">
              <div className="banner-icon"><Check size={20} /></div>
              <div className="banner-copy">
                <div className="banner-kicker">CONNECTED TO JIRA</div>
                <strong>Choose a project to load its live workspace.</strong>
                <p>SignalPath shows the Jira issues and Confluence references your Atlassian account can access for the selected project. You can also open SignalPath directly from a project tab.</p>
                <div className="project-picker">
                  <label htmlFor="signalpath-project-picker">Jira project</label>
                  <select id="signalpath-project-picker" value={pickerProjectKey} onChange={(event) => setPickerProjectKey(event.target.value)}>
                    {availableProjects.map((project) => <option key={project.key} value={project.key}>{project.key} — {project.name}</option>)}
                  </select>
                  <button className="primary-button" type="button" disabled={!pickerProjectKey || isValidating} onClick={() => void syncAtlassian(pickerProjectKey)}>Load project<ArrowRight size={16} /></button>
                </div>
              </div>
            </section>
          ) : forgeContext?.projectKey ? (
            <section className="signal-banner banner-live" aria-label="Atlassian connection status">
              <div className="banner-icon"><Check size={20} /></div>
              <div className="banner-copy">
                <div className="banner-kicker">AUTHENTICATED ATLASSIAN CONTEXT <span>·</span> {projectKey}</div>
                <strong>{currentSignals.length} live records from {connectedSourceLabels}.</strong>
                <p>Requests use your Atlassian identity and project permissions. Last refreshed <RelativeTime value={forgeContext.updatedAt} />.</p>
              </div>
            </section>
          ) : (
            <section className={`signal-banner ${error ? 'banner-error' : ''}`} aria-label="Atlassian connection status" aria-live="polite">
              <div className="banner-icon">{error ? <CircleHelp size={20} /> : <Activity size={20} />}</div>
              <div className="banner-copy">
                <div className="banner-kicker">{error ? 'ATLASSIAN CONNECTION REQUIRED' : 'CONNECTING TO ATLASSIAN'}</div>
                <strong>{error ? 'Live project data is not connected.' : 'Loading your project workspace…'}</strong>
                <p>{error ? errorText(error) : 'SignalPath uses the account already signed into Jira to access live records.'}</p>
              </div>
              {error && <div className="banner-actions"><button className="banner-link" type="button" onClick={() => void syncAtlassian()}>Try again <ArrowRight size={16} /></button><button className="banner-link" type="button" onClick={enterDemoMode}>Explore demo <ArrowRight size={16} /></button></div>}
            </section>
          )}

          {!isDemo && forgeContext?.sourceErrors?.profile && <p className="forge-sync-message unavailable" role="status">Project records are live, but your profile name is unavailable. Approve the Jira <code>read:jira-user</code> scope to show the signed-in account.</p>}

          {workspaceContext && (
            <>
              {activeView === 'Overview' && <SignalConstellation projectKey={projectKey ?? 'PROJECT'} signals={currentSignals} isDemo={isDemo} selectedId={selectedSignal?.id} onSelect={(signal) => setSelectedId(signal.id)} />}

              {activeView === 'Automations' && <ScheduledAutomation projectKey={projectKey ?? 'PROJECT'} signals={currentSignals} isDemo={isDemo} />}

              {activeView !== 'Automations' && <section className="metrics-grid" aria-label={isDemo ? 'Sample project summary' : 'Live project summary'}>
                <article className="metric-card"><div className="metric-top"><span>Jira issues</span><Target size={17} /></div><div className="metric-value">{jiraCount}</div><div className="metric-foot">{isDemo ? 'Fictional sample issues' : 'Most recently updated · up to 50'}</div></article>
                <article className="metric-card"><div className="metric-top"><span>In progress</span><Activity size={17} /></div><div className="metric-value">{inProgressCount}</div><div className="metric-foot">{isDemo ? 'Sample Jira statuses' : 'From Jira status categories'}</div></article>
                <article className="metric-card"><div className="metric-top"><span>{isDemo ? 'Assigned to demo teammate' : 'Assigned to you'}</span><Target size={17} /></div><div className="metric-value">{assignedCount}</div><div className="metric-foot">{isDemo ? 'Matched to sample identity' : 'Matched to your Atlassian account'}</div></article>
                <button className="metric-card metric-card-action" type="button" onClick={() => setActiveView('Risk radar')} aria-label={`Review ${getRiskSignals(currentSignals).length} issues with delivery signals`}><div className="metric-top"><span>Risk signals</span><ShieldAlert size={17} /></div><div className="metric-value">{getRiskSignals(currentSignals).length}</div><div className="metric-foot">Open issues to review <ArrowRight size={13} aria-hidden="true" /></div></button>
                <article className="metric-card"><div className="metric-top"><span>Confluence pages</span><BookOpen size={17} /></div><div className="metric-value">{confluenceCount}</div><div className="metric-foot">{isDemo ? 'Fictional sample pages' : 'Project search · up to 12 pages'}</div></article>
              </section>}

              {activeView === 'Overview' && <ProjectPulse signals={currentSignals} isDemo={isDemo} onSelect={(signal) => {
                setActiveView('Overview')
                setStatusFilter('All work')
                setSelectedId(signal.id)
              }} />}

              {activeView === 'Overview' && projectKey && <DeliveryInsights signals={currentSignals} projectKey={projectKey} isDemo={isDemo} onSelect={(signal) => {
                setActiveView('Overview')
                setStatusFilter('All work')
                setSelectedId(signal.id)
              }} />}

              {activeView !== 'Automations' && <section className="workspace-grid" aria-label={isDemo ? 'Sample project records' : 'Live project records'}>
                <div className="explorer-column">
                  {activeView !== 'Documents' && activeView !== 'Risk radar' && <div className="view-toolbar">
                    <div className="view-tabs" role="group" aria-label="Filter Jira work items">
                      {(['All work', 'Open work', 'Resolved', 'Assigned to me'] as StatusFilter[]).map((filter) => <button key={filter} type="button" className={statusFilter === filter ? 'active' : ''} aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)}>{isDemo && filter === 'Assigned to me' ? 'Assigned to sample teammate' : filter}</button>)}
                    </div>
                  </div>}
                  {activeView === 'Risk radar' ? (
                    <RiskRadar signals={visibleSignals} isDemo={isDemo} selectedId={selectedSignal?.id ?? ''} onSelect={(signal) => setSelectedId(signal.id)} onExport={exportContext} />
                  ) : (
                    <ContextExplorer
                      signals={visibleSignals}
                      selectedId={selectedSignal?.id ?? ''}
                      query={query}
                      activeView={activeView}
                      searchRef={searchRef}
                      onQueryChange={setQuery}
                      onSelect={(signal) => setSelectedId(signal.id)}
                      onExport={exportContext}
                      currentAccountId={workspaceContext.user?.accountId}
                      isDemo={isDemo}
                    />
                  )}
                  {exportMessage && <p className="export-status" role="status">{exportMessage}</p>}
                  <div className="explorer-footer"><span><span className={`freshness-dot ${isDemo ? 'is-sample' : ''}`} />{isDemo ? <>Sample snapshot · <RelativeTime value={workspaceContext.updatedAt} /></> : isValidating ? 'Refreshing live data…' : <>Synced <RelativeTime value={workspaceContext.updatedAt} /></>}</span><span>{visibleSignals.length} shown</span></div>
                </div>
                <SignalDetail signal={selectedSignal} isLive={isLive} isDemo={isDemo} onActionComplete={() => { void mutate() }} />
              </section>}

              {activeView !== 'Automations' && <section className="source-summary" aria-label={isDemo ? 'Sample data source coverage' : 'Live data source status'}>
                <div className="source-summary-heading"><div><span className="eyebrow-line" /><h2>{isDemo ? 'Sample source coverage' : 'Connected Atlassian data'}</h2></div><span>{isDemo ? 'EXAMPLE DATA' : 'AS YOUR ACCOUNT'}</span></div>
                <div className="source-summary-grid">
                  <article className="coverage-item"><div className="coverage-title"><span className="source-icon jira">J</span><strong>Jira</strong><span>{workspaceContext.sources.jira ? `${jiraCount} ${isDemo ? 'sample issues' : 'issues'}` : 'Unavailable'}</span></div><div className="coverage-track"><i style={{ width: `${workspaceContext.sources.jira ? 100 : 0}%` }} /></div><p>{isDemo ? 'Fictional issue examples show how live Jira work will be organized.' : workspaceContext.sources.jira ? 'Live issues are filtered by your Jira access.' : workspaceContext.sourceErrors?.jira ?? 'Jira data is not available for this project.'}</p></article>
                  <article className="coverage-item"><div className="coverage-title"><span className="source-icon confluence">C</span><strong>Confluence</strong><span>{workspaceContext.sources.confluence ? `${confluenceCount} ${isDemo ? 'sample pages' : 'pages'}` : 'Unavailable'}</span></div><div className="coverage-track"><i style={{ width: `${workspaceContext.sources.confluence ? 100 : 0}%` }} /></div><p>{isDemo ? 'Fictional page examples demonstrate the linked-document view.' : workspaceContext.sources.confluence ? 'Live pages matching the project key, filtered by your access.' : workspaceContext.sourceErrors?.confluence ?? 'Confluence data is not available for this project.'}</p></article>
                </div>
              </section>}
            </>
          )}

          <footer className="page-footer"><span>SignalPath <span className="footer-separator">/</span> Your project, with its context</span><span>{isDemo ? 'Demo data · not connected to Jira' : isLive ? `Read-only · ${projectKey}` : 'Waiting for Jira project context'} <span className={`footer-live ${isDemo ? 'is-demo' : isLive ? '' : 'is-pending'}`} /></span></footer>
        </div>
      </section>

      <TeamBriefDialog open={briefOpen} signals={visibleSignals} projectKey={projectKey} isLive={isLive} isDemo={isDemo} copyState={copyState} onClose={() => setBriefOpen(false)} onCopy={copyBrief} onDownload={downloadBrief} />
    </main>
  )
}
