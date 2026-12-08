'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowRight, BookOpen, Check, CircleHelp, FileText, Link2, Search, Sparkles, Target } from 'lucide-react'
import { ContextExplorer } from './context-explorer'
import { SignalDetail } from './signal-detail'
import { SignalPathSidebar } from './signalpath-sidebar'
import { demoSignals, getSignalSource, type ForgeTeamContext, type Signal, type WorkspaceView } from './signalpath-types'
import { TeamBriefDialog } from './team-brief-dialog'

type StatusFilter = 'All signals' | 'Needs attention' | 'Completed'

function matchesView(signal: Signal, view: WorkspaceView) {
  if (view === 'Overview') return true
  if (view === 'Work items') return signal.type === 'issue' || signal.type === 'release'
  if (view === 'Decisions') return signal.type === 'decision'
  return signal.type === 'document'
}

function createBrief(signals: Signal[], isLive: boolean, projectKey?: string) {
  const lines = [
    `SignalPath project brief${projectKey ? ` · ${projectKey}` : ''}`,
    `Source: ${isLive ? 'Live Atlassian context' : 'Illustrative sample context'}`,
    `Signals included: ${signals.length}`,
    '',
    ...signals.map((signal) => `${signal.id} — ${signal.title}\n${signal.status} · ${getSignalSource(signal) ?? 'Team'}\n${signal.detail}`),
  ]
  return lines.join('\n')
}

