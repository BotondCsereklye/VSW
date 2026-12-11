const RECENT_SCAN_MINUTES_KEY = 'vswRecentScanMinutes'
const RECENT_SCAN_SEEN_KEY = 'vswRecentScanSeenAt'
const DEFAULT_RECENT_SCAN_MINUTES = 20

export function getRecentScanMinutes() {
  try {
    const stored = window.localStorage.getItem(RECENT_SCAN_MINUTES_KEY)
    return stored === null
      ? DEFAULT_RECENT_SCAN_MINUTES
      : normalizeRecentScanMinutes(Number(stored))
  } catch {
    return DEFAULT_RECENT_SCAN_MINUTES
  }
}

export function setRecentScanMinutes(value: number) {
  const normalized = normalizeRecentScanMinutes(value)
  try {
    window.localStorage.setItem(RECENT_SCAN_MINUTES_KEY, String(normalized))
  } catch {
    // The current tab can still use the setting.
  }
  return normalized
}

export function normalizeRecentScanMinutes(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_RECENT_SCAN_MINUTES
  }

  return Math.min(30, Math.max(1, Math.round(value)))
}

export function loadRecentScanSeenAt(): Record<string, number> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_SCAN_SEEN_KEY) ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] => {
        const [, value] = entry
        return typeof value === 'number' && Number.isFinite(value) && value > 0
      }),
    )
  } catch {
    return {}
  }
}

export function saveRecentScanSeenAt(seenAtByScanId: Record<string, number>) {
  try {
    window.localStorage.setItem(RECENT_SCAN_SEEN_KEY, JSON.stringify(seenAtByScanId))
  } catch {
    // Previously viewed reports can still be shown with server timestamps.
  }
}
