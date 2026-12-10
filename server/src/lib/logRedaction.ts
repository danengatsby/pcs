export type RedactionReplacement = "[REDACTED]";

const REDACTED: RedactionReplacement = "[REDACTED]";

/** Lowercased header names whose values should not be written to logs. */
const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-csrf-token",
  "x-xsrf-token",
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-client-ip",
  "x-original-forwarded-for",
  "x-cluster-client-ip",
  "x-envoy-external-address",
  "x-real-ip",
  "cf-connecting-ip",
  "cf-connecting-ipv6",
  "fastly-client-ip",
  "true-client-ip",
  "x-client-ip",
  "referer",
  "referrer",
  "user-agent",
  "location",
]);

/** Return only the request path; query strings and fragments are never log data. */
export function redactRequestUrl(url: string | undefined): string | undefined {
  if (typeof url !== "string") {
    return undefined;
  }

  try {
    return new URL(url, "http://localhost").pathname || "/";
  } catch {
    const delimiter = url.search(/[?#]/);
    const path = delimiter >= 0 ? url.slice(0, delimiter) : url;
    return path || "/";
  }
}

export function redactHeaders(
  headers: Record<string, unknown> | undefined | null
): Record<string, unknown> | undefined {
  if (!headers || typeof headers !== "object") {
    return undefined;
  }

  const result: Record<string, unknown> = {};

  for (const [rawKey, rawValue] of Object.entries(headers)) {
    const key = rawKey.toLowerCase();
    if (SENSITIVE_HEADERS.has(key)) {
      result[rawKey] = REDACTED;
      continue;
    }

    result[rawKey] = rawValue;
  }

  return result;
}
