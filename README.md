# VeriClaim

VeriClaim is an automobile insurance claim-review prototype built for HackShield E2. A reviewer enters the incident details, attaches supporting evidence, and supplies the policy terms. The assessment shows whether the policy covers the claim, which evidence supports that conclusion, and whether a person needs to review the file.

For example, a covered collision with a €1,850 repair estimate and a €300 policy deductible produces a **€1,550 eligible amount**. The reviewer can follow the citations back to the estimate and the deductible clause, then download the assessment as JSON.

**Verified on the supplied cases:** all four matched the expected coverage decision, route, risk label and required clause citations. Two received automatic decisions, one needed missing evidence, and one went to fraud review. All four ran with zero model calls because the organizer supplies annotated illustrations. The [30 automated tests](test/pipeline.test.js) also check forged citations, invalid dates, conflicting documents and malformed model responses. These figures describe the synthetic test set.

## System design

```mermaid
flowchart TD
    subgraph browser["Frontend · reviewer's browser"]
        UI["React claim form and attachments · Tailwind CSS"]
        CLIENT["API client · Axios and EventSource"]
        VIEW["Assessment panel · decision, evidence and policy citations"]
        UI --> CLIENT
        CLIENT -->|Completed assessment| VIEW
    end
    subgraph space["Backend · Hugging Face Space"]
    ASSETS["Static HTML, JavaScript and CSS at /app/"]
    API["Gradio review endpoint · app.py"]
    API -->|Claim, policy and attachments| V["Validate the dossier · Node.js and Zod"]
    V --> E["Extract facts from forms, policy text and repair documents"]
    V -->|Real vehicle photo| M["Qwen3-VL-4B on ZeroGPU"]
    V -->|Organizer SVG sample| F["Read supplied damage annotation"]
    E --> S["EvidenceStore · facts, source references and clause IDs"]
    M --> S
    F --> S
    S --> D["Apply policy rules and score fraud indicators"]
    D --> R["Return coverage, review route, reasons and citations"]
    end
    ASSETS -->|Browser loads the workspace| UI
    CLIENT -->|Axios POST| API
    R --> API
    API -->|Server-sent completion event| CLIENT
```

**Rendering:** the Space serves an HTML shell and compiled assets. React mounts the workspace in the browser with `createRoot`. Submitting a claim starts a Gradio job and returns an event ID. The browser listens for completion and updates the assessment panel without reloading the page. [React entry point](frontend/main.jsx) · [API client](frontend/api.js)

The vision model describes visible vehicle damage. The Node.js pipeline makes the coverage recommendation from structured evidence. Missing documents can trigger human review. Material contradictions can trigger fraud review. The risk index expresses the strength of the configured signals and does not establish fraud.

## Screenshots

**Claim workspace.** Load an organizer case or enter a new dossier. The assessment panel sits beside the claim form on desktop and below it on mobile.

![Desktop claim workspace showing the sample picker, incident fields and assessment panel](docs/screenshots/workspace.png)

**Example output on mobile.** For synthetic case `CLM-SYN-001`, the app recommends coverage, calculates €1,550 after the deductible and reports a low risk index of 5/100. The Summary, Evidence and Policy tabs let the reviewer inspect the reasoning.

![Mobile assessment showing the €1,550 eligible amount, low risk index and cited reasons](./docs/screenshots/covered-claim.png)

## Setup

### Environment variables

**You can clone the published branch, build the frontend and run all four synthetic claims without creating a `.env` file.** The standard Gradio Space also requires **zero project API keys**. For that deployment, enable ZeroGPU hardware and allow the runtime to download the public Qwen model. The starter [environment template](.env.example) contains optional placeholders for LLM, Supabase and Langfuse integrations. Leave them empty for the documented Space and test commands.

| What you want to run | Variables to set |
| --- | --- |
| React build, Node tests, or the four supplied claims | None |
| The full Gradio app on a ZeroGPU Space | None. Space access and hardware are configured in Hugging Face. |
| Real-photo analysis using the team's local OpenRouter preview | `OPENROUTER_API_KEY` for photo requests. Optionally set `OPENROUTER_MODEL` to an image-capable model ID. Its default is `qwen/qwen3-vl-8b-instruct`. |

