(function registerLiveCapture() {
  const LIVE_CAPTURE_TOAST_ID = "vsw-live-capture-toast";
  const BLOCKED_NAVIGATION_PROMPT_ID = "vsw-blocked-navigation-prompt";
  const RUNTIME_RESPONSE_TIMEOUT_MS = 22000;
  const INSTALL_FLAG = "__vswLinkCaptureInstalled";
  let closeActivePrompt = null;

  if (window[INSTALL_FLAG]) {
    return;
  }
  window[INSTALL_FLAG] = true;

  document.addEventListener(
    "click",
    (event) => {
      void handleClick(event);
    },
    true,
  );

  async function handleClick(event) {
    if (event.defaultPrevented) {
      return;
    }

    if (event.button !== 0) {
      return;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    const anchor = findLinkAnchor(event);
    if (!anchor) {
      return;
    }

    if (anchor.hasAttribute("download")) {
      return;
    }

    const href = anchor.href;
    if (!href) {
      return;
    }

    const url = parseHttpUrl(href);
    if (!url) {
      return;
    }

    if (isSameDocumentLink(url)) {
      return;
    }

    if (isSameOriginNavigation(url)) {
      return;
    }

    const openInNewTab = anchor.target === "_blank";

    event.preventDefault();
    event.stopImmediatePropagation();

    showToast("Running defensive pre-scan...");

    let result;
    try {
      result = await sendRuntimeMessageWithTimeout({
        type: "gate-navigation",
        url: href,
      });
    } catch (error) {
      const fallback = VswRuntimeFallback.createRuntimeFallbackDecision(normalizeError(error));
      if (!fallback.continueNavigation) {
        showToast(fallback.message, true);
      }
      if (fallback.continueNavigation) {
        continueNavigation(href, openInNewTab);
      }
      return;
    }

    if (!result?.ok) {
      showToast(result?.error || "Pre-scan failed.", true);
      return;
    }

    if (!result.allowNavigation) {
      showBlockedNavigationPrompt(result, () => {
        continueNavigation(href, openInNewTab);
      });
      return;
    }

    if (result.warning) {
      showToast(result.warning, true);
    } else if (result.message) {
      showToast(result.message);
    } else {
      showToast("Pre-scan created. Continuing navigation.");
    }

    continueNavigation(href, openInNewTab);
  }


  function findLinkAnchor(event) {
    if (event.target instanceof Element) {
      const closestAnchor = event.target.closest("a[href], area[href]");
      if (closestAnchor) {
        return closestAnchor;
      }
    }

    if (typeof event.composedPath !== "function") {
      return null;
    }

    return (
      event.composedPath().find((item) => {
        return item instanceof HTMLAnchorElement || item instanceof HTMLAreaElement;
      }) || null
    );
  }

  function sendRuntimeMessageWithTimeout(message) {
    return new Promise((resolve, reject) => {
      if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
        reject(new Error("Extension runtime is not available."));
        return;
      }

      const timeoutId = window.setTimeout(() => {
        reject(new Error("Pre-scan response timed out."));
      }, RUNTIME_RESPONSE_TIMEOUT_MS);

      chrome.runtime.sendMessage(message, (response) => {
        window.clearTimeout(timeoutId);
        const runtimeError = chrome.runtime.lastError;
        if (runtimeError) {
          reject(new Error(runtimeError.message));
          return;
        }
        resolve(response);
      });
    });
  }

  function continueNavigation(href, openInNewTab) {
    if (openInNewTab) {
      window.open(href, "_blank", "noopener");
      return;
    }

    window.location.assign(href);
  }

  function parseHttpUrl(rawUrl) {
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return null;
      }
      return url;
    } catch (_error) {
      return null;
    }
  }

  function isSameDocumentLink(targetUrl) {
    const current = new URL(window.location.href);
    return (
      targetUrl.origin === current.origin &&
      targetUrl.pathname === current.pathname &&
      targetUrl.search === current.search &&
      targetUrl.hash !== ""
    );
  }

  function isSameOriginNavigation(targetUrl) {
    const current = new URL(window.location.href);
    return targetUrl.origin === current.origin;
  }

  function showToast(message, isError = false, durationMs = 2800) {
    let toast = document.getElementById(LIVE_CAPTURE_TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = LIVE_CAPTURE_TOAST_ID;
      toast.style.position = "fixed";
      toast.style.right = "16px";
      toast.style.bottom = "16px";
      toast.style.maxWidth = "420px";
      toast.style.padding = "10px 12px";
      toast.style.borderRadius = "10px";
      toast.style.fontFamily = "system-ui, -apple-system, Segoe UI, Arial, sans-serif";
      toast.style.fontSize = "12px";
      toast.style.fontWeight = "600";
      toast.style.lineHeight = "1.4";
      toast.style.zIndex = "2147483647";
      toast.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.2)";
      document.documentElement.appendChild(toast);
    }

    toast.style.background = isError ? "#8f2f2f" : "#1a4d2b";
    toast.style.color = "#ffffff";
    toast.textContent = message;

    window.clearTimeout(showToast.hideTimer);
    showToast.hideTimer = window.setTimeout(() => {
      if (toast) {
        toast.remove();
      }
    }, durationMs);
  }

  showToast.hideTimer = 0;

  function showBlockedNavigationPrompt(result, onContinue) {
    closeActivePrompt?.();
    document.getElementById(LIVE_CAPTURE_TOAST_ID)?.remove();
    document.getElementById(BLOCKED_NAVIGATION_PROMPT_ID)?.remove();

    const prompt = document.createElement("section");
    prompt.id = BLOCKED_NAVIGATION_PROMPT_ID;
    prompt.setAttribute("role", "alertdialog");
    prompt.setAttribute("aria-labelledby", `${BLOCKED_NAVIGATION_PROMPT_ID}-title`);
    prompt.setAttribute("aria-describedby", `${BLOCKED_NAVIGATION_PROMPT_ID}-message`);
    Object.assign(prompt.style, {
      position: "fixed",
      right: "16px",
      bottom: "16px",
      width: "min(390px, calc(100vw - 32px))",
      padding: "16px",
      border: "1px solid #f1a5a5",
      borderRadius: "12px",
      background: "#7f1d1d",
      color: "#ffffff",
      fontFamily: "system-ui, -apple-system, Segoe UI, Arial, sans-serif",
      lineHeight: "1.45",
      boxShadow: "0 12px 32px rgba(0, 0, 0, 0.3)",
      zIndex: "2147483647",
    });

    const title = document.createElement("strong");
    title.id = `${BLOCKED_NAVIGATION_PROMPT_ID}-title`;
    title.textContent = "VSW warning";
    title.style.display = "block";
    title.style.fontSize = "14px";

    const message = document.createElement("p");
    message.id = `${BLOCKED_NAVIGATION_PROMPT_ID}-message`;
    message.textContent = buildBlockedNavigationMessage(result);
    message.style.margin = "8px 0 14px";
    message.style.fontSize = "13px";

    const actions = document.createElement("div");
    Object.assign(actions.style, {
      display: "flex",
      justifyContent: "flex-end",
      gap: "8px",
    });

    const cancelButton = createPromptButton("Stay here", "#ffffff", "#ffffff", "#7f1d1d");
    const continueButton = createPromptButton("Open anyway", "#ffffff", "transparent", "#ffffff");

    const closePrompt = () => {
      prompt.remove();
      document.removeEventListener("keydown", onKeydown, true);
      if (closeActivePrompt === closePrompt) {
        closeActivePrompt = null;
      }
    };
    const onKeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePrompt();
      }
    };

    cancelButton.addEventListener("click", closePrompt);
    continueButton.addEventListener("click", () => {
      closePrompt();
      onContinue();
    });
    document.addEventListener("keydown", onKeydown, true);
    closeActivePrompt = closePrompt;

    actions.append(cancelButton, continueButton);
    prompt.append(title, message, actions);
    (document.body || document.documentElement).appendChild(prompt);
    cancelButton.focus();
  }

  function createPromptButton(label, borderColor, background, color) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    Object.assign(button.style, {
      minHeight: "36px",
      padding: "7px 11px",
      border: `1px solid ${borderColor}`,
      borderRadius: "7px",
      background,
      color,
      cursor: "pointer",
      font: "inherit",
      fontSize: "13px",
      fontWeight: "700",
    });
    return button;
  }

  function buildBlockedNavigationMessage(result) {
    if (typeof result.score === "number" && typeof result.minimumAllowedScore === "number") {
      return `Score ${result.score}/100 is below your minimum ${result.minimumAllowedScore}/100. Open this website anyway?`;
    }

    if (result.message) {
      return `${result.message} Open this website anyway?`;
    }

    return "The defensive pre-scan did not allow this website. Open it anyway?";
  }

  function normalizeError(error) {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return String(error);
  }
})();
