/**
 * Nino Fly: Database Edition
 * Core Game Engine (NES-Style Database & Records Theme)
 * Portfolio Pass: AI System Upgrade, Copilot Trajectory Guide, Cyber Visuals, Terminal Reboot Screen
 */

// --- Constants & Config ---
const RETRO_PIXEL_SCALE = 3.5; // Downscale factor for blocky 8-bit pixels
const FIREBASE_URL = 'https://nino-fly-default-rtdb.firebaseio.com/scores';

// Difficulty Tunable Configurations
const TUNING = {
  chill: {
    gravity: -15.0,
    jumpForce: 5.0,
    scrollSpeed: 2.6,
    speedIncrease: 0.04,
    maxSpeed: 4.0,
    columnGapVertical: 2.7,
    columnGapHorizontal: 4.5
  },
  classic: {
    gravity: -21.0,
    jumpForce: 6.6,
    scrollSpeed: 3.5,
    speedIncrease: 0.08,
    maxSpeed: 5.5,
    columnGapVertical: 2.5,
    columnGapHorizontal: 4.2
  },
  hard: {
    gravity: -27.0,
    jumpForce: 7.8,
    scrollSpeed: 4.5,
    speedIncrease: 0.13,
    maxSpeed: 7.5,
    columnGapVertical: 2.1,
    columnGapHorizontal: 3.8
  }
};

const config = { ...TUNING.classic };

const COLORS = {
  ninoxBlue: 0x4970FF,         // Player base / Main Accent
  ninoxBlueLight: 0x7593FF,    // Highlight accent
  skyBlue: 0x5C94FC,           // Classic NES Sky Blue
  retroBlack: 0x000000,
  retroWhite: 0xFFFFFF,
  grassGreen: 0x5C9400,        // Ground grass top
  dirtBrown: 0xBC6000,         // Ground dirt base
};

const STATES = {
  READY: 'READY',
  PLAYING: 'PLAYING',
  GAMEOVER: 'GAMEOVER'
};

const PATTERNS = {
  LOW: [-1.0, -0.9, -1.0],
  MID: [0.0, 0.1, 0.0],
  HIGH: [1.0, 0.9, 1.0],
  UP_RAMP: [-1.0, -0.3, 0.4, 1.0],
  DOWN_RAMP: [1.0, 0.3, -0.4, -1.0],
  SAWTOOTH: [-0.8, 0.8, -0.8, 0.8]
};

// --- Game State Variables ---
let gameState = STATES.READY;
let currentScore = 0; // Tables passed
let recordsCollected = 0; // Tokens collected
let bestScore = parseInt(localStorage.getItem('ninox_retro_best_score') || '0', 10);
let bestRecords = parseInt(localStorage.getItem('ninox_retro_best_records') || '0', 10);

let scrollSpeed = config.scrollSpeed;
let activeGapHeight = config.columnGapVertical;
let columnsSinceBreather = 0;
let isBreatherActive = false;

// AI Upgrade & Warp Transition Settings
let isAIUpgradeActive = false;
let isWarpTransitionActive = false;
let warpTransitionTimer = 0.0;
const WARP_DURATION = 2.0; // Seconds the shooting star warp lasts
let aiPathPoints = [];
let aiAuraMesh;

// Settings & Options (Saved/loaded from localStorage)
let settings = {
  sound: localStorage.getItem('ninox_opt_sound') !== 'false',
  effects: localStorage.getItem('ninox_opt_effects') !== 'false',
  difficulty: localStorage.getItem('ninox_opt_diff') || 'classic',
  reducedMotion: localStorage.getItem('ninox_opt_motion') === 'true'
};

// --- Three.js Globals ---
let scene, camera, renderer;
let playerMesh, logoTexture;
let groundMesh, groundTexture;
let backgroundClouds = [];
let backgroundHills = [];
let obstacles = [];
let tokens = [];
let particles = [];
let clock;
let isFlapQueued = false;
let lastInputTime = 0; // Input buffer timestamp
const INPUT_BUFFER_MS = 150; // Responsive buffer range

// Physics properties for player
let playerY = 0;
let playerVelocityY = 0;
let playerTargetRotationZ = 0;
let playerScaleX = 1.0;
let playerScaleY = 1.0;

// Camera effects
let cameraShakeIntensity = 0;
let cameraNudgeY = 0; // Vertical safe-pass jump camera bump
let viewWidth = 10;
let viewHeight = 8; // Vertical orthographic units

// RNG Seeds (LCG Generator)
let rngSeed = null;
let rngCurrent = 0;
let patternQueue = [];

// Crash feedback
let isCrashSlowMo = false;
let crashSlowMoTimer = 0;
let targetSkyColor = new THREE.Color(0x5E2B96);

// Web Audio API Synthesizer Context
let audioCtx = null;

// --- DOM Elements ---
const elReadyScreen = document.getElementById('screen-ready');
const elHudScreen = document.getElementById('screen-hud');
const elGameoverScreen = document.getElementById('screen-gameover');
const elBtnStart = document.getElementById('btn-start');
const elBtnRestart = document.getElementById('btn-restart');

const elHudScore = document.getElementById('hud-score');
const elHudRecords = document.getElementById('hud-records');
const elHudDifficulty = document.getElementById('hud-difficulty');

const elGameoverScore = document.getElementById('gameover-score');
const elGameoverBest = document.getElementById('gameover-best');
const elGameoverRecords = document.getElementById('gameover-records');
const elGameoverBestRecords = document.getElementById('gameover-best-records');
const elGameoverUnlockProgress = document.getElementById('gameover-unlock-progress');

const elReadyBest = document.getElementById('ready-best-score');
const elReadyBestRecords = document.getElementById('ready-best-records');
const elNewRecordBanner = document.getElementById('new-record-banner');
const elScreenFlash = document.getElementById('screen-flash');
const elReadyPrompt = document.getElementById('ready-prompt');

// Leaderboard DOM
const elLbNameInput    = document.getElementById('lb-name-input');
const elLbPassInput    = document.getElementById('lb-pass-input');
const elLbSubmitBtn    = document.getElementById('lb-submit-btn');
const elLbStatus       = document.getElementById('lb-status');
const elLbList         = document.getElementById('lb-list');
const elLbSubmitRow    = document.getElementById('lb-submit-row');
const elLbModal        = document.getElementById('leaderboard-modal');
const elBtnCloseLb     = document.getElementById('btn-close-lb');
const elBtnOpenLb      = document.getElementById('btn-open-leaderboard');
const elBtnOpenLbReady = document.getElementById('btn-open-leaderboard-ready');
const elStageBanner = document.getElementById('stage-banner');
const elAiUpgradeOverlay = document.getElementById('ai-upgrade-overlay');

// Options DOM
const elBtnOptionsGear = document.getElementById('btn-options-gear');
const elOptionsModal = document.getElementById('options-modal');
const elBtnOptionsClose = document.getElementById('btn-options-close');
const elToggleSound = document.getElementById('toggle-sound');
const elToggleEffects = document.getElementById('toggle-effects');
const elDiffClassic = document.getElementById('diff-classic');
const elDiffHard    = document.getElementById('diff-hard');
const elDiffChill = document.getElementById('diff-chill');
const elToggleMotion = document.getElementById('toggle-motion');

// --- Seedable RNG (Linear Congruential Generator) ---
function initRNG() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  if (seedParam !== null) {
    rngSeed = parseInt(seedParam, 10) || 12345;
    rngCurrent = rngSeed;
    console.log("Deterministic seed initialized: " + rngSeed);
  } else {
    rngSeed = null;
  }
}

function random() {
  if (rngSeed === null) {
    return Math.random();
  }
  // LCG parameters (Numerical Recipes)
  const a = 1664525;
  const c = 1013904223;
  const m = 4294967296; // 2^32
  rngCurrent = (a * rngCurrent + c) % m;
  return rngCurrent / m;
}

