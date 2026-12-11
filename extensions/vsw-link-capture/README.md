# VSW Link Capture Extension (MVP)

This extension is a defensive helper for local development. It does not scan on its own. It only forwards a URL target to your local VSW backend so VSW can run the existing defensive checks.

## What this MVP does

- Adds context menu action `Scan link with VSW` on right-clicked links
- Adds context menu action `Scan current tab with VSW`
- Provides popup button `Scan current page`
- Provides popup field `Scan and visit target` for manual domains such as `youtube.com`
- Exposes visit-gate settings inside the local VSW app on `localhost:5173`
- Supports host rules inside the local VSW app for regularly scanned websites
- Adds live click capture for normal in-page link clicks (http/https)
- Records completed browser navigations with `webNavigation` on a best-effort
  basis after loading
- Uses `tabs.onUpdated` as a fallback for browsers where completed navigation
  events are less reliable
- Injects the live capture scripts into already open tabs after install/startup
- Runs pre-scan before navigation and then continues navigation when the score passes
- Falls back to normal navigation when an already injected content script loses its extension runtime
- Checks backend health before creating scans so offline backend state does not create phantom scans
- Sends `POST http://127.0.0.1:8000/api/v1/scans` with body `{ "target": "<host>" }`
- Shows an in-page decision card for blocked normal link clicks, so the user can cancel or manually open the target without first reading a dashboard report

## Security boundaries

- No exploit functionality
- No brute force
- No port scan logic inside the extension
- No crawling logic
- No data collection beyond the selected URL host for the scan trigger
- No browser history permission

## Install in Chrome, Edge, or Opera (Developer mode)

1. Open extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Opera: `opera://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select folder: `extensions/vsw-link-capture`
5. Open `Details` and set website access to `On all sites`
6. Reload target pages after changing extension permissions. Existing tabs are
   also reinjected on startup/install where the browser allows it.

## Usage

1. Start VSW backend and frontend locally.
2. Right-click a link and choose `Scan link with VSW`, or:
3. Right-click page and choose `Scan current tab with VSW`, or:
4. Click extension icon and press `Scan current page`, or:
5. Enter a target such as `youtube.com` and press `Scan and visit target`.
6. Live capture runs automatically on normal in-page link clicks.
7. VSW opens `http://127.0.0.1:5173/scans/<scan_id>` on success for popup/context-menu triggers.

When a live pre-scan blocks a normal in-page link, the extension keeps the user on
the current page and shows a red card in the lower-right corner:

- `Stay here` cancels the visit.
- `Open anyway` is an explicit one-time manual override for that link.

This decision does not open the VSW dashboard automatically. The dashboard remains
available for users who want to inspect the full report later.

## Live capture settings

The VSW app is the main settings surface. Open the local dashboard and use the
`Visit gate settings` card to configure:

- `Enable live click capture`
- `Block navigation on pre-scan failure`
- `Minimum allowed score before visit`
- `Block navigation when the score is below the minimum`

The extension popup is intentionally small. It shows a short settings summary,
provides quick scan actions, and links back to the VSW dashboard instead of
replacing the dashboard.

The VSW app also shows `Website rules` for hosts that already have scans:

- `Ignore minimum score`: VSW still creates a scan and report, but the extension does not block only because the score is below the global minimum.
- `Trust site`: VSW allows the host without blocking. Use this only for systems you intentionally trust.

If strict blocking is enabled, navigation stops when pre-scan cannot be created.
If score blocking is enabled, navigation stops when the completed VSW report is
below the configured minimum score. The default minimum score is `50`.

## Browser navigation limits

Manifest V3 content scripts can intercept normal links that are clicked inside a
website. That is the only mode where VSW can reliably scan before the browser
continues to the destination.

Browser UI actions are different:

- address-bar entries
- bookmark-bar clicks
- pinned browser shortcuts
- tab-strip actions
- links opened from external apps such as WhatsApp, mail clients, or chat tools

Those actions are controlled by the browser UI, not by the page content script.
The extension therefore cannot promise a reliable scan-before-visit block for
them. VSW uses `webNavigation` to record these visits after the page load and
create a passive defensive report instead when possible.

Release wording must stay precise:

- Reliable: in-page link clicks, context-menu actions, and the popup action
  `Scan and visit target`.
- Best effort: address bar, bookmark bar, pinned browser links, browser buttons,
  and external-app links after the browser has loaded the page.
- Not supported as a guarantee: global blocking of every URL opened anywhere on
  the computer.

For strict scan-before-visit, use `Scan and visit target` instead of typing the
target into the browser address bar.

Host rules behave as follows:

- `Trust site`: skip VSW scan and blocking for the configured host and its
  subdomains.
- `Ignore minimum score`: still create VSW reports, but do not block only
  because the score is below the global threshold.

## Surface responsibilities

