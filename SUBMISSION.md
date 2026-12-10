# rengar submission checklist

Registered squad name: **rengar**.

Official review branch: **BRANCH_rengar**. Integration alias: **rengar**.
Both branches must point to the same final commit in the team's fork:
https://github.com/MouhcineR0/HackShield-Graduate-Hackathon-2026-Data-AI-Challenge

The organizer's latest clarification requires a fork and `BRANCH_<Squad Name>`.
Do not request central-repository write access or push to the organizer's repo.
The latest quoted clarification repeats **December 11 at midnight, Moroccan
time**; an earlier registration email gave noon. This checklist follows the
latest delivery clarification. Complete delivery before the organizer's cutoff.

## Included

- Working public frontend: https://itzoverdark-ai-hackathon.hf.space/app/
- Hugging Face hosting page: https://huggingface.co/spaces/itzoverdark/AI-Hackathon
- Complete model adapter, backend and React frontend with compiled assets.
- README with installation, build, test, evaluation and Space deployment steps.
- Supplied sample cases, expected labels, schemas and failure-handling tests.
- Fresh live synthetic-case results and a successful remote build/core-test record.
- Historical real-photo benchmark, source/protocol details and known false positives.
- Demonstration walkthrough and limitations.
- Completed PDF report at the repository root: `Rengar_Vericlaim_Report.pdf`.

The live app supplements the required source branch and PDF. It gives reviewers a
direct demonstration without installing or building the project.

## Completed report and regeneration

The committed report contains registered squad name `rengar`, both members' full
names and their registration emails. It is the completed submission PDF.

`docs/report/team.json` is a metadata template. For regeneration, copy it to the
ignored `output/team.json`, fill the local copy, and export:

```sh
python -m pip install reportlab
python scripts/build_report.py --team output/team.json --output output/Rengar_Vericlaim_Report.pdf
```

The final PDF is published at the repository root as `Rengar_Vericlaim_Report.pdf`
on the official branch. An identical copy remains at
`docs/report/Rengar_Vericlaim_Report.pdf` for existing links. Keep passwords,
deployment tokens, customer records, model weights and unauthorized dataset images
out of the repository.

No email to the organizers and no separate final submission is performed by the
repository-preparation workflow. The quoted instructions specify review directly
from the fork; retain the exact branch URL when communicating the delivery.
