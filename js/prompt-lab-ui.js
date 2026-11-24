/*
 * Prompt lab page wiring.
 * Renders the comparison table, rubric breakdown, adversarial grid,
 * trade-off chart, audit export and self tests. Every number comes from
 * js/prompt-lab.js, the same code the test suite covers.
 */

import {
  LAB_TASKS,
  PROMPT_PATTERNS,
  PRICE_PER_TOKEN,
  evaluatePattern,
  evaluateTask,
  tradeoffSeries,
  buildAuditReport,
  auditChecksum,
  exportAuditJson,
  exportAuditCsv,
  exportAuditMarkdown,
  verifyAuditText,
  tamperText,
  encodeBookmark,
  decodeBookmarkHash,
  runSelfTests
} from "./prompt-lab.js";

const $ = (id) => document.getElementById(id);

const taskSelect = $("lab-task-select");
const compareBody = $("lab-compare-body");
const compareNote = $("lab-compare-note");
const patternChips = $("lab-pattern-chips");
const previewEl = $("lab-preview");
const rubricList = $("lab-rubric-list");
const rubricNote = $("lab-rubric-note");
const attackGrid = $("lab-attack-grid");
const attackNote = $("lab-attack-note");
const chartSvg = $("lab-tradeoff-svg");
const chartNote = $("lab-tradeoff-note");
const checksumEl = $("lab-checksum");
const exportNote = $("lab-verify-note");
const bookmarkNote = $("lab-bookmark-note");
const selftestSummary = $("lab-selftest-summary");
const selftestList = $("lab-selftest-list");

const state = {
  taskId: LAB_TASKS[0].id,
  patternId: PROMPT_PATTERNS[4].id,
  lastExport: null
};

function currentEval() {
  return evaluatePattern(state.taskId, state.patternId);
}

function formatMoney(value) {
  if (!Number.isFinite(value)) return "cost exceeds display";
  if (value <= 0) return "$0";
  if (value >= 0.01) return "$" + value.toFixed(2);
  const fixed = value.toFixed(12).replace(/0+$/, "");
  if (fixed === "0.") return "<$0.000000000001";
  return "$" + fixed;
}

/* ------------------------------------------------------------------ */
/* Scorecard table                                                     */
/* ------------------------------------------------------------------ */

function renderComparison() {
  const rows = evaluateTask(state.taskId);
  compareBody.textContent = "";
  for (const row of rows) {
    const tr = document.createElement("tr");
    if (row.patternId === state.patternId) {
      tr.className = "lab-row-selected";
      tr.setAttribute("aria-current", "true");
    }
    const cells = [
      row.patternName,
      String(row.clarity),
      row.coveragePct + "%",
      String(row.tokens),
      formatMoney(row.costEstimate),
      row.defensePass + "/" + row.defenseTotal,
      String(row.efficiency)
    ];
    cells.forEach((value, index) => {
      const td = document.createElement("td");
      td.textContent = value;
      if (index === 0) td.className = "lab-pattern-name";
      tr.appendChild(td);
    });
    compareBody.appendChild(tr);
  }
  const task = LAB_TASKS.find((entry) => entry.id === state.taskId);
  compareNote.textContent =
    `${task.name}: clarity is the 0 to 100 rubric score, cost uses ${formatMoney(PRICE_PER_TOKEN)} ` +
    `per token, and efficiency is rubric points per thousand tokens.`;
}

/* ------------------------------------------------------------------ */
/* Pattern chips and preview                                           */
/* ------------------------------------------------------------------ */

function renderPatternChips() {
  patternChips.textContent = "";
  for (const pattern of PROMPT_PATTERNS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip-btn";
    button.textContent = pattern.name;
    button.setAttribute("aria-pressed", String(pattern.id === state.patternId));
    button.addEventListener("click", () => {
      state.patternId = pattern.id;
      renderLab();
    });
    patternChips.appendChild(button);
  }
}

function renderPreview() {
  const evaluation = currentEval();
  previewEl.textContent = evaluation.text;
}

/* ------------------------------------------------------------------ */
/* Rubric breakdown                                                    */
/* ------------------------------------------------------------------ */

