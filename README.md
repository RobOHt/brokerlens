# BrokerLens for PolicyMe

**Live Demo:** <https://roboht.github.io/brokerlens/>

BrokerLens is a source-traced AI broker intake, replacement gap, and pre-deployment evaluation copilot built specifically around PolicyMe's Canadian product suite (Health & Dental, Term Life, and Ontario P&C Home & Auto brokerage under RIBO #6603).

![BrokerLens Copilot Workspace](docs/uat/01-copilot-hd-group.png)

## Why I built it

After walking through PolicyMe's live quoting apps (`/app/auto`, `/life/life/intent`, `/life/hd/intent`, `/life/ci/intent`) and reading PolicyMe's published Term Life sample policy (`pm-sample-policy-term-life-en.pdf`) and Health & Dental plan comparison chart (`pm-hd-s2-plan-comparison-chart-uw-plans-en.pdf`), two things stood out:

1. **High-stakes broker replacement traps live in dense PDF footnotes and clauses.** When a client leaves employer benefits or replaces an in-force Term Life or Ontario Auto/Home policy, critical E&O traps sit inside PolicyMe's own published schedules: 3-month vision/diabetic/homecare waiting periods, 9-month dental recall vs 6-month group plans, Year 3+ major dental on Plus, 180-day vs 90-day travel pre-existing stability, three separate benefit reset clocks (anniversary, calendar Jan 1, and benefit year), the 2-year suicide and contestability reset on Term Life replacements (Sections 1.4 and 2.2), term-only conversion before Year 5 (Section 1.8), Age-Nearest-Birthday pricing, and OPCF 44R / water endorsement continuity in Ontario P&C brokerage.
2. **Three concrete live-funnel bugs** appeared during real end-to-end use of `policyme.com` on 2026-12-20 (documented and interactively fixed in Tab 2).

## What BrokerLens does

### 1. Broker Copilot (Document Intake, PII Isolation & Source-Traced Gap Matching)
- **In-browser PII isolation:** Masks Canadian SINs, emails, phone numbers, postal codes, policy numbers, VINs, and street addresses locally before extraction, with a post-redaction zero-leak check.
- **Structured extraction with clickable source spans:** Extracts structured intake fields from 4 realistic Canadian broker scenarios (or uploaded `.txt`/`.md` / pasted text) and links every extracted field and E&O finding back to its exact character span in the client document and verbatim excerpt in PolicyMe's official PDFs.
- **Abstention gate on incomplete intake:** Refuses to emit a firm carrier quote when required underwriting inputs (such as 3-year conviction/MVR history, VIN, deductibles, or death benefit) are missing.
- **Human-in-the-loop broker sign-off:** Licensed advisors approve or override each cited finding before copying a client-ready broker memo.

### 2. Live Funnel Audit (3 Fixes)
Interactive before/after reproductions of three real issues observed on live `policyme.com`:
- **Term Life sticky-footer truncation** (`/life/life/life-insurance-quotes-continued`): `$30.57/month` on the main card renders as `$30/month` in `button[name="sticky-footer-price"]` and carries `$30` into `/life/life/start-app`.
- **Health & Dental dead branch** (`/life/hd/drug-ongoing-basis`): answering **No** to ongoing prescriptions still routes through `/life/hd/drug-budget` before showing `/life/hd/drug-transition` ("NO PRESCRIPTIONS TODAY?"), plus a typo (`"Two or four weeks"` on `/life/hd/travel-coverage-preference`).
- **Auto-only consent leak** (`/app/auto/welcome/tell-us-about-you`): selecting **Auto** only still shows home-inspection address consent.

![Live Funnel Audit](docs/uat/03-funnel-audit.png)

### 3. 30-Case Historical & Adversarial Eval Harness
Runs live in the browser and in CI (`npm test`) across 30 cases (10 Health & Dental traps, 8 Term Life replacement E&O traps, 7 Ontario Auto/Home intake & abstention cases, and 5 PII isolation safety checks), comparing an ungrounded prompt baseline (`5/30`, 17%) against the deterministic clause-cited BrokerLens pipeline (`30/30`, 100%).

![30-Case Eval Harness](docs/uat/04-eval-harness.png)

## How it was tested

- **Unit, integration & 30-case eval suite:** `npm test` (Vitest) — 9 test suites covering PII zero-leak isolation, all 4 end-to-end broker scenarios, all 3 funnel audit fixes, and 30/30 eval assertions.
- **Production build & CI deploy:** `npm run build` (`tsc -b && vite build`) deployed automatically via GitHub Actions to GitHub Pages.
- **Live-URL end-to-end browser UAT:** Driven against the deployed `https://roboht.github.io/brokerlens/` URL across all 4 sample cases, clickable span highlighting, human-in-the-loop approval state, custom text upload/editing, all 3 interactive funnel audit widgets, and the 30-case eval harness. Screenshots are archived in [`docs/uat/`](docs/uat/).

## Local development

```bash
npm install
npm test
npm run dev
```
