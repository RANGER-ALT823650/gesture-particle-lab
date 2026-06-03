import './style.css';
import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const canvas = document.querySelector('#stage');
const video = document.querySelector('#cameraVideo');
const handOverlay = document.querySelector('#handOverlay');
const overlayContext = handOverlay.getContext('2d');
const cameraButton = document.querySelector('#cameraButton');
const cameraPlaceholder = document.querySelector('#cameraPlaceholder');
const demoToggle = document.querySelector('#demoToggle');
const trackingStatus = document.querySelector('#trackingStatus');
const particleReadout = document.querySelector('#particleReadout');
const fpsReadout = document.querySelector('#fpsReadout');
const patternReadout = document.querySelector('#patternReadout');
const paletteReadout = document.querySelector('#paletteReadout');
const inputReadout = document.querySelector('#inputReadout');
const openMeter = document.querySelector('#openMeter');
const pinchMeter = document.querySelector('#pinchMeter');
const energyMeter = document.querySelector('#energyMeter');
const leftPanelToggle = document.querySelector('#leftPanelToggle');
const rightPanelToggle = document.querySelector('#rightPanelToggle');

const settings = {
  count: 14000,
  size: 0.8,
  glow: 0.75,
  chaos: 0.45,
  pattern: 'galaxy',
  palette: 'aurora',
};

const patterns = [
  { id: 'galaxy', label: 'Galaxy', builder: buildGalaxy },
  { id: 'sphere', label: 'Nebula', builder: buildSphere },
  { id: 'saturn', label: 'Saturn', builder: buildSaturn },
  { id: 'dna', label: 'DNA', builder: buildDna },
  { id: 'heart', label: 'Heart', builder: buildHeart },
  { id: 'lotus', label: 'Lotus', builder: buildLotus },
  { id: 'wave', label: 'Wave', builder: buildWave },
  { id: 'glyph', label: 'G3', builder: buildGlyph },
];

const palettes = {
  aurora: ['#55f7d2', '#4d9cff', '#ff4fbc', '#ffe26f'],
  prism: ['#f9fbff', '#ff5f57', '#37e05f', '#5e7cff'],
  ember: ['#ffd166', '#f95738', '#00b4d8', '#f7f7f2'],
  cyber: ['#7cf7ff', '#f72585', '#b8f35c', '#f8f9fa'],
  mono: ['#ffffff', '#9be7ff', '#ffcf7a', '#ff77a9'],
};

let scene;
let camera;
let renderer;
let particles;
let geometry;
let material;
let positions;
let targets;
let velocities;
let seeds;
let baseSizes;
let sizes;
let colors;
let handLandmarker;
let cameraStream;
let cameraReady = false;
let mediaPipeReady = false;
let lastVideoTime = -1;
let lastFrameTime = performance.now();
let fpsFrameCount = 0;
let fpsAccumulator = 0;
let burst = 0;
let resizeQueued = false;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

const pointer = {
  x: 0,
  y: 0,
  worldX: 0,
  worldY: 0,
  active: false,
  down: false,
};

const gesture = {
  active: false,
  x: 0.5,
  y: 0.5,
  worldX: 0,
  worldY: 0,
  openness: 0.72,
  pinch: 0,
  pointing: 0,
  indexOnly: false,
  energy: 0.25,
  palmYaw: 0,
  palmPitch: 0,
  velocity: 0,
  lastX: 0.5,
  lastY: 0.5,
};

const doublePinchSwitch = {
  closeThreshold: 0.3,
  releaseThreshold: 0.5,
  maxTapDurationMs: 260,
  minGapMs: 70,
  maxGapMs: 720,
  cooldownMs: 850,
  state: 'open',
  closedAt: 0,
  firstTapAt: 0,
  tapCount: 0,
  cooldownUntil: 0,
};

const cloudScale = {
  current: 1,
  target: 1,
  intent: 0,
  min: 0.42,
  max: 2.75,
};

const palmYawRotation = {
  current: 0,
  target: 0,
  follow: 0,
  lastAngle: 0,
  hasLastAngle: false,
};

const palmPitchRotation = {
  current: 0,
  target: 0,
  follow: 0,
  lastAngle: 0,
  hasLastAngle: false,
};

const scratchColor = new THREE.Color();
const paletteColors = [];

init();

function init() {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020204, 0.035);

  camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0.3, 18);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x020204, 1);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);

  createParticles(settings.count);
  buildControls();
  bindEvents();
  updateReadouts();
  animate(performance.now());
}

