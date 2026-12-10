"""Evaluate the public demo with synthetic documents only; no GPU requests."""
import argparse
import copy
import json
import statistics
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base-url',default='https://itzoverdark-ai-hackathon.hf.space')
parser.add_argument('--output',default='output/live-evaluation.json')
args=parser.parse_args()
host=args.base_url.rstrip('/')

def call(action,payload,allow_error=False):
    request=urllib.request.Request(host+'/gradio_api/call/review',
        data=json.dumps({'data':[{'action':action,'payload':payload}]}).encode(),
        headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request,timeout=60) as response: identifier=json.load(response)['event_id']
    with urllib.request.urlopen(host+'/gradio_api/call/review/'+identifier,timeout=180) as response:
        event=None
        for raw in response:
            line=raw.decode().strip()
            if line.startswith('event:'): event=line[6:].strip()
            if line.startswith('data:') and event=='complete':
                result=json.loads(line[5:].strip())[0]
                if isinstance(result,dict) and result.get('error') and not allow_error: raise RuntimeError(result['error'])
                return result
            if line.startswith('data:') and event=='error': raise RuntimeError('Queued API failed')
    raise RuntimeError('No completed response')

cases=[]
for expected in json.loads((ROOT/'data/synthetic-dataset/expected-results.json').read_text()):
    payload=call('sample',expected['claim_id'])
    started=time.perf_counter()
    result=call('assess',payload)
    elapsed=round((time.perf_counter()-started)*1000,2)
    d=result['decision']
    passed=(d['decision']==expected['coverage_decision'] and d['route']==expected['route'] and
            d['fraud_risk']==expected['fraud_risk'] and
            set(expected['required_citations']).issubset(d['clause_citations']) and
            result['metrics']['citation_integrity'] and
            (expected['claim_id']!='CLM-SYN-001' or d['eligible_amount_eur']==1550))
    cases.append(dict(id=expected['claim_id'],expected=expected,decision=d['decision'],route=d['route'],
        fraud_risk=d['fraud_risk'],eligible_amount_eur=d['eligible_amount_eur'],
        clause_citations=d['clause_citations'],metrics=result['metrics'],roundtrip_ms=elapsed,passed=passed))
    print(expected['claim_id'],d['decision'],d['route'],'PASS' if passed else 'FAIL',flush=True)

baseline=call('sample','CLM-SYN-001')
checks=[]
missing=copy.deepcopy(baseline); missing['repair']=None
result=call('assess',missing)
checks.append(dict(name='missing repair document',passed=result['decision']['route']=='human_review'))
invalid=copy.deepcopy(baseline); invalid['amount']=-1
checks.append(dict(name='invalid amount rejected',passed=bool(call('assess',invalid,True).get('error'))))
changed=copy.deepcopy(baseline)
changed['contract']=changed['contract'].replace('Collision damage is covered','Collision damage is NOT covered')
result=call('assess',changed)
checks.append(dict(name='unsupported policy wording requires review',passed=result['decision']['route']=='human_review'))
report=dict(generated_at=datetime.now(timezone.utc).isoformat(),base_url=host,
    scope='Live API integration on four supplied synthetic cases and three failure checks. Not real-world fraud accuracy.',
    cases=cases,checks=checks,metrics=dict(total=len(cases),passed=sum(c['passed'] for c in cases),
        decision_accuracy=statistics.mean(c['decision']==c['expected']['coverage_decision'] for c in cases),
        routing_accuracy=statistics.mean(c['route']==c['expected']['route'] for c in cases),
        human_review_rate=statistics.mean(c['route']!='automatic' for c in cases),
        mean_server_latency_ms=statistics.mean(c['metrics']['latency_ms'] for c in cases),
        mean_roundtrip_ms=statistics.mean(c['roundtrip_ms'] for c in cases),
        model_calls=sum(c['metrics']['model_calls'] for c in cases),
        citation_integrity=all(c['metrics']['citation_integrity'] for c in cases)))
path=ROOT/args.output; path.parent.mkdir(parents=True,exist_ok=True)
path.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report['metrics'],indent=2),flush=True)
if not all(c['passed'] for c in cases+checks): raise SystemExit('Some checks failed; inspect the JSON report.')
