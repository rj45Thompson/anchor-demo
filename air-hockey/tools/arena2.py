# second pass: the pinhole airflow tile as a perforated-sheet macro; made seamless afterwards by mirror-tiling (circular conv padding turned the VAE to noise)
import torch, os, sys
from diffusers import StableDiffusionXLPipeline, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
pipe = StableDiffusionXLPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', torch_dtype=torch.float16, variant='fp16', local_files_only=True).to('cuda')
pipe.load_lora_weights(hf_hub_download('ByteDance/SDXL-Lightning', 'sdxl_lightning_4step_lora.safetensors', local_files_only=True)); pipe.fuse_lora()
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing='trailing')
NEG = 'text, letters, logo, watermark, people, rust, scratches, dirt, uneven, big holes, screws'
P = ['flat top-down macro photo of dark navy blue perforated steel sheet, perfectly regular square grid of tiny round holes, rows and columns of small identical pinholes, uniform even spacing, flat lighting',
     'flat top-down view of black perforated speaker grille mesh with a regular grid of small round holes, uniform orderly pattern, studio lighting, macro']
for i, p in enumerate(P):
    for seed in (31, 32, 33):
        pipe(p, negative_prompt=NEG, num_inference_steps=4, guidance_scale=0, width=768, height=768, generator=torch.Generator('cuda').manual_seed(seed)).images[0].save(f'air-hockey/art/_perf{i}{seed}.png')
