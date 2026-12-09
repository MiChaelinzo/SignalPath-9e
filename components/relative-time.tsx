'use client'

import { useEffect, useState } from 'react'
import { formatRelativeDate } from './signalpath-types'

function stableDateLabel(value?: string) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date)
}

export function RelativeTime({ value }: { value?: string }) {
  const [label, setLabel] = useState(() => stableDateLabel(value))

  useEffect(() => {
    setLabel(formatRelativeDate(value))
  }, [value])

  return <time dateTime={value}>{label}</time>
}