// --- Retro Web Audio Synthesizer ---
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playSound(type) {
  if (!settings.sound) return;
  try {
    initAudio();
    if (!audioCtx) return;
    
    const now = audioCtx.currentTime;
    
    if (type === 'jump') {
      // Short retro triangle frequency sweep
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(550, now + 0.1);
      
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.1);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'score') {
      // Point tick: short square arpeggio
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.setValueAtTime(1200, now + 0.06);
      
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'crash') {
      // Noise explosion
      const bufferSize = audioCtx.sampleRate * 0.35;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(700, now);
      filter.frequency.exponentialRampToValueAtTime(60, now + 0.35);
      
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.35);
      
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      
      noise.start(now);
      noise.stop(now + 0.35);
    } else if (type === 'upgrade') {
      // Ninox 4.0 AI System Upgrade synth: ascending cascading arpeggio
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98];
      notes.forEach((freq, index) => {
        const tStart = now + index * 0.07;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = index % 2 === 0 ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(freq, tStart);
        
        gain.gain.setValueAtTime(0.08, tStart);
        gain.gain.linearRampToValueAtTime(0.01, tStart + 0.12);
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(tStart);
        osc.stop(tStart + 0.12);
      });
    } else if (type === 'warp') {
      // Hyper-speed shooting star sweep sound: rapid exponential frequency rise
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(1600, now + 1.8);
      
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 1.8);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 1.8);
    }
  } catch (err) {
    console.warn("Audio error: ", err);
  }
}

// --- Procedural 8-Bit Pixel Textures ---

// 1. Tech Motherboard Ground Tile (16x16)
function generatePixelGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  
  // Dirt base
  ctx.fillStyle = '#BC6000';
  ctx.fillRect(0, 0, 16, 16);
  
  // Circuit data lines (NES gold)
  ctx.fillStyle = '#FCD8A4';
  ctx.fillRect(4, 4, 1, 12);
  ctx.fillRect(12, 4, 1, 8);
  ctx.fillRect(4, 8, 8, 1);
  ctx.fillRect(10, 12, 6, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(3, 4, 3, 2);
  ctx.fillRect(11, 8, 3, 2);

  // Grass top
  ctx.fillStyle = '#5C9400';
  ctx.fillRect(0, 0, 16, 4);
  ctx.fillRect(1, 4, 2, 1);
  ctx.fillRect(5, 4, 2, 2);
  ctx.fillRect(9, 4, 1, 1);
  ctx.fillRect(12, 4, 2, 2);

  // Top black border outline separator
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 16, 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

// 2. 8-Bit Cloud Texture (32x16) - Soft outline outline
function generatePixelCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 32, 16);
  
  // Outer soft light blue outline (NES palette blend)
  ctx.fillStyle = '#89A5FF';
  ctx.fillRect(8, 2, 16, 12);
  ctx.fillRect(4, 6, 24, 8);
  ctx.fillRect(2, 9, 28, 5);

  // White inner fill
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(9, 3, 14, 10);
  ctx.fillRect(5, 7, 22, 6);
  ctx.fillRect(3, 10, 26, 3);
  
  // Grey shadow lines
  ctx.fillStyle = '#D8D8D8';
  ctx.fillRect(3, 12, 26, 1);
  ctx.fillRect(5, 11, 22, 1);
  ctx.fillRect(10, 10, 12, 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

// 3. Simplified Table Column Texture (procedural canvas drawn specifically per height)
function generateTableColumnTexture(width, height) {
  const canvas = document.createElement('canvas');
  const pxWidth = Math.round(width * 64);
  const pxHeight = Math.round(height * 64);
  canvas.width = pxWidth;
  canvas.height = pxHeight;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Body fill: Light grey
  ctx.fillStyle = '#F5F6F8';
  ctx.fillRect(0, 0, pxWidth, pxHeight);

  // Header fill: Ninox blue (#4970FF) at the top of the texture
  const headerHeightUnits = 0.35;
  const headerPxHeight = Math.round(headerHeightUnits * 64);
  ctx.fillStyle = '#4970FF';
  ctx.fillRect(0, 0, pxWidth, headerPxHeight);

  // Draw 3 horizontal row lines in the body.
  const bodyHeight = pxHeight - headerPxHeight;
  const rowInterval = bodyHeight / 4;
  ctx.fillStyle = '#000000';
  for (let i = 1; i <= 3; i++) {
    const y = headerPxHeight + Math.round(i * rowInterval);
    ctx.fillRect(0, y, pxWidth, 2);
  }

  // Divider between header and body
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, headerPxHeight, pxWidth, 2);

  // Thicker outer black border outline for foreground contrast
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, pxWidth - 4, pxHeight - 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

// 4. Record Token / Coin Texture (16x16) - Supports Star cosmetic unlock variation
function generateRecordTokenTexture(isStar = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 16, 16);

  if (!isStar) {
    // Standard circular token
    // Black circle outline
    ctx.fillStyle = '#000000';
    ctx.fillRect(4, 1, 8, 14);
    ctx.fillRect(1, 4, 14, 8);
    ctx.fillRect(2, 2, 12, 12);

    // Blue token body (Ninox blue)
    ctx.fillStyle = '#4970FF';
    ctx.fillRect(4, 2, 8, 12);
    ctx.fillRect(2, 4, 12, 8);
    ctx.fillRect(3, 3, 10, 10);

    // Inner white dot core
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(7, 7, 2, 2);
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillStyle = '#4970FF';
    ctx.fillRect(7, 7, 2, 2);
  } else {
    // Star shape token (Unlocked at 15 peak score)
    // Black outline
    ctx.fillStyle = '#000000';
    ctx.fillRect(7, 0, 2, 16);
    ctx.fillRect(0, 7, 16, 2);
    ctx.fillRect(4, 2, 8, 12);
    ctx.fillRect(2, 4, 12, 8);
    
    // Body (Gold yellow)
    ctx.fillStyle = '#FFE600';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillRect(2, 7, 12, 2);
    ctx.fillRect(5, 4, 6, 8);
    ctx.fillRect(4, 5, 8, 6);
    
    // Inner white core
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(7, 6, 2, 4);
    ctx.fillRect(6, 7, 4, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

// Draw the Ninox logo directly on a canvas — no PNG needed.
// Shape: blue leaf (top-right + bottom-left rounded), white outer ring, blue inner dot.
function drawNinoxLogoCanvas() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.32; // outer leaf radius — smaller value = more padding around logo

  // Draw leaf shape: square with top-right and bottom-left corners rounded
  ctx.beginPath();
  const tl = 0;          // top-left: sharp
  const tr = r * 0.95;   // top-right: rounded
  const bl = r * 0.95;   // bottom-left: rounded
  const br = 0;          // bottom-right: sharp
  const x0 = cx - r, y0 = cy - r;
  const x1 = cx + r, y1 = cy + r;
  ctx.moveTo(x0 + tl, y0);
  ctx.lineTo(x1 - tr, y0);
  ctx.arcTo(x1, y0, x1, y0 + tr, tr);  // top-right curve
  ctx.lineTo(x1, y1 - br);
  ctx.lineTo(x1 - br, y1);
  ctx.lineTo(x0 + bl, y1);
  ctx.arcTo(x0, y1, x0, y1 - bl, bl);  // bottom-left curve
  ctx.lineTo(x0, y0 + tl);
  ctx.closePath();
  ctx.fillStyle = '#4970FF'; // Ninox blue
  ctx.fill();

  // White outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Blue inner dot
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#4970FF';
  ctx.fill();

  return canvas;
}

// --- Initialization ---
function init() {
  clock = new THREE.Clock();

  // Initialize seedable random number generator
  initRNG();

  // Create a temporary transparent 1x1 canvas texture initially
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = 1;
  tempCanvas.height = 1;
  logoTexture = new THREE.CanvasTexture(tempCanvas);
  logoTexture.magFilter = THREE.NearestFilter;
  logoTexture.minFilter = THREE.NearestFilter;

  // Draw the Ninox logo directly on a canvas — no external PNG file needed
  logoTexture.image = drawNinoxLogoCanvas();
  logoTexture.needsUpdate = true;
  
  // Set up Three.js Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x5E2B96);

  // Set up Orthographic Camera
  const aspect = window.innerWidth / window.innerHeight;
  viewWidth = viewHeight * aspect;
  camera = new THREE.OrthographicCamera(
    -viewWidth / 2, viewWidth / 2,
    viewHeight / 2, -viewHeight / 2,
    0.1, 100
  );
  camera.position.set(0, 0, 10);

  // Set up WebGL Renderer
  const canvas = document.getElementById('game-canvas');
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false });
  renderer.setSize(window.innerWidth / RETRO_PIXEL_SCALE, window.innerHeight / RETRO_PIXEL_SCALE, false);
  renderer.setPixelRatio(1);

  // Load options UI toggles initial status
  elToggleSound.innerText = settings.sound ? "ON" : "OFF";
  elToggleSound.classList.toggle('active', settings.sound);
  elToggleEffects.innerText = settings.effects ? "ON" : "OFF";
  elToggleEffects.classList.toggle('active', settings.effects);
  elToggleMotion.innerText = settings.reducedMotion ? "ON" : "OFF";
  elToggleMotion.classList.toggle('active', settings.reducedMotion);
  
  elDiffChill.classList.toggle('active',    settings.difficulty === 'chill');
  elDiffClassic.classList.toggle('active', settings.difficulty === 'classic');
  elDiffHard.classList.toggle('active',    settings.difficulty === 'hard');
  document.querySelectorAll('.start-diff-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.diff === settings.difficulty);
  });
  
  // Apply initial difficulty tuning constants
  applyDifficultyTuning();

  // Initialize UI scores
  elReadyBest.innerText = bestScore;
  elReadyBestRecords.innerText = bestRecords;

  // Build Scene Environment
  createParallaxClouds();
  createDataHills();
  createGround();
  
  // Build Player Mesh & AI elements
  createPlayer();
  createAIGuidePoints();

  // Bind Input Controls
  setupEventListeners();

  // Start Animation Loop
  renderer.setAnimationLoop(tick);
  
  // Trigger initial resize
  onWindowResize();
}

