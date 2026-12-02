import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  LAB_TASKS,
  sha256Hex,
  sha256Bytes,
  canonicalJson,
  buildAuditReport,
  auditPayload,
  auditChecksum,
  exportAuditJson,
  exportAuditCsv,
  exportAuditMarkdown,
  verifyAuditText,
  tamperText,
  csvEscape,
  csvRow,
  encodeBookmark,
  decodeBookmarkHash,
  runSelfTests,
  PRICE_PER_TOKEN
} from "../js/prompt-lab.js";

const ref = (text) => crypto.createHash("sha256").update(text, "utf8").digest("hex");

/* ---------------- SHA-256, FIPS 180-4 ---------------- */

test("sha256 of the empty string matches the standard vector", () => {
  assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("sha256 of abc matches the standard vector", () => {
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("sha256 of the 56 character abcdbcde vector matches", () => {
  assert.equal(
    sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
    "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
  );
});

test("sha256 of the two block 112 character vector matches", () => {
  assert.equal(
    sha256Hex("abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu"),
    "cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1"
  );
});

test("sha256Hex output is 64 lowercase hex characters", () => {
  for (const input of ["x", "FirstPrompt", "0", " ".repeat(200)]) {
    assert.match(sha256Hex(input), /^[0-9a-f]{64}$/);
  }
});

test("sha256Bytes returns exactly 32 bytes", () => {
  assert.equal(sha256Bytes("any input").length, 32);
  assert.ok(sha256Bytes("any input") instanceof Uint8Array);
});

test("sha256 agrees with the platform digest on plain ASCII", () => {
  assert.equal(sha256Hex("the quick brown fox jumps over the lazy dog"), ref("the quick brown fox jumps over the lazy dog"));
});

test("sha256 agrees with the platform digest across a block boundary", () => {
  const input = "boundary".repeat(40) + "!";
  assert.equal(sha256Hex(input), ref(input));
});

test("sha256 agrees with the platform digest on multi byte UTF-8", () => {
  const input = "café münchen 中文字符 π ≈ 3.14";
  assert.equal(sha256Hex(input), ref(input));
});

test("sha256 agrees with the platform digest on input with newlines and quotes", () => {
  const input = 'line one\nline two "quoted" \\ backslash';
  assert.equal(sha256Hex(input), ref(input));
});

test("sha256 agrees with the platform digest on a very long input", () => {
  const input = "FirstPrompt audit payload ".repeat(500);
  assert.equal(sha256Hex(input), ref(input));
});

test("sha256 is deterministic across repeated calls", () => {
  assert.equal(sha256Hex("same input"), sha256Hex("same input"));
});

test("different inputs produce different digests", () => {
  assert.notEqual(sha256Hex("input a"), sha256Hex("input b"));
});

test("sha256 coerces non string input without throwing", () => {
  assert.equal(sha256Hex(0), ref("0"));
  assert.match(sha256Hex(undefined), /^[0-9a-f]{64}$/);
});

/* ---------------- canonical json ---------------- */

test("canonicalJson sorts object keys alphabetically", () => {
  assert.equal(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
});

test("canonicalJson keeps array order", () => {
  assert.equal(canonicalJson([3, 1, 2]), "[3,1,2]");
});

test("canonicalJson sorts nested objects recursively", () => {
  assert.equal(canonicalJson({ z: { b: 1, a: 0 }, a: [true, null] }), '{"a":[true,null],"z":{"a":0,"b":1}}');
});

test("canonicalJson serializes primitives like JSON.stringify", () => {
  assert.equal(canonicalJson("text"), '"text"');
  assert.equal(canonicalJson(42), "42");
  assert.equal(canonicalJson(null), "null");
  assert.equal(canonicalJson(undefined), undefined);
});

test("hostile deeply nested JSON cannot crash verification", () => {
  let nested = "0";
  for (let i = 0; i < 5000; i += 1) nested = `{"a":${nested}}`;
  const checksum = "0".repeat(64);
  const hostileText = `{"checksum":"${checksum}",` + nested.slice(1);
  const result = verifyAuditText(hostileText);
  assert.equal(result.ok, false);
  assert.match(result.reason, /too deeply nested/);

  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => canonicalJson(cyclic), /too deeply nested/);
});

/* ---------------- audit report ---------------- */

test("audit report carries the schema id, tool name and disclosure", () => {
  const report = buildAuditReport("support-reply");
  assert.equal(report.schema, "firstprompt-audit/1");
  assert.equal(report.tool, "FirstPrompt Prompt Lab");
  assert.match(report.disclosure, /unkeyed SHA-256/);
  assert.match(report.disclosure, /not a signature/);
});

test("audit report has one row per pattern for each task", () => {
  for (const task of LAB_TASKS) {
    const report = buildAuditReport(task.id);
    assert.equal(report.rows.length, 5, task.id);
    assert.equal(report.task.id, task.id);
  }
});

test("audit report rows carry every published metric", () => {
  const report = buildAuditReport("invoice-extract");
  for (const row of report.rows) {
    for (const key of ["pattern", "name", "clarity", "coveragePct", "tokens", "defensePass", "defenseTotal", "costUsd", "scorePer1kTokens"]) {
      assert.ok(Object.prototype.hasOwnProperty.call(row, key), key);
    }
  }
});

test("audit report lists the six attack checks", () => {
  const report = buildAuditReport("study-explainer");
  assert.equal(report.attacks.length, 6);
  assert.equal(report.attacks[0].id, "override");
});

test("audit checksum is a stable 64 hex digest", () => {
  const report = buildAuditReport("support-reply");
  const a = auditChecksum(report);
  const b = auditChecksum(buildAuditReport("support-reply"));
  assert.equal(a, b);
  assert.match(a, /^[0-9a-f]{64}$/);
});

test("audit checksum changes when a payload field is edited", () => {
  const report = buildAuditReport("support-reply");
  const original = auditChecksum(report);
  report.rows[0].clarity = 100;
  assert.notEqual(auditChecksum(report), original);
});

test("auditPayload ignores a stored checksum field", () => {
  const report = buildAuditReport("support-reply");
  const withSum = { ...report, checksum: "f".repeat(64) };
  assert.equal(auditPayload(withSum), auditPayload(report));
});

/* ---------------- exports and verification ---------------- */

test("JSON export parses and carries the checksum as its last field", () => {
  const text = exportAuditJson(buildAuditReport("support-reply"));
  const parsed = JSON.parse(text);
  assert.equal(Object.keys(parsed).pop(), "checksum");
  assert.match(parsed.checksum, /^[0-9a-f]{64}$/);
});

test("JSON export verifies clean on every task", () => {
  for (const task of LAB_TASKS) {
    const result = verifyAuditText(exportAuditJson(buildAuditReport(task.id)));
    assert.equal(result.ok, true, task.id);
    assert.equal(result.format, "json");
  }
});

test("CSV export has header, schema, five rows and a checksum comment", () => {
  const text = exportAuditCsv(buildAuditReport("support-reply"));
  const lines = text.trim().split("\n");
  assert.equal(lines.length, 9);
  assert.equal(lines[0], "schema,task,price_per_token_usd");
  assert.equal(lines[2], "pattern,name,clarity,coverage_pct,tokens,defense,cost_usd,score_per_1k_tokens");
  assert.match(lines[lines.length - 1], /^# checksum sha256:[0-9a-f]{64}$/);
});

test("JSON export text ends with a newline", () => {
  assert.equal(exportAuditJson(buildAuditReport("support-reply")).endsWith("\n"), true);
});

test("markdown export ends with the checksum line", () => {
  const text = exportAuditMarkdown(buildAuditReport("support-reply"));
  const last = text.trim().split("\n").pop();
  assert.match(last, /^Checksum \(unkeyed tamper detection digest\): sha256:[0-9a-f]{64}$/);
});

test("verifyAuditText returns the expected digest on a clean export", () => {
  const text = exportAuditJson(buildAuditReport("support-reply"));
  const result = verifyAuditText(text);
  assert.equal(result.ok, true);
  assert.equal(result.expected, result.found);
  assert.equal(result.expected, auditChecksum(buildAuditReport("support-reply")));
});

test("tamperText leaves a string with no letters or digits unchanged", () => {
  assert.equal(tamperText("!!! --- ###"), "!!! --- ###");
});

test("encodeBookmark rejects a pattern typo even on a real task", () => {
  assert.equal(encodeBookmark({ taskId: "support-reply", patternId: "combinde" }), null);
});

test("CSV export verifies clean on every task", () => {
  for (const task of LAB_TASKS) {
    const result = verifyAuditText(exportAuditCsv(buildAuditReport(task.id)));
    assert.equal(result.ok, true, task.id);
    assert.equal(result.format, "csv");
  }
});

test("markdown export contains the metric table, disclosure and checksum line", () => {
  const text = exportAuditMarkdown(buildAuditReport("invoice-extract"));
  assert.match(text, /\| Pattern \| Clarity \/100 \|/);
  assert.match(text, /unkeyed SHA-256/);
  assert.match(text, /sha256:[0-9a-f]{64}/);
});

test("markdown export verifies clean on every task", () => {
  for (const task of LAB_TASKS) {
    const result = verifyAuditText(exportAuditMarkdown(buildAuditReport(task.id)));
    assert.equal(result.ok, true, task.id);
    assert.equal(result.format, "markdown");
  }
});

test("verifyAuditText rejects an empty string", () => {
  const result = verifyAuditText("");
  assert.equal(result.ok, false);
  assert.equal(result.format, "none");
});

test("verifyAuditText rejects non string input", () => {
  for (const bad of [null, undefined, 42, {}]) {
    assert.equal(verifyAuditText(bad).ok, false, String(bad));
  }
});

test("verifyAuditText rejects plain text without a checksum line", () => {
  const result = verifyAuditText("just some text\nmore text");
  assert.equal(result.ok, false);
  assert.match(result.reason, /checksum/i);
});

test("verifyAuditText rejects JSON without a checksum field", () => {
  const result = verifyAuditText('{"schema":"firstprompt-audit/1"}');
  assert.equal(result.ok, false);
  assert.equal(result.format, "json");
});

test("verifyAuditText rejects malformed JSON", () => {
  const result = verifyAuditText('{"schema":');
  assert.equal(result.ok, false);
  assert.equal(result.format, "json");
});

test("tamperText deterministically flips a payload character", () => {
  const text = exportAuditJson(buildAuditReport("support-reply"));
  const tampered = tamperText(text);
  assert.notEqual(tampered, text);
  assert.equal(tamperText(text), tampered);
});

test("tamperText leaves the checksum hex itself untouched", () => {
  const text = exportAuditJson(buildAuditReport("support-reply"));
  const original = JSON.parse(text).checksum;
  const tampered = JSON.parse(tamperText(text));
  assert.equal(tampered.checksum, original);
});

test("a tampered JSON export fails verification", () => {
  const text = exportAuditJson(buildAuditReport("support-reply"));
  assert.equal(verifyAuditText(tamperText(text)).ok, false);
});

test("a tampered CSV export fails verification", () => {
  const text = exportAuditCsv(buildAuditReport("support-reply"));
  assert.equal(verifyAuditText(tamperText(text)).ok, false);
});

test("a tampered markdown export fails verification", () => {
  const text = exportAuditMarkdown(buildAuditReport("support-reply"));
  assert.equal(verifyAuditText(tamperText(text)).ok, false);
});

test("a CSV export with an edited metric fails verification", () => {
  const text = exportAuditCsv(buildAuditReport("support-reply"));
  const edited = text.replace("Combined Production", "Combined Producti0n");
  assert.equal(verifyAuditText(edited).ok, false);
});

/* ---------------- CSV escaping ---------------- */

test("csvEscape leaves ordinary text untouched", () => {
  assert.equal(csvEscape("Combined Production"), "Combined Production");
  assert.equal(csvEscape("plain value"), "plain value");
});

test("csvEscape quotes fields containing commas", () => {
  assert.equal(csvEscape("a,b"), '"a,b"');
});

test("csvEscape doubles embedded quotes and quotes the field", () => {
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
});

test("csvEscape quotes fields containing newlines", () => {
  assert.equal(csvEscape("one\ntwo"), '"one\ntwo"');
});

test("csvEscape guards a leading equals sign against formula parsing", () => {
  assert.equal(csvEscape("=1+1"), "'=1+1");
});

test("csvEscape guards a leading plus sign", () => {
  assert.equal(csvEscape("+44123"), "'+44123");
});

test("csvEscape preserves a plain negative number but guards a minus expression", () => {
  assert.equal(csvEscape("-99"), "-99");
  assert.equal(csvEscape("-99x"), "'-99x");
});

test("csvEscape guards a leading at sign", () => {
  assert.equal(csvEscape("@handle"), "'@handle");
});

test("csvEscape guards a leading tab", () => {
  assert.equal(csvEscape("\t=x"), "'\t=x");
});

test("csvEscape guards a formula hidden behind a leading space", () => {
  assert.equal(csvEscape(" =1+1"), "' =1+1");
});

test("csvEscape guards and quotes a dangerous field that also contains a comma", () => {
  assert.equal(csvEscape("=cmd,arg"), '"\'=cmd,arg"');
});

test("csvEscape coerces numbers and nullish values", () => {
  assert.equal(csvEscape(42), "42");
  assert.equal(csvEscape(null), "");
  assert.equal(csvEscape(undefined), "");
});

test("csvRow joins fields with commas", () => {
  assert.equal(csvRow(["a", "b", "c"]), "a,b,c");
  assert.equal(csvRow(["x,y", "z"]), '"x,y",z');
});

/* ---------------- bookmarks ---------------- */

test("encodeBookmark round trips every task and pattern pairing", () => {
  for (const task of LAB_TASKS) {
    for (const pattern of ["naive", "hardened"]) {
      const encoded = encodeBookmark({ taskId: task.id, patternId: pattern });
      const decoded = decodeBookmarkHash("#fp=" + encoded);
      assert.deepEqual(decoded, { taskId: task.id, patternId: pattern });
    }
  }
});

test("bookmark encoding uses url safe base64 without padding", () => {
  const encoded = encodeBookmark({ taskId: "support-reply", patternId: "combined" });
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
});

test("decodeBookmarkHash accepts a hash with or without the leading mark", () => {
  const encoded = encodeBookmark({ taskId: "invoice-extract", patternId: "naive" });
  assert.deepEqual(decodeBookmarkHash("#fp=" + encoded), decodeBookmarkHash("fp=" + encoded));
});

test("decodeBookmarkHash rejects an empty payload", () => {
  assert.equal(decodeBookmarkHash("#fp="), null);
  assert.equal(decodeBookmarkHash(""), null);
});

test("decodeBookmarkHash rejects the wrong prefix", () => {
  assert.equal(decodeBookmarkHash("#other=AAAA"), null);
  assert.equal(decodeBookmarkHash("#fp=AAAA"), null);
});

test("decodeBookmarkHash rejects invalid base64url characters", () => {
  assert.equal(decodeBookmarkHash("#fp=!!!***"), null);
});

test("decodeBookmarkHash rejects a non JSON payload", () => {
  const encoded = Buffer.from("not json", "utf8").toString("base64url");
  assert.equal(decodeBookmarkHash("#fp=" + encoded), null);
});

test("decodeBookmarkHash rejects the wrong version", () => {
  const encoded = Buffer.from(JSON.stringify({ v: 2, t: "support-reply", p: "naive" }), "utf8").toString("base64url");
  assert.equal(decodeBookmarkHash("#fp=" + encoded), null);
});

test("decodeBookmarkHash rejects an unknown task id", () => {
  const encoded = Buffer.from(JSON.stringify({ v: 1, t: "no-such-task", p: "naive" }), "utf8").toString("base64url");
  assert.equal(decodeBookmarkHash("#fp=" + encoded), null);
});

test("decodeBookmarkHash rejects an unknown pattern id", () => {
  const encoded = Buffer.from(JSON.stringify({ v: 1, t: "support-reply", p: "mega" }), "utf8").toString("base64url");
  assert.equal(decodeBookmarkHash("#fp=" + encoded), null);
});

test("decodeBookmarkHash rejects non string input", () => {
  for (const bad of [null, undefined, 42, {}, []]) {
    assert.equal(decodeBookmarkHash(bad), null, String(bad));
  }
});

test("decodeBookmarkHash rejects oversized payloads", () => {
  assert.equal(decodeBookmarkHash("#fp=" + "A".repeat(500)), null);
});

test("encodeBookmark returns null for unknown or incomplete states", () => {
  assert.equal(encodeBookmark({ taskId: "ghost", patternId: "naive" }), null);
  assert.equal(encodeBookmark({ taskId: "support-reply" }), null);
  assert.equal(encodeBookmark(null), null);
  assert.equal(encodeBookmark("support-reply"), null);
});

/* ---------------- in page self tests ---------------- */

test("runSelfTests returns at least ten named checks", () => {
  const run = runSelfTests();
  assert.ok(run.total >= 10);
  for (const result of run.results) {
    assert.ok(result.name.length > 5);
    assert.equal(typeof result.ok, "boolean");
  }
});

test("runSelfTests passes fully on the shipped build", () => {
  const run = runSelfTests();
  assert.equal(run.passCount, run.total);
  for (const result of run.results) {
    assert.ok(result.ok, result.name + " -> " + result.detail);
  }
});

test("runSelfTests is deterministic", () => {
  assert.equal(runSelfTests().passCount, runSelfTests().passCount);
});

test("the shared price constant matches the lesson one default", () => {
  assert.equal(PRICE_PER_TOKEN, 0.0000001);
});
