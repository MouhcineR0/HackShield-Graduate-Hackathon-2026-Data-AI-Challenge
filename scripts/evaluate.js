// Reproduce the organizer's four cases without a GPU or external API.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { processClaim } from '../src/pipeline.js';
import { loadSample, ROOT } from '../src/samples.js';

const expected=JSON.parse(await readFile(resolve(ROOT,'data/synthetic-dataset/expected-results.json'),'utf8'));
const cases=[];
for(const label of expected) {
  const result=await processClaim(await loadSample(label.claim_id)), d=result.decision;
  const passed=d.decision===label.coverage_decision && d.route===label.route &&
    d.fraud_risk===label.fraud_risk && label.required_citations.every(id=>d.clause_citations.includes(id)) &&
    result.metrics.citation_integrity && (label.claim_id!=='CLM-SYN-001' || d.eligible_amount_eur===1550);
  cases.push({id:label.claim_id,expected:label,decision:d.decision,route:d.route,
    fraud_risk:d.fraud_risk,eligible_amount_eur:d.eligible_amount_eur,
    clause_citations:d.clause_citations,metrics:result.metrics,passed});
}
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const report={generated_at:new Date().toISOString(),scope:'Four public synthetic development cases; SVG fixture annotations, no photo-model evaluation.',
  node_version:process.version,cases,metrics:{total:cases.length,passed:cases.filter(c=>c.passed).length,
    decision_accuracy:mean(cases.map(c=>Number(c.decision===c.expected.coverage_decision))),
    routing_accuracy:mean(cases.map(c=>Number(c.route===c.expected.route))),
    human_review_rate:mean(cases.map(c=>Number(c.route!=='automatic'))),
    mean_server_latency_ms:mean(cases.map(c=>c.metrics.latency_ms)),
    citation_integrity:cases.every(c=>c.metrics.citation_integrity),
    model_calls:cases.reduce((n,c)=>n+c.metrics.model_calls,0)}};
await mkdir(resolve(ROOT,'output'),{recursive:true});
await writeFile(resolve(ROOT,'output/evaluation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.metrics,null,2));
if(report.metrics.passed!==cases.length) process.exitCode=1;