// --- Scene Environment & Scrolling Tiles ---

function createGround() {
  const groundTex = generatePixelGroundTexture();
  groundTexture = groundTex;
  groundTexture.repeat.set(18, 1);

  const material = new THREE.MeshBasicMaterial({ 
    map: groundTexture, 
    transparent: false 
  });

  const geo = new THREE.PlaneGeometry(18.0, 0.8);
  groundMesh = new THREE.Mesh(geo, material);
  groundMesh.position.set(0, -3.6, 1.0); // Z=1.0
  scene.add(groundMesh);
}

function createParallaxClouds() {
  const cloudTex = generatePixelCloudTexture();
  const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true });
  const cloudGeo = new THREE.PlaneGeometry(1.6, 0.8);

  const cloudPositions = [
    { x: -5.0, y: 2.2, scale: 1.1 },
    { x: -1.0, y: 2.8, scale: 0.9 },
    { x: 3.5, y: 1.8, scale: 1.3 },
    { x: 7.0, y: 2.6, scale: 1.0 }
  ];

  cloudPositions.forEach(pos => {
    const cloud = new THREE.Mesh(cloudGeo, cloudMat);
    cloud.position.set(pos.x, pos.y, -2.0); // Z=-2.0
    cloud.scale.setScalar(pos.scale);
    scene.add(cloud);
    backgroundClouds.push(cloud);
  });
}

// dist data hills - flat rectangular background layout
function createDataHills() {
  backgroundHills.forEach(hill => scene.remove(hill.mesh));
  backgroundHills = [];

  const hillMat = new THREE.MeshBasicMaterial({
    color: 0x4B83F4, // pastel blue
    transparent: true,
    opacity: 0.4
  });

  const hillWidths = [3.0, 4.5, 2.5, 5.0, 3.5];
  const hillHeights = [1.5, 2.5, 1.2, 2.0, 1.8];
  const hillXs = [-6.0, -2.0, 1.5, 4.5, 8.5];

  for (let i = 0; i < hillWidths.length; i++) {
    const w = hillWidths[i];
    const h = hillHeights[i];
    const geo = new THREE.PlaneGeometry(w, h);
    const mesh = new THREE.Mesh(geo, hillMat);
    mesh.position.set(hillXs[i], -3.2 + h/2, -1.0);
    scene.add(mesh);
    
    backgroundHills.push({
      mesh: mesh,
      width: w,
      height: h,
      speedFactor: 0.1 // 10% scroll speed
    });
  }
}

function createPlayer() {
  const geo = new THREE.PlaneGeometry(0.85, 0.85);
  const material = new THREE.MeshBasicMaterial({ 
    map: logoTexture, 
    transparent: true 
  });
  
  playerMesh = new THREE.Mesh(geo, material);
  playerMesh.position.set(0, 0, 2.0); // Active layer
  scene.add(playerMesh);

  // Spawn AI upgrade shield aura ring
  const auraGeo = new THREE.RingGeometry(0.48, 0.52, 16);
  const auraMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF, transparent: true, opacity: 0 });
  aiAuraMesh = new THREE.Mesh(auraGeo, auraMat);
  aiAuraMesh.position.set(0, 0, 2.05);
  scene.add(aiAuraMesh);
}

// AI Copilot Trajectory Guide Points (15 small quads)
function createAIGuidePoints() {
  const dotGeo = new THREE.PlaneGeometry(0.06, 0.06);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF, transparent: true, opacity: 0 });
  for (let i = 0; i < 15; i++) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(0, 0, -10.0); // hide initially
    scene.add(dot);
    aiPathPoints.push(dot);
  }
}

// --- Spawning & Recycling Data Table Towers ---
function spawnObstaclePair() {
  const tableWidth = 0.95;
  const gapY = getNextGapY();

  const limitTop = 4.0;
  const limitBottom = -3.2; // Grass level is at Y = -3.2

  // Heights of top and bottom columns
  const hTop = limitTop - (gapY + activeGapHeight / 2);
  const hBot = (gapY - activeGapHeight / 2) - limitBottom;

  const obstacleGroup = new THREE.Group();
  obstacleGroup.position.x = viewWidth / 2 + 1.0; // Spawn offscreen

  // 1. Bottom Column
  const botGeo = new THREE.PlaneGeometry(tableWidth, hBot);
  const botTex = generateTableColumnTexture(tableWidth, hBot);
  const botMat = new THREE.MeshBasicMaterial({ map: botTex, transparent: true });
  const botMesh = new THREE.Mesh(botGeo, botMat);
  botMesh.position.y = limitBottom + hBot / 2;
  obstacleGroup.add(botMesh);

  // 2. Top Column (rotated 180 degrees)
  const topGeo = new THREE.PlaneGeometry(tableWidth, hTop);
  const topTex = generateTableColumnTexture(tableWidth, hTop);
  const topMat = new THREE.MeshBasicMaterial({ map: topTex, transparent: true });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = limitTop - hTop / 2;
  topMesh.rotation.z = Math.PI; // Flip upside down so header faces the gap
  obstacleGroup.add(topMesh);

  // Active layer positioning
  obstacleGroup.position.z = 2.0;
  scene.add(obstacleGroup);

  // Add metadata
  obstacles.push({
    group: obstacleGroup,
    x: viewWidth / 2 + 1.0,
    gapY: gapY,
    gapHeight: activeGapHeight,
    width: tableWidth,
    scored: false
  });

  // 3. Spawn Record Tokens in guided safe arc through the gap
  const tokenUseStar = getUnlockedTokenShape() === 1;
  const tokenTex = generateRecordTokenTexture(tokenUseStar);
  const tokenMat = new THREE.MeshBasicMaterial({ map: tokenTex, transparent: true });
  const tokenGeo = new THREE.PlaneGeometry(0.35, 0.35);

  const tokenOffsets = [
    { dx: -1.3, dy: -0.5 },
    { dx: 0, dy: 0 },
    { dx: 1.3, dy: -0.5 }
  ];

  tokenOffsets.forEach(offset => {
    const token = new THREE.Mesh(tokenGeo, tokenMat);
    token.position.set(viewWidth / 2 + 1.0 + offset.dx, gapY + offset.dy, 2.1);
    scene.add(token);
    tokens.push(token);
  });
}

