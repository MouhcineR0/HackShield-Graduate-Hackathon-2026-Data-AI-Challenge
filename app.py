"""The existing Space backend and model, with a smaller interface."""
import spaces
import base64
import hashlib
import json
from pathlib import Path
import subprocess
from time import perf_counter
import gradio as gr
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles
from vision import VisionModel, prepare_photo

ROOT=Path(__file__).parent
if not (ROOT/'node_modules/.package-lock.json').exists():
    subprocess.run(['npm','ci','--omit=dev','--no-audit','--no-fund'],cwd=ROOT,check=True)
model=VisionModel()


def node(request):
    result=subprocess.run(['node','claim_runner.js'],cwd=ROOT,input=json.dumps(request,allow_nan=False),
        capture_output=True,text=True,timeout=60)
    if result.returncode: raise ValueError('Invalid input or document.')
    return json.loads(result.stdout)


@spaces.GPU(duration=45)
def inspect_photo(data):
    return model.inspect(data)


def run(request):
    started=perf_counter()
    try:
        if not isinstance(request,dict) or len(json.dumps(request,allow_nan=False))>15_000_000:
            raise ValueError('Request limit exceeded.')
        action,payload=request.get('action'),request.get('payload')
        if action=='sample' and payload in ['CLM-SYN-001','CLM-SYN-002','CLM-SYN-003','CLM-SYN-004']:
            bundle=node(dict(action='sample',id=payload))
            c,p=bundle['claim'],bundle['policy']
            return dict(claim_id=c['claim_id'],incident_date=c['incident']['date'],incident_type=c['incident']['type'],
                description=c['incident']['description'],amount=c['estimated_amount_eur'],policy_id=p['policy_id'],
                effective_from=p['effective_from'],effective_to=p['effective_to'],deductible=p['deductible_eur'],
                coverage=p['coverage'],contract=bundle['contract'],
                photo=next((a for a in bundle['attachments'] if a['name'].endswith('.svg')),None),
                repair=next((a for a in bundle['attachments'] if a['name'].endswith(('.txt','.pdf'))),None))
        if action=='document':
            if len(payload['base64'])>6_666_668: raise ValueError('File limit exceeded.')
            return {'text':node(dict(action='contract',base64=payload['base64'],
                extension='pdf' if payload['name'].lower().endswith('.pdf') else 'txt'))}
        if action!='assess' or not isinstance(payload,dict): raise ValueError('Unsupported request.')
        bundle=dict(claim=dict(claim_id=payload['claim_id'],policy_id=payload['policy_id'],
                incident=dict(date=payload['incident_date'],type=payload['incident_type'],description=payload['description']),
                estimated_amount_eur=payload['amount']),
            policy=dict(policy_id=payload['policy_id'],effective_from=payload['effective_from'],
                effective_to=payload['effective_to'],deductible_eur=payload['deductible'],coverage=payload['coverage']),
            contract=payload['contract'],attachments=[a for a in [payload.get('photo'),payload.get('repair')] if a])
        bundle=node(dict(action='validate',bundle=bundle))
        findings={}
        for attachment in bundle['attachments']:
            if Path(attachment['name']).suffix.lower() in ['.jpg','.jpeg','.png','.webp']:
                data=base64.b64decode(attachment['base64'],validate=True)
                try: record=inspect_photo(prepare_photo(data))
                except Exception: record=dict(error='photo_analysis_unavailable')
                findings[hashlib.sha256(data).hexdigest()]=record
        result=node(dict(action='process',bundle=bundle,findings=findings))
        result['metrics']['latency_ms']=round((perf_counter()-started)*1000,2)
        return result
    except Exception:
        return {'error':'Request rejected. Check the fields and files; retry or request human review.'}


with gr.Blocks(analytics_enabled=False,delete_cache=(3600,3600)) as demo:
    input_data,output_data=gr.JSON(visible=False),gr.JSON(visible=False)
    gr.Button(visible=False).click(run,input_data,output_data,api_name='review',concurrency_limit=1)

if __name__=='__main__':
    demo.queue(max_size=8).launch(server_name='0.0.0.0',server_port=7860,share=False,
        ssr_mode=False,show_error=False,app_kwargs={'routes':[
            Mount('/app',app=StaticFiles(directory=str(ROOT/'static'),html=True))]})