function createParticles(count) {
  if (particles) {
    geometry.dispose();
    material.dispose();
    scene.remove(particles);
  }

  positions = new Float32Array(count * 3);
  targets = new Float32Array(count * 3);
  velocities = new Float32Array(count * 3);
  seeds = new Float32Array(count);
  baseSizes = new Float32Array(count);
  sizes = new Float32Array(count);
  colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    seeds[i] = Math.random();
    baseSizes[i] = 0.48 + Math.random() * 1.25;
    sizes[i] = baseSizes[i];
    const i3 = i * 3;
    positions[i3] = randomRange(-9, 9);
    positions[i3 + 1] = randomRange(-5, 5);
    positions[i3 + 2] = randomRange(-5, 5);
  }

  buildTargets(settings.pattern);
  applyPalette(settings.palette);

  geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  material = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPointScale: { value: settings.size },
      uAlpha: { value: 0.58 },
      uGlow: { value: settings.glow },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      varying float vDepth;
      uniform float uPointScale;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vDepth = clamp((-mvPosition.z - 2.0) / 28.0, 0.0, 1.0);
        gl_PointSize = aSize * uPointScale * uPixelRatio * (145.0 / max(3.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vDepth;
      uniform float uAlpha;
      uniform float uGlow;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float core = smoothstep(0.18, 0.0, d);
        float halo = smoothstep(0.5, 0.08, d) * 0.65;
        float alpha = (core + halo * uGlow) * uAlpha;
        vec3 color = mix(vColor, vec3(1.0), core * 0.45 + vDepth * 0.1);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    vertexColors: true,
  });

  particles = new THREE.Points(geometry, material);
  scene.add(particles);
  particleReadout.textContent = count.toLocaleString('zh-CN');
}

function buildControls() {
  const patternGrid = document.querySelector('#patternGrid');
  patterns.forEach((pattern) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pattern-button';
    button.dataset.pattern = pattern.id;
    button.textContent = pattern.label;
    button.addEventListener('click', () => setPattern(pattern.id));
    patternGrid.append(button);
  });

  const paletteRow = document.querySelector('#paletteRow');
  Object.entries(palettes).forEach(([id, colorsForPalette]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'palette-button';
    button.dataset.palette = id;
    button.title = id;
    button.style.setProperty('--swatch-a', colorsForPalette[0]);
    button.style.setProperty('--swatch-b', colorsForPalette[1]);
    button.style.setProperty('--swatch-c', colorsForPalette[2]);
    button.addEventListener('click', () => setPalette(id));
    paletteRow.append(button);
  });

  document.querySelector('#densitySlider').addEventListener('change', (event) => {
    settings.count = Number(event.target.value);
    createParticles(settings.count);
    updateReadouts();
  });
  document.querySelector('#densitySlider').addEventListener('input', (event) => {
    particleReadout.textContent = Number(event.target.value).toLocaleString('zh-CN');
  });
  document.querySelector('#sizeSlider').addEventListener('input', (event) => {
    settings.size = Number(event.target.value);
    material.uniforms.uPointScale.value = settings.size;
  });
  document.querySelector('#glowSlider').addEventListener('input', (event) => {
    settings.glow = Number(event.target.value);
    material.uniforms.uGlow.value = settings.glow;
  });
  document.querySelector('#chaosSlider').addEventListener('input', (event) => {
    settings.chaos = Number(event.target.value);
  });
  document.querySelector('#burstButton').addEventListener('click', () => triggerBurst(1));
  document.querySelector('#randomizeButton').addEventListener('click', randomizeScene);
  document.querySelector('#captureButton').addEventListener('click', captureFrame);
  document.querySelector('#fullscreenButton').addEventListener('click', toggleFullscreen);
  leftPanelToggle.addEventListener('click', () => togglePanel(leftPanelToggle));
  rightPanelToggle.addEventListener('click', () => togglePanel(rightPanelToggle));
  cameraButton.addEventListener('click', startCamera);
}

function bindEvents() {
  window.addEventListener('resize', () => {
    resizeQueued = true;
  });

  window.addEventListener('pointermove', (event) => {
    pointer.active = true;
    pointer.x = event.clientX / window.innerWidth;
    pointer.y = event.clientY / window.innerHeight;
    pointer.worldX = (pointer.x - 0.5) * 16;
    pointer.worldY = (0.5 - pointer.y) * 9;
  });

  window.addEventListener('pointerdown', () => {
    pointer.down = true;
    triggerBurst(0.7);
  });

  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  window.addEventListener(
    'wheel',
    (event) => {
      cloudScale.target = clamp(cloudScale.target - event.deltaY * 0.0012, cloudScale.min, cloudScale.max);
    },
    { passive: true },
  );

  demoToggle.addEventListener('change', () => {
    updateReadouts();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      triggerBurst(0.9);
    }
    if (event.key.toLowerCase() === 'r') {
      randomizeScene();
    }
  });
}

async function startCamera() {
  if (cameraStream) {
    stopCamera();
    return;
  }

  cameraButton.disabled = true;
  trackingStatus.textContent = '加载';
  inputReadout.textContent = 'Camera loading';

  try {
    if (!mediaPipeReady) {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
      });
      mediaPipeReady = true;
    }

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 960 },
        height: { ideal: 540 },
        facingMode: 'user',
      },
      audio: false,
    });
    video.srcObject = cameraStream;
    await video.play();
    resizeOverlay();
    cameraReady = true;
    demoToggle.checked = false;
    cameraPlaceholder.classList.add('is-hidden');
    cameraButton.textContent = '关闭摄像头';
    trackingStatus.textContent = '追踪';
  } catch (error) {
    console.warn(error);
    trackingStatus.textContent = '演示';
    inputReadout.textContent = 'Pointer + Demo';
    demoToggle.checked = true;
  } finally {
    cameraButton.disabled = false;
  }
}

