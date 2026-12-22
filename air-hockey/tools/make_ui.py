# Air Hockey UI plates: designed SVG 9-slice plates (carved wood + brass), cozy palette, no gradients. py -3 air-hockey/tools/make_ui.py
import os
D = os.path.join(os.path.dirname(__file__), '..', 'ui'); os.makedirs(D, exist_ok=True)
def plate(name, wood, face, edge, rivet, lip):
    s = f'''<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" shape-rendering="crispEdges">
<path d="M6 0H42L48 6V42L42 48H6L0 42V6Z" fill="#1d130c"/>
<path d="M7 2H41L46 7V41L41 46H7L2 41V7Z" fill="{wood}"/>
<path d="M9 5H39L43 9V39L39 43H9L5 39V9Z" fill="{edge}"/>
<path d="M10 6H38L42 10V38L38 42H10L6 38V10Z" fill="{face}"/>
<path d="M11 7H37V9H11Z" fill="{lip}"/>
<path d="M11 39H37V41H11Z" fill="#00000030"/>
<path d="M12 12H14V14H12ZM34 12H36V14H34ZM12 34H14V36H12ZM34 34H36V36H34Z" fill="{rivet}"/>
</svg>'''
    open(os.path.join(D, name + '.svg'), 'w').write(s)
plate('plate',      '#7a5232', '#f0e2c0', '#c9a96b', '#8a6a3a', '#fff6dc')
plate('plate-hover','#8a6038', '#f8ecd0', '#d6b878', '#8a6a3a', '#ffffff')
plate('plate-down', '#6a4528', '#dccaa0', '#b8975a', '#8a6a3a', '#e8d9b4')
plate('plate-off',  '#5a4a3c', '#bdb29a', '#a89c82', '#7a6e58', '#cfc6b0')
plate('plate-gold', '#8a5a1e', '#f0c35a', '#d19a2c', '#7a4a10', '#ffe6a0')
plate('plate-gold-hover', '#9a6828', '#f8d474', '#dca838', '#7a4a10', '#fff0b8')
plate('plate-gold-down', '#7a4e18', '#d8a840', '#b88420', '#7a4a10', '#f0cf7a')
plate('panel',      '#4a3220', '#2b1d14', '#3a2819', '#8a6a3a', '#4a3524')   # dark HUD / card plate
# life pip (a brass token) and an empty socket
open(os.path.join(D, 'pip.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M5 0H11L16 5V11L11 16H5L0 11V5Z" fill="#1d130c"/><path d="M5 2H11L14 5V11L11 14H5L2 11V5Z" fill="#f0c35a"/><path d="M5 3H11L12 4H4Z" fill="#ffe6a0"/><path d="M4 11H12L11 12H5Z" fill="#c9962c"/></svg>')
open(os.path.join(D, 'pip-off.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M5 0H11L16 5V11L11 16H5L0 11V5Z" fill="#1d130c"/><path d="M5 2H11L14 5V11L11 14H5L2 11V5Z" fill="#3a2819"/></svg>')
# the pad: a carved well for the thumb zone and a knob
open(os.path.join(D, 'knob.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" shape-rendering="crispEdges"><path d="M20 0H44L64 20V44L44 64H20L0 44V20Z" fill="#1d130c"/><path d="M21 4H43L60 21V43L43 60H21L4 43V21Z" fill="#c9962c"/><path d="M22 8H42L56 22V42L42 56H22L8 42V22Z" fill="#f0c35a"/><path d="M24 12H40L44 16H20Z" fill="#ffe6a0"/><path d="M26 28H38V36H26Z" fill="#8a5a1e"/></svg>')
# magnet ring (camera paddle): a thin brass dashed ring, used as a flat texture
open(os.path.join(D, 'ring.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><circle cx="64" cy="64" r="60" fill="none" stroke="#ffe6a0" stroke-width="3" stroke-dasharray="10 8"/><circle cx="64" cy="64" r="50" fill="none" stroke="#f0c35a" stroke-width="1.5" opacity=".6"/></svg>')
# freeze target marker
open(os.path.join(D, 'mark.svg'), 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="none" stroke="#bfe8f0" stroke-width="4" stroke-dasharray="6 6"/><path d="M32 8V20M32 44V56M8 32H20M44 32H56" stroke="#bfe8f0" stroke-width="4"/></svg>')
# results screen (12-22): winner banner (dark face, brass frame) and one row plate per seat with that seat's colour inlaid on the left edge (9-slice, slice 14)
plate('banner', '#8a5a1e', '#2b1d14', '#d19a2c', '#f0c35a', '#4a3524')
for i, col in enumerate(['#e0703f', '#4aa3b5', '#e8c04a', '#8bb35a']):
    open(os.path.join(D, f'row-{i}.svg'), 'w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" shape-rendering="crispEdges">
<path d="M6 0H42L48 6V42L42 48H6L0 42V6Z" fill="#1d130c"/>
<path d="M7 2H41L46 7V41L41 46H7L2 41V7Z" fill="#4a3220"/>
<path d="M9 5H39L43 9V39L39 43H9L5 39V9Z" fill="#3a2819"/>
<path d="M10 6H38L42 10V38L38 42H10L6 38V10Z" fill="#2b1d14"/>
<path d="M4 9H12V39H4Z" fill="#1d130c"/><path d="M5 10H11V38H5Z" fill="{col}"/><path d="M5 10H7V38H5Z" fill="#ffffff55"/>
<path d="M13 7H37V8H13Z" fill="#4a3524"/>
</svg>''')
