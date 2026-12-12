const { test } = require('node:test')
const assert = require('node:assert/strict')
const { getDeliveryHealth, getMovementDigest, getOwnerWorkload, getFocusActions, createStandupBrief } = require('../.test-build/delivery-analytics.js')

const NOW = Date.parse('2026-12-12T12:00:00Z')
const daysAgo = (d) => new Date(NOW - d * 86400000).toISOString()
const issue = (overrides) => ({
  id: 'X-1', type: 'issue', source: 'Jira', title: 'Issue', subtitle: 'Ada',
  status: 'In Progress', statusCategory: 'In Progress', priority: 'Medium',
  assigneeDisplayName: 'Ada', tone: 'teal', detail: '', updatedAt: daysAgo(0.2), ...overrides,
})

test('healthy project scores high with zero deductions', () => {
  const health = getDeliveryHealth([issue({}), issue({ id: 'X-2' })], NOW)
  assert.equal(health.score, 100)
  assert.equal(health.grade, 'Healthy')
  assert.ok(health.factors.every((f) => f.deduction === 0))
})

test('blocked, overdue, unassigned, stale work deducts transparently', () => {
  const signals = [
    issue({ id: 'X-1', status: 'Blocked', dueDate: '2026-12-01', assigneeDisplayName: 'Unassigned', subtitle: 'Unassigned', updatedAt: daysAgo(20) }),
    issue({ id: 'X-2', status: 'To Do', statusCategory: 'To Do' }),
  ]
  const health = getDeliveryHealth(signals, NOW)
  const total = health.factors.reduce((sum, f) => sum + f.deduction, 0)
  assert.equal(health.score, 100 - total)
  assert.ok(health.score < 70)
  assert.equal(health.factors.find((f) => f.key === 'blocked').count, 1)
})

test('no open work returns null score', () => {
  const health = getDeliveryHealth([issue({ status: 'Done', statusCategory: 'Done' })], NOW)
  assert.equal(health.score, null)
})

test('movement digest buckets by age', () => {
  const signals = [issue({ id: 'A', updatedAt: daysAgo(0.5) }), issue({ id: 'B', updatedAt: daysAgo(3) }), issue({ id: 'C', updatedAt: daysAgo(20) })]
  const [today, week, stale] = getMovementDigest(signals, NOW)
  assert.deepEqual(today.signals.map((s) => s.id), ['A'])
  assert.deepEqual(week.signals.map((s) => s.id), ['B'])
  assert.deepEqual(stale.signals.map((s) => s.id), ['C'])
  // Buckets are disjoint, so the week label must not claim to include today.
  assert.equal(week.label, 'Changed 1–7 days ago')
})

test('workload surfaces unassigned first', () => {
  const signals = [
    issue({ id: 'A' }), issue({ id: 'B' }),
    issue({ id: 'C', assigneeDisplayName: 'Unassigned', subtitle: 'Unassigned' }),
  ]
  const owners = getOwnerWorkload(signals, NOW)
  assert.equal(owners[0].name, 'Unassigned')
  assert.equal(owners.find((o) => o.name === 'Ada').open, 2)
})

test('focus actions rank blocked work first with reasons', () => {
  const signals = [issue({ id: 'A', priority: 'High' }), issue({ id: 'B', status: 'Blocked', priority: 'High' })]
  const focus = getFocusActions(signals, NOW)
  assert.equal(focus[0].risk.signal.id, 'B')
  assert.match(focus[0].reason, /Blocked/)
})

test('standup brief is markdown with health, focus and demo label', () => {
  const brief = createStandupBrief([issue({ status: 'Blocked' })], 'ATLAS', true, NOW)
  assert.match(brief, /# ATLAS standup brief/)
  assert.match(brief, /Delivery health:/)
  assert.match(brief, /Top 3 today/)
  assert.match(brief, /Demo data/)
})

test('standup brief notes when changed list is truncated', () => {
  const signals = Array.from({ length: 8 }, (_, i) => issue({ id: `X-${i + 1}`, updatedAt: daysAgo(0.1 * (i + 1)) }))
  const brief = createStandupBrief(signals, 'HPMT', false, NOW)
  assert.match(brief, /Changed in the last 7 days \(8\)/)
  assert.match(brief, /…and 2 more/)
})
