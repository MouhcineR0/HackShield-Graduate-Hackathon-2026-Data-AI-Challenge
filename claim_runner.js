// Existing pipeline, called privately by the Space. No second HTTP server.
import { processClaim } from './src/pipeline.js';
import { loadSample } from './src/samples.js';
import { Bundle, VisionOutput } from './src/schema.js';
import { documentPages, sha256 } from './src/extract.js';
import { redactImageIdentifiers } from './src/privacy.js';

function finding(record) {
  const output=VisionOutput.parse(record.prediction);
  if(output.damage_visible===false && output.damage_types.length) throw new Error('Contradictory photo output');
  return {...output,description:redactImageIdentifiers(output.description),
    damage_types:[...new Set(output.damage_types)],
    regions:output.regions.includes('unknown') || !output.regions.length ? ['unknown'] : [...new Set(output.regions)],
    model:'Qwen/Qwen3-VL-4B-Instruct',model_revision:'ebb281ec70b05090aa6165b016eac8ec08e71b17',
    provider:'huggingface-zerogpu-transformers',precision:'float16',prompt_version:'damage-v5-audited',
    output_normalization:record.normalization || 'none',
    usage:{input_tokens:null,output_tokens:null,estimated_cost_usd:0}};
}

async function run(request) {
  if(request.action==='sample') return loadSample(request.id);
  if(request.action==='contract') {
    const pages=await documentPages(Buffer.from(request.base64,'base64'),request.extension);
    return pages.map(p=>p.text).join('\n');
  }
  if(request.action==='validate') {
    const bundle=Bundle.parse(request.bundle);
    const sizes=bundle.attachments.map(a=>Buffer.byteLength(a.base64,'base64'));
    if(sizes.some(n=>n<1 || n>5_000_000) || sizes.reduce((a,b)=>a+b,0)>12_000_000) throw new Error('Attachment limit');
    if(bundle.claim.policy_id!==bundle.policy.policy_id || new Set(bundle.attachments.map(a=>a.name)).size!==bundle.attachments.length) throw new Error('Inconsistent input');
    return bundle;
  }
  if(request.action!=='process') throw new Error('Unsupported action');
  return processClaim(request.bundle,{photoAnalyzer:async(buffer,options)=>{
    options.onModelAttempt();
    const record=request.findings?.[sha256(buffer)];
    if(!record || record.error) throw new Error('model_unavailable: photo extraction failed; human review required');
    return finding(record);
  }});
}

try {
  let input='';
  for await(const chunk of process.stdin) {
    input+=chunk;
    if(input.length>25_000_000) throw new Error('Request too large');
  }
  process.stdout.write(JSON.stringify(await run(JSON.parse(input))));
} catch {
  process.stderr.write('Invalid request or unsupported document.\n');
  process.exitCode=1;
}
