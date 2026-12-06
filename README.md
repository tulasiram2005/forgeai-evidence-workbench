# ForgeAI Evidence Workbench

[Open the live workbench](https://forgeai-evidence-workbench.onrender.com/) · [Watch the recorded walkthrough, 3 min 41 sec](https://forgeai-evidence-workbench.onrender.com/demo/forgeai-walkthrough.mp4) · [Browse the complete implementation](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/reviewer-evidence-integrity)

ForgeAI turns a brief and a document folder into a runnable document agent. The factory writes requirements, selects tools, builds a passage index, generates test questions and records how the agent answered them. Reviewers can inspect the exact passage behind an answer, remove its source, or change a policy and compare the results.

The public release is an **evidence-review workbench**. Exact inventory lookups work on supported CSV layouts. Reliability on unfamiliar, naturally phrased questions remains limited. The benchmarks below show how often the agent retrieved a supported answer and how often it withheld one.

## Problem and approach

A team can turn a policy folder into a confident but incorrect answer simply by retrieving a passage on the right topic. ForgeAI makes that failure inspectable. The same brief that selects the agent’s tools also sets its scope. Each build retains the generated tests, cited passages and failed cases. Withdrawing a cited document tests whether another source independently supports the answer. Replaying the same questions after a policy revision reveals which decisions changed.

## Try the live demo with your own data

Open **New build**. Enter the brief “Help the repair desk look up inventory records in the stock register.” Under **Paste a document**, name the document `stock.csv` and paste the following text. Choose **Compile and evaluate**, then **Test the agent**.

```csv
asset ID,drawer,finish
BX-017,"West, upper",matte
BX-0170,South,polished
BX-044,North,satin
BX-044,East,satin
```

| Ask the agent | What to check |
| --- | --- |
| What is the drawer for BX-017? | The answer is **West, upper**. Its citation identifies the row for BX-017. |
| What is the drawer for BX-0170? | The answer is **South**. The final zero changes which row matches. |
| What is the drawer for BX-044? | The agent asks for clarification and shows the two matching rows. |
| What is the price for BX-017? | The agent refuses because the file has no price field. **Search passages by meaning** displays related excerpts separately. |

To verify source dependence, change **West, upper** to **Vault** in a new build and repeat the first question. The answer and cited row should both change. In the bundled shore workspace, **Remove a source** and **Change a policy** demonstrate the corresponding audit and revision views. Download the dossier before closing a custom build. Browser intake accepts TXT, Markdown and CSV. Use the CLI for PDF and DOCX.

## Evidence review and source verification

From a clone, run `git switch reviewer-evidence-integrity` to select this development branch. Run `node scripts/reviewer-integrity.mjs` to replay a deliberately altered quotation and a duplicate-source experiment. The document reviewer verifies cited passage IDs, filenames and quoted text even when the reviewer omits an expected filename. A matching quotation establishes provenance; a human reviewer must still decide whether it answers the question in context.

The review branch combines lexical and semantic suggestions into one list after a refusal. The case ledger labels generated-test scores separately from the frozen unfamiliar-document verdict. The mobile intake and source audit have additional space around their actions. Run the local web interface below to inspect this revision.

### Why the agent withheld an answer

New evidence-first browser runs explain when a lookup matched zero or several eligible topic labels. The runner and ledger show the decision alongside related passages. Older receipts display the evidence recorded at the time.

An exploratory comparison on 315 previously inspected questions replaced only the final exact-label refusal with the first eligible suggested passage. This recovered 20 correct answers and introduced 95 additional false answers on 105 near misses. The relaxed rule failed the safety criterion and stays outside the product. Reproduce with `node scripts/withholding-study.mjs` after local setup. [Paired case results](evidence/post-submission/withholding-study.json)

### Run a private first-pass trial

Have the document owner prepare a JSON array of questions and expectations before inspecting any answers. Each entry uses `question`, `status` (one of `answered`, `refused`, or `clarify`), and optional `source`. Answered cases also require `facts`, an array of phrases the cited evidence should support. Keep these files outside the repository when working with private material.

```sh
node cli.mjs review definition.json private-cases.json --trial-dir first-trial
```

The command reserves a new directory before running the questions. An existing directory stops the run. A completed trial writes `receipt.json` even when individual questions fail. An interrupted trial can leave a directory without a final receipt. The receipt includes separate counts by expected outcome, individual execution errors, all returned answers, and SHA-256 fingerprints of the definition and validated question set. A failing case or execution error yields exit code 2. The browser’s Blind review tab displays the same counts and can export its receipt. Human adjudication is still needed for meaning, exceptions and unsupported extra claims.

Run `node cli.mjs audit-chain DEFINITION.json 'Your question'` on a local document agent. Each round records the response and removes all sources cited in that round before asking again. A duplicate-policy example answers from the desk note, then from the handover, and finally refuses after both are withdrawn. This is one observed removal sequence. It does not enumerate all possible source combinations. [Example receipt](evidence/reviewer-integrity/result.json)

## System architecture

```mermaid
flowchart TD
    Brief["Brief and source files"] --> B["Browser intake and Web Worker"]
    Brief --> C["Node CLI and structured document reader"]
    C --> Intake["Inspect topics, scope gaps and tool permissions"]
    B --> Intake
    C -.-> Model["Optional local generation through Ollama or llama.cpp"]
    Model -.-> Factory["Compile definition and generate source-linked cases"]
    Intake --> Factory
    Factory --> Eval["Evaluate candidates on tuning and validation cases"]
    Eval --> Judge["Check status, required facts and citations"]
    Judge -->|Candidate adjustment within budget| Eval
    Judge --> Release["Retain candidate and score frozen test slice"]
    Release --> Files["Definition, scorecards, failures and build receipt"]
    Files --> Runner["Generic browser or CLI runner"]
    Runner --> Answer["Cited answer, clarification or refusal"]
    Answer --> Audit["Review sources, withdraw evidence or compare revisions"]
    Answer -.-> Search["Optional browser passage search after refusal"]
    Search --> Pointers["Group original passages by source and passage ID"]
    Audit --> Chain["Repeat after withdrawing cited sources"]
    Files --> Trial["Private first-pass expectations and frozen input hashes"]
    Trial --> Review["Check quoted text, passage ID and expected facts"]
    Review --> Receipt["Export per-case verdicts and errors"]
    Release --> Ledger["Show build scores alongside the separate frozen benchmark"]
    Files -.-> Labs["CLI experiments: paired agents and policy scenarios"]
```

**Runtime.** The web application is static HTML, CSS and JavaScript modules hosted on Render. A Web Worker compiles custom builds in the browser. Optional passage search loads the bundled MiniLM encoder and WebAssembly runtime from the same host. It combines lexical and dense ranks and presents original passages for inspection. Search results do not receive answer credit.

**Factory.** The CLI runs on Node.js. Python extracts PDF text with pypdf and reads DOCX structure. The compiler preserves source identifiers, Markdown headings and CSV columns. The registry includes CSV lookup, bounded arithmetic, current date and connected CLI weather lookup. A tool listed in a definition still requires support in the selected runtime. The CLI can use a local model for generation or run deterministically. [Compiler](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/public/engine.mjs) · [Document intake](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/documents.mjs) · [Browser retrieval](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/public/browser-minilm.mjs)

## Local setup and first build

Use Git, Node.js 22 or later, npm and Python 3.10 or later with `venv` and pip. The following macOS/Linux commands check out the complete implementation used by the examples. The hosted pilot serves the entry page from [release 601446c](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/601446c). Use that revision instead to inspect deployed behavior.

```sh
git clone https://github.com/tulasiram2005/forgeai-evidence-workbench.git
cd forgeai-evidence-workbench
git switch reviewer-evidence-integrity
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-pdf.txt
npm test
```

Build the example with a fresh output directory. This path needs no model service, API key or network after setup.

```sh
node cli.mjs forge --no-llm --brief examples/repair-desk/brief.txt --docs examples/repair-desk/docs --out runs/repair
node cli.mjs ask runs/repair/definition.json 'What is the drawer for BX-017?'
node cli.mjs audit runs/repair/definition.json 'What is the drawer for BX-017?'
```

Read `runs/repair/FINAL.md` for the verdict and limitations. Inspect `requirements.json`, `definition.json`, `evals.json`, `iterations.json`, `report.json` and `receipt.json` for the underlying requirements, cases, scores and source hashes. For a second run, choose a new output path.

**Local web interface.** Run `npm start` and open [the local workbench](http://127.0.0.1:8417). For optional local question and prompt generation, start Ollama, run `ollama pull qwen2.5:1.5b`, and repeat the forge command without `--no-llm` using a new output directory. Inspect the build notice and report to see which backend actually ran.

## Reproduce the functional checks

Run these commands from the complete implementation checkout with the virtual environment active.

| Command | Behavior exercised |
| --- | --- |
| `npm test` | Runtime regression tests followed by judge stress controls on frozen development suites. |
| `node scripts/repair-desk.mjs` | Compiles real files, compares CLI and browser-handler outputs, checks ambiguous and missing records, edits a value and removes its source. |
| `node scripts/brief-contrast.mjs` | Builds procurement and policy agents over identical files. Tests their permitted actions and deliberately corrupts a tool grant in each direction. CLI rehearsal. |
| `node scripts/scenario-rehearsal.mjs` | Exercises a single conversational request against structured Markdown policies, including missing authority, conflicting deadlines, a withdrawn policy and an unrelated scenario. CLI experiment. |
| `node scripts/evaluate-parts.mjs > replay.json` | Replays the separate-question experiment against the original questions in four development suites and emits per-case judgments. |

For an actual browser check, install the QA dependencies and Chromium. With `npm start` running in another terminal, run:

```sh
npm ci --prefix qa
qa/node_modules/.bin/playwright-core install chromium
node qa/repair-desk.mjs http://127.0.0.1:8417
```

## Results and benchmarks

The example builds use tests generated from their own documents. The prospective holdout used separate questions and preregistered criteria. These measure different things.

| Evaluation | Result | Interpretation |
| --- | --- | --- |
| Shore policy build | 27 → 31 → 32 of 36 generated cases | The released configuration improved on its own suite. [Artifacts](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/5bd7e98/evidence/shore) |
| Conservation dispatch build | 30 → 34 → 34 of 37 generated cases | The factory retained the second round and attached CSV lookup. [Artifacts](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/5bd7e98/evidence/conservation) |
| Repair-desk pilot | 10/10 authored checks | Verified record selection, refusal, clarification and response to source changes. Chromium also completed the upload, lookup and passage-search flow. [Receipts](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/5bd7e98/evidence/repair-desk) |
| Separate-question experiment | 117/255 development cases passed in both configurations | All 117 passes were refusals or clarifications. Both configurations passed 0/123 supported questions. [Case-level replay](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/5bd7e98/evidence/brief-contrast/evaluation) |
| Structured scenario experiment | 10/10 authored trials | Demonstrated scoped follow-ups with curated headings and fields. Performance on arbitrary policy prose remains unmeasured. [Trials](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/evidence/scenario-review/receipt.json) |

### Prospective holdout 5

| Configuration | All cases passed | Supported answers | False answers on near misses | Balanced accuracy |
| --- | ---: | ---: | ---: | ---: |
| Always refuse | 24/60 | 0/30 | 0/24 | 50.0% |
| Always answer with the top passage | 3/60 | 3/30 | 24/24 | 5.0% |
| Contextual retrieval | 25/60 | 4/30 | 9/24 | 37.9% |
| Evidence-first | 30/60 | 0/30 | 0/24 | 50.0% |

Balanced accuracy averages supported-answer recall and refusal recall. Overall pass count also includes clarification cases. Neither candidate met the preregistered criteria for autonomous answering. These figures describe the frozen candidates. The newer exact-record lookup has separate functional evidence. [Decision rule](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/evidence/prereg/holdout5.md) · [Counts and confidence intervals](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/evidence/holdout5/summary.json)

## Observations and release decisions

- **Finding a passage did not guarantee an answer.** In 82 failed development cases, the hybrid retriever placed the required evidence in its top three and the agent withheld the answer. The workbench therefore lets a reviewer inspect related passages after a refusal. Whether that improves human decision accuracy or speed remains unmeasured. [Failure analysis](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/evidence/funnel/summary.json)
- **The brief changed executable behavior.** The procurement agent returned a cited pack size and calculated an order quantity. The policy agent declined both operations and still quoted the receiving policy. The rehearsal exposed a calculator dispatch defect and its checks caught deliberately altered tool grants. [Side-by-side responses](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/5bd7e98/evidence/brief-contrast/results.json)
- **Factory versus manually specified configuration.** On the conservation demo's published cases the factory passed 34/37 and the comparator passed 30/37. The factory alone passed four cases, the comparator alone passed none, and both failed three. Both used the same passages and judge. Run `node scripts/compare-conservation.mjs` in the complete checkout to reproduce the paired responses. This earlier configuration is retained as a separate comparison. [Frozen method and results](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/213e345/evidence/conservation-comparison)

### Factory versus requester-designed agent

The requester specified the reference-desk instructions, CSV lookup and calculator permissions, evidence requirements, refusal rules and trade-off. The executable translation was frozen before scoring. On the same 37 published conservation cases, the factory passed 34 and the requester-designed agent passed 31. Both passed 31 and both missed three. The factory alone passed three paraphrases. There were no requester-only wins. This is a published-suite comparison with previously known aggregate results.

Run `node scripts/compare-human-conservation.mjs` to reproduce the paired scores, or `node scripts/test-conservation-desk.mjs` to check the policy-specific behavior. The latter includes a request for 25 glassine sleeves that returns two whole packs at 24 sleeves per pack, with a citation to the catalogue row. [Policy and design](https://github.com/tulasiram2005/forgeai-evidence-workbench/blob/a31a572/examples/conservation-human/policy.json) · [Method and full responses](https://github.com/tulasiram2005/forgeai-evidence-workbench/tree/a31a572/evidence/conservation-human)


## Implementation coverage

| Capability | Implementation and evidence |
| --- | --- |
| Intake and groundability | The CLI inspects the files, records supported topics and scope gaps, and can ask about audience and tone with `--interview`. [Example requirements](evidence/shore/requirements.json) |
| Agent and test generation | Each definition contains its prompt, retrieval settings, tool permissions and response contract. The generated questions include source facts, refusals and edge cases. [Definition](evidence/conservation/definition.json) · [Cases](evidence/conservation/evals.json) · [Local generation prompts](model.mjs) |
| Judge and optimizer | The judge evaluates facts, citations and response status. The original build loop selects repairs using observed failures. The release path uses a narrower search over conjunction splitting, selects on tuning and validation cases, and scores the reserved test slice after selection. [Compiler](public/engine.mjs) · [Iteration log](evidence/shore/iterations.json) |
| Reporting, execution and demonstrations | The generic runner loads a definition. Each example includes the input brief, source files and synthesis notes. The two dossiers include generated cases, failures and retained definitions. [Shore dossier](evidence/shore) · [Conservation dossier](evidence/conservation) |
| Prompt comparison and budget | The local tournament evaluates competing prompts and records the winner. The CLI enforces elapsed-time limits during compilation and optimization after intake. [Tournament comparison](evidence/shore-prompt-tournament/comparison.json) · [Budget implementation](cli.mjs) |
| Approval and manual comparator | With `--checkpoint`, a requester can inspect and approve requirements before compilation or cancel. The conservation comparison replays a requester-specified policy on published cases. [Method and paired results](evidence/conservation-human) |
| Regression and hosted interface | The revision workflow replays old questions after a source change. The browser supports custom builds, chat, evidence inspection and dossier export. [Revision receipt](evidence/shore/change-impact.json) |

## Security and handling

The hosted workbench compiles browser uploads locally. Its content security policy restricts connections to the same origin. The optional CLI weather tool makes an external request. Downloaded dossiers can include source text, so store exports according to the source documents’ access requirements. The browser test workflow uses read-only repository access. Workflow actions are pinned to commit hashes and checkout credentials are removed before project commands run.

## Conclusion

The strongest demonstrated use is reviewing exact catalogue lookups and tracing decisions back to source material. The unfamiliar-document benchmark supports retaining human review for natural-language policy answers. A new domain owner can use the private first-pass procedure above to measure both supported answers and false assertions on their own documents.