// Fetch next gap Y based on patterns
function getNextGapY() {
  if (patternQueue.length === 0) {
    const keys = Object.keys(PATTERNS);
    const chosenKey = keys[Math.floor(random() * keys.length)];
    patternQueue = [...PATTERNS[chosenKey]];
  }
  
  const baseGapY = patternQueue.shift();
  const jitter = (random() - 0.5) * 0.3; // small randomized jitter offset
  return Math.max(-1.2, Math.min(1.2, baseGapY + jitter));
}

function clearObstacles() {
  obstacles.forEach(obs => {
    scene.remove(obs.group);
    obs.group.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
    });
  });
  obstacles = [];
  patternQueue = [];
}

function clearTokens() {
  tokens.forEach(tok => {
    scene.remove(tok);
    tok.geometry.dispose();
    tok.material.dispose();
  });
  tokens = [];
}

// --- Visual Retro Particle FX ---
function spawnParticleTrail(x, y) {
  const count = 2;
  const trailColor = getUnlockedTrailColor();
  for (let i = 0; i < count; i++) {
    const geo = new THREE.PlaneGeometry(0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.95
    });
    const pMesh = new THREE.Mesh(geo, mat);
    pMesh.position.set(x - 0.45, y + (Math.random() - 0.5) * 0.2, 2.1);
    scene.add(pMesh);
    
    particles.push({
      mesh: pMesh,
      vx: -scrollSpeed * 0.7 - Math.random() * 0.8, 
      vy: (Math.random() - 0.5) * 0.8,
      life: 1.0,
      decay: 2.2 + Math.random() * 1.5
    });
  }
}

// Shooting Star Warp transition particle trail
function spawnWarpParticleTrail(x, y) {
  const count = 4; // Dense trail
  const colors = [0x00FFFF, 0xFFFFFF, 0x00FFFF]; // Cyber cyan and white
  for (let i = 0; i < count; i++) {
    const size = 0.16 + Math.random() * 0.12;
    const geo = new THREE.PlaneGeometry(size, size);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mat = new THREE.MeshBasicMaterial({
      color: color,
      transparent: true,
      opacity: 1.0
    });
    const pMesh = new THREE.Mesh(geo, mat);
    // Position slightly behind the player with vertical spread
    pMesh.position.set(x - 0.45, y + (Math.random() - 0.5) * 0.35, 2.1);
    scene.add(pMesh);
    
    particles.push({
      mesh: pMesh,
      // Shoot backwards very fast (relative to warp speed)
      vx: -scrollSpeed * 0.85 - Math.random() * 3.5, 
      vy: (Math.random() - 0.5) * 0.5,
      life: 1.0,
      decay: 1.8 + Math.random() * 1.5
    });
  }
}

// Token Collection blue node burst
function spawnTokenCollectionBurst(x, y) {
  if (!settings.effects) return;
  const count = 5;
  for (let i = 0; i < count; i++) {
    const geo = new THREE.PlaneGeometry(0.08, 0.08);
    const mat = new THREE.MeshBasicMaterial({
      color: COLORS.ninoxBlueLight,
      transparent: true,
      opacity: 1.0
    });
    const pMesh = new THREE.Mesh(geo, mat);
    pMesh.position.set(x, y, 2.2);
    scene.add(pMesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 1.8;
    
    particles.push({
      mesh: pMesh,
      vx: Math.cos(angle) * speed - scrollSpeed * 0.3,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: 3.5 + Math.random() * 1.5
    });
  }
}

// Golden score clearance blast
function spawnScoreBurst(x, y) {
  if (!settings.effects) return;
  const count = 6;
  for (let i = 0; i < count; i++) {
    const geo = new THREE.PlaneGeometry(0.1, 0.1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xFFE600, // Gold
      transparent: true,
      opacity: 1.0
    });
    const pMesh = new THREE.Mesh(geo, mat);
    pMesh.position.set(x, y, 2.1);
    scene.add(pMesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 2.0;
    
    particles.push({
      mesh: pMesh,
      vx: Math.cos(angle) * speed - scrollSpeed * 0.4,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: 2.5 + Math.random() * 1.0
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= p.decay * dt;
    
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      particles.splice(i, 1);
    } else {
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.material.opacity = p.life;
      
      const stepScale = Math.ceil(p.life * 4) / 4;
      p.mesh.scale.setScalar(stepScale);
    }
  }
}

function clearParticles() {
  particles.forEach(p => {
    scene.remove(p.mesh);
    p.mesh.geometry.dispose();
    p.mesh.material.dispose();
  });
  particles = [];
}

// --- Player Physics & Flap Action ---
function flap() {
  if (gameState === STATES.READY) {
    startGame();
  }
  
  if (gameState === STATES.PLAYING) {
    playerVelocityY = config.jumpForce;
    playerScaleX = 0.82;
    playerScaleY = 1.18;
    spawnParticleTrail(playerMesh.position.x, playerMesh.position.y);
    playSound('jump');
  }
}

function triggerScreenFlash() {
  elScreenFlash.classList.remove('flash-active');
  void elScreenFlash.offsetWidth; // Force CSS reflow
  elScreenFlash.classList.add('flash-active');
}

function triggerCameraShake() {
  if (!settings.effects || settings.reducedMotion) return;
  cameraShakeIntensity = 0.22;
}

// --- Collision Logic ---
function checkCollisions() {
  const birdW = 0.65;
  const birdH = 0.65;
  const bx = playerMesh.position.x;
  const by = playerMesh.position.y;

  // Ground and Ceiling collision
  if (by - birdH/2 <= -3.45 || by + birdH/2 >= 3.85) {
    crashGame();
    return;
  }

  // Obstacles (Data Columns) collisions
  for (let i = 0; i < obstacles.length; i++) {
    const col = obstacles[i];
    const halfW = col.width / 2;

    // Check X boundary overlap
    if (bx + birdW/2 > col.x - halfW && bx - birdW/2 < col.x + halfW) {
      const gapTop = col.gapY + col.gapHeight / 2;
      const gapBottom = col.gapY - col.gapHeight / 2;

      if (by + birdH/2 > gapTop || by - birdH/2 < gapBottom) {
        crashGame();
        return;
      }
    }
  }

  // Check Record Token Collection collisions
  const collectRadius = 0.45;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const tok = tokens[i];
    const dx = bx - tok.position.x;
    const dy = by - tok.position.y;
    const distSq = dx*dx + dy*dy;

    if (distSq < collectRadius * collectRadius) {
      recordsCollected++;
      spawnTokenCollectionBurst(tok.position.x, tok.position.y);
      updateRecordsHUD();
      playSound('jump');

      scene.remove(tok);
      tok.geometry.dispose();
      tok.material.dispose();
      tokens.splice(i, 1);
    }
  }
}

// --- Game State Flow ---
function startGame() {
  gameState = STATES.PLAYING;
  
  // Hide overlays, Show HUD
  elReadyScreen.classList.remove('active');
  elReadyPrompt.style.display = 'none';
  elHudScreen.classList.add('active');
  elBtnOptionsGear.style.display = 'none';
  elAiUpgradeOverlay.classList.remove('active');

  // Reset upgrade & warp states
  isAIUpgradeActive = false;
  isWarpTransitionActive = false;
  warpTransitionTimer = 0.0;
  
  // Reset variables
  currentScore = 0;
  recordsCollected = 0;
  scrollSpeed = config.scrollSpeed;
  activeGapHeight = config.columnGapVertical;
  columnsSinceBreather = 0;
  isBreatherActive = false;
  
  playerY = 0;
  playerVelocityY = 0;
  playerScaleX = 1.0;
  playerScaleY = 1.0;
  playerMesh.position.set(0, 0, 2.0);
  playerMesh.rotation.set(0, 0, 0);
  playerMesh.scale.set(1.0, 1.0, 1.0);

  // Reset sky tone to Ninox 3 (Twilight Purple)
  targetSkyColor.setHex(0x5E2B96);
  scene.background.copy(targetSkyColor);

  // Reset background data hills to original color
  backgroundHills.forEach(hill => {
    hill.mesh.material.color.setHex(0x4B83F4);
    hill.mesh.material.opacity = 0.4;
  });

  updateScoreHUD();
  updateRecordsHUD();
  clearObstacles();
  clearTokens();
  clearParticles();
  
  // Initialize Web Audio Context on gesture
  initAudio();

  // Spawn first data tower ahead
  spawnObstaclePair();
}

function crashGame() {
  if (isCrashSlowMo) return;
  
  playSound('crash');
  triggerScreenFlash();
  triggerCameraShake();
  
  if (settings.effects && !settings.reducedMotion) {
    isCrashSlowMo = true;
    crashSlowMoTimer = 0.2; // 0.2 seconds slow-mo screen freeze
  } else {
    actualCrashGameOver();
  }
}

function actualCrashGameOver() {
  gameState = STATES.GAMEOVER;
  isCrashSlowMo = false;
  elAiUpgradeOverlay.classList.remove('active');
  
  // Compare and save High Scores
  let isNewRecord = false;
  
  // Tables High Score
  if (currentScore > bestScore) {
    bestScore = currentScore;
    localStorage.setItem('ninox_retro_best_score', bestScore.toString());
    isNewRecord = true;
  }

  // Records High Score
  if (recordsCollected > bestRecords) {
    bestRecords = recordsCollected;
    localStorage.setItem('ninox_retro_best_records', bestRecords.toString());
    isNewRecord = true;
  }

  // Populate UI stats diagnostics cards
  elGameoverScore.innerText = currentScore;
  elGameoverBest.innerText = bestScore;
  elGameoverRecords.innerText = recordsCollected;
  elGameoverBestRecords.innerText = bestRecords;
  elNewRecordBanner.style.display = isNewRecord ? 'flex' : 'none';

  // Update cosmetic unlocks text
  updateUnlockProgressText();

  // Toggle overlay HUD screens and show Options gear
  elHudScreen.classList.remove('active');
  elGameoverScreen.classList.add('active');
  elBtnOptionsGear.style.display = 'flex';

  // Auto-open leaderboard after every game over
  setTimeout(() => openLeaderboard(true), 600);
}

// --- Firebase Leaderboard ---

// Simple non-crypto hash for password storage (not security-critical, internal game)
function hashPass(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h, 33) ^ str.charCodeAt(i);
  }
  return Math.abs(h).toString(36);
}

