// One thumb: tap anywhere (or Space) drops the crate. Built on kit/input.js (tap mode, shared by every hot-seat player).
import { makeControls } from '../../kit/input.js';
export const { read, fit, draw } = makeControls({ mode: 'tap', shared: true, buttons: [{ id: 'drop', key: 'Space' }], map: (r) => (r.tap || r.pressed.drop ? { drop: true } : null) });
