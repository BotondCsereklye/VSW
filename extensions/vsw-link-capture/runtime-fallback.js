(function registerRuntimeFallback(root) {
  const api = {
    createRuntimeFallbackDecision,
  };

  root.VswRuntimeFallback = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(globalThis);

function createRuntimeFallbackDecision(errorMessage) {
  const detail = String(errorMessage || "Extension runtime is unavailable.");
  return {
    // A stale content script must never leave an already open tab unusable.
    continueNavigation: true,
    message: `Extension unavailable. Navigation continues. ${detail}`,
  };
}
