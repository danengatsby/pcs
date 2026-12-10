export {
  incrementAuthFailure,
  incrementEmailFailure,
  incrementRefreshFailure,
  recordNewsAutoImport,
  isAuthFailureCode,
  normalizeRouteLabel,
  observeHttpRequestDuration,
  renderMetrics,
  resetMetricsForTests,
} from "./metricsCore/registry.js";
