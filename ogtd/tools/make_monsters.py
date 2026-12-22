# OG Tower Defense monster sprites (12-22). Local SDXL base 1.0 + SDXL-Lightning 4-step LoRA on the RTX 2080, original prompts, no third-party art.
# 1024 px renders on a flat grey ground into tools/_raw (not in git). assemble_monsters.py cuts them out and packs the sheet.
# py -3 ogtd/tools/make_monsters.py [--seeds 1] [--round N] [--only id,id] [--contact]
import sys, os
from PIL import Image
import torch
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'assets', 'monsters'); RAW = os.path.join(HERE, '_raw'); os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
STYLE = 'cute chibi fantasy game monster, hand-painted storybook illustration, soft painterly shading, bold clean dark outline, vibrant saturated colors, full body, centered, 3/4 view, plain flat light grey background, no shadow on the ground'
MON = [
 ('runner',  'a tiny speedy fox-rabbit critter with huge ears racing forward with a yellow lightning streak behind, big happy eyes, bright orange fur'),
 ('brute',   'a chubby armoured rhino-beetle brute wearing riveted iron plate armour and a spiked helmet, stubby legs, grumpy face'),
 ('flyer',   'a round fluffy purple bat-bird puffball flying with small leathery wings, tiny fangs, big glossy eyes'),
 ('medic',   'a little mushroom-capped healer sprite with a glowing green plus-sign emblem on its cap, holding a leaf staff, pink cheeks, kind smile'),
 ('splitter','a wobbly translucent orange jelly blob monster with two big eyes and a cheeky grin, a few small baby blobs stuck to its sides'),
 ('burrower','a cute mole monster with a huge pink nose, brass goggles and big digging claws, popping up out of a small mound of brown dirt'),
 ('warden',  'a cute turtle knight carrying a huge round blue shield-shell with a shimmering blue magic ward bubble around it'),
 ('mini',    'a tiny green slime blob with one big eye, very simple round shape, smiling'),
 ('bossBrute',  'a giant gorgon ogre bruiser in heavy dented plate armour with a horned helmet and a huge spiked club, angry but cartoonish'),
 ('bossQueen',  'a giant brood queen spider-beetle with a golden crown and glowing egg sacs on her back, many legs, menacing but cute'),
 ('bossWyrm',   'a blue storm wyrm dragon with crackling yellow lightning around its wings, long tail, wings spread wide, fierce but cute'),
 ('bossWarlord','a goblin warlord with an oversized feathered war helmet, a war banner on his back and a big drum, snarling grin'),
 ('bossTitan',  'an elder stone colossus golem covered in moss with glowing orange runes, huge fists, tiny glowing eyes'),
 ('coin', 'one single shiny round gold coin with a star embossed on it, front view, sparkle'),
 ('puff', 'one soft round white cartoon dust cloud puff with little stars, simple painted smoke ball'),
]
NEG = 'text, letters, watermark, logo, multiple characters, cropped, frame, border, photo, realistic, 3d render, ground shadow, floor'
args = sys.argv[1:]
def arg(k, d=None): return args[args.index(k) + 1] if k in args else d
seeds = int(arg('--seeds', 1)); only = arg('--only')
from diffusers import StableDiffusionXLPipeline, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
pipe = StableDiffusionXLPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', torch_dtype=torch.float16, variant='fp16', local_files_only=True).to('cuda')
pipe.load_lora_weights(hf_hub_download('ByteDance/SDXL-Lightning', 'sdxl_lightning_4step_lora.safetensors', local_files_only=True)); pipe.fuse_lora()
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing='trailing')

picked = {}
for mid, desc in MON:
    if only and mid not in only.split(','): continue
    for s in range(seeds):
        seed = 5000 + 37 * MON.index((mid, desc)) + s + 1000 * int(arg('--round', 0))
        f = os.path.join(RAW, f'{mid}_{seed}.png')
        if not os.path.exists(f):
            pipe(f'{desc}, {STYLE}', negative_prompt=NEG, num_inference_steps=4, guidance_scale=0, width=1024, height=1024, generator=torch.Generator('cuda').manual_seed(seed)).images[0].save(f)
    print('made', mid, flush=True)
# contact sheet of the raw candidates for review
if '--contact' in args:
    files = sorted(f for f in os.listdir(RAW) if f.endswith('.png'))
    cols = seeds; rows = (len(files) + cols - 1) // cols
    sh = Image.new('RGB', (cols * 256, rows * 256), (40, 40, 40))
    for i, f in enumerate(files): sh.paste(Image.open(os.path.join(RAW, f)).resize((256, 256)), ((i % cols) * 256, (i // cols) * 256))
    sh.save(os.path.join(RAW, '_contact.jpg'), quality=85); print('contact', len(files))
