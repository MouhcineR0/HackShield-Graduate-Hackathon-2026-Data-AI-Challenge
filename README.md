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

A small HackShield prototype: submit a claim, inspect its evidence, and receive
a coverage recommendation or a request for human review.

## Architecture

```text
One HTML form: claim + photo + repair PDF/TXT + policy
                         |
                 Python backend (app.py)
                         |
          photo -> Qwen3-VL-4B (vision.py)
          PDF   -> text extraction (claim.py)
                         |
              evidence with source references
                         |
          policy rules + contradiction checks
                         |
           cited decision / human review
```

- **Model:** existing pretrained Qwen3-VL-4B, pinned revision, FP16 and audited V5 prompt. No new training.
- **Backend:** Python only. Gradio supplies the queued ZeroGPU API and serves the HTML in the same private Space.
- **Frontend:** one page of plain HTML, CSS and JavaScript. No frontend framework or build step.
- **Decision:** deterministic rules read structured evidence, never raw documents. The model analyzes the photo only.

## Scope

The supplied five-clause policy is the supported contract. Different wording,
missing evidence, unreadable documents or unverified real-photo findings require
human review. Text PDFs are supported; scanned PDFs need OCR, which is outside
this minimal version. Amounts are EUR. Fraud risk is an explained heuristic index,
not a probability or proof of fraud.

The four organizer cases are the regression tests. Real photos test vision
separately from synthetic claim rules. The earlier VehiDE benchmark is historical;
changing the application does not create a new model score.

## Build sequence

1. Outline architecture and scope.
2. Implement extraction and claim rules with tests.
3. Connect the unchanged vision model and queued backend.
4. Add the upload form and result view.
5. Verify in Colab, record results and prepare the report.

Each step is committed when implemented. Results are reported after execution.
Nothing is submitted to the organizers automatically.
