// test double for the PhonePad relay's host script: one fake phone (seat 2 = relay "player 2") shown to the page as an ordinary Gamepad
export const PhonePad = { async start() {
  const pad = { id: 'PhonePad player 2 (fake)', index: 0, connected: true, seat: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__fakePad = pad; navigator.getGamepads = () => [pad];
  return { code: 'TEST', join: 'http://x/', drawQR(c) { const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(8, 8, 40, 40); }, pads: new Map() };
} };
