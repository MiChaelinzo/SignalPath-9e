import type { Metadata } from 'next'
import { SignalPathWorkspace } from '@/components/signalpath-workspace'

export const metadata: Metadata = {
  title: 'SignalPath Demo — Sample Project Workspace',
  description: 'Explore Project Pulse, Jira work items, Confluence references, and project briefs using clearly labeled fictional sample data.',
}

export default function DemoPage() {
  return <SignalPathWorkspace initialMode="demo" />
}
