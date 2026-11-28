// One-off: anime sys_turret by img2img from the painted render (text-to-image kept drawing mechs).
//   node tools/art/turret-i2i.mjs tools/art/raw/sys_turret__84881.png tools/art/raw-anime
import { readFileSync, writeFileSync } from 'node:fs';
const [src, outDir] = process.argv.slice(2);
const C = 'http://127.0.0.1:8188';
const fd = new FormData(); fd.append('image', new Blob([readFileSync(src)]), 'bt_turret_src.png'); fd.append('overwrite', 'true');
const up = await (await fetch(C + '/upload/image', { method: 'POST', body: fd })).json();
const POS = 'masterpiece, best quality, amazing quality, anime style, anime coloring, cel shading, clean lineart, flat colors, sci-fi, no humans, mechanical, ceiling-mounted sentry gun turret, three gun barrels, glowing red sensor lenses, grey armor plating, red trim, circular hatch frame, dramatic rim lighting, dark background';
const NEG = 'worst quality, low quality, lowres, text, watermark, signature, logo, realistic, photorealistic, photo, 3d, render, blurry, humanoid, person, face, legs, arms, mecha, gundam, robot';
async function run(seed, denoise) {
  const wf = {
    '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'waiIllustriousSDXL_v160.safetensors' } },
    '2': { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: POS } },
    '3': { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: NEG } },
    '8': { class_type: 'LoadImage', inputs: { image: up.name } },
    '9': { class_type: 'VAEEncode', inputs: { pixels: ['8', 0], vae: ['1', 2] } },
    '5': { class_type: 'KSampler', inputs: { model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['9', 0], seed, steps: 30, cfg: 6, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise } },
    '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] } },
    '7': { class_type: 'SaveImage', inputs: { images: ['6', 0], filename_prefix: 'breachteam/turret_i2i' } },
  };
  const j = await (await fetch(C + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: wf }) })).json();
  for (;;) {
    await new Promise(r => setTimeout(r, 1500));
    const e = (await (await fetch(`${C}/history/${j.prompt_id}`)).json())[j.prompt_id];
    if (!e) continue;
    if (e.status?.status_str === 'error') throw new Error('failed');
    const img = Object.values(e.outputs || {}).flatMap(o => o.images || [])[0]; if (!img) continue;
    const v = await fetch(`${C}/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder)}&type=output`);
    return Buffer.from(await v.arrayBuffer());
  }
}
const den = [0.5, 0.6, 0.7];
for (const d of den) for (const seed of [91001, 91002]) {
  const s = seed + Math.round(d * 100) * 10;
  writeFileSync(`${outDir}/sys_turret__${s}__i2i${Math.round(d * 100)}.png`, await run(s, d));
  console.log('made', s, d);
}