#### Enable real-photo analysis with OpenRouter

**For real-photo analysis through OpenRouter, set `OPENROUTER_API_KEY` to your own API key.** Create a key on the [OpenRouter API keys page](https://openrouter.ai/settings/keys). In the team's local development copy, create a file named `.env.local` next to `local-server.js` and replace the placeholder below with your key. This launcher is currently available only in the local development copy.

```dotenv
OPENROUTER_API_KEY=replace_with_your_own_openrouter_key
OPENROUTER_MODEL=qwen/qwen3-vl-8b-instruct
```

Run `npm ci`, then start the server with `node --env-file=.env.local local-server.js` and open `http://127.0.0.1:7860/app/`. Restart after editing the file. To test the organizer samples without a key, run `node local-server.js`. Use a permitted JPG, PNG or WebP to exercise the external provider. The key belongs only on the server. Git ignores `.env.local`.

### Build the frontend and test the pipeline locally

Install Git and **Node.js 22.16 or later**, then run:

```shell
git clone --branch feature/frontend https://github.com/MouhcineR0/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge.git
cd HackShield-Graduate-Hackathon-2026-Data-AI-Challenge
npm ci
npm run build
npm test
```

The build compiles the React components in `frontend/` into the JavaScript and CSS served from `static/`. The core tests run without a GPU or API key.

To reproduce the covered collision directly from a fresh clone after `npm ci`, run this in the repository root:

```shell
node --input-type=module -e "import {loadSample} from './src/samples.js'; import {processClaim} from './src/pipeline.js'; const {decision}=await processClaim(await loadSample('CLM-SYN-001')); console.log(decision);"
```

Look for `covered`, `automatic`, `eligible_amount_eur: 1550` and clauses `C-01` and `C-05`. Change the ID to `CLM-SYN-003` to reproduce the fraud-review route with the same command.

### Run the full application on Hugging Face Spaces

1. Create a private **Gradio Space** with **ZeroGPU** access and Node.js 22.16+ available in its runtime.
2. Deploy the branch contents to the Space, including the built `static/` assets and `requirements.txt`. In the **Space repository**, copy the [Space configuration README](deploy/huggingface/README.md) to the repository root as `README.md`. Its configuration selects Python 3.12.12, Gradio 6.33.0 and the `app.py` entry point.
3. The Space installs the Python requirements and launches `app.py`. On first startup the app installs the Node runtime dependencies and loads the Qwen model. Open the **App** tab at `/app/` once startup completes.

The full Python app initializes a CUDA model at startup. A CPU-only laptop can build the frontend and run the core tests. Publish updated assets to the Space after changing the GitHub branch.

## Try the supplied claims

Choose a case in **Organizer sample**, click **Load case**, then **Assess claim**. Open a citation in the result to inspect the underlying evidence or policy clause.

| Sample | What the case tests | Expected outcome |
| --- | --- | --- |
| CLM-SYN-001 | Collision supported by a matching repair estimate | Covered, €1,550 eligible |
| CLM-SYN-002 | Missing repair evidence | Human review |
| CLM-SYN-003 | Estimate predates the accident and disagrees with the claimed amount | Fraud review |
| CLM-SYN-004 | Mechanical failure without an insured collision | Not covered |

**Two-minute reviewer walkthrough.** Start with case 001 and open the deductible citation to trace the €1,550 recommendation back to the €1,850 estimate and €300 deductible. Then load case 003. The claim reports €9,800 for a November 25 collision, but the attached €1,850 estimate is dated November 18. Open the evidence behind each discrepancy, then download the assessment JSON. It records why the system deferred the coverage decision.

The prototype supports the organizer’s five-clause policy and EUR amounts. Use text-based PDFs or text files for repair documents. Scanned PDFs require OCR, and real-photo findings require human verification. The [synthetic dataset](data/synthetic-dataset/) contains the supplied cases. The [previous pipeline evaluation](results/previous-evaluation.json) and [previous vision evaluation](results/previous-vision.json) record earlier experiments.