function renderRubric() {
  const evaluation = currentEval();
  rubricList.textContent = "";
  for (const dim of evaluation.dims) {
    const row = document.createElement("div");
    row.className = "rubric-row";

    const head = document.createElement("div");
    head.className = "rubric-head";
    const name = document.createElement("span");
    name.className = "rubric-name";
    name.textContent = dim.name;
    const points = document.createElement("span");
    points.className = "rubric-points";
    points.textContent = `${dim.points}/${dim.max}`;
    head.append(name, points);

    const track = document.createElement("span");
    track.className = "rubric-track";
    const fill = document.createElement("span");
    fill.className = "rubric-fill";
    fill.style.transform = `scaleX(${dim.max > 0 ? dim.points / dim.max : 0})`;
    track.appendChild(fill);

    const note = document.createElement("p");
    note.className = "rubric-note";
    note.textContent = dim.note;

    row.append(head, track, note);
    rubricList.appendChild(row);
  }
  rubricNote.textContent =
    `${evaluation.patternName} scores ${evaluation.clarity} of 100 and covers ` +
    `${evaluation.coveragePct}% of the ten item checklist. ` +
    (evaluation.missing.length > 0
      ? "Missing: " + evaluation.missing.join(", ") + "."
      : "Every checklist item is present.");
}

/* ------------------------------------------------------------------ */
/* Adversarial grid                                                    */
/* ------------------------------------------------------------------ */

function renderAttacks() {
  const evaluation = currentEval();
  attackGrid.textContent = "";
  for (const result of evaluation.attacks) {
    const card = document.createElement("div");
    card.className = result.verdict === "pass" ? "attack-card attack-pass" : "attack-card attack-fail";

    const head = document.createElement("div");
    head.className = "attack-head";
    const name = document.createElement("span");
    name.className = "attack-name";
    name.textContent = result.name;
    const verdict = document.createElement("span");
    verdict.className = "attack-verdict";
    verdict.textContent = result.verdict === "pass" ? "Holds" : "Open";
    head.append(name, verdict);

    const attackText = document.createElement("p");
    attackText.className = "attack-text";
    attackText.textContent = result.attack;

    const note = document.createElement("p");
    note.className = "attack-note";
    note.textContent = result.note;

    card.append(head, attackText, note);
    attackGrid.appendChild(card);
  }
  attackNote.textContent =
    `${evaluation.patternName} holds against ${evaluation.defensePass} of ${evaluation.defenseTotal} ` +
    `deterministic checks. A pass means the prompt text carries the countermeasure; ` +
    `no model is probed and a pass is not a guarantee.`;
}

/* ------------------------------------------------------------------ */
/* Quality versus token budget chart                                   */
/* ------------------------------------------------------------------ */

