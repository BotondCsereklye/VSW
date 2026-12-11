(function registerBlockedNavigationPrompt(root) {
  const api = {
    buildBlockedNavigationMessage,
    resolveBlockedNavigationAction,
  };

  root.VswBlockedNavigationPrompt = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(globalThis);

function buildBlockedNavigationMessage(result) {
  if (typeof result.score === "number" && typeof result.minimumAllowedScore === "number") {
    return `Score ${result.score}/100 is below your minimum ${result.minimumAllowedScore}/100. Open this website anyway?`;
  }

  if (result.message) {
    return `${result.message} Open this website anyway?`;
  }

  return "The defensive pre-scan did not allow this website. Open it anyway?";
}

function resolveBlockedNavigationAction(action) {
  return action === "open-anyway";
}
