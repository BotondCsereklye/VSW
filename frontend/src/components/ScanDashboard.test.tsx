import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import type { ScanSummary } from '../types/scan'
import { groupScansByScoreBand, splitScansByRecency } from './ScanDashboard.logic'
import { ScanDashboard } from './ScanDashboard'

function scan(overrides: Partial<ScanSummary>): ScanSummary {
  return {
    id: 'scan-default',
    target: 'example.com',
    normalized_target: 'example.com',
    target_type: 'domain',
    status: 'completed',
    score: 82,
    summary: 'Mostly secure',
    started_at: null,
    completed_at: '2026-05-28T08:30:00Z',
    created_at: '2026-05-28T08:00:00Z',
    updated_at: '2026-05-28T08:30:00Z',
    ...overrides,
  }
}

test('ScanDashboard makes the full scan card clickable to open a report', async () => {
  const user = userEvent.setup()
  const onSelectScan = vi.fn()

  render(
    <ScanDashboard
      scans={[
        scan({
          id: 'scan-1',
          target: 'example.com',
          created_at: '2026-05-28T07:30:00Z',
        }),
      ]}
      selectedScanId={null}
      recentMinutes={20}
      onRecentMinutesChange={vi.fn()}
      onSelectScan={onSelectScan}
    />,
  )

  expect(screen.getByRole('heading', { name: /example.com/i, level: 4 })).toBeInTheDocument()
  expect(screen.getByText(/mostly secure/i)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: /open report for example.com/i }))

  expect(onSelectScan).toHaveBeenCalledWith('scan-1')
})


test('ScanDashboard renders an empty state when no scans exist', () => {
  render(
    <ScanDashboard
      scans={[]}
      selectedScanId={null}
      recentMinutes={20}
      onRecentMinutesChange={vi.fn()}
      onSelectScan={vi.fn()}
    />,
  )

  expect(screen.getByText(/no scans yet/i)).toBeInTheDocument()
})


test('groupScansByScoreBand groups scans into score classes and keeps pending scans visible', () => {
  const groups = groupScansByScoreBand([
    scan({ id: 'pending', status: 'running', score: null }),
    scan({ id: 'good', score: 76 }),
    scan({ id: 'watch', score: 50 }),
    scan({ id: 'weak', score: 25 }),
    scan({ id: 'critical', score: 0 }),
  ])

  expect(groups.map((group) => group.label)).toEqual(['Pending', '75+', '50+', '25+', '0+'])
  expect(groups.map((group) => group.scans[0].id)).toEqual([
    'pending',
    'good',
    'watch',
    'weak',
    'critical',
  ])
})

test('splitScansByRecency keeps fresh scans out of score categories until the timeout passes', () => {
  const now = Date.parse('2026-05-28T08:30:00Z')
  const { recentScans, archivedScans } = splitScansByRecency(
    [
      scan({ id: 'fresh', created_at: '2026-05-28T08:20:00Z', score: 91 }),
      scan({
        id: 'old',
        created_at: '2026-05-28T07:50:00Z',
        started_at: '2026-05-28T07:50:00Z',
        completed_at: '2026-05-28T07:55:00Z',
        updated_at: '2026-05-28T07:55:00Z',
        score: 91,
      }),
    ],
    20,
    now,
  )

  expect(recentScans.map((item) => item.id)).toEqual(['fresh'])
  expect(archivedScans.map((item) => item.id)).toEqual(['old'])
})

test('splitScansByRecency uses the persisted scan timestamp after a browser restart', () => {
  const now = Date.parse('2026-05-28T08:30:00Z')
  const { recentScans, archivedScans } = splitScansByRecency(
    [
      scan({
        id: 'fresh-five',
        completed_at: '2026-05-28T08:26:00Z',
        updated_at: '2026-05-28T08:26:00Z',
      }),
      scan({
        id: 'older-than-five',
        completed_at: '2026-05-28T08:24:00Z',
        updated_at: '2026-05-28T08:24:00Z',
      }),
    ],
    5,
    now,
  )

  expect(recentScans.map((item) => item.id)).toEqual(['fresh-five'])
  expect(archivedScans.map((item) => item.id)).toEqual(['older-than-five'])
})

test('splitScansByRecency includes the exact cutoff and archives invalid timestamps', () => {
  const now = Date.parse('2026-05-28T08:30:00Z')
  const { recentScans, archivedScans } = splitScansByRecency(
    [
      scan({
        id: 'at-cutoff',
        created_at: '2026-05-28T08:00:00Z',
        completed_at: null,
        updated_at: null,
      }),
      scan({
        id: 'invalid-time',
        created_at: 'not-a-timestamp',
        completed_at: null,
        updated_at: null,
      }),
    ],
    30,
    now,
  )

  expect(recentScans.map((item) => item.id)).toEqual(['at-cutoff'])
  expect(archivedScans.map((item) => item.id)).toEqual(['invalid-time'])
})


test('ScanDashboard renders score classification sections as collapsed groups', async () => {
  const user = userEvent.setup()
  render(
    <ScanDashboard
      scans={[
        scan({ id: 'scan-good', target: 'good.example', score: 92 }),
        scan({ id: 'scan-watch', target: 'watch.example', score: 63 }),
        scan({ id: 'scan-critical', target: 'critical.example', score: 12 }),
        scan({ id: 'scan-pending', target: 'pending.example', status: 'pending', score: null }),
      ].map((item) => ({ ...item, created_at: '2026-05-28T07:30:00Z' }))}
      selectedScanId="scan-critical"
      recentMinutes={20}
      onRecentMinutesChange={vi.fn()}
      onSelectScan={vi.fn()}
    />,
  )

  expect(screen.getByRole('heading', { name: /recent scan inbox/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /open report for pending.example/i })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '75+' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '50+' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '0+' })).toBeInTheDocument()

  const criticalGroup = screen
    .getByRole('heading', { name: '0+' })
    .closest('.scan-dashboard__group')
  expect(criticalGroup).not.toHaveAttribute('open')

  await user.click(screen.getByText('0+'))

  expect(criticalGroup).toHaveAttribute('open')
  expect(screen.getByRole('button', { name: /open report for critical.example/i })).toHaveClass(
    'scan-row--active',
  )
})