function stopCamera() {
  cameraStream.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  cameraReady = false;
  gesture.active = false;
  gesture.indexOnly = false;
  gesture.pointing = 0;
  resetDoublePinchSwitch();
  palmYawRotation.hasLastAngle = false;
  palmPitchRotation.hasLastAngle = false;
  video.srcObject = null;
  overlayContext.clearRect(0, 0, handOverlay.width, handOverlay.height);
  cameraPlaceholder.classList.remove('is-hidden');
  cameraButton.textContent = '启动摄像头';
  trackingStatus.textContent = '演示';
  demoToggle.checked = true;
  updateReadouts();
}

function detectHand() {
  if (!cameraReady || !handLandmarker || video.currentTime === lastVideoTime) {
    return;
  }

  lastVideoTime = video.currentTime;
  const result = handLandmarker.detectForVideo(video, performance.now());
  const landmarks = result.landmarks?.[0];
  const worldLandmarks = result.worldLandmarks?.[0] ?? landmarks;

  if (!landmarks) {
    gesture.active = false;
    gesture.indexOnly = false;
    resetDoublePinchSwitch();
    palmYawRotation.hasLastAngle = false;
    palmPitchRotation.hasLastAngle = false;
    trackingStatus.textContent = demoToggle.checked ? '演示' : '等待';
    overlayContext.clearRect(0, 0, handOverlay.width, handOverlay.height);
    return;
  }

  gesture.active = true;
  trackingStatus.textContent = '追踪';
  updateGestureFromLandmarks(landmarks, worldLandmarks);
  drawHand(landmarks);
}

function updateGestureFromLandmarks(landmarks, worldLandmarks) {
  const thumb = landmarks[4];
  const index = landmarks[8];
  const middle = landmarks[12];
  const ring = landmarks[16];
  const pinky = landmarks[20];
  const wrist = landmarks[0];
  const centerX = (thumb.x + index.x + middle.x + ring.x + pinky.x + wrist.x) / 6;
  const centerY = (thumb.y + index.y + middle.y + ring.y + pinky.y + wrist.y) / 6;
  const palmMetrics = getPalmMetrics(landmarks, worldLandmarks);
  const fingerScores = getFingerExtensionScores(landmarks, palmMetrics);
  const openness = getFiveFingerOpenness(landmarks, palmMetrics, fingerScores);
  const pinchDistance = distance2d(thumb, index) / palmMetrics.size;
  const indexOnly = isIndexOnlyGesture(fingerScores, pinchDistance);
  const rawPinch = 1 - smoothstep(0.28, 0.62, pinchDistance);
  const pinch = indexOnly ? 0 : rawPinch;
  const now = performance.now();

  if (indexOnly) {
    resetDoublePinchSwitch({ keepCooldown: true });
  } else {
    updateDoublePinchSwitch(pinchDistance, now, fingerScores);
  }

  gesture.lastX = gesture.x;
  gesture.lastY = gesture.y;
  const targetX = indexOnly ? 1 - index.x : 1 - centerX;
  const targetY = indexOnly ? index.y : centerY;
  const follow = indexOnly ? 0.52 : 0.35;
  gesture.x += (targetX - gesture.x) * follow;
  gesture.y += (targetY - gesture.y) * follow;
  gesture.worldX = (gesture.x - 0.5) * 16;
  gesture.worldY = (0.5 - gesture.y) * 9;
  gesture.openness += (openness - gesture.openness) * 0.34;
  gesture.pinch += (pinch - gesture.pinch) * 0.35;
  gesture.indexOnly = indexOnly;
  gesture.pointing += ((indexOnly ? 1 : 0) - gesture.pointing) * 0.42;
  gesture.palmYaw = palmMetrics.yaw;
  gesture.palmPitch = palmMetrics.pitch;
  gesture.velocity = Math.hypot(gesture.x - gesture.lastX, gesture.y - gesture.lastY) * 22;
  gesture.energy +=
    (clamp(gesture.velocity + gesture.pinch * 0.35 + gesture.pointing * 0.12, 0, 1) - gesture.energy) * 0.2;
  updatePalmYawTarget(palmMetrics.yaw);
  updatePalmPitchTarget(palmMetrics.pitch);

  if (!indexOnly && gesture.pinch > 0.82 && gesture.energy > 0.4) {
    triggerBurst(0.35);
  }
}

function updateDemoGesture(time) {
  if (!demoToggle.checked && gesture.active) {
    return;
  }

  const targetX = pointer.active ? pointer.x : 0.5 + Math.sin(time * 0.00021) * 0.26;
  const targetY = pointer.active ? pointer.y : 0.5 + Math.cos(time * 0.00017) * 0.22;
  gesture.x += (targetX - gesture.x) * 0.04;
  gesture.y += (targetY - gesture.y) * 0.04;
  gesture.worldX = (gesture.x - 0.5) * 16;
  gesture.worldY = (0.5 - gesture.y) * 9;

  const openness = pointer.down ? 0.25 : 0.68 + Math.sin(time * 0.0011) * 0.24;
  const pinch = pointer.down ? 0.88 : Math.max(0, Math.sin(time * 0.0017) * 0.35);
  gesture.openness += (clamp(openness, 0.1, 1) - gesture.openness) * 0.06;
  gesture.pinch += (pinch - gesture.pinch) * 0.07;
  gesture.indexOnly = false;
  gesture.pointing += ((pointer.active && !pointer.down ? 0.9 : 0) - gesture.pointing) * 0.07;
  gesture.energy += ((pointer.down ? 0.9 : 0.25 + Math.abs(Math.sin(time * 0.0013)) * 0.35) - gesture.energy) * 0.06;
}

