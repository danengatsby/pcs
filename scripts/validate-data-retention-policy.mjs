import fs from "node:fs/promises";

const policyPath = process.argv[2];
if (!policyPath) {
  console.error("Usage: node scripts/validate-data-retention-policy.mjs <approved-policy.json>");
  process.exit(2);
}

const requiredClasses = [
  "user_accounts",
  "authentication_security_events",
  "volunteer_applications",
  "membership_records_and_events",
  "political_activity_and_interests",
  "membership_financial_records",
  "communication_consents_and_dispatches",
  "member_documents",
  "arbitration_records",
  "administrative_audit",
  "notification_outbox",
  "media_assets",
  "rights_requests",
  "website_analytics_visits",
  "backups",
];

function invalid(message) {
  console.error(`Retention policy invalid: ${message}`);
  process.exit(1);
}

let policy;
try {
  policy = JSON.parse(await fs.readFile(policyPath, "utf8"));
} catch {
  invalid("file is missing or is not valid JSON");
}

if (policy.version !== 1) invalid("version must be 1");
if (policy.status !== "approved") invalid("status must be approved; draft policies cannot be activated");
if (typeof policy.approvedBy !== "string" || !policy.approvedBy.trim()) invalid("approvedBy is required");
if (typeof policy.approvedAt !== "string" || Number.isNaN(Date.parse(policy.approvedAt))) {
  invalid("approvedAt must be a valid timestamp");
}
if (typeof policy.legalHoldProcedure !== "string" || !policy.legalHoldProcedure.trim()) {
  invalid("legalHoldProcedure is required");
}
if (!policy.classes || typeof policy.classes !== "object" || Array.isArray(policy.classes)) {
  invalid("classes must be an object");
}

for (const className of requiredClasses) {
  const entry = policy.classes[className];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    invalid(`class ${className} is missing an approved policy`);
  }
  if (typeof entry.purpose !== "string" || !entry.purpose.trim()) {
    invalid(`class ${className} requires a purpose`);
  }
  if (typeof entry.legalBasis !== "string" || !entry.legalBasis.trim()) {
    invalid(`class ${className} requires a legalBasis`);
  }
  if (typeof entry.startEvent !== "string" || !entry.startEvent.trim()) {
    invalid(`class ${className} requires a startEvent`);
  }
  const hasDuration = Number.isSafeInteger(entry.retentionDays) && entry.retentionDays > 0;
  const hasReviewCycle = entry.retentionDays === "until-purpose-ends"
    && Number.isSafeInteger(entry.reviewPeriodDays)
    && entry.reviewPeriodDays > 0;
  if (!hasDuration && !hasReviewCycle) {
    invalid(`class ${className} requires a positive retentionDays or an approved review period`);
  }
  if (!['delete', 'anonymize', 'retain'].includes(entry.disposition)) {
    invalid(`class ${className} requires disposition delete, anonymize, or retain`);
  }
}

console.log(`Retention policy valid: ${requiredClasses.length} classes, approved by ${policy.approvedBy}.`);
