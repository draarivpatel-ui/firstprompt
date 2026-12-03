# Security policy

## Reporting a vulnerability

Use the private GitHub Security Advisory form at [Report a vulnerability](https://github.com/draarivpatel-ui/firstprompt/security/advisories/new). Do not open a public issue, pull request or discussion with exploit details.

Never include a live secret, token, cookie, private key, victim hostname or proprietary payload in a report. Use synthetic values and redacted transcripts.

## Supported versions

| Version | Status |
| --- | --- |
| latest `main` | Supported |

Security fixes are applied to the latest state of the default branch.

## Scope

This policy covers the static FirstPrompt browser application, deterministic simulator, prompt-audit exports, adversarial teaching checks and URL hash state handling.

In scope:

- A cross-site scripting or HTML injection path through prompt text, simulator output, imported audits or URL hash state.
- A parser or verifier flaw that accepts a tampered checksummed audit as authentic.
- A CSV, JSON, Markdown or HTML export flaw that permits formula injection or script execution when opened.
- A URL hash decoder flaw that bypasses validation, corrupts application state or executes attacker-controlled code.
- A sandbox boundary failure in the deterministic simulator that causes prompt text to execute as code.

Out of scope:

- Browser vulnerabilities, operating system compromise or physical access to the machine.
- The teaching model's intentional simplifications or its documented inability to measure real model behavior.
- Prompt-injection examples that remain inert text and do not cross a browser, export or execution boundary.

## Coordinated disclosure

- Acknowledgment: within 3 business days.
- Initial triage: within 14 calendar days.
- Fix or mitigation target: within 90 calendar days for confirmed reports.
- Coordinated public disclosure: up to 90 days by default, adjusted by mutual agreement when exploitation or user risk requires a different date.
