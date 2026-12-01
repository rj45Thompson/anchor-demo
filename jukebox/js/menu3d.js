// The menu: a ring of glowing panels standing in the band's 3D world (the same three.js
// WebGPU scene as the band), turned like a carousel. The selected panel faces the
// camera; its neighbours stand back at an angle, dimmer. Each panel is drawn once into
// a canvas texture. The page (app.js) owns what the items mean; this only draws them,
// turns the ring, and says which panel is under a point on the screen.
import * as THREE from "three/webgpu";

export const MENU_RING = { pivot: [0, 2.35, -17.5], radius: 10.5, step: 0.6, width: 6.2, height: 3.5 };

// The camera while the menu is up: in front of the ring, level with the panels. On a
// narrow screen it backs off so the selected panel still fits across.
export function menuCamera(aspect, now = 0) {
  const narrow = Math.max(0, Math.min(1, (1.3 - aspect) / 0.84));
  const sway = Math.sin(now * 0.35) * 0.18;
  return {
    eye: [sway, 2.45 + narrow * 0.4, 4.6 + narrow * 7],
    target: [sway * 0.4, 2.2 - narrow * 2.4, -8],     // a phone: the ring rides high, clear of the card
    up: [0, 1, 0],
    fov: ((50 + narrow * 6) * Math.PI) / 180,
    near: 0.1,
    far: 260,
  };
}