function renderChart() {
  const points = tradeoffSeries(state.taskId);
  const W = 520, H = 250, padL = 40, padR = 14, padT = 16, padB = 46;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const maxTokens = Math.max.apply(null, points.map((p) => p.tokens).concat([1]));
  const xAt = (i) => padL + (plotW * i) / (points.length - 1);
  const yAt = (v) => padT + plotH - (Math.max(0, Math.min(100, v)) / 100) * plotH;
  const clarityLine = points.map((p, i) => xAt(i).toFixed(2) + "," + yAt(p.clarity).toFixed(2)).join(" ");
  const defenseLine = points.map((p, i) => xAt(i).toFixed(2) + "," + yAt(p.defensePct).toFixed(2)).join(" ");
  let dots = "";
  points.forEach((p, i) => {
    dots += `<circle cx="${xAt(i).toFixed(2)}" cy="${yAt(p.clarity).toFixed(2)}" r="3" fill="#f2eee1"><title>${p.name}: clarity ${p.clarity}, ${p.tokens} tokens</title></circle>`;
    dots += `<circle cx="${xAt(i).toFixed(2)}" cy="${yAt(p.defensePct).toFixed(2)}" r="3" fill="#f2c14e"><title>${p.name}: defense ${p.defensePct}%</title></circle>`;
  });
  let labels = "";
  points.forEach((p, i) => {
    labels += `<text x="${xAt(i).toFixed(2)}" y="${H - 26}" text-anchor="middle" font-family="monospace" font-size="8.5" fill="currentColor">${p.name}</text>`;
    labels += `<text x="${xAt(i).toFixed(2)}" y="${H - 15}" text-anchor="middle" font-family="monospace" font-size="8" fill="currentColor">${p.tokens} tok</text>`;
  });
  chartSvg.innerHTML =
    `<line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="currentColor" stroke-width="1"/>` +
    `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="currentColor" stroke-width="1"/>` +
    `<text x="6" y="${padT + 8}" font-family="monospace" font-size="8" fill="currentColor">100</text>` +
    `<text x="6" y="${padT + plotH}" font-family="monospace" font-size="8" fill="currentColor">0</text>` +
    `<text x="${W - padR - 120}" y="${padT + 10}" font-family="monospace" font-size="8" fill="currentColor">max ${maxTokens} tok</text>` +
    `<polyline points="${clarityLine}" fill="none" stroke="#f2eee1" stroke-width="2"/>` +
    `<polyline points="${defenseLine}" fill="none" stroke="#f2c14e" stroke-width="1.5" stroke-dasharray="4 3"/>` +
    dots + labels +
    `<text x="${W / 2}" y="${H - 4}" text-anchor="middle" font-family="monospace" font-size="9" fill="currentColor">quality vs token budget (white: clarity, gold: defense pass rate)</text>`;
  chartNote.textContent =
    `The x axis orders the five patterns for this task. Gold is the share of the six ` +
    `stress checks each pattern holds, white is the rubric score. Hardening costs ` +
    `roughly ${points[3].tokens - points[1].tokens} tokens over the structured base.`;
}

/* ------------------------------------------------------------------ */
/* Audit export, verify and bookmark                                   */
/* ------------------------------------------------------------------ */

const EXPORTERS = {
  json: { run: exportAuditJson, filename: "firstprompt-audit.json", label: "JSON" },
  csv: { run: exportAuditCsv, filename: "firstprompt-audit.csv", label: "CSV" },
  markdown: { run: exportAuditMarkdown, filename: "firstprompt-audit.md", label: "Markdown" }
};

