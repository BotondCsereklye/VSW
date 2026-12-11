import { expect, test } from 'vitest'
import type { ScanSummary } from '../types/scan'
import { groupScansByScoreBand, splitScansByRecency } from './ScanDashboard.logic'

const scan: ScanSummary = {
  id: 'report', target: 'example.test', normalized_target: 'example.test', target_type: 'domain',
  status: 'failed', score: null, summary: null, started_at: null, completed_at: null,
  created_at: '2026-12-08T06:00:00Z', updated_at: '2026-12-08T06:00:00Z',
}

test('keeps pending scans recent and preserves failed scans in the archive', () => {
  const pending = { ...scan, id: 'pending', status: 'pending' as const }
  const result = splitScansByRecency([scan, pending], 20, Date.parse('2026-12-09T06:00:00Z'))
  expect(result.recentScans).toEqual([pending])
  expect(result.archivedScans).toEqual([scan])
  expect(groupScansByScoreBand(result.archivedScans)).toMatchObject([{ id: 'unscored', scans: [scan] }])
})

test('falls back to the default time window and ignores future timestamps', () => {
  const now = Date.parse('2026-12-09T06:00:00Z')
  const withinDefault = { ...scan, id: 'inside', updated_at: new Date(now - 20 * 60_000).toISOString() }
  const outsideDefault = { ...scan, id: 'outside', updated_at: new Date(now - 20 * 60_000 - 1).toISOString() }
  const future = { ...scan, id: 'future', updated_at: new Date(now + 60_000).toISOString() }

  expect(splitScansByRecency([withinDefault, outsideDefault, future], Number.NaN, now)).toEqual({
    recentScans: [withinDefault],
    archivedScans: [outsideDefault, future],
  })
})
