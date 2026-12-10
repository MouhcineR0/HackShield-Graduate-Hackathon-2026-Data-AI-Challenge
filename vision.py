"""The existing 4B model and audited prompt; inference only."""
import io
import json
from pathlib import Path
import re
import torch
from PIL import Image, ImageOps
from transformers import AutoProcessor, Qwen3VLForConditionalGeneration

MODEL = 'Qwen/Qwen3-VL-4B-Instruct'
REVISION = 'ebb281ec70b05090aa6165b016eac8ec08e71b17'
TYPES = ['dent', 'scratch', 'broken_glass', 'missing_part', 'puncture', 'tear', 'broken_light']
SCHEMA = {'type':'object','additionalProperties':False,
    'required':['damage_visible','regions','damage_types','description','confidence','quality'],
    'properties':{'damage_visible':{'type':['boolean','null']},
        'regions':{'type':'array','items':{'enum':['front','rear','left','right','unknown']}},
        'damage_types':{'type':'array','items':{'enum':TYPES}},
        'description':{'type':'string'},'confidence':{'type':'number','minimum':0,'maximum':1},
        'quality':{'enum':['usable','unusable']}}}


def parse_output(text, truncated=False):
    if truncated: raise ValueError('Truncated model output.')
    normalization = 'none'
    if text.strip().startswith('```'):
        match = re.fullmatch(r'```(?:json)?\s*\n([\s\S]*?)\n```', text.strip(), re.I)
        if not match: raise ValueError('Invalid JSON envelope.')
        text, normalization = match[1], 'single-json-fence-v1'
    result = json.loads(text)
    if not isinstance(result,dict) or set(result) != set(SCHEMA['required']): raise ValueError('Invalid fields.')
    if result['damage_visible'] is not None and type(result['damage_visible']) is not bool: raise ValueError('Invalid damage flag.')
    for field, allowed, limit in [('regions',['front','rear','left','right','unknown'],5),('damage_types',TYPES,7)]:
        if not isinstance(result[field],list) or len(result[field])>limit or any(v not in allowed for v in result[field]):
            raise ValueError('Invalid damage categories or regions.')
    if type(result['confidence']) not in (int,float) or not 0<=result['confidence']<=1: raise ValueError('Invalid confidence.')
    if result['quality'] not in ['usable','unusable'] or not isinstance(result['description'],str) or not 5<=len(result['description'])<=1500:
        raise ValueError('Invalid description or quality.')
    if result['damage_visible'] is False and result['damage_types']: raise ValueError('Contradictory output.')
    result['description'] = re.sub(r"(['\"])[^'\"\r\n]{2,100}\1", '[image text omitted]', result['description'])
    return dict(**result,model=MODEL,revision=REVISION,precision='float16',prompt='damage-v5-audited',normalization=normalization)


class VisionModel:
    def __init__(self):
        torch.manual_seed(42)
        # ZeroGPU requires CUDA placement during startup, before a GPU lease.
        self.model = Qwen3VLForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,
            dtype=torch.float16,device_map='cuda',attn_implementation='sdpa').eval()
        self.processor = AutoProcessor.from_pretrained(MODEL,revision=REVISION)
        self.prompt = Path(__file__).with_name('damage-prompt.txt').read_text() + '\nReturn exactly one JSON object, no code fences or commentary, matching: ' + json.dumps(SCHEMA)

    @torch.inference_mode()
    def inspect(self,data):
        with Image.open(io.BytesIO(data)) as source:
            if source.format not in ['JPEG','PNG','WEBP'] or min(source.size)<100 or source.width*source.height>25_000_000:
                raise ValueError('Unreadable or oversized photo.')
            image = ImageOps.exif_transpose(source).convert('RGB')
        image.thumbnail((1024,1024))
        encoded=io.BytesIO(); image.save(encoded,'JPEG',quality=85)
        image=Image.open(io.BytesIO(encoded.getvalue())).convert('RGB')
        messages=[{'role':'system','content':self.prompt},{'role':'user','content':[
            {'type':'image'},{'type':'text','text':'Inspect the visible vehicle damage. Return the required JSON.'}]}]
        text=self.processor.apply_chat_template(messages,tokenize=False,add_generation_prompt=True)
        inputs=self.processor(text=[text],images=[image],return_tensors='pt').to(self.model.device)
        inputs.pop('token_type_ids',None)
        output=self.model.generate(**inputs,max_new_tokens=512,do_sample=False,repetition_penalty=1.1)
        generated=output[:,inputs.input_ids.shape[1]:]
        text=self.processor.batch_decode(generated,skip_special_tokens=True,clean_up_tokenization_spaces=False)[0]
        return parse_output(text,generated.shape[1]>=512)