// Status helper — colours: 'info'(blue) | 'ok'(green) | 'err'(red) | 'warn'(amber)
function lbStatus(msg, type = 'info') {
  const colours = { info: '#4a7fc1', ok: '#2a9d4e', err: '#c00', warn: '#c47f00' };
  elLbStatus.style.color = colours[type] || colours.info;
  elLbStatus.textContent = msg;
}

function openLeaderboard(fromGameOver = false) {
  elLbModal.classList.add('active');
  lbStatus('');
  elLbSubmitBtn.disabled = false;

  // Show submit form whenever opened from game over
  elLbSubmitRow.style.display = fromGameOver ? 'flex' : 'none';

  if (fromGameOver) {
    elLbNameInput.value = localStorage.getItem('ninox_lb_name') || '';
    elLbPassInput.value = '';
    setTimeout(() => elLbNameInput.focus(), 80);
  }

  fetchLeaderboard();
}

function closeLeaderboard() {
  elLbModal.classList.remove('active');
}

async function submitScore() {
  const name = elLbNameInput.value.trim().toUpperCase();
  const pass = elLbPassInput.value.trim();

  if (!name)  { lbStatus('⚠ ENTER YOUR NAME',  'warn'); return; }
  if (!pass)  { lbStatus('⚠ ENTER A PASSWORD', 'warn'); return; }
  if (name.length < 2) { lbStatus('⚠ NAME TOO SHORT', 'warn'); return; }

  elLbSubmitBtn.disabled = true;
  lbStatus('CHECKING...', 'info');

  const passHash = hashPass(pass);

  try {
    // Check if this name already exists
    const checkRes = await fetch(`${FIREBASE_URL}/${encodeURIComponent(name)}.json`);
    const existing = checkRes.ok ? await checkRes.json() : null;

    if (existing) {
      // Name already on the board
      if (existing.passHash !== passHash) {
        lbStatus('✗ WRONG PASSWORD FOR THAT NAME', 'err');
        elLbSubmitBtn.disabled = false;
        return;
      }
      if (existing.score >= currentScore) {
        lbStatus(`⚠ ${name} ALREADY HAS ${existing.score} TBL — BEAT IT FIRST!`, 'warn');
        elLbSubmitBtn.disabled = false;
        return;
      }
    }

    // Submit / update (PUT uses name as key — one slot per name)
    const payload = {
      name,
      score:      currentScore,
      records:    recordsCollected,
      difficulty: settings.difficulty,
      passHash,
      ts:         Date.now()
    };
    const putRes = await fetch(`${FIREBASE_URL}/${encodeURIComponent(name)}.json`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload)
    });
    if (!putRes.ok) throw new Error('Network error');

    localStorage.setItem('ninox_lb_name', name);
    lbStatus('✓ SCORE SAVED!', 'ok');
    elLbSubmitRow.style.display = 'none';
    fetchLeaderboard();

  } catch {
    lbStatus('✗ FAILED — CHECK CONNECTION', 'err');
    elLbSubmitBtn.disabled = false;
  }
}

async function fetchLeaderboard() {
  elLbList.innerHTML = '<div class="lb-loading">LOADING...</div>';
  try {
    const res  = await fetch(FIREBASE_URL + '.json');
    if (!res.ok) throw new Error();
    const data = await res.json();

    if (!data) {
      elLbList.innerHTML = '<div class="lb-loading">NO SCORES YET.</div>';
      return;
    }

    // Sort by score desc, take top 5
    const entries = Object.values(data)
      .sort((a, b) => b.score - a.score || b.records - a.records)
      .slice(0, 5);

    renderLeaderboard(entries);
  } catch {
    elLbList.innerHTML = '<div class="lb-loading">COULD NOT LOAD.</div>';
  }
}

