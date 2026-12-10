const $ = id => document.getElementById(id);
const fields = ['claim_id','incident_date','incident_type','description','amount','policy_id','effective_from','effective_to','deductible','contract'];
const tabs = ['summary','evidence','policy'];
const money = value => new Intl.NumberFormat('en-GB',{style:'currency',currency:'EUR'}).format(value);
const human = value => String(value).replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
let photo=null, repair=null, result=null, previewURL=null, busy=false, timer=null;

async function call(action,payload) {
  const response=await fetch('/gradio_api/call/review',{
    method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({data:[{action,payload}]})
  });
  if(!response.ok) throw new Error('Cannot reach the backend. Open the private Space while signed in and try again.');
  const {event_id}=await response.json();
  if(!event_id) throw new Error('The backend did not accept the request.');
  return new Promise((resolve,reject)=>{
    const stream=new EventSource(`/gradio_api/call/review/${encodeURIComponent(event_id)}`);
    const timeout=setTimeout(()=>finish(new Error('The request timed out. Retry or request human review.')),180000);
    function finish(error,data) { clearTimeout(timeout); stream.close(); error ? reject(error) : resolve(data); }
    stream.addEventListener('complete',event=>{
      try { const data=JSON.parse(event.data)[0]; finish(data?.error ? new Error(data.error) : null,data); }
      catch { finish(new Error('The backend returned an invalid response. Retry or request human review.')); }
    });
    stream.addEventListener('error',()=>finish(new Error('Processing stopped. Check Space availability or the free GPU quota, then retry.')));
  });
}

