"""The working Space model loader and inference path, without benchmark code."""
import io
import json
from pathlib import Path
import torch
from PIL import Image, ImageOps
from transformers import AutoProcessor, Qwen3VLForConditionalGeneration
from vision_json import EnvelopeProcessor

MODEL = 'Qwen/Qwen3-VL-4B-Instruct'
REVISION = 'ebb281ec70b05090aa6165b016eac8ec08e71b17'


class VisionModel:
    def __init__(self):
        torch.manual_seed(42)
        self.model=Qwen3VLForConditionalGeneration.from_pretrained(MODEL,revision=REVISION,
            dtype=torch.float16,device_map='cuda',attn_implementation='sdpa').eval()
        self.processor=EnvelopeProcessor(AutoProcessor.from_pretrained(MODEL,revision=REVISION),512)
        self.prompt=Path(__file__).with_name('damage-prompt.txt').read_text()

    @torch.inference_mode()
    def inspect(self,data):
        image=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
        image.thumbnail((1024,1024))
        schema={"type":"object","additionalProperties":False,"required":["damage_visible","regions","damage_types","description","confidence","quality"],
            "properties":{"damage_visible":{"type":["boolean","null"]},"regions":{"type":"array","items":{"enum":["front","rear","left","right","unknown"]}},
                "damage_types":{"type":"array","items":{"enum":["dent","scratch","broken_glass","missing_part","puncture","tear","broken_light"]}},
                "description":{"type":"string"},"confidence":{"type":"number","minimum":0,"maximum":1},"quality":{"enum":["usable","unusable"]}}}
        instruction=self.prompt+'\nReturn exactly one JSON object, no code fences or commentary, matching: '+json.dumps(schema)
        messages=[{'role':'system','content':instruction},{'role':'user','content':[{'type':'image'},{'type':'text','text':'Inspect the visible vehicle damage. Return the required JSON.'}]}]
        text=self.processor.apply_chat_template(messages,tokenize=False,add_generation_prompt=True)
        inputs=self.processor(text=[text],images=[image],return_tensors='pt').to(self.model.device)
        inputs.pop('token_type_ids',None)
        output=self.model.generate(**inputs,max_new_tokens=512,do_sample=False,repetition_penalty=1.1)
        generated=output[:,inputs.input_ids.shape[1]:]
        content=self.processor.batch_decode(generated,skip_special_tokens=True,clean_up_tokenization_spaces=False)[0].strip()
        return dict(prediction=json.loads(content),normalization=self.processor.last_normalization)


def prepare_photo(data):
    """Same preprocessing as the existing Space; validation occurs before GPU allocation."""
    with Image.open(io.BytesIO(data)) as image:
        if image.format not in ['JPEG','PNG','WEBP'] or min(image.size)<100 or image.width*image.height>25_000_000:
            raise ValueError('Unsupported photo.')
        image.verify()
    with Image.open(io.BytesIO(data)) as image:
        image=ImageOps.exif_transpose(image).convert('RGB')
        image.thumbnail((1024,1024))
        output=io.BytesIO(); image.save(output,'JPEG',quality=85)
        return output.getvalue()
