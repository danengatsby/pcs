import assert from "node:assert/strict";
import { test } from "node:test";
import { isStaticDocumentRequestPath } from "../../appCore/publicPages.js";

test("static documents get the dedicated document CSP", () => {
  assert.equal(isStaticDocumentRequestPath("/manifest_pcs.html"), true);
  assert.equal(isStaticDocumentRequestPath("/documents/Statut_PCS_v7.html"), true);
});

test("app pages and non-html document assets keep the default CSP", () => {
  assert.equal(isStaticDocumentRequestPath("/documente/statut"), false);
  assert.equal(isStaticDocumentRequestPath("/documents/logo.png"), false);
  assert.equal(isStaticDocumentRequestPath("/index.html"), false);
});
