# FirstPrompt Devpost Submission

- [Open the live demo](https://aariv.xyz/firstprompt/)
- [Watch the local demo video](video/demo.mp4)
- [Read the source](https://github.com/draarivpatel-ui/firstprompt)

## 30 second judge walkthrough

Open the live demo and press the 1-click **Run 30s Judge Demo** button above the fold. It loads a realistic teaching scenario into the real simulator, recomputes token cost, next-word uncertainty, a seeded generation and context retention, then fills the live proof card while the lesson controls show the same state. Scroll to lesson six to inspect the prompt lab rubric and adversarial checks.

## Inspiration

Tokenization, temperature, context windows and prompt structure are often introduced as abstract vocabulary. FirstPrompt was built for people meeting those ideas for the first time. The goal was to let them edit text, move controls and see deterministic cause and effect without an account or a network call.

## What it does

FirstPrompt is a six lesson interactive primer. Learners inspect token pieces and illustrative cost, reshape next word probabilities with temperature and top k, compare context truncation strategies, assemble a prompt, inspect uncertainty and retained token evidence, and use a prompt lab with a clarity rubric, coverage checklist, static injection checks and audit exports. Everything is a transparent local simulation rather than a hosted model.

## How we built it

The page uses vanilla HTML, CSS and JavaScript modules. A pure simulator handles tokenization, seeded sampling, context accounting, entropy diagnostics and prompt scoring. The interface renders those calculations with native controls and SVG. Audit briefs use canonical serialization and a SHA-256 tamper detection digest, while strict hash bookmarks restore selected lab views. No server, package install, persistent storage or network call is required.

Artificial intelligence assistance was used during implementation iteration and documentation. Aariv Patel directed the project, reviewed the output and made the final decisions.

## Challenges

The central challenge was explanatory honesty. The tokenizer and bigram table are teaching fixtures, so the copy has to repeat that they do not measure real answer quality. Context truncation needed hard budget behavior for oversized messages. Entropy and sweep calculations needed finite behavior for extreme inputs. The prompt lab also had to separate static text checks from live probing.

## Accomplishments

FirstPrompt keeps every lesson deterministic and inspectable. It exposes calculations rather than hiding them behind a black box, keeps state local, labels teaching fixtures, supports keyboard access and reduced motion, and provides checkable exports for prompt audits. The simulation is explicit about what it can and cannot show.

## What we learned

Small educational models still need careful engineering language. A simplified tokenizer can teach the concept, but only if the interface never implies production fidelity. Deterministic seeds, visible formulas and explicit limits make the lesson more trustworthy than a polished but opaque demo.

## What's next

Test the lessons with novice learners, refine confusing explanations, add more guided exercises and broaden accessibility review. Future versions could include additional tokenization examples and richer prompt practice while preserving the local, transparent simulation boundary.
