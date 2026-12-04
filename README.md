# FirstPrompt

An interactive primer on tokenization, next-word sampling, context limits and prompt assembly. Every result comes from a deterministic local simulator. The tokenizer and bigram table are teaching fixtures, and no hosted model is contacted.

## Demo

- [Open the live demo](https://aariv.xyz/firstprompt/)
- [Watch the local demo video](video/demo.mp4)

## Six lessons

1. Edit text, inspect rule-based token pieces, and calculate cost from an illustrative price you enter.
2. Change temperature and top k, inspect the resulting probabilities, and generate repeatable sentences from a seed.
3. Fill a teaching-sized context window and compare recent, bookends and fixed-summary truncation strategies.
4. Assemble a prompt from role, task, constraints and format, then copy the result.
5. Inspect uncertainty, a real temperature sweep and retained-token comparisons across the same three truncation strategies.
6. Compare five prompt patterns across three tasks in the Prompt Lab: a 0 to 100 clarity rubric, a ten item constraint checklist, token and cost metrics, and six deterministic adversarial stress checks. Export a SHA-256 checksummed audit brief, bookmark views as `#fp=` hashes and run the in-page self tests.

## Computed metrics

- `entropy` normalizes positive finite weights and computes Shannon entropy in bits.
- `entropySupport` computes `2^H`. `distributionDiagnostics` also reports inverse Simpson effective support, top probability and original input mass. An overflowing input mass is `null`; normalized metrics remain finite.
- `temperatureSweep` recomputes actual shaped distributions at each point, with a hard limit of 64 points. The UI selects 4 to 24.
- `topKSweep` is an exported, tested helper for support growth; it is not a separate chart on the page.
- `compareTruncationStrategies` reports kept and dropped messages, token usage and retained original tokens. Summary-stub tokens are not counted as retained conversation.
- System messages and the first user message receive priority only when they fit the hard token cap. Zero and undersized caps omit whole messages and stay within budget. Message identifiers must be unique.
- `rubricScore` grades prompt text on six dimensions adding to at most 100. `coverageReport` measures a ten item checklist. `runAdversarialSuite` checks six injection countermeasures as static text features, not live probes.
- `exportAuditJson`, `exportAuditCsv` and `exportAuditMarkdown` produce a prompt-audit brief carrying an unkeyed SHA-256 tamper-detection digest. `verifyAuditText` recomputes it, CSV cells are formula-injection escaped, and `#fp=` hashes bookmark a task and pattern strictly.

These scores measure this small simulation. They do not measure answer quality or semantic recall. The lab scores written prompt structure, not real model behavior.

## Run and verify

Node 18 or newer, without installing packages.

```bash
npm test
python3 -m http.server 8000
```

Open the server URL. ES module loading requires a static server rather than a file URL.

## Files

- `js/simulator.js` contains the pure engine and analytics.
- `js/prompt-lab.js` contains the rubric, coverage, adversarial and audit engine. `js/prompt-lab-ui.js` wires its section.
- `js/app.js`, `index.html` and `styles.css` contain six lessons and their controls.
- `tests/` covers engine math, invariants, UI wiring and working-tree content.
- `devpost/` contains retrospective draft planning notes.
- `DEVPOST_UPGRADE.md` records the completed repairs.

**403 tests pass, with zero failures or skipped tests.** The displayed hero count is checked against live `node:test` runner counts, including `.js`, `.cjs` and `.mjs` suites.

MIT. See `LICENSE`.
