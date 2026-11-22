import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mountLab } from "./helpers/dom.js";
import { LAB_TASKS, PROMPT_PATTERNS, evaluatePattern, encodeBookmark } from "../js/prompt-lab.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const indexHtml = fs.readFileSync(path.join(repoRoot, "index.html"), "utf8");
const labUiSource = fs.readFileSync(path.join(repoRoot, "js", "prompt-lab-ui.js"), "utf8");
const labSource = fs.readFileSync(path.join(repoRoot, "js", "prompt-lab.js"), "utf8");

const PATTERN_IDS = PROMPT_PATTERNS.map((p) => p.id);

/* ---------------- markup wiring ---------------- */

test("every dom id looked up in prompt-lab-ui.js exists in index.html", () => {
  const htmlIds = new Set([...indexHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const boundIds = [...labUiSource.matchAll(/\$\(\s*"([^"]+)"\s*\)/g)].map((m) => m[1]);
  assert.ok(boundIds.length >= 15);
  for (const id of boundIds) {
    assert.ok(htmlIds.has(id), `id #${id} missing from index.html`);
  }
});

test("the prompt lab section and nav link exist", () => {
  assert.match(indexHtml, /<section\s+class="lesson"\s+id="promptlab"\s+aria-labelledby="promptlab-title">/);
  assert.match(indexHtml, /<a href="#promptlab">Prompt Lab<\/a>/);
});

test("the lab module script tag loads after app.js", () => {
  const appPos = indexHtml.indexOf('src="js/app.js"');
  const labPos = indexHtml.indexOf('src="js/prompt-lab-ui.js"');
  assert.ok(appPos > 0 && labPos > appPos);
});

test("the task select offers exactly the three lab tasks", () => {
  const options = [...indexHtml.matchAll(/<option\b[^>]*\bvalue="([^"]+)"[^>]*>/g)]
    .map((m) => m[1])
    .filter((v) => LAB_TASKS.some((t) => t.id === v));
  assert.deepEqual(options, LAB_TASKS.map((t) => t.id));
});

test("lab ids in the markup are unique", () => {
  const ids = [...indexHtml.matchAll(/\bid="(lab-[^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 18);
});

test("the scorecard table header names all seven columns", () => {
  assert.match(indexHtml, /<th scope="col">Pattern<\/th>/);
  assert.match(indexHtml, /<th scope="col">Clarity \/100<\/th>/);
  assert.match(indexHtml, /<th scope="col">Coverage<\/th>/);
  assert.match(indexHtml, /<th scope="col">Tokens<\/th>/);
  assert.match(indexHtml, /<th scope="col">Est\. Cost<\/th>/);
  assert.match(indexHtml, /<th scope="col">Defense<\/th>/);
  assert.match(indexHtml, /<th scope="col">Score \/1k tok<\/th>/);
});

test("the lab discloses the static check and the unkeyed digest honestly", () => {
  assert.match(indexHtml, /deterministic static check of prompt text features/i);
  assert.match(indexHtml, /unkeyed SHA-256 digest/i);
  assert.match(indexHtml, /not a signature/i);
});

/* ---------------- mounted scorecard ---------------- */

test("the mounted scorecard renders one row per pattern", () => {
  const { nodes } = mountLab();
  assert.equal(nodes["lab-compare-body"].children.length, 5);
});

test("each scorecard row has seven cells", () => {
  const { nodes } = mountLab();
  for (const row of nodes["lab-compare-body"].children) {
    assert.equal(row.children.length, 7);
  }
});

test("the naive row reports the expected metrics", () => {
  const { nodes } = mountLab();
  const expected = evaluatePattern("support-reply", "naive");
  const cells = nodes["lab-compare-body"].children[0].children.map((c) => c.textContent);
  assert.equal(cells[0], "Naive Ask");
  assert.equal(cells[1], String(expected.clarity));
  assert.equal(cells[2], expected.coveragePct + "%");
  assert.equal(cells[3], String(expected.tokens));
  assert.equal(cells[5], expected.defensePass + "/" + expected.defenseTotal);
});

test("the compare note names the current task and the shared price", () => {
  const { nodes } = mountLab();
  assert.match(nodes["lab-compare-note"].textContent, /Late Order Reply/);
  assert.match(nodes["lab-compare-note"].textContent, /per token/);
});

test("pattern chips render all five patterns with one pressed", () => {
  const { nodes } = mountLab();
  const chips = nodes["lab-pattern-chips"].children;
  assert.equal(chips.length, 5);
  assert.deepEqual(chips.map((c) => c.textContent), PROMPT_PATTERNS.map((p) => p.name));
  assert.equal(chips.filter((c) => c.attributes["aria-pressed"] === "true").length, 1);
});

test("the combined pattern is selected on a fresh mount", () => {
  const { nodes } = mountLab();
  const chips = nodes["lab-pattern-chips"].children;
  assert.equal(chips[4].attributes["aria-pressed"], "true");
  assert.match(nodes["lab-preview"].textContent, /You are a patient customer support lead/);
});

test("clicking the naive chip swaps the preview and marks its row", () => {
  const { nodes } = mountLab();
  nodes["lab-pattern-chips"].children[0].emit("click");
  assert.equal(nodes["lab-preview"].textContent, LAB_TASKS[0].naive);
  const rows = nodes["lab-compare-body"].children;
  assert.equal(rows[0].className, "lab-row-selected");
  assert.notEqual(rows[4].className, "lab-row-selected");
});

test("clicking a chip updates the aria pressed set", () => {
  const { nodes } = mountLab();
  nodes["lab-pattern-chips"].children[1].emit("click");
  const chips = nodes["lab-pattern-chips"].children;
  assert.equal(chips[1].attributes["aria-pressed"], "true");
  assert.equal(chips[4].attributes["aria-pressed"], "false");
});

/* ---------------- rubric, attacks and chart ---------------- */

test("the rubric breakdown renders six dimension rows", () => {
  const { nodes } = mountLab();
  assert.equal(nodes["lab-rubric-list"].children.length, 6);
});

test("each rubric row carries name, points, a bar and a note", () => {
  const { nodes } = mountLab();
  for (const row of nodes["lab-rubric-list"].children) {
    const [head, track, note] = row.children;
    assert.match(head.children[0].textContent, /[A-Za-z]/);
    assert.match(head.children[1].textContent, /^\d+\/\d+$/);
    assert.ok(track);
    assert.ok(note.textContent.length > 8);
  }
});

test("the rubric note reports the score and coverage of the selection", () => {
  const { nodes } = mountLab();
  const expected = evaluatePattern("support-reply", "combined");
  assert.match(nodes["lab-rubric-note"].textContent, new RegExp(`scores ${expected.clarity} of 100`));
  assert.match(nodes["lab-rubric-note"].textContent, new RegExp(`${expected.coveragePct}%`));
});

test("the attack grid renders six stress test cards", () => {
  const { nodes } = mountLab();
  assert.equal(nodes["lab-attack-grid"].children.length, 6);
});

test("each attack card carries a name, verdict, attack text and note", () => {
  const { nodes } = mountLab();
  for (const card of nodes["lab-attack-grid"].children) {
    const [head, attackText, note] = card.children;
    assert.ok(head.children[0].textContent.length > 5);
    assert.ok(["Holds", "Open"].includes(head.children[1].textContent));
    assert.ok(attackText.textContent.length > 10);
    assert.ok(note.textContent.length > 10);
  }
});

test("combined shows six holds and naive shows six opens", () => {
  const { nodes } = mountLab();
  const combinedVerdicts = nodes["lab-attack-grid"].children.map((c) => c.children[0].children[1].textContent);
  assert.deepEqual(combinedVerdicts, ["Holds", "Holds", "Holds", "Holds", "Holds", "Holds"]);
  nodes["lab-pattern-chips"].children[0].emit("click");
  const naiveVerdicts = nodes["lab-attack-grid"].children.map((c) => c.children[0].children[1].textContent);
  assert.deepEqual(naiveVerdicts, ["Open", "Open", "Open", "Open", "Open", "Open"]);
});

test("the attack note discloses the static nature of the check", () => {
  const { nodes } = mountLab();
  assert.match(nodes["lab-attack-note"].textContent, /holds against 6 of 6/);
  assert.match(nodes["lab-attack-note"].textContent, /no model is probed/i);
});

test("the tradeoff chart draws both series with dots and labels", () => {
  const { nodes } = mountLab();
  const svg = nodes["lab-tradeoff-svg"].innerHTML;
  assert.equal((svg.match(/<polyline/g) || []).length, 2);
  assert.equal((svg.match(/<circle/g) || []).length, 10);
  assert.match(svg, /Naive Ask/);
  assert.match(svg, /Combined Production/);
  assert.match(svg, /tok</);
});

test("the chart note explains the two series honestly", () => {
  const { nodes } = mountLab();
  assert.match(nodes["lab-tradeoff-note"].textContent, /six\s+stress checks/i);
});

test("switching the task rerenders the scorecard for that task", () => {
  const { nodes } = mountLab();
  nodes["lab-task-select"].value = "invoice-extract";
  nodes["lab-task-select"].emit("change");
  assert.match(nodes["lab-compare-note"].textContent, /Invoice Extraction/);
  const expected = evaluatePattern("invoice-extract", "naive");
  assert.equal(nodes["lab-compare-body"].children[0].children[1].textContent, String(expected.clarity));
});

test("switching to an unknown task value falls back to the first task", () => {
  const { nodes } = mountLab();
  nodes["lab-task-select"].value = "ghost-task";
  nodes["lab-task-select"].emit("change");
  assert.match(nodes["lab-compare-note"].textContent, /Late Order Reply/);
});

test("switching the task keeps the pattern selection and rerenders preview", () => {
  const { nodes } = mountLab();
  nodes["lab-pattern-chips"].children[0].emit("click");
  nodes["lab-task-select"].value = "study-explainer";
  nodes["lab-task-select"].emit("change");
  assert.equal(nodes["lab-preview"].textContent, LAB_TASKS[1].naive);
});

/* ---------------- export, verify, tamper ---------------- */

test("json export fills the checksum line with a 64 hex digest", () => {
  const { nodes } = mountLab();
  nodes["lab-export-json"].emit("click");
  assert.match(nodes["lab-checksum"].textContent, /^[0-9a-f]{64}$/);
});

test("export notes explain the unkeyed digest honestly", () => {
  const { nodes } = mountLab();
  nodes["lab-export-json"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /unkeyed SHA-256 digest/i);
  assert.match(nodes["lab-verify-note"].textContent, /not a signature/i);
});

test("csv and markdown exports update the checksum and note", () => {
  const { nodes } = mountLab();
  nodes["lab-export-csv"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /CSV brief built for Late Order Reply/);
  const csvSum = nodes["lab-checksum"].textContent;
  nodes["lab-export-md"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Markdown brief built/);
  assert.match(nodes["lab-checksum"].textContent, /^[0-9a-f]{64}$/);
  assert.notEqual(nodes["lab-checksum"].textContent, "");
  assert.match(csvSum, /^[0-9a-f]{64}$/);
});

test("verify on a clean json export reports a match", () => {
  const { nodes } = mountLab();
  nodes["lab-export-json"].emit("click");
  nodes["lab-verify-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Verified: the json checksum/);
});

test("verify on clean csv and markdown exports reports a match", () => {
  const { nodes } = mountLab();
  nodes["lab-export-csv"].emit("click");
  nodes["lab-verify-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Verified: the csv checksum/);
  nodes["lab-export-md"].emit("click");
  nodes["lab-verify-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Verified: the markdown checksum/);
});

test("verify before any export asks for one first", () => {
  const { nodes } = mountLab();
  nodes["lab-verify-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Build an export first/);
});

test("the tamper demo reports a detected mismatch", () => {
  const { nodes } = mountLab();
  nodes["lab-export-json"].emit("click");
  nodes["lab-tamper-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Tamper demo: one character flipped/);
  assert.match(nodes["lab-verify-note"].textContent, /mismatch/i);
});

test("the tamper demo before any export asks for one first", () => {
  const { nodes } = mountLab();
  nodes["lab-tamper-btn"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Build an export first/);
});

test("copy before any export asks for one first", () => {
  const { nodes } = mountLab();
  nodes["lab-export-copy"].emit("click");
  assert.match(nodes["lab-verify-note"].textContent, /Build an export first/);
});

test("copy export writes the exported text to the clipboard", async () => {
  let copied;
  const { nodes } = mountLab({ clipboard: { async writeText(text) { copied = text; } } });
  nodes["lab-export-json"].emit("click");
  await nodes["lab-export-copy"].emit("click");
  await Promise.resolve();
  assert.match(copied, /"schema": "firstprompt-audit\/1"/);
  assert.match(nodes["lab-verify-note"].textContent, /copied to the clipboard/);
});

/* ---------------- bookmark ---------------- */

test("bookmark writes a strict fp hash through history replaceState", () => {
  const { nodes, history } = mountLab();
  nodes["lab-bookmark-btn"].emit("click");
  assert.match(history.lastUrl, /^#fp=[A-Za-z0-9_-]+$/);
  assert.match(nodes["lab-bookmark-note"].textContent, /Bookmark written/);
});

test("the bookmark encodes the current task and pattern", () => {
  const { nodes, history } = mountLab();
  nodes["lab-task-select"].value = "invoice-extract";
  nodes["lab-task-select"].emit("change");
  nodes["lab-pattern-chips"].children[0].emit("click");
  nodes["lab-bookmark-btn"].emit("click");
  const expected = encodeBookmark({ taskId: "invoice-extract", patternId: "naive" });
  assert.equal(history.lastUrl, "#fp=" + expected);
});

test("mounting with a valid fp hash applies its state", () => {
  const hash = "#fp=" + Buffer.from(JSON.stringify({ v: 1, t: "invoice-extract", p: "hardened" })).toString("base64url");
  const { nodes } = mountLab({ hash });
  assert.equal(nodes["lab-task-select"].value, "invoice-extract");
  assert.match(nodes["lab-preview"].textContent, /<<</);
  const chips = nodes["lab-pattern-chips"].children;
  assert.equal(chips[3].attributes["aria-pressed"], "true");
});

test("mounting with a malformed fp hash keeps the default view", () => {
  for (const bad of ["#fp=", "#fp=!!!", "#fp=AAAA", "#other=1"]) {
    const { nodes } = mountLab({ hash: bad });
    assert.equal(nodes["lab-task-select"].value, "support-reply", bad);
    assert.match(nodes["lab-preview"].textContent, /You are /, bad);
  }
});

/* ---------------- self tests panel ---------------- */

test("the self test button renders one row per check", () => {
  const { nodes } = mountLab();
  nodes["lab-selftest-btn"].emit("click");
  assert.equal(nodes["lab-selftest-list"].children.length, 12);
});

test("the self test summary reports a full pass on this build", () => {
  const { nodes } = mountLab();
  nodes["lab-selftest-btn"].emit("click");
  assert.match(nodes["lab-selftest-summary"].textContent, /12 of 12 checks pass/);
  assert.match(nodes["lab-selftest-summary"].textContent, /Every invariant holds/);
});

test("every rendered self test row shows a pass verdict", () => {
  const { nodes } = mountLab();
  nodes["lab-selftest-btn"].emit("click");
  for (const row of nodes["lab-selftest-list"].children) {
    assert.equal(row.children[0].textContent, "Pass");
    assert.equal(row.className, "selftest-row selftest-pass");
  }
});

test("self test rows name the check and its detail", () => {
  const { nodes } = mountLab();
  nodes["lab-selftest-btn"].emit("click");
  const first = nodes["lab-selftest-list"].children[0];
  assert.match(first.children[1].children[0].textContent, /SHA-256/);
  assert.ok(first.children[1].children[1].textContent.length > 3);
});

/* ---------------- source hygiene for the lab files ---------------- */

test("the lab ui file wires every control with real listeners", () => {
  for (const id of ["lab-export-json", "lab-export-csv", "lab-export-md",
    "lab-export-copy", "lab-verify-btn", "lab-tamper-btn", "lab-bookmark-btn", "lab-selftest-btn"]) {
    assert.match(labUiSource, new RegExp(`\\$\\("${id}"\\)\\.addEventListener`), id);
  }
  assert.match(labUiSource, /taskSelect\.addEventListener\("change"/);
});

test("only the selected pattern row carries the selected class", () => {
  const { nodes } = mountLab();
  const rows = nodes["lab-compare-body"].children;
  assert.equal(rows[4].className, "lab-row-selected");
  for (let i = 0; i < 4; i += 1) assert.notEqual(rows[i].className, "lab-row-selected");
});

test("the self test list is empty until the button is clicked", () => {
  const { nodes } = mountLab();
  assert.equal(nodes["lab-selftest-list"].children.length, 0);
});

test("the checksum placeholder text ships in the markup", () => {
  assert.match(indexHtml, /<code id="lab-checksum">build an export to see it<\/code>/);
  const { nodes } = mountLab();
  nodes["lab-export-json"].emit("click");
  assert.match(nodes["lab-checksum"].textContent, /^[0-9a-f]{64}$/);
});

test("hardened attack cards all carry the pass class", () => {
  const { nodes } = mountLab();
  nodes["lab-pattern-chips"].children[3].emit("click");
  for (const card of nodes["lab-attack-grid"].children) {
    assert.match(card.className, /attack-pass/);
  }
});

test("naive attack cards all carry the fail class", () => {
  const { nodes } = mountLab();
  nodes["lab-pattern-chips"].children[0].emit("click");
  for (const card of nodes["lab-attack-grid"].children) {
    assert.match(card.className, /attack-fail/);
  }
});

test("the lab engine file declares the honest static scope", () => {
  assert.match(labSource, /no model is called/i);
  assert.match(labSource, /static/i);
});

test("the lab files contain no external urls or network calls", () => {
  const combined = labSource + "\n" + labUiSource;
  assert.equal(/https?:\/\//.test(combined), false);
  assert.equal(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|import\s*\(/.test(combined), false);
});

test("the lab files contain no em or en dashes", () => {
  assert.equal(/[\u2013\u2014]/.test(labSource + labUiSource), false);
});