function animate(now) {
  requestAnimationFrame(animate);

  if (resizeQueued) {
    resize();
  }

  const dt = Math.min(0.034, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  detectHand();
  updateDemoGesture(now);
  updateCloudScale(dt);
  updateParticles(now * 0.001, dt);
  updateMeters();

  renderer.render(scene, camera);
  updateFps(dt);
}

function updateParticles(time, dt) {
  const count = settings.count;
  const cloudScaleValue = cloudScale.current;
  const pointLens = gesture.pointing;
  const pinchPull = gesture.pinch * (1 - pointLens);
  const baseFieldRadius = pointLens > 0.05 ? 1.55 + gesture.energy * 1.25 : 2.2 + gesture.energy * 4.4;
  const fieldRadius = baseFieldRadius * Math.sqrt(cloudScaleValue);
  const fieldRadiusSq = fieldRadius * fieldRadius;
  const forceCenterX = gesture.worldX;
  const forceCenterY = gesture.worldY;
  const burstForce = burst;

  camera.position.z += (18 - camera.position.z) * (1 - Math.exp(-dt * 3.2));
  updatePalmYawRotation(dt);
  updatePalmPitchRotation(dt);
  particles.rotation.x = palmPitchRotation.current;
  particles.rotation.y = palmYawRotation.current;
  particles.rotation.z = 0;
  material.uniforms.uTime.value = time;
  material.uniforms.uAlpha.value = 0.5 + gesture.energy * 0.2;

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const seed = seeds[i];
    const px = positions[i3];
    const py = positions[i3 + 1];
    const pz = positions[i3 + 2];

    const drift =
      Math.sin(time * (0.8 + seed) + seed * 48.0) *
      settings.chaos *
      (0.18 + gesture.energy * 0.32);
    const swirl =
      Math.cos(time * (0.45 + seed * 0.7) + seed * 23.0) *
      settings.chaos *
      0.14;

    let tx = targets[i3] * cloudScaleValue + drift;
    let ty = targets[i3 + 1] * cloudScaleValue + swirl;
    let tz = targets[i3 + 2] * cloudScaleValue + drift * 0.7;

    const dx = px - forceCenterX;
    const dy = py - forceCenterY;
    const dz = pz;
    const distSq = dx * dx + dy * dy + dz * dz * 0.35 + 0.001;
    const field = Math.max(0, 1 - distSq / fieldRadiusSq);

    if (field > 0) {
      if (pointLens > 0.05) {
        const lensStrength = pointLens * field * field * (3.2 + gesture.energy * 2.8);
        tx += dx * lensStrength * 0.24;
        ty += dy * lensStrength * 0.24;
        tz += (pz * 0.45 + Math.sin(seed * 31 + time * 3) * 0.45) * pointLens * field * 0.12;
      } else {
        const direction = pinchPull > 0.48 ? -1 : 1;
        const strength = field * field * (2.2 + gesture.energy * 5.5 + burstForce * 8.0);
        tx += dx * direction * strength * 0.18;
        ty += dy * direction * strength * 0.18;
        tz += (pinchPull > 0.48 ? -pz : pz + Math.sin(seed * 31 + time * 3) * 1.2) * field * 0.14;
      }
    }

    sizes[i] = baseSizes[i] * (1 + pointLens * field * field * 2.4);

    if (burstForce > 0.001) {
      const radial = 1 / Math.sqrt(px * px + py * py + pz * pz + 0.001);
      velocities[i3] += px * radial * burstForce * (0.12 + seed * 0.08);
      velocities[i3 + 1] += py * radial * burstForce * (0.12 + seed * 0.08);
      velocities[i3 + 2] += pz * radial * burstForce * (0.12 + seed * 0.08);
    }

    velocities[i3] += (tx - px) * (0.95 + seed * 0.4) * dt;
    velocities[i3 + 1] += (ty - py) * (0.95 + seed * 0.4) * dt;
    velocities[i3 + 2] += (tz - pz) * (0.95 + seed * 0.4) * dt;

    velocities[i3] *= 0.91;
    velocities[i3 + 1] *= 0.91;
    velocities[i3 + 2] *= 0.91;

    positions[i3] += velocities[i3];
    positions[i3 + 1] += velocities[i3 + 1];
    positions[i3 + 2] += velocities[i3 + 2];
  }

  burst *= 0.9;
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aSize.needsUpdate = true;
}

