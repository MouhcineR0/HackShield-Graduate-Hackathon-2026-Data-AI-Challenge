"""One private-Space server: static frontend and queued claim assessment."""
import spaces  # Import before torch for ZeroGPU.
import json
from pathlib import Path
import gradio as gr
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles
from claim import assess, sample, document_pages
from vision import VisionModel

model = VisionModel()


@spaces.GPU(duration=45)
def inspect_photo(data):
    return model.inspect(data)


def run(request):
    try:
        if not isinstance(request,dict) or len(json.dumps(request,allow_nan=False))>15_000_000:
            raise ValueError('Invalid or oversized request.')
        action, payload = request.get('action'), request.get('payload')
        if action == 'sample' and payload in ['CLM-SYN-001','CLM-SYN-002','CLM-SYN-003','CLM-SYN-004']:
            return sample(payload)
        if action == 'document':
            return '\n'.join(document_pages(payload))
        if action == 'assess' and isinstance(payload,dict):
            return assess(payload,inspect_photo)
        raise ValueError('Unsupported request.')
    except Exception:
        return {'error':'Request rejected. Check the fields and file formats; try again or request human review.'}


with gr.Blocks(analytics_enabled=False,delete_cache=(3600,3600)) as demo:
    input_data, output_data = gr.JSON(visible=False), gr.JSON(visible=False)
    gr.Button(visible=False).click(run,input_data,output_data,api_name='review',concurrency_limit=1)

if __name__ == '__main__':
    demo.queue(max_size=8).launch(server_name='0.0.0.0',server_port=7860,share=False,
        ssr_mode=False,show_error=False,app_kwargs={'routes':[
            Mount('/app',app=StaticFiles(directory=str(Path(__file__).parent/'static'),html=True))]})
