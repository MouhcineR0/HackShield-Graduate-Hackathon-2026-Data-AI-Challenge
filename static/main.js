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

function showFiles() { $('files').textContent=[photo?.name,repair?.name].filter(Boolean).join(' + '); }
function record(container,title,value,source) {
  const div=document.createElement('div'); div.className='record';
  const heading=document.createElement('strong'); heading.textContent=title;
  const body=document.createElement('p'); body.textContent=typeof value==='string' ? value : JSON.stringify(value);
  const note=document.createElement('small'); note.textContent=source;
  div.append(heading,body,note); container.append(div);
}

function show(data) {
  result=data; $('result').hidden=false;
  $('decision').textContent=data.decision.replaceAll('_',' ');
  $('routing').textContent=`Route: ${data.route.replaceAll('_',' ')}`;
  $('risk').textContent=`Risk index: ${Math.round(data.fraud_score*100)}/100 (${data.fraud_risk}). Not a probability.`;
  $('eligible').textContent=data.eligible_amount_eur===null ? 'No payout authorized.' : `Eligible amount: EUR ${data.eligible_amount_eur.toFixed(2)}`;
  for(const id of ['reasons','signals','evidence','clauses']) $(id).replaceChildren();
  for(const reason of data.reasons) {
    const li=document.createElement('li'); li.textContent=`${reason.text} [${[...reason.evidence_ids,...reason.clause_ids].join(', ')}]`; $('reasons').append(li);
  }
  for(const signal of data.fraud_signals) {
    const li=document.createElement('li'); li.textContent=`${signal.text} +${Math.round(signal.weight*100)} [${signal.evidence_ids.join(', ')}]`; $('signals').append(li);
  }
  if(!data.fraud_signals.length) { const li=document.createElement('li'); li.textContent='No material contradiction detected.'; $('signals').append(li); }
  for(const e of data.evidence) record($('evidence'),`${e.id}: ${e.field}`,e.value,`${e.source}${e.page ? ' - page '+e.page : ''}${e.sha256 ? ' - SHA-256 '+e.sha256 : ''}`);
  for(const clause of data.clauses) record($('clauses'),`${clause.clause_id} (${clause.id})`,clause.value,clause.source);
  $('timing').textContent=`Processing: ${(data.metrics.processing_ms/1000).toFixed(2)} s. Model calls: ${data.metrics.model_calls}. Paid model API cost: $0.`;
}

$('load').onclick=async()=>{
  try {
    $('result').hidden=true;
    if(!$('sample').value) { $('claim').reset(); photo=repair=null; showFiles(); return; }
    $('status').textContent='Loading sample…';
    const data=await call('sample',$('sample').value);
    for(const key of fields) $(key).value=data[key];
    $('collision_cover').checked=data.coverage.includes('collision_damage');
    for(const id of ['photo','repair','contract_file']) $(id).value='';
    photo=data.photo; repair=data.repair; showFiles();
    $('status').textContent='Synthetic organizer sample loaded.';
  } catch(error) { $('status').textContent=error.message; }
};
for(const id of ['photo','repair']) $(id).onchange=async()=>{
  try { if(id==='photo') photo=await file($(id)); else repair=await file($(id)); showFiles(); }
  catch(error) { $(id).value=''; $('status').textContent=error.message; }
};
$('contract_file').onchange=async()=>{
  try { const upload=await file($('contract_file')); if(upload) $('contract').value=await call('document',upload); }
  catch(error) { $('contract_file').value=''; $('status').textContent=error.message; }
};
$('claim').onsubmit=async event=>{
  event.preventDefault(); $('submit').disabled=true; $('result').hidden=true; $('status').textContent='Assessing…';
  try {
    const data=Object.fromEntries(fields.map(key=>[key,$(key).value]));
    data.amount=Number(data.amount); data.deductible=Number(data.deductible);
    data.coverage=$('collision_cover').checked ? ['collision_damage'] : [];
    show(await call('assess',{...data,photo,repair})); $('status').textContent='Assessment complete.';
  } catch(error) { $('status').textContent=error.message; }
  finally { $('submit').disabled=false; }
};
$('download').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  const a=document.createElement('a'); a.href=url; a.download='claim-result.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
