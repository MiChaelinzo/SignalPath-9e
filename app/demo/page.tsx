import type { Metadata } from 'next'
import { SignalPathWorkspace } from '@/components/signalpath-workspace'

export const metadata: Metadata = {
  title: 'SignalPath Demo — Sample Project Workspace',
  description: 'Explore SignalPath risk signals, evidence-led triage, Jira work items, Confluence references, and explicitly approved actions with fictional sample data.',
}

export default function DemoPage() {
  return <SignalPathWorkspace initialMode="demo" demoReference={Date.now()} />
}