function renderLeaderboard(entries) {
  const myName = (localStorage.getItem('ninox_lb_name') || '').toUpperCase();
  const medals  = ['gold', 'silver', 'bronze'];
  const ranks   = ['1ST', '2ND', '3RD', '4TH', '5TH'];

  elLbList.innerHTML = entries.map((e, i) => {
    const rankClass = i < 3 ? medals[i] : '';
    const isMe = e.name === myName;
    const diff = e.difficulty
      ? `<span class="lb-diff-tag">${e.difficulty.toUpperCase()}</span>` : '';
    return `
      <div class="lb-row${isMe ? ' lb-me' : ''}">
        <span class="lb-rank ${rankClass}">${ranks[i]}</span>
        <span class="lb-name">${e.name}</span>
        ${diff}
        <span class="lb-score">${e.score} TBL</span>
      </div>`;
  }).join('');
}

function restartToReady() {
  gameState = STATES.READY;
  isAIUpgradeActive = false;
  isWarpTransitionActive = false;
  warpTransitionTimer = 0.0;
  elAiUpgradeOverlay.classList.remove('active');
  
  // Reset scoreboard and screen view
  elReadyBest.innerText = bestScore;
  elReadyBestRecords.innerText = bestRecords;
  elGameoverScreen.classList.remove('active');
  elReadyScreen.classList.add('active');
  elReadyPrompt.style.display = 'block';
  elBtnOptionsGear.style.display = 'flex';

  // Return player to center
  playerY = 0;
  playerVelocityY = 0;
  playerScaleX = 1.0;
  playerScaleY = 1.0;
  playerMesh.position.set(0, 0, 2.0);
  playerMesh.rotation.set(0, 0, 0);
  playerMesh.scale.set(1.0, 1.0, 1.0);

  // Reset sky tone & data hills color to Ninox 3 (Twilight Purple)
  targetSkyColor.setHex(0x5E2B96);
  scene.background.copy(targetSkyColor);
  backgroundHills.forEach(hill => {
    hill.mesh.material.color.setHex(0x4B83F4);
    hill.mesh.material.opacity = 0.4;
  });

  clearObstacles();
  clearTokens();
  clearParticles();
}

// Update settings difficulty configs
function applyDifficultyTuning() {
  Object.assign(config, TUNING[settings.difficulty]);
  scrollSpeed = config.scrollSpeed;
  activeGapHeight = config.columnGapVertical;
}

function updateScoreHUD() {
  elHudScore.innerText = currentScore;
  elHudDifficulty.innerText = (scrollSpeed / config.scrollSpeed).toFixed(1) + 'x';
  
  // Score pop
  elHudScore.classList.remove('pop');
  void elHudScore.offsetWidth; // Reflow
  elHudScore.classList.add('pop');

  // Milestone Stages & sky tone shifts
  checkMilestones();
}

function checkMilestones() {
  if (currentScore === 10) {
    // Reaching score 10 (completed Ninox 3) triggers the shooting star warp transition to Ninox 4
    isWarpTransitionActive = true;
    warpTransitionTimer = WARP_DURATION;
    playSound('warp');

    // Show transition banner
    elStageBanner.innerText = "NINOX 3 ➔ NINOX 4.0 [AI]";
    elStageBanner.classList.remove('active');
    void elStageBanner.offsetWidth; // Reflow
    elStageBanner.classList.add('active');
  }
}

function updateRecordsHUD() {
  elHudRecords.innerText = recordsCollected;

  // Records pop
  elHudRecords.classList.remove('pop');
  void elHudRecords.offsetWidth;
  elHudRecords.classList.add('pop');
}

// Unlocks cosmetic settings based on high score
function getUnlockedTrailColor() {
  if (isAIUpgradeActive) {
    return 0x00FFFF; // Cyber Cyan neon trail during AI Upgrade!
  }
  if (bestScore >= 25) {
    return 0x2ECC71; // Forest Emerald (green)
  } else if (bestScore >= 10) {
    return 0xF1C40F; // Sunset Amber (orange-yellow)
  }
  return 0xFFFFFF; // Default white trail
}

function getUnlockedTokenShape() {
  if (bestScore >= 15) {
    return 1; // Star token shape
  }
  return 0; // standard circle token
}

function updateUnlockProgressText() {
  if (bestScore < 10) {
    elGameoverUnlockProgress.innerText = `NEXT UNLOCK: AMBER TRAIL AT 10 TABLES (BEST: ${bestScore})`;
  } else if (bestScore < 15) {
    elGameoverUnlockProgress.innerText = `NEXT UNLOCK: STAR TOKENS AT 15 TABLES (BEST: ${bestScore})`;
  } else if (bestScore < 25) {
    elGameoverUnlockProgress.innerText = `NEXT UNLOCK: EMERALD TRAIL AT 25 TABLES (BEST: ${bestScore})`;
  } else {
    elGameoverUnlockProgress.innerText = "ALL COSMETICS UNLOCKED!";
  }
}

// --- Input Controls Binding ---
function setupEventListeners() {
  // Keyboard spacebar
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      lastInputTime = performance.now();
    }
  });

  // Tap & Mouse click flap
  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.target.closest('.glass-card')) {
      return;
    }
    lastInputTime = performance.now();
  });

  // Start & Restart buttons
  elBtnStart.addEventListener('click', () => {
    startGame();
  });

  elBtnRestart.addEventListener('click', () => {
    restartToReady();
  });

  // Leaderboard submit
  elLbSubmitBtn.addEventListener('click', submitScore);
  [elLbNameInput, elLbPassInput].forEach(el => {
    el.addEventListener('keydown', (e) => {
      if (e.code === 'Enter') submitScore();
      e.stopPropagation(); // don't let Space/Enter trigger game flap
    });
  });

  // Leaderboard modal open/close
  elBtnOpenLb.addEventListener('click', () => openLeaderboard(true));   // from game over — can submit
  elBtnOpenLbReady.addEventListener('click', () => openLeaderboard(false)); // from start — view only
  elBtnCloseLb.addEventListener('click', closeLeaderboard);
  elLbModal.addEventListener('click', (e) => {
    if (e.target === elLbModal) closeLeaderboard(); // close on backdrop click
  });

  // Options Menu bindings
  elBtnOptionsGear.addEventListener('click', () => {
    if (gameState !== STATES.PLAYING) {
      initAudio();
      elOptionsModal.classList.add('active');
    }
  });

  elBtnOptionsClose.addEventListener('click', () => {
    elOptionsModal.classList.remove('active');
    initAudio();
  });

  elToggleSound.addEventListener('click', () => {
    settings.sound = !settings.sound;
    elToggleSound.innerText = settings.sound ? "ON" : "OFF";
    elToggleSound.classList.toggle('active', settings.sound);
    localStorage.setItem('ninox_opt_sound', settings.sound.toString());
  });

  elToggleEffects.addEventListener('click', () => {
    settings.effects = !settings.effects;
    elToggleEffects.innerText = settings.effects ? "ON" : "OFF";
    elToggleEffects.classList.toggle('active', settings.effects);
    localStorage.setItem('ninox_opt_effects', settings.effects.toString());
  });

  elToggleMotion.addEventListener('click', () => {
    settings.reducedMotion = !settings.reducedMotion;
    elToggleMotion.innerText = settings.reducedMotion ? "ON" : "OFF";
    elToggleMotion.classList.toggle('active', settings.reducedMotion);
    localStorage.setItem('ninox_opt_motion', settings.reducedMotion.toString());
  });

  function setDifficulty(d) {
    settings.difficulty = d;
    elDiffChill.classList.toggle('active',    d === 'chill');
    elDiffClassic.classList.toggle('active', d === 'classic');
    elDiffHard.classList.toggle('active',    d === 'hard');
    // sync start-screen pills too
    document.querySelectorAll('.start-diff-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.diff === d);
    });
    localStorage.setItem('ninox_opt_diff', d);
    applyDifficultyTuning();
  }

  elDiffClassic.addEventListener('click', () => setDifficulty('classic'));
  elDiffChill.addEventListener('click',   () => setDifficulty('chill'));
  elDiffHard.addEventListener('click',    () => setDifficulty('hard'));

  document.querySelectorAll('.start-diff-btn').forEach(b => {
    b.addEventListener('click', () => setDifficulty(b.dataset.diff));
  });

  // Handle Resize
  window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
  const aspect = window.innerWidth / window.innerHeight;
  viewWidth = viewHeight * aspect;

  camera.left = -viewWidth / 2;
  camera.right = viewWidth / 2;
  camera.top = viewHeight / 2;
  camera.bottom = -viewHeight / 2;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth / RETRO_PIXEL_SCALE, window.innerHeight / RETRO_PIXEL_SCALE, false);

  // Resize ground mesh
  if (groundMesh) {
    scene.remove(groundMesh);
    const geo = new THREE.PlaneGeometry(viewWidth + 4.0, 0.8);
    groundMesh = new THREE.Mesh(geo, groundMesh.material);
    groundMesh.position.set(0, -3.6, 1.0);
    scene.add(groundMesh);
    
    groundTexture.repeat.set(Math.ceil(viewWidth + 4.0), 1);
  }
}

