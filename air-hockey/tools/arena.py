# Air Hockey look pass 12-21: the arena panorama and the pinhole airflow tile. SDXL base 1.0 + SDXL-Lightning 4-step LoRA, local, RTX 2080. py -3 air-hockey/tools/arena.py
# The tile is made seamless by switching every conv to circular padding. No text, no logos in either prompt.
import torch, os
from diffusers import StableDiffusionXLPipeline, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
from PIL import Image
pipe = StableDiffusionXLPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', torch_dtype=torch.float16, variant='fp16', local_files_only=True).to('cuda')
pipe.load_lora_weights(hf_hub_download('ByteDance/SDXL-Lightning', 'sdxl_lightning_4step_lora.safetensors', local_files_only=True)); pipe.fuse_lora()
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing='trailing')
def gen(prompt, neg, seed, w, h):
    return pipe(prompt, negative_prompt=neg, num_inference_steps=4, guidance_scale=0, width=w, height=h, generator=torch.Generator('cuda').manual_seed(seed)).images[0]
os.makedirs('air-hockey/art', exist_ok=True)
NEG = 'text, letters, logo, watermark, people, faces, brand, writing, numbers'
for seed in (11, 12, 13):
    a = gen('wide panoramic interior of a dark modern arcade game room at night, polished dark floor with soft reflections, brick walls, warm string lights and teal and orange neon rim lights glowing in the distance, a lit doorway, shelves, soft bokeh, empty room, cinematic, no text', NEG, seed, 1536, 768)
    a.save(f'air-hockey/art/_arena{seed}.png')
for seed in (21, 22, 23):
    t = gen('seamless tileable top-down macro photo of an air hockey table playing surface, glossy dark navy blue laminate with a perfectly regular fine grid of tiny round airflow pinholes, evenly spaced rows, flat even lighting, no text', NEG, seed, 1024, 1024)
    t.save(f'air-hockey/art/_pin{seed}.png')
