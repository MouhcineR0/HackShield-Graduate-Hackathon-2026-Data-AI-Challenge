---
title: Claim review
emoji: 🚗
colorFrom: blue
colorTo: gray
sdk: gradio
sdk_version: 6.33.0
python_version: 3.12.12
app_file: app.py
base_path: /app/
---

# Claim review

The existing HackShield prototype, reduced to one claim form and one result view.

## Architecture

```text
React / Tailwind / Axios form
          |
Existing Python/Gradio Space backend
          |                         |
Existing Qwen3-VL-4B           Existing Node pipeline
  photo findings        PDF -> evidence -> policy/risk rules
          |                         |
          +------ cited result -----+
```

The existing model, prompt, evidence schema, extraction, policy rules, fraud
signals and decision validation are reused. This branch removes extra screens,
experiment tools, build machinery and duplicate application code.

- `app.py`: Space orchestration, narrowed to sample/load/assess.
- `vision.py`, `vision_json.py`, `damage-prompt.txt`: the same 4B inference and parser.
- `claim_runner.js` and `src/`: the existing claim pipeline, called through stdin.
- `frontend/`: React components, Tailwind styles and the Axios API client. Run `npm ci` and `npm run build` after editing these files. Commit the rebuilt `static/main.js` and `static/style.css` so the Space serves the same version.

The Space remains private. Its access controls protect the page and API. No token
is embedded in the website. Node 22.16+ is required; the existing Space has Node 24.

## Scope

Inputs: claim fields, a photo, a repair PDF/TXT and policy wording. Outputs:
coverage/review, evidence, applicable clauses and explained risk signals.

The supplied five-clause policy is supported. Different wording, missing evidence,
unreadable documents or unverified real photos require human review. Scanned PDFs
need OCR, which is not implemented. Amounts are EUR. Risk is a heuristic index,
not a probability or proof of fraud. SVG samples use the supplied fixture
annotations; the 4B model analyzes real photographs.

## Checks and results

`npm ci` then `npm test` runs the existing core tests. Model and application checks
remain on Colab. The previous evaluation is in `results/previous-evaluation.json`;
it is historical, not a new score for this branch. No retraining or repeat VehiDE
benchmark is needed. Only the reduced interface and connection need a smoke check
before this replaces the current Space app.

## Running

Install the Python requirements and `npm ci`, then start `python app.py` on the
existing private ZeroGPU Space. The App tab opens the custom page at `/app/`.
The current deployed app is not changed by pushing this GitHub branch.

## Included data

The organizer's samples remain in `data/`. Historical synthetic and vision
measurements are in `results/previous-evaluation.json` and `results/previous-vision.json`.
They are retained from the earlier implementation, not rerun or presented as new results.