// Simple line icons, drawn in the panel's colour.
const ICONS = {
  guitar(g, s) {
    g.beginPath(); g.ellipse(-0.18 * s, 0.22 * s, 0.26 * s, 0.3 * s, -0.5, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(-0.18 * s, 0.22 * s, 0.07 * s, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-0.02 * s, 0.02 * s); g.lineTo(0.42 * s, -0.42 * s); g.stroke();
    g.strokeRect(0.36 * s, -0.56 * s, 0.14 * s, 0.14 * s);
  },
  mic(g, s) {
    g.beginPath(); g.roundRect(-0.14 * s, -0.5 * s, 0.28 * s, 0.5 * s, 0.14 * s); g.stroke();
    g.beginPath(); g.arc(0, -0.08 * s, 0.26 * s, 0, Math.PI); g.stroke();
    g.beginPath(); g.moveTo(0, 0.18 * s); g.lineTo(0, 0.42 * s); g.moveTo(-0.18 * s, 0.42 * s); g.lineTo(0.18 * s, 0.42 * s); g.stroke();
  },
  road(g, s) {
    g.beginPath(); g.moveTo(-0.55 * s, 0.1 * s); g.lineTo(-0.25 * s, -0.3 * s); g.lineTo(0.02 * s, 0.02 * s);
    g.lineTo(0.28 * s, -0.42 * s); g.lineTo(0.55 * s, 0.1 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.08 * s, 0.5 * s); g.lineTo(-0.02 * s, 0.18 * s); g.moveTo(0.08 * s, 0.5 * s); g.lineTo(0.02 * s, 0.18 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.5 * s, 0.5 * s); g.lineTo(0.5 * s, 0.5 * s); g.stroke();
  },
  phones(g, s) {
    for (const dx of [-0.26, 0.08]) { g.beginPath(); g.roundRect(dx * s, -0.42 * s, 0.26 * s, 0.5 * s, 0.05 * s); g.stroke(); }
    g.beginPath(); g.arc(-0.13 * s, 0.32 * s, 0.05 * s, 0, Math.PI * 2); g.arc(0.21 * s, 0.32 * s, 0.05 * s, 0, Math.PI * 2); g.stroke();
  },
  play(g, s) {
    g.beginPath(); g.arc(0, 0, 0.45 * s, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-0.13 * s, -0.22 * s); g.lineTo(0.24 * s, 0); g.lineTo(-0.13 * s, 0.22 * s); g.closePath(); g.stroke();
  },
  wave(g, s) {
    g.beginPath();
    for (let i = 0; i <= 40; i++) { const x = (-0.5 + i / 40) * s, y = Math.sin(i * 0.9) * (0.1 + 0.25 * Math.sin((i / 40) * Math.PI)) * s; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  },
};

function panelTexture(item, { W = 1024, H = 578 } = {}) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const col = item.color || "#6ad7ff";
  // Body: deep glass, lit from the top edge.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "rgba(22,26,56,0.94)");
  bg.addColorStop(1, "rgba(5,6,18,0.94)");
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 26); g.fill();
  // Neon frame, drawn twice: a soft halo, then the hard line.
  g.strokeStyle = col; g.shadowColor = col;
  g.shadowBlur = 28; g.lineWidth = 9; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, 24); g.stroke();
  g.shadowBlur = 0; g.lineWidth = 5; g.stroke();
  // Accent bar and kicker.
  g.fillStyle = col; g.fillRect(64, 70, 10, 128);
  g.font = "700 34px 'Segoe UI', system-ui, sans-serif"; g.textBaseline = "top";
  g.fillText(String(item.kicker || "").toUpperCase(), 98, 70);
  // Title.
  g.fillStyle = "#ffffff"; g.font = "800 96px 'Segoe UI', system-ui, sans-serif";
  g.shadowColor = col; g.shadowBlur = 8;
  g.fillText(item.title, 92, 112);
  g.shadowBlur = 0;
  // Lines.
  g.fillStyle = "#dfe5ff"; g.font = "500 40px 'Segoe UI', system-ui, sans-serif";
  (item.lines || []).forEach((line, i) => g.fillText(line, 98, 262 + i * 58));
  // Footer.
  g.fillStyle = col; g.font = "700 24px 'Segoe UI', system-ui, sans-serif";
  g.fillText("JUKE BOX LEGEND", 98, H - 66);
  // Icon, top right.
  const icon = ICONS[item.icon];
  if (icon) {
    g.save(); g.translate(W - 150, 150); g.strokeStyle = col; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round";
    g.shadowColor = col; g.shadowBlur = 16; icon(g, 160); g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMenu3d(scene, items) {
  const R = MENU_RING;
  const group = new THREE.Group();
  group.position.set(...R.pivot);
  scene.add(group);
  const panels = items.map((item, i) => {
    const mat = new THREE.MeshBasicNodeMaterial({ map: panelTexture(item), transparent: true, depthWrite: false });
    mat.toneMapped = false;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(R.width, R.height), mat);
    mesh.userData.index = i;
    mesh.renderOrder = 10;
    group.add(mesh);
    return mesh;
  });
  const state = { at: 0, to: 0, visible: true, fade: 1 };
  const ray = new THREE.Raycaster();

  function place(now) {
    const n = panels.length;
    for (const p of panels) {
      let d = p.userData.index - state.at;
      d = ((((d + n / 2) % n) + n) % n) - n / 2;   // the short way round the ring
      const a = d * R.step;
      p.position.set(Math.sin(a) * R.radius, Math.sin(now * 1.2 + p.userData.index) * 0.04, Math.cos(a) * R.radius);
      p.rotation.y = a;
      const near = Math.max(0, 1 - Math.abs(d));
      const k = (0.32 + 0.68 * near) * state.fade;
      p.material.color.setRGB(k, k, k);
      p.material.opacity = Math.max(0, Math.min(1, (1.6 - Math.abs(d) * 0.55))) * state.fade;
      p.visible = state.fade > 0.01 && Math.abs(d) < 2.6;
      p.scale.setScalar(0.9 + 0.1 * near);
    }
  }

  return {
    panels,
    get selected() { return state.to; },
    select(i) { state.to = ((i % items.length) + items.length) % items.length; },
    // Eases the ring toward the selection (the short way round) and lays the panels out.
    update(now, dt) {
      let target = state.to;
      const n = items.length;
      while (target - state.at > n / 2) target -= n;
      while (state.at - target > n / 2) target += n;
      state.at += (target - state.at) * Math.min(1, dt * 9);
      if (Math.abs(state.at - target) < 1e-3) state.at = state.to;
      state.fade += ((state.visible ? 1 : 0) - state.fade) * Math.min(1, dt * 7);
      place(now);
    },
    show(on) { state.visible = on; },
    // The panel under a point on the screen (normalised device coordinates), or -1.
    pick(camera, x, y) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(panels.filter((p) => p.visible), false)[0];
      return hit ? hit.object.userData.index : -1;
    },
  };
}