function updateCloudScale(dt) {
  const hasLiveHand = cameraReady && !demoToggle.checked && gesture.active;
  let nextIntent = 0;

  if (hasLiveHand) {
    if (gesture.indexOnly || gesture.pointing > 0.45) {
      nextIntent = 0;
    } else {
      const expand = smoothstep(0.76, 0.96, gesture.openness) * (1 - smoothstep(0.25, 0.55, gesture.pinch));
      const contract = Math.max(smoothstep(0.48, 0.24, gesture.openness), smoothstep(0.5, 0.84, gesture.pinch));
      nextIntent = expand - contract;
    }

    if (Math.abs(nextIntent) < 0.16) {
      nextIntent = 0;
    }
  } else if (demoToggle.checked && pointer.down) {
    nextIntent = -0.75;
  }

  const intentEase = 1 - Math.exp(-dt * 7.5);
  cloudScale.intent += (nextIntent - cloudScale.intent) * intentEase;

  if (Math.abs(cloudScale.intent) > 0.02) {
    const speed = 0.72 + gesture.energy * 0.48;
    cloudScale.target = clamp(cloudScale.target + cloudScale.intent * speed * dt, cloudScale.min, cloudScale.max);
  }

  const scaleEase = 1 - Math.exp(-dt * 5.8);
  cloudScale.current += (cloudScale.target - cloudScale.current) * scaleEase;
}

function updatePalmYawTarget(rawAngle) {
  const openGate = smoothstep(0.56, 0.78, gesture.openness) * (1 - smoothstep(0.38, 0.72, gesture.pinch));
  palmYawRotation.follow += (openGate - palmYawRotation.follow) * 0.32;

  if (openGate < 0.18) {
    palmYawRotation.hasLastAngle = false;
    return;
  }

  if (palmYawRotation.hasLastAngle) {
    const delta = normalizeAngle(rawAngle - palmYawRotation.lastAngle);
    if (Math.abs(delta) < 0.75) {
      palmYawRotation.target += delta * openGate;
    }
  }

  palmYawRotation.lastAngle = rawAngle;
  palmYawRotation.hasLastAngle = true;
}

function updatePalmYawRotation(dt) {
  const followEase = 1 - Math.exp(-dt * 12);
  palmYawRotation.current += (palmYawRotation.target - palmYawRotation.current) * followEase;
  palmYawRotation.follow += (0 - palmYawRotation.follow) * (1 - Math.exp(-dt * 2.2));
  return palmYawRotation.follow;
}

function updatePalmPitchTarget(rawAngle) {
  const openGate = smoothstep(0.56, 0.78, gesture.openness) * (1 - smoothstep(0.38, 0.72, gesture.pinch));
  palmPitchRotation.follow += (openGate - palmPitchRotation.follow) * 0.32;

  if (openGate < 0.18) {
    palmPitchRotation.hasLastAngle = false;
    return;
  }

  if (palmPitchRotation.hasLastAngle) {
    const delta = normalizeAngle(rawAngle - palmPitchRotation.lastAngle);
    if (Math.abs(delta) < 0.75) {
      palmPitchRotation.target += delta * openGate;
    }
  }

  palmPitchRotation.lastAngle = rawAngle;
  palmPitchRotation.hasLastAngle = true;
}

function updatePalmPitchRotation(dt) {
  const followEase = 1 - Math.exp(-dt * 12);
  palmPitchRotation.current += (palmPitchRotation.target - palmPitchRotation.current) * followEase;
  palmPitchRotation.follow += (0 - palmPitchRotation.follow) * (1 - Math.exp(-dt * 2.2));
  return palmPitchRotation.follow;
}

function getPalmMetrics(landmarks, worldLandmarks) {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const ringMcp = landmarks[13];
  const pinkyMcp = landmarks[17];
  const palmSpan = distance2d(indexMcp, pinkyMcp);
  const palmLength = distance2d(wrist, middleMcp);
  const knuckleSpan = (distance2d(indexMcp, middleMcp) + distance2d(middleMcp, ringMcp) + distance2d(ringMcp, pinkyMcp)) / 3;
  const size = Math.max(0.001, palmLength * 0.72 + palmSpan * 0.24 + knuckleSpan * 0.42);
  const orientation = getPalmOrientation(worldLandmarks ?? landmarks);

  return { size, yaw: orientation.yaw, pitch: orientation.pitch };
}

function getPalmOrientation(landmarks3d) {
  const wrist = landmarks3d[0];
  const indexMcp = landmarks3d[5];
  const middleMcp = landmarks3d[9];
  const pinkyMcp = landmarks3d[17];
  const upAxis = normalize3(subtract3(middleMcp, wrist));
  const acrossAxis = normalize3(subtract3(pinkyMcp, indexMcp));
  const palmNormal = normalize3(cross3(upAxis, acrossAxis));

  return {
    yaw: Math.atan2(palmNormal.x, palmNormal.z),
    pitch: Math.atan2(palmNormal.y, palmNormal.z),
  };
}

function getFingerExtensionScores(landmarks, palmMetrics) {
  const wrist = landmarks[0];
  const size = palmMetrics.size;

  return {
    thumb: getThumbExtension(landmarks, size),
    index: getFingerExtension(landmarks[5], landmarks[6], landmarks[8], wrist, size),
    middle: getFingerExtension(landmarks[9], landmarks[10], landmarks[12], wrist, size),
    ring: getFingerExtension(landmarks[13], landmarks[14], landmarks[16], wrist, size),
    pinky: getFingerExtension(landmarks[17], landmarks[18], landmarks[20], wrist, size),
  };
}

