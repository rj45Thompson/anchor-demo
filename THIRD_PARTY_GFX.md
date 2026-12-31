# Third-party graphics code

Shader code in `core/gfx/` that comes from other people's open work. All of it is MIT. No pictures, models or sounds were taken; the noise is made by `core/gfx/noise.js`.

| Our file | From | Pinned commit | Licence and copyright |
|---|---|---|---|
| `core/gfx/rain.js` | [billpwchan/neon-zenith](https://github.com/billpwchan/neon-zenith) `src/atmos/rain.js` | `bf7c31a8076e24d482352d4e21cb0066d864324c` | MIT, Copyright (c) 2026 Bill Chan |
| `core/gfx/wet.js` | the same, `src/city/ground.js` | `bf7c31a8076e24d482352d4e21cb0066d864324c` | MIT, Copyright (c) 2026 Bill Chan |
| `core/gfx/wet.js` (rings in puddles) | named by neon-zenith as "threejs-punk, MIT": [ektogamat/threejs-conference](https://github.com/ektogamat/threejs-conference) | seen at `8cc20593b2270e2ce832e7b7b44356705daddec4` | MIT, Copyright (c) 2026 Anderson Mancini and Sunag |
| `core/gfx/rays.js` | [mrdoob/three.js](https://github.com/mrdoob/three.js) r188 `examples/jsm/tsl/display/GodraysNode.js`, `depthAwareBlend.js` | `ef8cc6431ec0caea30aa9326dcf5d55d83f77391` | MIT, Copyright (c) 2010-2026 three.js authors |
| `core/gfx/upscale.js` | the same, `FSR1Node.js` | `ef8cc6431ec0caea30aa9326dcf5d55d83f77391` | MIT, Copyright (c) 2010-2026 three.js authors |
| `core/gfx/upscale.js` (method) | [GPUOpen-Effects/FidelityFX-FSR](https://github.com/GPUOpen-Effects/FidelityFX-FSR) | by way of three.js | MIT, Copyright (c) 2021 Advanced Micro Devices, Inc. |
| `core/gfx/water.js` | [norio/three-stylized-water](https://github.com/norio/three-stylized-water) `src/water/` | `47cc9020e3926e648cef247687209f16736d078b` | MIT, Copyright (c) 2025 MatrixRex, Copyright (c) 2026 norio |
| `core/gfx/noise.js` (hashes in the shader) | "Hash without Sine", https://www.shadertoy.com/view/4djSRW | by way of neon-zenith | MIT, Copyright (c) 2014 David Hoskins |

## The MIT licence, for all of the above

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