export function SignalPathWorkspace() {
  const [activeView, setActiveView] = useState<WorkspaceView>('Overview')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All signals')
  const [selectedId, setSelectedId] = useState('PLAT-842')
  const [forgeContext, setForgeContext] = useState<ForgeTeamContext | null>(null)
  const [forgeStatus, setForgeStatus] = useState<'demo' | 'syncing' | 'connected' | 'unavailable'>('demo')
  const [syncMessage, setSyncMessage] = useState('')
  const [briefOpen, setBriefOpen] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [exportMessage, setExportMessage] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  const currentSignals = forgeContext?.signals ?? demoSignals
  const isLive = forgeStatus === 'connected' && forgeContext !== null
  const visibleSignals = useMemo(() => currentSignals.filter((signal) => {
    const haystack = `${signal.id} ${signal.title} ${signal.subtitle} ${signal.status} ${signal.detail}`.toLowerCase()
    const matchesQuery = haystack.includes(query.trim().toLowerCase())
    const matchesStatus = statusFilter === 'All signals'
      || (statusFilter === 'Needs attention' && /blocked|risk|progress|open|todo|doing/i.test(signal.status))
      || (statusFilter === 'Completed' && /done|closed|resolved|complete/i.test(signal.status))
    return matchesView(signal, activeView) && matchesQuery && matchesStatus
  }), [activeView, currentSignals, query, statusFilter])

  const selectedSignal = visibleSignals.find((signal) => signal.id === selectedId) ?? visibleSignals[0] ?? null
  const jiraCount = currentSignals.filter((signal) => getSignalSource(signal) === 'Jira').length
  const confluenceCount = currentSignals.filter((signal) => getSignalSource(signal) === 'Confluence').length
  const attentionCount = currentSignals.filter((signal) => /blocked|risk|progress|open|todo|doing/i.test(signal.status)).length
  const projectKey = forgeContext?.projectKey
  const connectedSourceLabels = forgeContext
    ? Object.entries(forgeContext.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ') || 'no available sources'
    : ''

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
    if (selectedSignal) setSelectedId(selectedSignal.id)
  }, [selectedSignal])

  const syncAtlassian = async () => {
    setForgeStatus('syncing')
    setSyncMessage('Reading project context from Atlassian…')
    try {
      const { invoke } = await import('@forge/bridge')
      const response = await invoke<ForgeTeamContext>('getTeamContext')
      const context = 'body' in response ? response.body : response
      if (!context?.projectKey || !Array.isArray(context.signals) || !context.sources) throw new Error('Forge returned an invalid context response.')
      setForgeContext(context)
      setForgeStatus('connected')
      setSelectedId(context.signals[0]?.id ?? '')
      const connectedSources = Object.entries(context.sources).filter(([, connected]) => connected).map(([source]) => source === 'jira' ? 'Jira' : 'Confluence').join(' + ')
      setSyncMessage(`${context.signals.length} signals loaded from ${connectedSources || 'Atlassian'}.`)
    } catch {
      setForgeStatus('unavailable')
      setSyncMessage('Sync needs a Jira project page and approved Forge product access. The sample view remains available.')
    }
  }

  const exportContext = () => {
    const columns = ['ID', 'Type', 'Title', 'Source', 'Status', 'Owner or location', 'Details', 'Source URL', 'Updated']
    const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`
    const rows = visibleSignals.map((signal) => [
      signal.id,
      signal.type,
      signal.title,
      getSignalSource(signal) ?? 'Team',
      signal.status,
      signal.subtitle,
      signal.detail,
      signal.sourceUrl ?? '',
      signal.updatedAt ?? '',
    ])
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n')
    const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey ?? 'sample'}-context.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportMessage(`Exported ${rows.length} ${rows.length === 1 ? 'signal' : 'signals'}.`)
  }

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(createBrief(visibleSignals, isLive, projectKey))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const downloadBrief = () => {
    const content = createBrief(visibleSignals, isLive, projectKey)
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `signalpath-${projectKey ?? 'sample'}-brief.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const openBrief = () => {
    setCopyState('idle')
    setBriefOpen(true)
  }

  return (
    <main className="app-shell" id="overview">
      <SignalPathSidebar activeView={activeView} context={forgeContext} isConnected={isLive} onNavigate={setActiveView} />
      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeView}</strong></div>
          <div className="top-actions">
            <div className={`sync-state ${isLive ? 'is-live' : forgeStatus === 'unavailable' ? 'is-unavailable' : ''}`} role="status"><span />{isLive ? `Connected · ${projectKey}` : forgeStatus === 'syncing' ? 'Syncing…' : forgeStatus === 'unavailable' ? 'Open in Jira to sync' : 'Sample context'}</div>
            <button className="icon-button" type="button" aria-label="Focus context search" title="Search (⌘K)" onClick={() => searchRef.current?.focus()}><Search size={17} /></button>
            <button className="help-chip" type="button" onClick={() => setSyncMessage('Tip: press ⌘K or Ctrl+K to search all currently loaded context.')}><CircleHelp size={16} /><span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          <nav className="mobile-nav" aria-label="Workspace navigation">
            {(['Overview', 'Work items', 'Decisions', 'Documents'] as WorkspaceView[]).map((view) => (
              <button key={view} type="button" className={activeView === view ? 'active' : ''} onClick={() => setActiveView(view)} aria-current={activeView === view ? 'page' : undefined}>{view}</button>
            ))}
          </nav>

          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> PROJECT INTELLIGENCE</div>
              <h1>{projectKey ? `${projectKey} in context` : 'See the work behind the work.'}</h1>
              <p className="welcome-subtitle">{projectKey ? `A live view of project signals from ${connectedSourceLabels}.` : 'Bring issues, decisions, and source material into one useful view.'}</p>
            </div>
            <div className="welcome-actions">
              <button className="secondary-button" type="button" onClick={syncAtlassian} disabled={forgeStatus === 'syncing'}><Link2 size={16} />{forgeStatus === 'syncing' ? 'Syncing…' : 'Sync Atlassian'}</button>
              <button className="primary-button" type="button" onClick={openBrief}><Sparkles size={16} />Create team brief<ArrowRight size={16} /></button>
            </div>
          </section>
          {syncMessage && <p className={`forge-sync-message ${forgeStatus}`} role="status">{syncMessage}</p>}

          <section className={`signal-banner ${isLive ? 'banner-live' : ''}`} aria-label="Workspace data status">
            <div className="banner-icon">{isLive ? <Check size={20} /> : <Activity size={20} />}</div>
            <div className="banner-copy">
              <div className="banner-kicker">{isLive ? 'LIVE PROJECT CONTEXT' : 'PREVIEW DATA'} <span>·</span> {isLive ? projectKey : 'SAMPLE'}</div>
              <strong>{isLive ? `${currentSignals.length} signals across ${connectedSourceLabels}.` : 'A clearer view of decisions, issues, and delivery.'}</strong>
              <p>{isLive ? 'Select a signal to review its details or open the original Atlassian record.' : 'Sample content is illustrative. Sync from a Jira project page for live records and source links.'}</p>
            </div>
            {!isLive && <button className="banner-link" type="button" onClick={syncAtlassian}>Connect project context <ArrowRight size={16} /></button>}
          </section>

          <section className="metrics-grid" aria-label="Project context summary">
            <article className="metric-card"><div className="metric-top"><span>Loaded signals</span><Activity size={17} /></div><div className="metric-value">{currentSignals.length}</div><div className="metric-foot">{isLive ? `Project ${projectKey}` : 'Illustrative preview items'}</div></article>
            <article className="metric-card"><div className="metric-top"><span>Jira records</span><Target size={17} /></div><div className="metric-value">{jiraCount}</div><div className="metric-foot">Issues and release signals</div></article>
            <article className="metric-card"><div className="metric-top"><span>Confluence records</span><FileText size={17} /></div><div className="metric-value">{confluenceCount}</div><div className="metric-foot">Decisions and references</div></article>
            <article className="metric-card"><div className="metric-top"><span>Needs attention</span><BookOpen size={17} /></div><div className="metric-value">{attentionCount}</div><div className="metric-foot">Based on current item status</div></article>
          </section>

          <section className="workspace-grid" aria-label="Project context workspace">
            <div className="explorer-column">
              <div className="view-toolbar">
                <div className="view-tabs" role="group" aria-label="Filter context by status">
                  {(['All signals', 'Needs attention', 'Completed'] as StatusFilter[]).map((filter) => <button key={filter} type="button" className={statusFilter === filter ? 'active' : ''} aria-pressed={statusFilter === filter} onClick={() => setStatusFilter(filter)}>{filter}</button>)}
                </div>
              </div>
              <ContextExplorer
                signals={visibleSignals}
                selectedId={selectedSignal?.id ?? ''}
                query={query}
                activeView={activeView}
                searchRef={searchRef}
                onQueryChange={setQuery}
                onSelect={(signal) => setSelectedId(signal.id)}
                onExport={exportContext}
              />
              {exportMessage && <p className="export-status" role="status">{exportMessage}</p>}
              <div className="explorer-footer"><span><span className={`freshness-dot ${isLive ? '' : 'is-sample'}`} />{isLive ? `Updated ${new Date(forgeContext.updatedAt).toLocaleString()}` : 'Sample content · not connected to a live Jira project'}</span><span>{visibleSignals.length} shown</span></div>
            </div>
            <SignalDetail signal={selectedSignal} isLive={isLive} />
          </section>

          <section className="source-summary" aria-label="Data source coverage">
            <div className="source-summary-heading"><div><span className="eyebrow-line" /><h2>Coverage at a glance</h2></div><span>{isLive ? 'LIVE SOURCES' : 'SAMPLE SOURCES'}</span></div>
            <div className="source-summary-grid">
              <article className="coverage-item"><div className="coverage-title"><span className="source-icon jira">J</span><strong>Jira</strong><span>{jiraCount} records</span></div><div className="coverage-track"><i style={{ width: `${currentSignals.length ? Math.round((jiraCount / currentSignals.length) * 100) : 0}%` }} /></div><p>{isLive ? forgeContext?.sources.jira ? 'Project issues are available.' : 'Jira did not return accessible project records.' : 'Sync in Jira to replace these illustrative items.'}</p></article>
              <article className="coverage-item"><div className="coverage-title"><span className="source-icon confluence">C</span><strong>Confluence</strong><span>{confluenceCount} records</span></div><div className="coverage-track"><i style={{ width: `${currentSignals.length ? Math.round((confluenceCount / currentSignals.length) * 100) : 0}%` }} /></div><p>{isLive ? forgeContext?.sources.confluence ? 'Matching project pages are available.' : 'Confluence access is not available.' : 'Sample references are labeled and have no live links.'}</p></article>
            </div>
          </section>

          <footer className="page-footer"><span>SignalPath <span className="footer-separator">/</span> Context that moves work forward</span><span>{isLive ? `Read-only context for ${projectKey}` : 'Illustrative data · no changes are written to Jira'} <span className={`footer-live ${isLive ? '' : 'is-sample'}`} /></span></footer>
        </div>
      </section>

      <TeamBriefDialog open={briefOpen} signals={visibleSignals} projectKey={projectKey} isLive={isLive} copyState={copyState} onClose={() => setBriefOpen(false)} onCopy={copyBrief} onDownload={downloadBrief} />
    </main>
  )
}