function getFiveFingerOpenness(landmarks, palmMetrics, fingerScores = getFingerExtensionScores(landmarks, palmMetrics)) {
  const size = palmMetrics.size;
  const allFingerScore =
    (fingerScores.thumb + fingerScores.index + fingerScores.middle + fingerScores.ring + fingerScores.pinky) / 5;
  const fourFingerScore = (fingerScores.index + fingerScores.middle + fingerScores.ring + fingerScores.pinky) / 4;
  const fanScore = smoothstep(1.75, 2.75, distance2d(landmarks[4], landmarks[20]) / size);
  const openScore = allFingerScore * 0.68 + fourFingerScore * 0.2 + fanScore * 0.12;

  return clamp(openScore, 0, 1);
}

function isIndexOnlyGesture(fingerScores, pinchDistance) {
  return (
    fingerScores.index > 0.68 &&
    fingerScores.thumb < 0.58 &&
    fingerScores.middle < 0.42 &&
    fingerScores.ring < 0.42 &&
    fingerScores.pinky < 0.42 &&
    pinchDistance > 0.34
  );
}

function getFingerExtension(mcp, pip, tip, wrist, palmSize) {
  const straightness = distance2d(tip, mcp) / Math.max(0.001, distance2d(pip, mcp));
  const reach = (distance2d(tip, wrist) - distance2d(pip, wrist)) / palmSize;
  const straightScore = smoothstep(1.08, 1.58, straightness);
  const reachScore = smoothstep(0.1, 0.42, reach);

  return clamp(straightScore * 0.64 + reachScore * 0.36, 0, 1);
}

function getThumbExtension(landmarks, palmSize) {
  const thumbMcp = landmarks[2];
  const thumbIp = landmarks[3];
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const wrist = landmarks[0];
  const straightness = distance2d(thumbTip, thumbMcp) / Math.max(0.001, distance2d(thumbIp, thumbMcp));
  const sideReach = distance2d(thumbTip, indexMcp) / palmSize;
  const wristReach = (distance2d(thumbTip, wrist) - distance2d(thumbIp, wrist)) / palmSize;
  const straightScore = smoothstep(1.08, 1.55, straightness);
  const sideScore = smoothstep(0.66, 1.08, sideReach);
  const reachScore = smoothstep(-0.02, 0.28, wristReach);

  return clamp(straightScore * 0.36 + sideScore * 0.46 + reachScore * 0.18, 0, 1);
}

function setPattern(id) {
  settings.pattern = id;
  buildTargets(id);
  triggerBurst(0.75);
  updateReadouts();
}

function setPalette(id) {
  settings.palette = id;
  applyPalette(id);
  updateReadouts();
}

function setNextPalette() {
  const paletteIds = Object.keys(palettes);
  const currentIndex = paletteIds.indexOf(settings.palette);
  const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % paletteIds.length;
  setPalette(paletteIds[nextIndex]);
}

function updateDoublePinchSwitch(pinchDistance, now, fingerScores) {
  if (!Number.isFinite(pinchDistance)) {
    resetDoublePinchSwitch();
    return;
  }

  const eligible = fingerScores.index > 0.28 && fingerScores.thumb > 0.22;
  if (!eligible || now < doublePinchSwitch.cooldownUntil) {
    if (!eligible) {
      resetDoublePinchSwitch({ keepCooldown: true });
    }
    return;
  }

  if (doublePinchSwitch.tapCount > 0 && now - doublePinchSwitch.firstTapAt > doublePinchSwitch.maxGapMs) {
    resetDoublePinchSwitch();
  }

  if (doublePinchSwitch.state === 'open' && pinchDistance <= doublePinchSwitch.closeThreshold) {
    doublePinchSwitch.state = 'closed';
    doublePinchSwitch.closedAt = now;
    return;
  }

  if (doublePinchSwitch.state !== 'closed') {
    return;
  }

  if (now - doublePinchSwitch.closedAt > doublePinchSwitch.maxTapDurationMs) {
    if (pinchDistance >= doublePinchSwitch.releaseThreshold) {
      resetDoublePinchSwitch();
    }
    return;
  }

  if (pinchDistance >= doublePinchSwitch.releaseThreshold) {
    doublePinchSwitch.state = 'open';

    if (doublePinchSwitch.tapCount === 0) {
      doublePinchSwitch.tapCount = 1;
      doublePinchSwitch.firstTapAt = now;
      return;
    }

    const gap = now - doublePinchSwitch.firstTapAt;
    if (gap >= doublePinchSwitch.minGapMs && gap <= doublePinchSwitch.maxGapMs) {
      setNextPalette();
      triggerBurst(0.65);
      doublePinchSwitch.cooldownUntil = now + doublePinchSwitch.cooldownMs;
    }

    resetDoublePinchSwitch({ keepCooldown: true });
  }
}

function resetDoublePinchSwitch({ keepCooldown = false } = {}) {
  const cooldownUntil = doublePinchSwitch.cooldownUntil;
  doublePinchSwitch.state = 'open';
  doublePinchSwitch.closedAt = 0;
  doublePinchSwitch.firstTapAt = 0;
  doublePinchSwitch.tapCount = 0;
  doublePinchSwitch.cooldownUntil = keepCooldown ? cooldownUntil : 0;
}