// Update AI Trajectory guide line points
function updateAITrajectoryGuide(step) {
  if (!isAIUpgradeActive || aiPathPoints.length === 0) {
    // Hide dots offscreen
    aiPathPoints.forEach(p => p.position.set(0, 0, -10.0));
    return;
  }

  // Find the next upcoming column gap
  let nextObs = null;
  for (let i = 0; i < obstacles.length; i++) {
    const col = obstacles[i];
    // Check if column is in front of the player (width is 0.95, half is 0.475)
    if (col.x > playerMesh.position.x + 0.475) {
      nextObs = col;
      break;
    }
  }

  if (!nextObs) {
    aiPathPoints.forEach(p => p.position.set(0, 0, -10.0));
    return;
  }

  const startX = playerMesh.position.x;
  const startY = playerMesh.position.y;
  const endX = nextObs.x;
  const endY = nextObs.gapY;

  // Draw smooth cubic bezier trajectory curve
  // Control points: P1 extends player's horizontal direction, P2 aligns with gap Y
  const p0 = { x: startX, y: startY };
  const p1 = { x: startX + (endX - startX) * 0.4, y: startY };
  const p2 = { x: startX + (endX - startX) * 0.6, y: endY };
  const p3 = { x: endX, y: endY };

  for (let i = 0; i < aiPathPoints.length; i++) {
    const t = i / (aiPathPoints.length - 1);
    const mt = 1 - t;
    const x = mt*mt*mt*p0.x + 3*mt*mt*t*p1.x + 3*mt*t*t*p2.x + t*t*t*p3.x;
    const y = mt*mt*mt*p0.y + 3*mt*mt*t*p1.y + 3*mt*t*t*p2.y + t*t*t*p3.y;

    const pt = aiPathPoints[i];
    pt.position.set(x, y, 2.15); // Layer in front of obstacles
    
    // Pulse sizes retro style
    const dotPulse = 0.8 + Math.sin(performance.now() * 0.015 + i * 0.3) * 0.2;
    pt.scale.set(dotPulse, dotPulse, 1.0);
    pt.material.opacity = 0.5 + Math.sin(performance.now() * 0.01 + i * 0.2) * 0.3;
  }
}

// --- Main Engine Animation Loop ---
let physicsTimeAccumulator = 0;
const PHYSICS_STEP = 1 / 120; // Fixed 120 Hz steps for ultra-smoothness

function tick() {
  let dt = clock.getDelta();
  if (dt > 0.1) dt = 0.1; // Cap dt to avoid massive jumps during lag spikes

  // Handle crash screen freeze slow-mo transition before UI shows up
  if (isCrashSlowMo) {
    crashSlowMoTimer -= dt;
    const slowStep = dt * 0.1;
    physicsTimeAccumulator += slowStep;
    while (physicsTimeAccumulator >= PHYSICS_STEP) {
      updatePhysics(PHYSICS_STEP);
      physicsTimeAccumulator -= PHYSICS_STEP;
    }
    if (crashSlowMoTimer <= 0) {
      actualCrashGameOver();
    }
    renderer.render(scene, camera);
    return;
  }



  // Ready state idle animations
  if (gameState === STATES.READY) {
    const now = performance.now();
    if (now - lastInputTime < INPUT_BUFFER_MS) {
      lastInputTime = 0;
      flap();
    }

    const elapsed = clock.getElapsedTime();
    const stepBob = Math.sin(elapsed * 4.5) * 0.15;
    playerY = Math.round(stepBob * 16) / 16;
    playerMesh.position.y = playerY;
    playerMesh.rotation.z = 0; // Flat rotation
    playerScaleX = 1.0;
    playerScaleY = 1.0;
    playerMesh.scale.set(1.0, 1.0, 1.0);

    // Hide AI items at start
    if (aiAuraMesh) aiAuraMesh.material.opacity = 0;
    aiPathPoints.forEach(p => p.position.set(0, 0, -10.0));

    // Scroll clouds
    backgroundClouds.forEach((cloud) => {
      cloud.position.x -= (config.scrollSpeed * 0.2) * dt;
      if (cloud.position.x < -viewWidth/2 - 1.5) {
        cloud.position.x = viewWidth/2 + 1.5;
      }
    });

    // Scroll distant data hills
    backgroundHills.forEach((hill) => {
      hill.mesh.position.x -= (config.scrollSpeed * hill.speedFactor) * dt;
      if (hill.mesh.position.x < -viewWidth/2 - hill.width/2) {
        hill.mesh.position.x = viewWidth/2 + hill.width/2;
      }
    });

    // Scroll floor texture
    if (groundTexture) {
      groundTexture.offset.x += config.scrollSpeed * 0.06 * dt;
    }

    scene.background.lerp(targetSkyColor, 2.0 * dt);
  } else if (gameState === STATES.PLAYING) {
    // Accumulate time for physics simulation
    physicsTimeAccumulator += dt;
    
    // Prevent spiral of death (limit max steps per frame)
    const maxSteps = 5;
    let stepCount = 0;
    
    while (physicsTimeAccumulator >= PHYSICS_STEP && stepCount < maxSteps) {
      updatePhysics(PHYSICS_STEP);
      physicsTimeAccumulator -= PHYSICS_STEP;
      stepCount++;
    }
    
    if (physicsTimeAccumulator >= PHYSICS_STEP) {
      physicsTimeAccumulator = 0;
    }
  }

  // Draw WebGL scene
  renderer.render(scene, camera);
}

