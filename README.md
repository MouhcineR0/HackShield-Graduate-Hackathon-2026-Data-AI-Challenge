# VeriClaim - team rengar

Automobile claim review for HackShield E2: combine incident details, damage photos,
repair documents and policy wording into a cited coverage recommendation and an
explained fraud-risk index.

**Submission branch: [`BRANCH_rengar`](https://github.com/MouhcineR0/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge/tree/BRANCH_rengar).**
The integration branch `rengar` contains the same final code. Both preserve the
history of `feat/huggingface-claim-pipeline` and `feature/frontend`.

- **[Open the live frontend](https://itzoverdark-ai-hackathon.hf.space/app/)** - public, no repository invitation needed.
- [Hugging Face Space](https://huggingface.co/spaces/itzoverdark/AI-Hackathon) - hosting page and App tab.
- [Completed PDF report](Rengar_Vericlaim_Report.pdf) - includes the registered team and both members' names and registration emails.
- [Results and limitations](docs/RESULTS.md) - separates current live checks from historical experiments.
- [Two-minute demo](docs/DEMO.md) and [delivery checklist](SUBMISSION.md).

The public app is the demonstration requested by the organizers. The GitHub team
branch and PDF report remain the required submission deliverables.

## What it does

The claim form collects dates, event type, description and amounts. A submission
combines those fields with the selected photo and repair estimate. An optional
policy file is parsed first and its text is included in that same claim dossier.

The result contains `covered`, `not_covered` or `undetermined`, a routing decision,
an eligible amount where supported, a fraud-risk index, individual signals, source
evidence, referenced policy clauses and a downloadable JSON assessment.

Missing evidence, invalid model responses, conflicting documents and unfamiliar
policies lead to rejection of invalid input or human review. A high risk index
means investigate; it does not establish fraud.

## Architecture and technical choices

| Component | Responsibility |
| --- | --- |
| `frontend/`, compiled to `static/` | React/Tailwind claim form, previews and assessment tabs. |
| `frontend/api.js` | Same-origin Gradio queued requests and completion events. |
| `app.py` | Validates requests, parses policy files and orchestrates photos and claim processing. |
| `vision.py`, `vision_json.py`, `damage-prompt.txt` | Pinned pretrained Qwen3-VL-4B, image preprocessing and JSON-envelope handling. |
| `claim_runner.js`, `src/` | Zod validation, PDF/text extraction, evidence store, policy/risk rules and cited decision validation. |

The Node decision engine receives structured evidence, rather than raw files.
Every cited evidence ID and clause must exist, and the final decision must match
the deterministic evidence-backed rules. The photo model extracts damage facts;
it does not decide coverage or establish fraud.

Qwen model: `Qwen/Qwen3-VL-4B-Instruct`, revision
`ebb281ec70b05090aa6165b016eac8ec08e71b17`, FP16, prompt `damage-v5-audited`.
No model weights were trained or fine-tuned. We retained the existing working
claim pipeline and model while replacing the frontend and reducing the adapter.

## Install, build and run checks

Install Git and **Node.js 22.16+**; Node 24 is used by the build/core-check workflow.

```sh
git clone --branch BRANCH_rengar https://github.com/MouhcineR0/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge.git
cd HackShield-Graduate-Hackathon-2026-Data-AI-Challenge
npm ci
npm run build
npm test
npm run evaluate
```

The build writes the assets served from `static/`. Evaluation writes
`output/evaluation.json` for the four supplied cases. These CPU checks use the
organizer's annotated SVG fixtures and do not require a GPU, model key or `.env`.
The same commands can run in Colab. GitHub's **Build and core checks** workflow
runs them on the team branches and saves its evaluation artifact.

To reproduce the public demo's API checks, with Python 3 and no extra packages:

```sh
python scripts/check_space.py
```

This writes `output/live-evaluation.json`. It sends synthetic data only and checks
the four official outcomes, missing repair evidence, invalid amounts and unsupported
policy wording. The committed recorded pass is `results/live-synthetic.json`.

## Run the full app on Hugging Face

1. Use a Gradio Space with ZeroGPU access. The existing public demo is already deployed.
2. Run `npm ci` and `npm run build` before uploading changes. Include the built
   `static/`, `frontend/`, `src/`, `data/`, `contracts/`, Python files, prompt,
   `claim_runner.js`, `package.json`, `package-lock.json` and `requirements.txt`.
3. In the **Space repository only**, use `deploy/huggingface/README.md` as the root
   `README.md`. It selects Gradio 6.33.0, Python 3.12.12, `app.py` and `/app/`.
4. The platform installs Python requirements. `app.py` installs production Node
   dependencies if needed and loads the public Qwen model. The existing image has
   Node 24; another runtime must provide Node 22.16+.
5. Open **App** when startup finishes. Updates pushed to GitHub do not automatically
   deploy to Hugging Face; upload the new files to the Space as well.

No paid endpoint, external model API key, database or `.env` is needed. A CPU-only
computer can build the frontend and run rule tests, but full photo inference needs
the configured GPU runtime. Free ZeroGPU has availability and usage limits.

## Supplied cases and demo

| Case | Expected outcome |
| --- | --- |
| `CLM-SYN-001` | Covered; automatic; EUR 1,850 minus EUR 300 = **EUR 1,550**. Cite C-01/C-05. |
| `CLM-SYN-002` | Undetermined; human review for missing repair evidence. Cite C-03. |
| `CLM-SYN-003` | Undetermined; fraud review for date/amount contradictions. Cite C-04. |
| `CLM-SYN-004` | Not covered; mechanical failure without collision. Cite C-02. |

![Claim workspace](docs/screenshots/workspace.png)

Select a case, click **Load case**, then **Assess claim**. Open the citations,
Evidence and Policy tabs, then **Download assessment**. Real JPG/PNG/WebP uploads
use Qwen; the supplied SVG illustrations use exact fixture annotations.

## Data, metrics and limitations

`data/` retains the organizer's four claims, sample attachments and five-clause
synthetic policy. VehiDE real-damage images were evaluated in Colab; download
instructions are in `data/vehide/README.md`. Dataset photos and weights are not
committed. Historical recorded results are identified explicitly in `results/`.

- The supported policy is the organizer's exact normalized five-clause wording.
  Other policies require human interpretation.
- The claim form is structured input. General claim-form OCR and scanned-PDF OCR
  are not implemented. Repair PDF/text extraction uses labelled dates/amounts.
- Real-photo findings always require human verification. Model confidence is
  uncalibrated. The historical vision test contains no accepted undamaged controls.
- Fraud scoring is a manually weighted consistency index. Historical synthetic
  routing tests include four false alerts; real-world fraud accuracy is unmeasured.
- Amounts are EUR. Processing cost figures describe external model API charges;
  they exclude hosting/compute and do not imply unlimited free capacity.

Use authorized, redacted files only. Keep passwords, tokens, real customer files
and unauthorized datasets out of the public repository. The submission PDF
contains the required team registration table. Report regeneration instructions
are in `SUBMISSION.md`; filled source metadata stays in the ignored output folder.

The French brief, grading guide and architecture reference are retained from the
organizer; the implementation and its actual scope are described above.