function buildTargets(id) {
  const pattern = patterns.find((item) => item.id === id) ?? patterns[0];
  pattern.builder(settings.count, targets, seeds);
}

function applyPalette(id) {
  paletteColors.length = 0;
  palettes[id].forEach((value) => paletteColors.push(new THREE.Color(value)));

  for (let i = 0; i < settings.count; i += 1) {
    const i3 = i * 3;
    const t = seeds[i] * (paletteColors.length - 1);
    const a = Math.floor(t);
    const b = Math.min(paletteColors.length - 1, a + 1);
    scratchColor.copy(paletteColors[a]).lerp(paletteColors[b], t - a);
    const depth = (targets[i3 + 2] + 6) / 12;
    scratchColor.offsetHSL(depth * 0.04, 0, randomRange(-0.06, 0.06));
    colors[i3] = scratchColor.r;
    colors[i3 + 1] = scratchColor.g;
    colors[i3 + 2] = scratchColor.b;
  }

  if (geometry?.attributes.color) {
    geometry.attributes.color.needsUpdate = true;
  }
}

function buildSphere(count, output, seedList) {
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const u = seedList[i] * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const radius = 3.1 + Math.pow(Math.random(), 2) * 1.9;
    const root = Math.sqrt(1 - u * u);
    output[i3] = Math.cos(theta) * root * radius;
    output[i3 + 1] = u * radius;
    output[i3 + 2] = Math.sin(theta) * root * radius;
  }
}

function buildGalaxy(count, output, seedList) {
  const arms = 5;
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const arm = i % arms;
    const r = Math.pow(Math.random(), 0.72) * 6.2;
    const angle = (arm / arms) * Math.PI * 2 + r * 0.82 + randomRange(-0.32, 0.32);
    const depth = randomRange(-0.56, 0.56) * (1 - r / 7);
    output[i3] = Math.cos(angle) * r + randomRange(-0.16, 0.16);
    output[i3 + 1] = Math.sin(angle) * r * 0.62 + randomRange(-0.16, 0.16);
    output[i3 + 2] = depth + Math.sin(r * 1.4) * 0.18;
    seedList[i] = (seedList[i] + r / 7) % 1;
  }
}

function buildSaturn(count, output) {
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    if (i < count * 0.46) {
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const radius = 2.2 + Math.random() * 0.35;
      const root = Math.sqrt(1 - u * u);
      output[i3] = Math.cos(theta) * root * radius;
      output[i3 + 1] = u * radius * 0.78;
      output[i3 + 2] = Math.sin(theta) * root * radius;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = randomRange(3.3, 6.9);
      output[i3] = Math.cos(angle) * radius;
      output[i3 + 1] = randomRange(-0.12, 0.12) + Math.sin(angle) * 0.24;
      output[i3 + 2] = Math.sin(angle) * radius * 0.58;
    }
  }
}

function buildDna(count, output) {
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const rung = i % 3 === 0;
    const t = randomRange(-1, 1);
    const angle = t * Math.PI * 8;
    const strand = i % 2 === 0 ? 0 : Math.PI;
    const radius = rung ? randomRange(0.2, 1.5) : 1.45;
    output[i3] = Math.cos(angle + strand) * radius;
    output[i3 + 1] = t * 5.4;
    output[i3 + 2] = Math.sin(angle + strand) * radius + randomRange(-0.06, 0.06);
  }
}

function buildHeart(count, output) {
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const t = Math.random() * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);
    const layer = Math.pow(Math.random(), 0.45);
    const z = randomRange(-1, 1) * (1.25 - layer) * 2.2;
    output[i3] = (x / 3.2) * layer;
    output[i3 + 1] = (y / 3.3) * layer - 0.8;
    output[i3 + 2] = z;
  }
}

function buildLotus(count, output) {
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const angle = Math.random() * Math.PI * 2;
    const petal = Math.abs(Math.sin(angle * 4)) ** 0.72;
    const radius = (1.2 + petal * 4.8) * Math.pow(Math.random(), 0.42);
    const cup = Math.sin(radius * 0.72) * 0.7;
    output[i3] = Math.cos(angle) * radius;
    output[i3 + 1] = cup + Math.cos(angle * 8) * 0.16;
    output[i3 + 2] = Math.sin(angle) * radius * 0.72;
  }
}

function buildWave(count, output) {
  const side = Math.ceil(Math.sqrt(count));
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const x = (i % side) / side - 0.5;
    const z = Math.floor(i / side) / side - 0.5;
    const ripple = Math.sin((x * x + z * z) * 38) * 0.7;
    output[i3] = x * 11;
    output[i3 + 1] = ripple + Math.sin(x * 14) * 0.32 + randomRange(-0.04, 0.04);
    output[i3 + 2] = z * 8;
  }
}

function buildGlyph(count, output) {
  const glyphPoints = sampleGlyphPoints(count);
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const point = glyphPoints[i % glyphPoints.length];
    output[i3] = point.x + randomRange(-0.04, 0.04);
    output[i3 + 1] = point.y + randomRange(-0.04, 0.04);
    output[i3 + 2] = randomRange(-1.2, 1.2);
  }
}

