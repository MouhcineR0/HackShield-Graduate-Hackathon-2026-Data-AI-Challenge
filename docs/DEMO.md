# Two-minute demonstration

Open the frontend directly: https://itzoverdark-ai-hackathon.hf.space/app/
The hosting page is https://huggingface.co/spaces/itzoverdark/AI-Hackathon (**App** tab).
The Space is public. A cold start or a free GPU queue can delay real-photo requests.

1. Load `CLM-SYN-001`, then **Assess claim**. Show **Covered**, the EUR 1,550
   eligible amount, and the explanation of EUR 1,850 minus EUR 300 deductible.
   Click C-05 and the repair-amount evidence to show the source references.
2. Load `CLM-SYN-003`. Show the EUR 9,800 claim versus the EUR 1,850 estimate,
   and the estimate dated November 18 before the declared November 25 incident.
   Explain the fraud-review route and each score contribution. A high index is
   an investigation signal, rather than proof of fraud.
3. Load `CLM-SYN-002` to show missing evidence leading to ordinary human review.
   Load `CLM-SYN-004` to show the mechanical-failure exclusion and C-02.
4. Use **Download assessment** to export a structured result with cited evidence.

## Real photographs and PDFs

Start from case 001 so the sample policy schedule and wording are filled in.
Upload an authorized, redacted JPG/PNG/WebP in **Damage photo** and a text-based
repair PDF in **Repair estimate**. Replace the incident fields with consistent
test details. Optional policy files go in **Policy wording / Import PDF / text**.
All selected documents are included in one assessment dossier.

Use only data you have permission to upload to this public hosted service. Avoid
real customer identifiers. The supplied cases are synthetic. No private customer
file is required for the demonstration.

Real photos use Qwen and show damage descriptions/categories. Their findings
require human verification, so a real-photo claim is routed for review. An
unfamiliar policy also requires review. Scanned PDFs need OCR, which is outside
this prototype. The exact SVG sample illustrations use fixture annotations,
not the photo model.
