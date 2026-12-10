# Results and evidence

The measurements below have different populations and timing scopes. They must
not be combined into a single claim of real-world insurance accuracy.

| Record | Population and interpretation |
| --- | --- |
| `results/live-synthetic.json` | Fresh public-Space pass: four official synthetic cases and three failure checks. |
| `results/ci-verification.json` | GitHub run proving the merged frontend build, core tests and four-case evaluator passed. |
| `results/previous-evaluation.json` | Historical 55-case authored/synthetic regression; not independent validation. |
| `results/previous-vision.json` | Historical Colab evaluation of the pinned 4B/V5 model on 300 held-out positive VehiDE photos. |
| `results/vision-examples.json` | Selected correct predictions, missed labels and extra labels from that image evaluation. |
| `results/previous-live-integration.json` | Earlier live photo/PDF integration; visibility and commit values describe that earlier deployment. |

## Current supplied-case pass

All four matched the expected coverage decision, route, fraud-risk label, required
clauses and the applicable deductible calculation. Coverage-decision agreement:
4/4. Routing agreement: 4/4. Human-review rate, including fraud review: 2/4 (50%).
Citation validation: 4/4. All four used zero model calls because their SVG images
are the organizer's exact annotated illustrations.

The additional live checks confirmed human review for missing repair evidence,
rejection of a negative claimed amount, and human review after unsupported policy
wording was substituted. These are functional checks, not an external fraud study.

Reproduce CPU rules with `npm run evaluate`; its JSON is `output/evaluation.json`.
Reproduce the public demo checks with `python scripts/check_space.py`; its JSON is
`output/live-evaluation.json`. The committed live record also separates server
processing time from client request/queue/network round-trip time.

## Historical regression and fraud routing

Across the 55 earlier authored cases: coverage-label agreement 100%, routing
agreement 92.7%, review rate 60%, and 51/55 complete scenario assertions passed.
Fraud-review routing had 10 true alerts, 4 false alerts, 41 true negatives and
0 false negatives: precision 71.4%, recall 100%, F1 83.3% on these synthetic labels.
The four false alerts concern benign administrative date errors. The index detects
contradictions and cannot establish intent. These figures do not measure confirmed
real-world fraud detection.

## Historical real-photo evaluation

The pretrained Qwen3-VL-4B/V5 configuration was selected using 100 development
images, then evaluated on 300 held-out positive damage photos. Macro-F1: 0.6153;
micro-F1: 0.6010; exact label-set match: 86/300 (28.7%); valid output schemas:
300/300. Damage-presence recall, counting abstention as a miss: 282/300 (94%).
Specificity and undamaged-image false-alarm rate are unmeasured because the
proposed negative controls were withdrawn after human review found visible damage.

Main recognition weaknesses: 74 missed scratch labels, 30 missed broken-light
labels and 54 extra puncture predictions. A test photo labelled broken glass was
reported as no damage with self-confidence 1.0. Model confidence is therefore not
used to authorize real-photo claims.

Mean image latency in that Colab T4 run was 4.32 s; p95 was 5.21 s. A separate
earlier live photo-plus-PDF check recorded 8.11 s server processing with one model
call and USD 0 external model API charge. Timing scopes and hardware differ.

## Limits

No confirmed-fraud dataset, independently adjudicated claim benchmark, accepted
undamaged controls, general OCR, unrestricted policy reasoning, or calibrated
fraud probability is claimed. Historical measurements remain identified as such.