function sampleGlyphPoints(count) {
  const glyphCanvas = document.createElement('canvas');
  const size = 420;
  glyphCanvas.width = size;
  glyphCanvas.height = size;
  const context = glyphCanvas.getContext('2d', { willReadFrequently: true });
  context.clearRect(0, 0, size, size);
  context.fillStyle = '#fff';
  context.font = '900 210px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('G3', size / 2, size / 2 + 8);

  const image = context.getImageData(0, 0, size, size).data;
  const candidates = [];
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const alpha = image[(y * size + x) * 4 + 3];
      if (alpha > 32) {
        candidates.push({
          x: (x / size - 0.5) * 8.4,
          y: (0.5 - y / size) * 5.6,
        });
      }
    }
  }

  const points = [];
  for (let i = 0; i < count; i += 1) {
    points.push(candidates[Math.floor(Math.random() * candidates.length)]);
  }
  return points;
}

function drawHand(landmarks) {
  resizeOverlay();
  overlayContext.clearRect(0, 0, handOverlay.width, handOverlay.height);
  overlayContext.save();
  overlayContext.scale(-1, 1);
  overlayContext.translate(-handOverlay.width, 0);
  overlayContext.lineWidth = 2;
  overlayContext.strokeStyle = 'rgba(85, 247, 210, 0.95)';
  overlayContext.fillStyle = 'rgba(255, 226, 111, 0.95)';

  const chains = [
    [0, 1, 2, 3, 4],
    [0, 5, 6, 7, 8],
    [0, 9, 10, 11, 12],
    [0, 13, 14, 15, 16],
    [0, 17, 18, 19, 20],
    [5, 9, 13, 17, 5],
  ];

  chains.forEach((chain) => {
    overlayContext.beginPath();
    chain.forEach((index, pointIndex) => {
      const point = landmarks[index];
      const x = point.x * handOverlay.width;
      const y = point.y * handOverlay.height;
      if (pointIndex === 0) {
        overlayContext.moveTo(x, y);
      } else {
        overlayContext.lineTo(x, y);
      }
    });
    overlayContext.stroke();
  });

  landmarks.forEach((point, index) => {
    overlayContext.beginPath();
    const radius = index === 4 || index === 8 ? 4.5 : 2.5;
    overlayContext.arc(point.x * handOverlay.width, point.y * handOverlay.height, radius, 0, Math.PI * 2);
    overlayContext.fill();
  });
  overlayContext.restore();
}

function randomizeScene() {
  const nextPattern = patterns[Math.floor(Math.random() * patterns.length)].id;
  const paletteIds = Object.keys(palettes);
  const nextPalette = paletteIds[Math.floor(Math.random() * paletteIds.length)];
  settings.chaos = randomRange(0.2, 1.15);
  document.querySelector('#chaosSlider').value = settings.chaos.toFixed(2);
  setPattern(nextPattern);
  setPalette(nextPalette);
  triggerBurst(1);
}

function captureFrame() {
  const link = document.createElement('a');
  link.download = `gesture-particle-${Date.now()}.png`;
  link.href = renderer.domElement.toDataURL('image/png');
  link.click();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

function togglePanel(button) {
  const panel = button.closest('.hud');
  const minimized = panel.classList.toggle('is-minimized');
  const icon = button.querySelector('[data-collapse-icon]');

  button.setAttribute('aria-expanded', String(!minimized));
  button.title = minimized ? '展开面板' : '最小化面板';
  if (icon) {
    icon.textContent = minimized ? '+' : '-';
  }
}

function triggerBurst(amount) {
  burst = Math.min(1.8, burst + amount);
}

function resize() {
  resizeQueued = false;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uPixelRatio.value = pixelRatio;
  resizeOverlay();
}

function resizeOverlay() {
  const rect = handOverlay.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * pixelRatio));
  const height = Math.max(1, Math.round(rect.height * pixelRatio));
  if (handOverlay.width !== width || handOverlay.height !== height) {
    handOverlay.width = width;
    handOverlay.height = height;
  }
}

function updateMeters() {
  openMeter.value = gesture.openness;
  pinchMeter.value = gesture.pinch;
  energyMeter.value = gesture.energy;
}

function updateReadouts() {
  const pattern = patterns.find((item) => item.id === settings.pattern);
  patternReadout.textContent = pattern?.label ?? settings.pattern;
  paletteReadout.textContent = capitalize(settings.palette);
  particleReadout.textContent = settings.count.toLocaleString('zh-CN');
  inputReadout.textContent = cameraReady && !demoToggle.checked ? 'Camera Gesture' : 'Pointer + Demo';

  document.querySelectorAll('.pattern-button').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.pattern === settings.pattern);
  });
  document.querySelectorAll('.palette-button').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.palette === settings.palette);
  });
}

function updateFps(dt) {
  fpsAccumulator += dt;
  fpsFrameCount += 1;
  if (fpsAccumulator >= 0.5) {
    fpsReadout.textContent = Math.round(fpsFrameCount / fpsAccumulator).toString();
    fpsAccumulator = 0;
    fpsFrameCount = 0;
  }
}

function distance2d(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function subtract3(a, b) {
  return {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
  };
}

function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize3(value) {
  const length = Math.hypot(value.x, value.y, value.z) || 1;
  return {
    x: value.x / length,
    y: value.y / length,
    z: value.z / length,
  };
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function normalizeAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
