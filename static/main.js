const $ = id => document.getElementById(id);
const fields = ['claim_id','incident_date','incident_type','description','amount','policy_id','effective_from','effective_to','deductible','contract'];
let photo = null, repair = null, result = null;

async function call(action, payload) {
  const response = await fetch('/gradio_api/call/review', {
    method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({data:[{action,payload}]})
  });
  if (!response.ok) throw new Error('Cannot reach the API. Open the private Space while signed in.');
  const {event_id} = await response.json();
  if (!event_id) throw new Error('The backend did not accept the request.');
  return new Promise((resolve,reject) => {
    const stream = new EventSource(`/gradio_api/call/review/${encodeURIComponent(event_id)}`);
    const timer = setTimeout(() => finish(new Error('Request timed out. Retry or request human review.')),180000);
    function finish(error,data) { clearTimeout(timer); stream.close(); error ? reject(error) : resolve(data); }
    stream.addEventListener('complete',event => {
      try {
        const data = JSON.parse(event.data)[0];
        finish(data?.error ? new Error(data.error) : null,data);
      } catch { finish(new Error('Invalid server response.')); }
    });
    stream.addEventListener('error',() => finish(new Error('Processing failed. Check Space availability and GPU quota.')));
  });
}

async function file(input) {
  const f=input.files[0];
  if (!f) return null;
  if (f.size>5000000) throw new Error('Files must be at most 5 MB.');
  const data = new Uint8Array(await f.arrayBuffer());
  let text='';
  for(let i=0;i<data.length;i+=8192) text+=String.fromCharCode(...data.subarray(i,i+8192));
  return {name:f.name,base64:btoa(text)};
}

function showFiles() { $('files').textContent=[$('photo').files[0]?.name || photo?.name,$('repair').files[0]?.name || repair?.name].filter(Boolean).join(' + '); }
function record(container,title,value,source) {
  const div=document.createElement('div'); div.className='record';
  const heading=document.createElement('strong'); heading.textContent=title;
  const body=document.createElement('p'); body.textContent=typeof value==='string' ? value : JSON.stringify(value);
  const note=document.createElement('small'); note.textContent=source;
  div.append(heading,body,note); container.append(div);
}

function show(data) {
  const d=data.decision;
  result=data; $('result').hidden=false;
  $('decision').textContent=d.decision.replaceAll('_',' ');
  $('routing').textContent=`Route: ${d.route.replaceAll('_',' ')}`;
  $('risk').textContent=`Risk index: ${Math.round(d.fraud_score*100)}/100 (${d.fraud_risk}). Not a probability.`;
  $('eligible').textContent=d.eligible_amount_eur===null ? 'No payout authorized.' : `Eligible amount: EUR ${d.eligible_amount_eur.toFixed(2)}`;
  for(const id of ['reasons','signals','evidence','clauses']) $(id).replaceChildren();
  for(const reason of d.reasons) {
    const li=document.createElement('li'); li.textContent=`${reason.text} [${[...reason.evidence_ids,...reason.clause_ids].join(', ')}]`; $('reasons').append(li);
  }
  for(const signal of d.fraud_signals) {
    const li=document.createElement('li'); li.textContent=`${signal.description} +${Math.round(signal.contribution*100)} [${signal.evidence_ids.join(', ')}]`; $('signals').append(li);
  }
  if(!d.fraud_signals.length) { const li=document.createElement('li'); li.textContent='No material contradiction detected.'; $('signals').append(li); }
  for(const e of data.evidence_store.evidences) {
    const value=e.source_type==='image' ? {damage_visible:e.attributes.value,regions:e.attributes.regions,damage_types:e.attributes.damage_types,description:e.attributes.excerpt} : e.claim;
    record($('evidence'),`${e.evidence_id}: ${e.attributes.field}`,value,`${e.source_ref}${e.attributes.page ? ' - page '+e.attributes.page : ''}${e.attributes.sha256 ? ' - SHA-256 '+e.attributes.sha256 : ''}`);
  }
  for(const clause of data.evidence_store.clauses.filter(c=>d.clause_citations.includes(c.clause_id))) record($('clauses'),`${clause.clause_id} (${clause.evidence_id})`,clause.text,'policy wording');
  $('timing').textContent=`Processing: ${(data.metrics.latency_ms/1000).toFixed(2)} s. Model calls: ${data.metrics.model_calls}. Paid model API cost: ${data.metrics.estimated_model_cost_usd===null ? 'unknown' : '$'+data.metrics.estimated_model_cost_usd}.`;
}

$('load').onclick=async()=>{
  try {
    $('result').hidden=true;
    if(!$('sample').value) { $('claim').reset(); $('contract').required=true; photo=repair=null; showFiles(); return; }
    $('status').textContent='Loading sample…';
    const data=await call('sample',$('sample').value);
    for(const key of fields) $(key).value=data[key];
    $('coverage').value=data.coverage.join(', ');
    for(const id of ['photo','repair','contract_file']) $(id).value='';
    $('contract').required=true;
    photo=data.photo; repair=data.repair; showFiles();
    $('status').textContent='Synthetic organizer sample loaded.';
  } catch(error) { $('status').textContent=error.message; }
};
for(const id of ['photo','repair']) $(id).onchange=()=>{
  if(id==='photo') photo=null; else repair=null;
  showFiles();
};
$('contract_file').onchange=()=>{ $('contract').required=!$('contract_file').files.length; };
$('claim').onsubmit=async event=>{
  event.preventDefault(); $('submit').disabled=true; $('result').hidden=true; $('status').textContent='Assessing…';
  try {
    const data=Object.fromEntries(fields.map(key=>[key,$(key).value]));
    data.amount=Number(data.amount); data.deductible=Number(data.deductible);
    data.coverage=$('coverage').value.split(',').map(value=>value.trim()).filter(Boolean);
    const policyFile=await file($('contract_file'));
    if(policyFile) data.contract=await call('document',policyFile);
    const currentPhoto=await file($('photo')) || photo;
    const currentRepair=await file($('repair')) || repair;
    show(await call('assess',{...data,photo:currentPhoto,repair:currentRepair})); $('status').textContent='Assessment complete.';
  } catch(error) { $('status').textContent=error.message; }
  finally { $('submit').disabled=false; }
};
$('download').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  const a=document.createElement('a'); a.href=url; a.download='claim-result.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
