"""Versioned envelope handling for future runs. Frozen benchmark code is unchanged."""
import json
import re


def normalize_envelope(content):
    if not isinstance(content,str) or len(content)>20_000:
        raise ValueError('invalid_output_text')
    content=content.strip()
    if not content.startswith('```'):
        return content,'none'
    match=re.fullmatch(r'```(?:json)?[\t ]*\r?\n([\s\S]*?)\r?\n```[\t ]*',content,re.IGNORECASE)
    if not match:
        raise ValueError('unsupported_response_envelope')
    return match.group(1),'single-json-fence-v1'


class EnvelopeProcessor:
    """Delegate all processing except a bounded JSON envelope at decoding."""
    def __init__(self,processor,max_tokens):
        self.original=processor
        self.max_tokens=max_tokens
        self.last_normalization='none'
    def __call__(self,*args,**kwargs):
        return self.original(*args,**kwargs)
    def __getattr__(self,name):
        return getattr(self.original,name)
    def batch_decode(self,sequences,*args,**kwargs):
        if sequences.shape[-1]>=self.max_tokens:
            raise ValueError('generation_truncated')
        outputs=self.original.batch_decode(sequences,*args,**kwargs)
        if len(outputs)!=1:
            raise ValueError('expected_single_generation')
        text,self.last_normalization=normalize_envelope(outputs[0])
        # Full JSON parsing remains strict. Prose, multiple objects and broken JSON fail.
        value=json.loads(text)
        if not isinstance(value,dict):
            raise ValueError('expected_json_object')
        return [text]
