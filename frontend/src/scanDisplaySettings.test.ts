import { describe, expect, test, vi } from 'vitest'

import {
  getRecentScanMinutes,
  loadRecentScanSeenAt,
  normalizeRecentScanMinutes,
  saveRecentScanSeenAt,
  setRecentScanMinutes,
} from './scanDisplaySettings'

describe('scan display settings', () => {
  test('clamps recent scan duration to the supported 1 to 30 minute range', () => {
    expect(normalizeRecentScanMinutes(1)).toBe(1)
    expect(normalizeRecentScanMinutes(5)).toBe(5)
    expect(normalizeRecentScanMinutes(20)).toBe(20)
    expect(normalizeRecentScanMinutes(90)).toBe(30)
    expect(normalizeRecentScanMinutes(Number.NaN)).toBe(20)
  })

  test('persists the selected recent scan duration across a browser restart', () => {
    setRecentScanMinutes(5)

    expect(getRecentScanMinutes()).toBe(5)
  })

  test('persists local seen timestamps for recent scans', () => {
    saveRecentScanSeenAt({ fresh: 1_780_000_000_000, invalid: Number.NaN })

    expect(loadRecentScanSeenAt()).toEqual({ fresh: 1_780_000_000_000 })
  })
})

test('falls back to in-memory settings when browser storage throws', () => {
  const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  try {
    expect(getRecentScanMinutes()).toBe(20)
    expect(setRecentScanMinutes(5)).toBe(5)
    expect(loadRecentScanSeenAt()).toEqual({})
    expect(() => saveRecentScanSeenAt({ report: 42 })).not.toThrow()
  } finally {
    storage.mockRestore()
  }
})

test('ignores arrays and non-positive recency timestamps from older storage', () => {
  const key = 'vswRecentScanSeenAt'
  const original = window.localStorage.getItem(key)
  try {
    window.localStorage.setItem(key, '[1780000000000]')
    expect(loadRecentScanSeenAt()).toEqual({})
    window.localStorage.setItem(key, '{"valid":1780000000000,"missing":0,"bad":-17}')
    expect(loadRecentScanSeenAt()).toEqual({ valid: 1780000000000 })
  } finally {
    if (original === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, original)
  }
})