function el(tag,text,className) {
  const element=document.createElement(tag);
  if(text!==undefined) element.textContent=text;
  if(className) element.className=className;
  return element;
}
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(svg.namespaceURI,'use');
  svg.classList.add('icon'); svg.setAttribute('aria-hidden','true'); use.setAttribute('href','#i-'+name); svg.append(use);
  return svg;
}
function notice(message='',tone='success') {
  $('notice').hidden=!message; $('status').textContent=message;
  $('notice').dataset.tone=tone; $('notice').setAttribute('role',tone==='error' ? 'alert' : 'status');
}
function state(label,kind='') { $('assessment-state').textContent=label; $('assessment-state').dataset.state=kind; }
function lock(locked) {
  busy=locked;
  for(const control of [...$('claim').elements,$('load'),$('sample'),$('new-claim'),$('new-claim-inline')]) control.disabled=locked;
}
function invalidate() {
  result=null; $('result').hidden=true; $('empty-state').hidden=false;
  $('processing-state').hidden=true; state('Awaiting dossier');
}
function activateTab(name) {
  for(const tab of tabs) {
    const active=tab===name;
    $('tab-'+tab).setAttribute('aria-selected',String(active)); $('tab-'+tab).tabIndex=active ? 0 : -1;
    $('view-'+tab).hidden=!active;
  }
}
function citations(evidenceIds=[],clauseIds=[]) {
  const list=el('div',undefined,'citations');
  for(const [ids,tab] of [[evidenceIds,'evidence'],[clauseIds,'policy']]) for(const id of ids) {
    const link=el('a',id,'citation'); link.href='#'+encodeURIComponent(id);
    link.onclick=event=>{
      event.preventDefault(); activateTab(tab);
      for(const previous of document.querySelectorAll('.record.highlight')) previous.classList.remove('highlight');
      const target=$(id);
      if(target) { target.classList.add('highlight'); target.scrollIntoView({block:'nearest'}); target.focus({preventScroll:true}); }
    };
    list.append(link);
  }
  return list;
}
function tags(values) {
  const list=el('div',undefined,'tags');
  for(const value of values) list.append(el('span',human(value),'tag'));
  return list;
}
function evidenceRecord(e) {
  const a=e.attributes;
  const item=el('article',undefined,'record'); item.id=e.evidence_id; item.tabIndex=-1;
  const source=e.source_type==='pdf' ? (e.source_ref.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Document') : human(e.source_type);
  const head=el('div',undefined,'record-head'); head.append(icon(e.source_type==='image' ? 'photo' : 'file'),el('strong',human(a.field)),el('span',source));
  let value=a.value ?? e.claim;
  if(e.source_type==='image') value=a.excerpt || (a.value===true ? 'Visible damage detected.' : a.value===false ? 'No visible damage identified.' : 'Damage visibility is undetermined.');
  else if(Array.isArray(value)) value=value.map(item=>typeof item==='object' ? JSON.stringify(item) : item).join(', ');
  else if(typeof value==='object') value=JSON.stringify(value);
  item.append(head,el('p',String(value)));
  if(e.source_type==='image') item.append(tags([...(a.regions || []),...(a.damage_types || [])]));
  item.append(el('small',`${e.source_ref}${a.page ? ' · page '+a.page : ''} · ${e.evidence_id}`));
  if(a.sha256 || a.model) {
    const provenance=el('details',undefined,'provenance'); provenance.append(el('summary','Provenance'));
    if(a.sha256) provenance.append(el('code','SHA-256: '+a.sha256));
    if(a.model) provenance.append(el('code',`${a.model}\nRevision: ${a.model_revision || 'unspecified'}\nPrompt: ${a.prompt_version || 'unspecified'}`));
    item.append(provenance);
  }
  return item;
}
function show(data) {
  const d=data.decision, evidences=data.evidence_store.evidences;
  const clauses=data.evidence_store.clauses.filter(c=>d.clause_citations.includes(c.clause_id));
  result=data; $('empty-state').hidden=true; $('processing-state').hidden=true; $('result').hidden=false; state('Complete','complete');
  const fraud=d.route==='fraud_review', review=d.decision==='undetermined';
  $('decision').textContent=fraud ? 'Fraud review required' : review ? 'Human review required' : human(d.decision);
  $('decision').dataset.value=d.decision; $('routing').dataset.route=d.route;
  $('decision-card').dataset.tone=fraud ? 'fraud' : review ? 'review' : d.decision==='not_covered' ? 'declined' : 'covered';
  $('decision-icon').querySelector('use').setAttribute('href',review ? '#i-alert' : d.decision==='not_covered' ? '#i-close' : '#i-check');
  $('routing').textContent=fraud ? 'Investigate the flagged contradictions before proceeding.' : review ? 'A claims handler needs to review this dossier.' : 'Automatic recommendation · supported by cited evidence.';
  $('payout').hidden=d.eligible_amount_eur===null;
  $('eligible').textContent=d.eligible_amount_eur===null ? '' : money(d.eligible_amount_eur);
  const score=Math.round(d.fraud_score*100), unknown=d.fraud_risk==='unknown';
  $('risk').textContent=unknown ? '— /100' : `${score}/100`;
  $('risk-level').textContent=human(d.fraud_risk); $('risk-level').dataset.level=d.fraud_risk;
  $('risk-fill').style.width=(unknown ? 0 : Math.max(0,Math.min(100,score)))+'%'; $('risk-fill').dataset.level=d.fraud_risk;
  $('evidence-count').textContent=evidences.length; $('clause-count').textContent=clauses.length;
  for(const id of ['reasons','signals','evidence','clauses','photo-findings']) $(id).replaceChildren();
  for(const reason of d.reasons) {
    const li=el('li'); li.append(el('span',reason.text),citations(reason.evidence_ids,reason.clause_ids)); $('reasons').append(li);
  }
  for(const signal of d.fraud_signals) {
    const li=el('li',undefined,'has-signal'), row=el('div',undefined,'signal-topline');
    row.append(el('span',signal.description),el('span','+'+Math.round(signal.contribution*100)+' points','contribution'));
    li.append(row,citations(signal.evidence_ids)); $('signals').append(li);
  }
  if(!d.fraud_signals.length) { const li=el('li',undefined,'no-signals'); li.append(icon('check'),el('span','No material contradiction detected.')); $('signals').append(li); }
  const images=evidences.filter(e=>e.source_type==='image');
  $('photo-findings').hidden=!images.length;
  for(const image of images) {
    const a=image.attributes, title=el('h4'); title.append(icon('photo'),el('span',a.fixture_only ? 'Synthetic photo annotation' : 'Photo findings'));
    $('photo-findings').append(title,el('p',a.excerpt || 'See the extracted photo evidence.'),tags([...(a.regions || []),...(a.damage_types || [])]));
    $('photo-findings').append(el('small',a.fixture_only ? 'Organizer fixture · this is an annotated illustration.' : 'Model finding · human verification required.'));
  }
  for(const e of evidences) $('evidence').append(evidenceRecord(e));
  for(const c of clauses) {
    const item=el('article',undefined,'record clause-record'); item.id=c.clause_id; item.tabIndex=-1;
    const head=el('div',undefined,'record-head'); head.append(el('strong',c.clause_id),el('span','Policy clause'));
    item.append(head,el('p',c.text),el('small',c.evidence_id)); $('clauses').append(item);
  }
  const m=data.metrics, cost=m.estimated_model_cost_usd;
  $('timing').textContent=`${(m.latency_ms/1000).toFixed(2)}s processing · ${m.model_calls} model ${m.model_calls===1 ? 'call' : 'calls'}`;
  $('cost-note').textContent=`Model API cost: ${cost===null ? 'unknown' : '$'+Number(cost).toFixed(2)} · excludes hosting and compute.`;
  activateTab('summary');
}

async function file(input) {
  const selected=input.files[0];
  if(!selected) return null;
  if(selected.size>5_000_000) throw new Error('Each file must be no larger than 5 MB.');
  const data=new Uint8Array(await selected.arrayBuffer()); let text='';
  for(let i=0;i<data.length;i+=8192) text+=String.fromCharCode(...data.subarray(i,i+8192));
  return {name:selected.name,base64:btoa(text)};
}
function showFiles() {
  if(previewURL) { URL.revokeObjectURL(previewURL); previewURL=null; }
  const p=$('photo').files[0] || photo, r=$('repair').files[0] || repair, policy=$('contract_file').files[0];
  $('photo-zone').classList.toggle('has-file',!!p); $('photo-zone').classList.toggle('has-preview',!!p);
  $('repair-zone').classList.toggle('has-file',!!r); $('photo-preview').hidden=!p;
  if(p) {
    if(p instanceof File) { previewURL=URL.createObjectURL(p); $('photo-preview').src=previewURL; }
    else $('photo-preview').src='data:image/svg+xml;base64,'+p.base64;
    $('photo-name').textContent=p.name; $('photo-hint').textContent=p.name.endsWith('.svg') ? "Organizer's synthetic illustration" : 'Photo attached · select to replace';
  } else { $('photo-preview').removeAttribute('src'); $('photo-name').replaceChildren('Drop a photo, or ',el('span','browse')); $('photo-hint').textContent='JPG, PNG or WebP · up to 5 MB'; }
  if(r) { $('repair-name').textContent=r.name; $('repair-hint').textContent='Document attached · select to replace'; }
  else { $('repair-name').replaceChildren('Drop a document, or ',el('span','browse')); $('repair-hint').textContent='PDF or TXT · up to 5 MB'; }
  $('remove-photo').hidden=!p; $('remove-repair').hidden=!r; $('remove-contract_file').hidden=!policy;
  $('contract-name').textContent=policy ? policy.name : 'Import PDF / text';
  $('contract').required=!policy; $('contract').placeholder=policy ? 'The imported file will supply the policy wording. You can leave this field empty.' : 'Paste the policy clauses here, or import a PDF or text file above.';
}
function policySummary() {
  $('policy-summary').textContent=$('policy_id').value ? `${$('policy_id').value} · ${money(Number($('deductible').value))} deductible` : 'The terms behind the decision.';
}
function reset() {
  if(busy) return;
  $('claim').reset(); $('sample').value=''; photo=repair=null; invalidate(); notice(); showFiles();
  $('policy-details').open=true; policySummary(); $('claim_id').focus();
}
$('new-claim').onclick=reset;
$('new-claim-inline').onclick=reset;
$('sample-shortcut').onclick=()=>{ $('sample').scrollIntoView({block:'center'}); $('sample').focus(); };
$('load').onclick=async()=>{
  if(!$('sample').value) { notice('Choose a demo case from the list first.','error'); $('sample').focus(); return; }
  lock(true); notice("Loading the organizer's demo case…");
  try {
    const data=await call('sample',$('sample').value);
    $('claim').reset();
    for(const key of fields) $(key).value=data[key];
    $('coverage').value=data.coverage.join(', '); photo=data.photo; repair=data.repair;
    invalidate(); showFiles(); policySummary(); $('policy-details').open=false;
    notice('Synthetic demo loaded. You can edit the details or replace its documents before assessing.');
  } catch(error) { notice(error.message,'error'); }
  finally { lock(false); }
};
for(const id of ['photo','repair','contract_file']) {
  $(id).onchange=()=>{
    if(id==='photo') photo=null; if(id==='repair') repair=null;
    const selected=$(id).files[0], allowed=id==='photo' ? /\.(jpe?g|png|webp)$/i : id==='repair' ? /\.(pdf|txt)$/i : /\.(pdf|txt|md)$/i;
    if(selected && (selected.size>5_000_000 || !allowed.test(selected.name))) {
      $(id).value=''; notice('Choose a supported file no larger than 5 MB.','error');
    } else notice();
    invalidate(); showFiles();
  };
  $('remove-'+id).onclick=()=>{ $(id).value=''; if(id==='photo') photo=null; if(id==='repair') repair=null; invalidate(); showFiles(); notice(); };
}
for(const zone of document.querySelectorAll('.upload-zone')) {
  zone.addEventListener('dragover',()=>zone.classList.add('drag-over'));
  for(const event of ['dragleave','drop']) zone.addEventListener(event,()=>zone.classList.remove('drag-over'));
}
$('claim').addEventListener('input',()=>{ if(result) { invalidate(); notice('Dossier updated. Assess again to refresh the recommendation.'); } policySummary(); });
$('claim').addEventListener('invalid',event=>{ if($('policy-details').contains(event.target)) $('policy-details').open=true; },true);
$('claim').onsubmit=async event=>{
  event.preventDefault(); if(busy) return;
  lock(true); invalidate(); notice(); $('empty-state').hidden=true; $('processing-state').hidden=false;
  $('output').setAttribute('aria-busy','true'); state('Processing','loading'); $('submit-label').textContent='Assessing…';
  $('processing-description').textContent='Reading the claim and attached documents…';
  const started=Date.now(); $('elapsed').textContent='0s elapsed';
  timer=setInterval(()=>{ $('elapsed').textContent=Math.floor((Date.now()-started)/1000)+'s elapsed'; },1000);
  if(matchMedia('(max-width: 960px)').matches) $('output').scrollIntoView({block:'start'});
  try {
    const data=Object.fromEntries(fields.map(key=>[key,$(key).value]));
    data.amount=Number(data.amount); data.deductible=Number(data.deductible);
    data.coverage=$('coverage').value.split(',').map(value=>value.trim()).filter(Boolean);
    const policyFile=await file($('contract_file'));
    if(policyFile) {
      $('processing-description').textContent='Extracting the policy wording…';
      const document=await call('document',policyFile);
      if(typeof document?.text!=='string' || !document.text.trim()) throw new Error('No readable policy text was found. Use a text-based PDF or paste the policy wording.');
      data.contract=document.text;
    }
    const currentPhoto=await file($('photo')) || photo, currentRepair=await file($('repair')) || repair;
    $('processing-description').textContent=currentPhoto && !currentPhoto.name.endsWith('.svg') ? 'Inspecting the photo and checking the policy. A free GPU may need a moment to become available.' : 'Checking the evidence, policy clauses and risk indicators…';
    show(await call('assess',{...data,photo:currentPhoto,repair:currentRepair}));
    $('status').textContent='Assessment complete.';
    $('decision').focus({preventScroll:true});
  } catch(error) { invalidate(); state('Needs attention','error'); notice(error.message,'error'); $('notice').scrollIntoView({block:'center'}); }
  finally { clearInterval(timer); timer=null; $('output').setAttribute('aria-busy','false'); $('submit-label').textContent='Assess claim'; lock(false); }
};
for(const [index,name] of tabs.entries()) {
  $('tab-'+name).onclick=()=>activateTab(name);
  $('tab-'+name).onkeydown=event=>{
    let next;
    if(event.key==='ArrowRight') next=(index+1)%tabs.length;
    if(event.key==='ArrowLeft') next=(index+tabs.length-1)%tabs.length;
    if(event.key==='Home') next=0;
    if(event.key==='End') next=tabs.length-1;
    if(next!==undefined) { event.preventDefault(); activateTab(tabs[next]); $('tab-'+tabs[next]).focus(); }
  };
}
$('download').onclick=()=>{
  if(!result) return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  const a=el('a'); a.href=url; a.download='claim-assessment.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};