- Backend: create scans, run defensive checks, store reports, calculate scores.
- Frontend: explain reports, manage visit-gate settings, show safety messages and host rules.
- Extension background: decide whether browser navigation is allowed or blocked.
- Content script: intercept in-page clicks and show short toasts.
- Extension popup: fallback actions only, not a full settings dashboard.
- Launcher: start and stop local services, no scanner logic.

## Runtime fallback

Browser extensions cannot always remove already injected content scripts from open
tabs immediately after the extension is disabled, removed, or reloaded. The content
script therefore uses a short runtime timeout.

If `chrome.runtime.sendMessage` fails or times out, the extension shows a short
warning and continues normal navigation. This is a fail-open fallback, so that a
stale content script cannot leave an existing tab unusable. The warning does not
mean that the destination was scanned or approved.

## Sleep, restart, and offline backend behavior

After laptop sleep, browser restart, extension reload, or local VSW shutdown,
old tabs can still contain an injected content script. The extension handles that
state defensively:

- before creating a scan, the background service checks `/api/v1/health`
- if the backend is offline, no scan is marked as created
- passive navigation capture skips scan creation while backend is offline
- the popup shows `Backend: Offline` and offers `Retry connection`
- old content scripts continue navigation after runtime timeout instead of
  leaving links permanently blocked
- already open tabs receive a best-effort script injection after extension
  startup, so many old tabs work without a manual refresh

Trusted hosts and score-ignore hosts are normalized before comparison. Stored
rules such as `https://www.github.com/settings`, `www.github.com`, and
`github.com` resolve to the same base host. A trusted host and its subdomains
skip blocking. A score-ignore host can still create reports, but it is not
blocked only because the score is below the global minimum.

## Developer checks

```bash
node --check extensions/vsw-link-capture/background.js
node --check extensions/vsw-link-capture/content-script.js
node --check extensions/vsw-link-capture/popup.js
node --check extensions/vsw-link-capture/runtime-fallback.js
node --test extensions/vsw-link-capture/score-gate.test.cjs
node --test extensions/vsw-link-capture/runtime-fallback.test.cjs
```

## Manual test checklist

1. Extension loads without manifest errors.
2. `Scan link with VSW` appears on link context menu.
3. `Scan current tab with VSW` appears on page context menu.
4. Triggering a scan creates a new scan entry in VSW.
5. Popup button creates a scan for current tab host.
6. Popup target field scans `youtube.com` first and only opens it when the score passes the minimum.
7. Live click capture creates pre-scan before following clicked links.
8. VSW app shows scanned hosts under `Website rules`.
9. `Ignore minimum score` allows a low-score host while still creating reports.
10. `Trust site` allows the configured host without blocking.
11. Live capture is not injected into local VSW pages on `localhost` or `127.0.0.1`.
12. When backend is offline, popup shows a clear error message.
13. When strict blocking is enabled and backend is offline, navigation is blocked.
14. Non-http(s) URLs are rejected with a clear message.
15. If the extension is reloaded while a tab is open, the next intercepted click continues after runtime fallback instead of staying stuck.
16. After laptop sleep with backend stopped, passive captures do not create phantom scans.
17. Trusted hosts still bypass blocking after extension reload or browser restart.
18. A blocked normal in-page link shows `Stay here` and `Open anyway` without opening a VSW dashboard tab automatically.
19. After disabling or reloading the extension in an already open tab, the next intercepted click continues after the short runtime fallback.

## Troubleshooting

- `Could not reach local VSW backend...`
  - Confirm backend is running on `http://127.0.0.1:8000`.
- Scan not created:
  - Check backend logs for validation or rate-limit responses.
- Context menu missing:
  - Reload extension in developer mode and refresh current page.
- Live capture does not trigger:
  - Confirm website access is set to `On all sites`.
  - Reload the extension once, then test the existing tab again.
  - Reload the page with `Ctrl+F5` if the browser refused script injection.
  - Test on a normal in-page link, not the browser address bar or tab strip.
- Address-bar or bookmark visits do not block before loading:
  - This is a browser limitation.
  - VSW may create a passive report shortly after the visit when the browser,
    extension permissions, and backend state allow it.
- Links from WhatsApp, mail clients, or other external apps do not block before loading:
  - This is the same browser limitation.
  - Use `Scan and visit target` for strict pre-scan behaviour.
- A tab behaved strangely after disabling or reloading the extension:
  - Browser engines may keep old content scripts in open tabs until reload.
  - The fallback now lets navigation continue after a short timeout.
  - Reload the page once if the browser still keeps stale script state.
- You want true scan-before-visit for a manually entered domain:
  - Use the popup field `Scan and visit target` instead of the browser address bar.
- Opera or Chrome marks an older local build as unsafe:
  - Remove the old extension entry.
  - Load the unpacked folder again after pulling the latest code.
  - Confirm the permissions no longer include browser history.
