import { CounterMetric, GaugeMetric, HistogramMetric } from "./primitives.js";
import {
  isAuthFailureCode,
  normalizeMethod,
  normalizeMetricAction,
  normalizeMetricCode,
  normalizeRouteLabel,
  readStatusClass,
} from "./route.js";

const latencyBucketsSeconds = [
  0.01,
  0.025,
  0.05,
  0.1,
  0.25,
  0.5,
  1,
  2.5,
  5,
  10,
] as const;

const httpRequestDurationMetric = new HistogramMetric(
  "pcs_http_request_duration_seconds",
  "HTTP request latency in seconds.",
  latencyBucketsSeconds
);

const authFailuresMetric = new CounterMetric(
  "pcs_auth_failures_total",
  "Total number of authentication failures grouped by code and route."
);

const refreshFailuresMetric = new CounterMetric(
  "pcs_auth_refresh_failures_total",
  "Total number of refresh-token failures grouped by code."
);

const emailFailuresMetric = new CounterMetric(
  "pcs_email_failures_total",
  "Total number of failed outgoing email notification attempts grouped by action."
);
const newsAutoImportRunsMetric = new CounterMetric("pcs_news_auto_import_runs_total", "Automatic pension news import runs grouped by source and result.");
const newsAutoImportItemsMetric = new CounterMetric("pcs_news_auto_import_items_total", "Pension news items imported into the editorial review queue, grouped by source.");
const newsAutoImportLastSuccessMetric = new GaugeMetric("pcs_news_auto_import_last_success_timestamp_seconds", "Unix timestamp of the most recent successful automatic pension news import by source.");

export function observeHttpRequestDuration(input: {
  method: string;
  route: string;
  statusCode: number;
  durationSeconds: number;
}): void {
  httpRequestDurationMetric.observe(
    {
      method: normalizeMethod(input.method),
      route: normalizeRouteLabel(input.route),
      status_class: readStatusClass(input.statusCode),
    },
    input.durationSeconds
  );
}

export function incrementAuthFailure(code: string, route: string): void {
  authFailuresMetric.increment({
    code: normalizeMetricCode(code),
    route: normalizeRouteLabel(route),
  });
}

export function incrementRefreshFailure(code: string): void {
  refreshFailuresMetric.increment({
    code: normalizeMetricCode(code),
  });
}

export function incrementEmailFailure(action: string): void {
  emailFailuresMetric.increment({
    action: normalizeMetricAction(action),
  });
}

export function recordNewsAutoImport(input: { source: string; result: "success" | "failure"; imported: number }): void {
  const source = normalizeMetricAction(input.source);
  newsAutoImportRunsMetric.increment({ source, result: input.result });
  if (input.result === "success") {
    newsAutoImportLastSuccessMetric.set({ source }, Date.now() / 1000);
  }
  if (input.imported > 0) {
    newsAutoImportItemsMetric.increment({ source }, input.imported);
  }
}

export function renderMetrics(): string {
  const sections = [
    httpRequestDurationMetric.render(),
    authFailuresMetric.render(),
    refreshFailuresMetric.render(),
    emailFailuresMetric.render(),
    newsAutoImportRunsMetric.render(),
    newsAutoImportItemsMetric.render(),
    newsAutoImportLastSuccessMetric.render(),
  ];

  return `${sections.join("\n\n")}\n`;
}

export function resetMetricsForTests(): void {
  httpRequestDurationMetric.reset();
  authFailuresMetric.reset();
  refreshFailuresMetric.reset();
  emailFailuresMetric.reset();
  newsAutoImportRunsMetric.reset();
  newsAutoImportItemsMetric.reset();
  newsAutoImportLastSuccessMetric.reset();
}

export { isAuthFailureCode, normalizeRouteLabel };
