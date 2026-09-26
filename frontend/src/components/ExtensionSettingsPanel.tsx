import { useEffect, useState } from 'react'

import {
  getExtensionSettings,
  normalizeExtensionSettings,
  normalizeMinimumScore,
  setExtensionSettings,
  type ExtensionSettings,
} from '../extensionSettings'
import { addHost, buildHostSummaries, toggleHost } from '../hostRules'
import { useTranslation } from '../i18n/useTranslation'
import type { ScanSummary } from '../types/scan'
import { NumericSettingInput } from './NumericSettingInput'

const EXTENSION_RETRY_INTERVAL_MS = 2000

type ExtensionSettingsPanelProps = {
  scans: ScanSummary[]
}

export function ExtensionSettingsPanel({ scans }: ExtensionSettingsPanelProps) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<ExtensionSettings>(() =>
    normalizeExtensionSettings(null),
  )
  const [status, setStatus] = useState(t('extension.checking'))
  const [isAvailable, setIsAvailable] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [manualHost, setManualHost] = useState('')

  useEffect(() => {
    let isActive = true
    let retryId: number | null = null

    async function loadSettings() {
      try {
        const nextSettings = await getExtensionSettings()
        if (!isActive) {
          return
        }
        setSettings(nextSettings)
        setIsAvailable(true)
        setStatus(t('extension.connected'))
      } catch {
        if (!isActive) {
          return
        }
        setIsAvailable(false)
        setStatus(t('extension.disconnected'))
        retryId = window.setTimeout(loadSettings, EXTENSION_RETRY_INTERVAL_MS)
      }
    }

    void loadSettings()

    return () => {
      isActive = false
      if (retryId !== null) {
        window.clearTimeout(retryId)
      }
    }
  }, [t])

  async function updateSettings(nextSettings: ExtensionSettings) {
    const normalized = normalizeExtensionSettings(nextSettings)
    setSettings(normalized)

    if (!isAvailable) {
      return
    }

    setIsSaving(true)
    try {
      const savedSettings = await setExtensionSettings(normalized)
      setSettings(savedSettings)
      setStatus(t('extension.saved'))
    } catch {
      setStatus(t('extension.saveFailed'))
    } finally {
      setIsSaving(false)
    }
  }

  const hostSummaries = buildHostSummaries(scans, [
    ...settings.trustedHosts,
    ...settings.scoreGateIgnoredHosts,
  ]).slice(0, 8)

  function updateTrustedHost(host: string) {
    const trustedHosts = toggleHost(settings.trustedHosts, host)
    void updateSettings({ ...settings, trustedHosts })
  }

  function updateScoreIgnoredHost(host: string) {
    const scoreGateIgnoredHosts = toggleHost(settings.scoreGateIgnoredHosts, host)
    void updateSettings({ ...settings, scoreGateIgnoredHosts })
  }

  function addManualTrustedHost() {
    const trustedHosts = addHost(settings.trustedHosts, manualHost)
    setManualHost('')
    void updateSettings({ ...settings, trustedHosts })
  }

  function addManualScoreIgnoredHost() {
    const scoreGateIgnoredHosts = addHost(settings.scoreGateIgnoredHosts, manualHost)
    setManualHost('')
    void updateSettings({ ...settings, scoreGateIgnoredHosts })
  }

  return (
    <section className="extension-settings" aria-label={t('extension.title')}>
      <div>
        <p className="extension-settings__eyebrow">{t('extension.eyebrow')}</p>
        <h2>{t('extension.title')}</h2>
        <p>{t('extension.description')}</p>
        {!isAvailable ? (
          <p className="extension-settings__warning" role="alert">
            {t('extension.inactiveWarning')}
          </p>
        ) : null}
      </div>

      <div className="extension-settings__controls">
        <label className="extension-settings__toggle">
          <input
            type="checkbox"
            checked={settings.liveCaptureEnabled}
            disabled={!isAvailable || isSaving}
            onChange={(event) =>
              void updateSettings({ ...settings, liveCaptureEnabled: event.target.checked })
            }
          />
          <span>{t('extension.liveCapture')}</span>
        </label>

        <label className="extension-settings__toggle">
          <input
            type="checkbox"
            checked={settings.blockOnScanFailure}
            disabled={!isAvailable || isSaving}
            onChange={(event) =>
              void updateSettings({ ...settings, blockOnScanFailure: event.target.checked })
            }
          />
          <span>{t('extension.blockFailure')}</span>
        </label>

        <label className="extension-settings__score">
          <span>{t('extension.minimumScore')}</span>
          <NumericSettingInput
            min={0}
            max={100}
            value={settings.minimumAllowedScore}
            ariaLabel={t('extension.minimumScore')}
            disabled={!isAvailable || isSaving}
            onCommit={(value) =>
              void updateSettings({
                ...settings,
                minimumAllowedScore: normalizeMinimumScore(value),
              })
            }
          />
        </label>

        <label className="extension-settings__toggle">
          <input
            type="checkbox"
            checked={settings.blockBelowMinimumScore}
            disabled={!isAvailable || isSaving}
            onChange={(event) =>
              void updateSettings({ ...settings, blockBelowMinimumScore: event.target.checked })
            }
          />
          <span>{t('extension.blockScore')}</span>
        </label>
      </div>

      <details className="extension-settings__hosts">
        <summary>
          <span>{t('extension.rules')}</span>
          <strong>{t('extension.hosts', { count: hostSummaries.length })}</strong>
        </summary>
        <p>{t('extension.rulesHelp')}</p>
        <div className="extension-settings__rule-legend" aria-label={t('extension.rulesLegendAria')}>
          <p>
            <strong>{t('extension.ignoreScore')}:</strong> {t('extension.ignoreScoreHelp')}
          </p>
          <p>
            <strong>{t('extension.trustSite')}:</strong> {t('extension.trustSiteHelp')}
          </p>
        </div>
        <div className="extension-settings__manual-host">
          <label>
            <span>{t('extension.manualHost')}</span>
            <input
              type="text"
              value={manualHost}
              placeholder={t('extension.manualHostPlaceholder')}
              disabled={!isAvailable || isSaving}
              onChange={(event) => setManualHost(event.target.value)}
            />
          </label>
          <div>
            <button
              type="button"
              disabled={!isAvailable || isSaving || !manualHost.trim()}
              onClick={addManualScoreIgnoredHost}
            >
              {t('extension.addIgnoreScore')}
            </button>
            <button
              type="button"
              disabled={!isAvailable || isSaving || !manualHost.trim()}
              onClick={addManualTrustedHost}
            >
              {t('extension.addTrustSite')}
            </button>
          </div>
        </div>
        {hostSummaries.length === 0 ? (
          <p className="extension-settings__empty">{t('extension.noHosts')}</p>
        ) : (
          <ul className="extension-settings__host-list">
            {hostSummaries.map((summary) => (
              <li key={summary.host}>
                <div>
                  <strong>{summary.host}</strong>
                  <span>
                    {t('extension.scans', { count: summary.scanCount })}
                    {summary.latestScore !== null
                      ? `, ${t('extension.latestScore', { score: summary.latestScore })}`
                      : ''}
                  </span>
                </div>
                <div className="extension-settings__host-actions">
                  <button
                    type="button"
                    aria-pressed={settings.scoreGateIgnoredHosts.includes(summary.host)}
                    disabled={!isAvailable || isSaving}
                    className={`extension-settings__host-action ${
                      settings.scoreGateIgnoredHosts.includes(summary.host)
                        ? 'extension-settings__host-action--enabled'
                        : 'extension-settings__host-action--disabled'
                    }`}
                    onClick={() => updateScoreIgnoredHost(summary.host)}
                  >
                    {t('extension.ignoreScore')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.trustedHosts.includes(summary.host)}
                    disabled={!isAvailable || isSaving}
                    className={`extension-settings__host-action ${
                      settings.trustedHosts.includes(summary.host)
                        ? 'extension-settings__host-action--enabled'
                        : 'extension-settings__host-action--disabled'
                    }`}
                    onClick={() => updateTrustedHost(summary.host)}
                  >
                    {t('extension.trustSite')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </details>

      <p
        className="extension-settings__status"
        data-state={isAvailable ? 'ok' : 'warning'}
        aria-live="polite"
      >
        {isSaving ? t('extension.saving') : status}
      </p>
    </section>
  )
}
