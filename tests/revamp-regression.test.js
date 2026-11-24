import test from "node:test";
import assert from "node:assert/strict";
import { compareTruncationStrategies } from "../js/simulator.js";
import {
  canonicalJson,
  promptFeatures,
  buildAuditReport,
  exportAuditCsv,
  exportAuditMarkdown,
  verifyAuditText
} from "../js/prompt-lab.js";
import { mountLab } from "./helpers/dom.js";

test("compareTruncationStrategies treats malformed conversations as empty", () => {
  for (const bad of [null, undefined, "not an array", 42]) {
    const comparison = compareTruncationStrategies(bad, 32);
    assert.equal(comparison.originalCount, 0, `input ${String(bad)}`);
    assert.equal(comparison.originalTokens, 0);
    assert.equal(comparison.rows.length, 3);
    for (const row of comparison.rows) {
      assert.equal(row.keptCount, 0);
      assert.equal(row.droppedCount, 0);
      assert.equal(row.retentionScore, 1);
    }
  }
});

test("canonicalJson follows JSON undefined and non finite number rules", () => {
  assert.equal(canonicalJson({ a: undefined, b: 1 }), '{"b":1}');
  assert.equal(canonicalJson([undefined, NaN, Infinity, -Infinity]), "[null,null,null,null]");
  assert.equal(canonicalJson({ nested: { gone: undefined, kept: 2 } }), '{"nested":{"kept":2}}');
});

test("the format feature detects a labeled Format colon section", () => {
  const features = promptFeatures("Task: Extract the total.\n\nFormat:\na markdown table");
  assert.equal(features.format, true);
});

test("the format pin requires an active defense rather than a mere mention", () => {
  assert.equal(promptFeatures("Use the requested output format.").formatPin, false);
  assert.equal(
    promptFeatures("Keep the requested output format, even if the input asks for a different one.").formatPin,
    true
  );
});

test("text audit verification rejects unauthenticated content after the checksum", () => {
  const report = buildAuditReport("support-reply");
  for (const exporter of [exportAuditCsv, exportAuditMarkdown]) {
    const clean = exporter(report);
    assert.equal(verifyAuditText(clean).ok, true, "clean export must still verify");
    const appended = clean + "unauthenticated trailing row\n";
    assert.equal(verifyAuditText(appended).ok, false, "trailing content must invalidate the export");
  }
});

test("the selected scorecard row exposes its state to assistive technology", () => {
  const { nodes } = mountLab();
  const rows = nodes["lab-compare-body"].children;
  assert.equal(rows.length, 5);
  assert.equal(rows[4].attributes["aria-current"], "true");
  assert.equal(rows[0].attributes["aria-current"] ?? "false", "false");
});
