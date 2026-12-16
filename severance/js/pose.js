// The camera and the pose tracker. MediaPipe Pose Landmarker (Google, Apache 2.0), loaded from jsDelivr and Google's
// model storage when the player asks for the camera. Frames are read in this page and go nowhere else.
const VER = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarkerPromise = null;
function loadLandmarker() {
  landmarkerPromise ||= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
    try { return await PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { console.warn('pose: no GPU delegate, using the CPU', e); return await PoseLandmarker.createFromOptions(files, opts('CPU')); }
  })();
  landmarkerPromise.catch(() => { landmarkerPromise = null; });   // a failed download may work on the next try
  return landmarkerPromise;
}

export function explain(e) {
  switch (e && e.name) {
    case 'NotAllowedError': case 'SecurityError': return 'The camera was blocked. Allow it for this site in your browser, then try again.';
    case 'NotFoundError': case 'OverconstrainedError': return 'No camera was found on this device.';
    case 'NotReadableError': return 'Another app is using the camera. Close it and try again.';
    default: return navigator.mediaDevices ? 'The body tracker could not load. Check your connection and try again.' : 'This browser cannot use a camera here. Open the game in Safari or Chrome.';
  }
}

export class PoseCamera {
  constructor(video) {
    this.video = video; this.stream = null; this.lm = null; this.landmarker = null;
    this.lastTime = -1; this.lastStamp = 0; this.frames = 0; this.ms = 0;
  }
  get aspect() { return (this.video.videoWidth || 4) / (this.video.videoHeight || 3); }
  get running() { return !!this.stream && !!this.landmarker; }

  async start() {
    const gen = (this.gen = (this.gen || 0) + 1);
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no mediaDevices');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    if (gen !== this.gen) { stream.getTracks().forEach((t) => t.stop()); return false; }
    this.stream = stream;
    this.video.srcObject = stream;
    try {
      await this.video.play();
      const lm = await loadLandmarker();
      if (gen !== this.gen) return false;
      this.landmarker = lm;
    } catch (e) { this.stop(); throw e; }
    return true;
  }

  // Runs the tracker if the camera has a new frame. Returns the seconds since the last detection, or 0 if there was none.
  poll(now) {
    const v = this.video;
    if (!this.running || v.readyState < 2 || v.currentTime === this.lastTime) return 0;
    this.lastTime = v.currentTime;
    const stamp = Math.max(now, this.lastStamp + 1);
    const t0 = performance.now();
    const res = this.landmarker.detectForVideo(v, stamp);
    this.ms = performance.now() - t0;
    this.lm = res.landmarks && res.landmarks[0] ? res.landmarks[0] : null;
    res.close?.();
    const dt = this.lastStamp ? (stamp - this.lastStamp) / 1000 : 1 / 30;
    this.lastStamp = stamp;
    this.frames++;
    return Math.min(0.2, dt);
  }

  stop() {
    this.gen = (this.gen || 0) + 1;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.landmarker = null; this.lm = null;
    this.video.srcObject = null;
  }
}