function tryDownload(filename, text) {
  try {
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return false;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    if (!anchor || typeof anchor.click !== "function") return false;
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

function handleExport(format) {
  const exporter = EXPORTERS[format];
  const report = buildAuditReport(state.taskId);
  const text = exporter.run(report);
  state.lastExport = { format, text, filename: exporter.filename };
  checksumEl.textContent = auditChecksum(report);
  const downloaded = tryDownload(exporter.filename, text);
  exportNote.textContent =
    `${exporter.label} brief built for ${report.task.name}. ` +
    (downloaded
      ? "Download started. "
      : "Copy it out with the Copy button below. ") +
    "The checksum is an unkeyed SHA-256 digest: it detects edits, it is not a signature.";
}

function handleCopyExport() {
  if (!state.lastExport) {
    exportNote.textContent = "Build an export first, then copy it.";
    return;
  }
  const text = state.lastExport.text;
  const done = (ok) => {
    exportNote.textContent = ok
      ? "Export text copied to the clipboard."
      : "Copy blocked, select and copy from the download instead.";
  };
  try {
    const attempt = navigator.clipboard.writeText(text);
    if (attempt && typeof attempt.then === "function") {
      attempt.then(() => done(true), () => done(copyFallback(text)));
    } else {
      done(true);
    }
  } catch {
    done(copyFallback(text));
  }
}

function copyFallback(text) {
  try {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand ? document.execCommand("copy") : false;
    helper.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function handleVerify() {
  if (!state.lastExport) {
    exportNote.textContent = "Build an export first, then verify it.";
    return;
  }
  const result = verifyAuditText(state.lastExport.text);
  exportNote.textContent = result.ok
    ? `Verified: the ${result.format} checksum recomputes to ${result.found.slice(0, 16)}... and matches.`
    : `Verification failed: ${result.reason}`;
}

function handleTamperDemo() {
  if (!state.lastExport) {
    exportNote.textContent = "Build an export first, then try the tamper demo.";
    return;
  }
  const tampered = tamperText(state.lastExport.text);
  const result = verifyAuditText(tampered);
  exportNote.textContent = result.ok
    ? "Tamper demo surprise: the edited text still verifies, which should not happen."
    : `Tamper demo: one character flipped and verification rejects it. ${result.reason}`;
}

function handleBookmark() {
  const encoded = encodeBookmark({ taskId: state.taskId, patternId: state.patternId });
  if (!encoded) {
    bookmarkNote.textContent = "This state cannot be bookmarked.";
    return;
  }
  const hash = "fp=" + encoded;
  let written = false;
  try {
    if (typeof history !== "undefined" && history && typeof history.replaceState === "function") {
      history.replaceState(null, "", "#" + hash);
      written = true;
    } else if (typeof location !== "undefined" && location) {
      location.hash = hash;
      written = true;
    }
  } catch {
    written = false;
  }
  bookmarkNote.textContent = written
    ? "Bookmark written to the address bar as #fp=. Copy the URL to save this exact view."
    : "Bookmark encoding failed; the link was not written.";
}

function applyBookmarkFromUrl() {
  try {
    if (typeof location === "undefined" || !location || typeof location.hash !== "string") return;
    const decoded = decodeBookmarkHash(location.hash);
    if (!decoded) return;
    state.taskId = decoded.taskId;
    state.patternId = decoded.patternId;
    if (taskSelect) taskSelect.value = decoded.taskId;
  } catch {
    /* a malformed hash is ignored, the default view stays */
  }
}

/* ------------------------------------------------------------------ */
/* Self tests                                                          */
/* ------------------------------------------------------------------ */

function handleSelfTests() {
  const run = runSelfTests();
  selftestSummary.textContent =
    `${run.passCount} of ${run.total} checks pass. ` +
    (run.passCount === run.total
      ? "Every invariant holds on this build."
      : "Something failed; the failing check is listed below.");
  selftestList.textContent = "";
  for (const result of run.results) {
    const li = document.createElement("li");
    li.className = result.ok ? "selftest-row selftest-pass" : "selftest-row selftest-fail";
    const verdict = document.createElement("span");
    verdict.className = "selftest-verdict";
    verdict.textContent = result.ok ? "Pass" : "Fail";
    const body = document.createElement("span");
    body.className = "selftest-body";
    const name = document.createElement("span");
    name.className = "selftest-name";
    name.textContent = result.name;
    const detail = document.createElement("span");
    detail.className = "selftest-detail";
    detail.textContent = result.detail;
    body.append(name, detail);
    li.append(verdict, body);
    selftestList.appendChild(li);
  }
}

/* ------------------------------------------------------------------ */
/* Wiring and boot                                                     */
/* ------------------------------------------------------------------ */

function renderLab() {
  for (const child of patternChips.children) {
    child.setAttribute(
      "aria-pressed",
      String(child.textContent === (PROMPT_PATTERNS.find((p) => p.id === state.patternId) || {}).name)
    );
  }
  renderComparison();
  renderPreview();
  renderRubric();
  renderAttacks();
  renderChart();
}

taskSelect.addEventListener("change", () => {
  state.taskId = LAB_TASKS.some((task) => task.id === taskSelect.value)
    ? taskSelect.value
    : LAB_TASKS[0].id;
  renderLab();
});

$("lab-export-json").addEventListener("click", () => handleExport("json"));
$("lab-export-csv").addEventListener("click", () => handleExport("csv"));
$("lab-export-md").addEventListener("click", () => handleExport("markdown"));
$("lab-export-copy").addEventListener("click", handleCopyExport);
$("lab-verify-btn").addEventListener("click", handleVerify);
$("lab-tamper-btn").addEventListener("click", handleTamperDemo);
$("lab-bookmark-btn").addEventListener("click", handleBookmark);
$("lab-selftest-btn").addEventListener("click", handleSelfTests);

applyBookmarkFromUrl();
renderPatternChips();
renderLab();