function updatePhysics(step) {
  // Consume buffered input flap (disabled during warp)
  const now = performance.now();
  if (now - lastInputTime < INPUT_BUFFER_MS) {
    lastInputTime = 0;
    if (!isWarpTransitionActive) {
      flap();
    }
  }

  if (isWarpTransitionActive) {
    warpTransitionTimer -= step;
    if (warpTransitionTimer <= 0) {
      isWarpTransitionActive = false;
      isAIUpgradeActive = true;
      targetSkyColor.setHex(0x000E1E);
      scene.background.copy(targetSkyColor);
      
      // Transition background hills to cyber-cyan outline
      backgroundHills.forEach(hill => {
        hill.mesh.material.color.setHex(0x00FFFF);
        hill.mesh.material.opacity = 0.6;
      });

      // Stage announcement banner
      elStageBanner.innerText = "STAGE 4: NINOX 4.0 [AI] ONLINE";
      elStageBanner.classList.remove('active');
      void elStageBanner.offsetWidth; // Reflow
      elStageBanner.classList.add('active');
      setTimeout(() => {
        elStageBanner.classList.remove('active');
      }, 2500);

      playSound('upgrade');

      // Restore normal scroll speed
      const speedRamp = currentScore * config.speedIncrease;
      scrollSpeed = Math.min(config.maxSpeed, config.scrollSpeed + speedRamp);
    } else {
      // Hyper warp speed
      scrollSpeed = config.scrollSpeed * 5.5;

      // Smoothly pull player to center line
      playerY = THREE.MathUtils.lerp(playerY, 0.0, 6.0 * step);
      playerMesh.position.y = playerY;
      playerVelocityY = 0;

      // Warp stretch scale (shooting star)
      playerScaleX = 2.4;
      playerScaleY = 0.4;
      playerMesh.scale.set(playerScaleX, playerScaleY, 1.0);
      playerMesh.rotation.z = 0;

      // Spawn dense particle trails
      spawnWarpParticleTrail(playerMesh.position.x, playerY);

      // Lerp sky color from purple (0x5E2B96) to navy (0x000E1E)
      const pct = 1.0 - Math.max(0, Math.min(1, warpTransitionTimer / WARP_DURATION));
      scene.background.lerpColors(new THREE.Color(0x5E2B96), new THREE.Color(0x000E1E), pct);
    }

    // Hide AI items during transition
    if (aiAuraMesh) aiAuraMesh.material.opacity = 0;
    aiPathPoints.forEach(p => p.position.set(0, 0, -10.0));

  } else {
    // 1. Player gravity & position
    playerVelocityY += config.gravity * step;
    playerVelocityY = Math.max(-9.5, playerVelocityY); // Clamp terminal falling speed
    playerY += playerVelocityY * step;
    playerMesh.position.y = playerY;

    // Discrete 8-bit style rotation angle
    let targetRot = playerVelocityY * 0.05;
    if (targetRot > 0.22) targetRot = 0.22;
    if (targetRot < -0.55) targetRot = -0.55;
    playerTargetRotationZ = THREE.MathUtils.lerp(playerTargetRotationZ, targetRot, 12.0 * step);
    playerMesh.rotation.z = Math.round(playerTargetRotationZ * 8) / 8;

    // Squash & stretch lerping
    playerScaleX = THREE.MathUtils.lerp(playerScaleX, 1.0, 10.0 * step);
    playerScaleY = THREE.MathUtils.lerp(playerScaleY, 1.0, 10.0 * step);
    playerMesh.scale.set(playerScaleX, playerScaleY, 1.0);

    // Update AI Shield Aura ring if active
    if (isAIUpgradeActive && aiAuraMesh) {
      aiAuraMesh.position.copy(playerMesh.position);
      aiAuraMesh.position.z = 2.05;
      const pulse = 1.0 + Math.sin(performance.now() * 0.012) * 0.12;
      aiAuraMesh.scale.set(pulse, pulse, 1.0);
      aiAuraMesh.material.opacity = 0.5 + Math.sin(performance.now() * 0.012) * 0.3;
    } else if (aiAuraMesh) {
      aiAuraMesh.material.opacity = 0;
    }

    // Update AI Guide Trajectory Dots
    updateAITrajectoryGuide(step);
  }

  // 2. Obstacles & Tokens progression
  // Move Obstacles
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const col = obstacles[i];
    col.x -= scrollSpeed * step;
    col.group.position.x = col.x;

    // Handle Scoring
    if (!col.scored && col.x < playerMesh.position.x) {
      col.scored = true;
      currentScore++;
      
      spawnScoreBurst(playerMesh.position.x, col.gapY);
      updateScoreHUD();
      playSound('score');

      // Trigger score camera nudge
      if (settings.effects && !settings.reducedMotion) {
        cameraNudgeY = 0.08;
      }

      // Soft difficulty scaling (with stage breathers)
      columnsSinceBreather++;
      if (currentScore % 12 === 0 && currentScore > 0) {
        isBreatherActive = true;
        columnsSinceBreather = 0;
      } else if (columnsSinceBreather >= 3) {
        isBreatherActive = false;
      }

      if (isBreatherActive) {
        activeGapHeight = config.columnGapVertical + 0.2; // widen gap temporarily
      } else {
        const speedRamp = currentScore * config.speedIncrease;
        scrollSpeed = Math.min(config.maxSpeed, config.scrollSpeed + speedRamp);
        
        const minAllowedGap = settings.difficulty === 'hard' ? 1.8 : settings.difficulty === 'classic' ? 2.0 : 2.2;
        const gapShrink = currentScore * 0.02;
        activeGapHeight = Math.max(minAllowedGap, config.columnGapVertical - gapShrink);
      }
    }

    // Cleanup offscreen towers
    if (col.x < -viewWidth / 2 - 1.5) {
      scene.remove(col.group);
      col.group.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (child.material.map) child.material.map.dispose();
          child.material.dispose();
        }
      });
      obstacles.splice(i, 1);
    }
  }

  // Move Active Tokens
  for (let i = tokens.length - 1; i >= 0; i--) {
    const tok = tokens[i];
    tok.position.x -= scrollSpeed * step;

    // Cleanup offscreen tokens
    if (tok.position.x < -viewWidth / 2 - 1.0) {
      scene.remove(tok);
      tok.geometry.dispose();
      tok.material.dispose();
      tokens.splice(i, 1);
    }
  }

  // Spawn new obstacles & tokens automatically (disabled during warp)
  if (!isWarpTransitionActive && (obstacles.length === 0 || obstacles[obstacles.length - 1].x < viewWidth / 2 + 1.0 - config.columnGapHorizontal)) {
    spawnObstaclePair();
  }

  // 3. Collision checks (disabled during warp)
  if (!isWarpTransitionActive) {
    checkCollisions();
  }

  // 4. Parallax background clouds scrolling
  backgroundClouds.forEach((cloud) => {
    cloud.position.x -= (scrollSpeed * 0.2) * step;
    if (cloud.position.x < -viewWidth/2 - 1.5) {
      cloud.position.x = viewWidth/2 + 1.5;
      cloud.position.y = 1.2 + Math.random() * 1.8;
    }
  });

  // Scroll data hills
  backgroundHills.forEach((hill) => {
    hill.mesh.position.x -= (scrollSpeed * hill.speedFactor) * step;
    if (hill.mesh.position.x < -viewWidth/2 - hill.width/2) {
      hill.mesh.position.x = viewWidth/2 + hill.width/2;
    }
  });

  // Scroll floor texture
  if (groundTexture) {
    groundTexture.offset.x += scrollSpeed * 0.08 * step;
  }

  // Lerp scene background color for stage changes
  scene.background.lerp(targetSkyColor, 2.0 * step);

  // Emit light dust puffs
  if (Math.random() < 0.15) {
    spawnParticleTrail(playerMesh.position.x, playerMesh.position.y);
  }

  // Run particle animations
  updateParticles(step);

  // Decay Camera safe-pass nudge
  if (cameraNudgeY > 0) {
    cameraNudgeY = THREE.MathUtils.lerp(cameraNudgeY, 0, 15.0 * step);
  }

  // Apply Camera Shake decay if any
  if (cameraShakeIntensity > 0) {
    cameraShakeIntensity = THREE.MathUtils.lerp(cameraShakeIntensity, 0, 10.0 * step);
    camera.position.x = Math.round(((Math.random() - 0.5) * cameraShakeIntensity) * 20) / 20;
    camera.position.y = Math.round(((Math.random() - 0.5) * cameraShakeIntensity + cameraNudgeY) * 20) / 20;
  } else {
    camera.position.x = 0;
    camera.position.y = Math.round(cameraNudgeY * 20) / 20;
  }
}

// Start Game Engine
window.addEventListener('DOMContentLoaded', init);
