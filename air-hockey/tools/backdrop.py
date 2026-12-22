# Air Hockey room backdrops: SDXL base 1.0 + SDXL-Lightning 4-step LoRA, local, RTX 2080. py -3 air-hockey/tools/backdrop.py
import torch, os
from diffusers import StableDiffusionXLPipeline, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
pipe = StableDiffusionXLPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', torch_dtype=torch.float16, variant='fp16', local_files_only=True).to('cuda')
pipe.load_lora_weights(hf_hub_download('ByteDance/SDXL-Lightning', 'sdxl_lightning_4step_lora.safetensors', local_files_only=True)); pipe.fuse_lora()
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing='trailing')
J = [('wall', 7301, 'flat straight-on view of a cozy game room wall, warm wooden panelling below and soft cream painted wall above, framed pictures of mountains and a bookshelf, string of warm bulbs, plants, hand-crafted wool texture, soft warm evening light, no text, no logos, no people', 1344, 768),
     ('floor', 7302, 'top-down flat view of a cozy rug on a wooden plank floor, woven wool rug with a simple geometric border in teal, mustard and cream, warm light, no text, no logos, no people', 1024, 1024)]
os.makedirs('air-hockey/art', exist_ok=True)
for name, seed, prompt, w, h in J:
    im = pipe(prompt, negative_prompt='text, letters, logo, watermark, people, neon, harsh', num_inference_steps=4, guidance_scale=0, width=w, height=h, generator=torch.Generator('cuda').manual_seed(seed)).images[0]
    im.save(f'air-hockey/art/{name}.png')
