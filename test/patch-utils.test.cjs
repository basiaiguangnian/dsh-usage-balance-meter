/**
 * Patch-file helper test (bin/patch-utils.cjs).
 *
 * Run:  node test/patch-utils.test.cjs
 */
"use strict";
const assert = require("node:assert/strict");
const { normalizePatchContent, removeInsertBlock } = require("../bin/patch-utils.cjs");

let passed = 0;
function ok(label, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${label}`);
}

ok("normalizePatchContent removes a lone [] placeholder", () => {
  const input = "# comment\n[]\n";
  assert.equal(normalizePatchContent(input).trim(), "# comment");
});

ok("normalizePatchContent keeps real patches", () => {
  const input = "- id: a\n  config: {}\n- insert:\n    - id: b\n";
  assert.equal(normalizePatchContent(input), input);
});

ok("removeInsertBlock removes the block containing the plugin id", () => {
  const input = [
    "- id: other",
    "  config: {}",
    "",
    "# dsh-usage-balance-meter: comment",
    "- insert:",
    "    - id: usage-balance-meter",
    "      name: 'dsh-usage-balance-meter'",
    "      config:",
    "        refreshInterval: 60",
    "- insert:",
    "    - id: yet-another",
    "      name: 'x'"
  ].join("\n");
  const { changed, content } = removeInsertBlock(input, "usage-balance-meter");
  assert.equal(changed, true);
  assert.ok(!content.includes("usage-balance-meter"), "plugin id gone");
  assert.ok(content.includes("yet-another"), "sibling block preserved");
  assert.ok(content.includes("- id: other"), "top-level rows preserved");
  assert.ok(!content.includes("dsh-usage-balance-meter: comment"), "attached comment removed");
});

ok("removeInsertBlock reports unchanged when absent", () => {
  const input = "- insert:\n    - id: other\n";
  const { changed, content } = removeInsertBlock(input, "usage-balance-meter");
  assert.equal(changed, false);
  assert.equal(content, input);
});

console.log(`\nAll ${passed} patch-utils checks passed.`);
