"""Record the four supplied cases; never uses the vision benchmark test set."""
import json
from pathlib import Path
from claim import assess, sample

expected=json.loads(Path('data/synthetic-dataset/expected-results.json').read_text())
rows=[]
for case in expected:
    result=assess(sample(case['claim_id']))
    rows.append(dict(claim_id=case['claim_id'],decision=result['decision'],route=result['route'],
        correct=result['decision']==case['coverage_decision'] and result['route']==case['route'],
        review=result['needs_human_review'],processing_ms=result['metrics']['processing_ms']))
report=dict(scope='Four supplied synthetic regression cases, not real claim accuracy.',cases=rows,
    decision_and_route_accuracy=sum(r['correct'] for r in rows)/len(rows),
    human_review_rate=sum(r['review'] for r in rows)/len(rows),
    mean_processing_ms=sum(r['processing_ms'] for r in rows)/len(rows),
    model_api_cost_usd=0,model_calls=0)
Path('results').mkdir(exist_ok=True)
Path('results/synthetic.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
if not all(r['correct'] for r in rows): raise SystemExit('Synthetic regression failed')
