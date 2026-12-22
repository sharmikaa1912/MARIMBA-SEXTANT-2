const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const overlay = document.querySelector("#game-overlay");
const statusText = document.querySelector("#game-status");
const screenTitle = document.querySelector("#screen-title");
const screenActions = document.querySelector("#screen-actions");
const hud = document.querySelector("#game-hud");
const controls = document.querySelector("#game-controls");
const gameContainer = document.querySelector(".game-container");
const WORLD = { width: 1000, height: 600 };

let audioContext = null;

const game = {
  state: "menu",
  time: 0,
  levelIndex: 0,
  score: 0,
  progress: 0,
  alert: 0,
  hull: 3,
  checkpoint: { x: 78, y: 500 },
  checkpointReached: false,
  collisionCooldown: 0,
  hitFlash: 0,
  pitch: 440,
  selectedMirror: 0,
  mirrorAngles: [0, 0],
  routeOpen: false,
  routeTimer: 0,
  feedbackTimer: 0,
  lastFeedback: "",
  muted: false,
  unlockedLevel: 0,
  bestScore: 0,
  keys: new Set(),
  player: { x: 78, y: 500 },
  destination: null,
  malletStrike: 0,
  draggingMirror: null,
  lastFrameTime: 0,
  particles: [],
  width: 0,
  height: 0,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

const LEVELS = [
  {
    name: "First Resonance",
    description: "Tune two mirrors and sail through gently drifting shoals.",
    pitch: 440,
    targets: [35, -30],
    shoals: [{ x: 470, y: 390, rx: 46, ry: 20, speed: 25, phase: 0 }],
    sentries: 0,
    dampeners: 0,
    beatWindow: 0.2,
  },
  {
    name: "Moving Horizon",
    description: "A shifting horizon asks for a higher pitch and a steadier hand.",
    pitch: 523,
    targets: [50, -45],
    shoals: [
      { x: 390, y: 375, rx: 52, ry: 21, speed: 34, phase: 0.4 },
      { x: 680, y: 435, rx: 47, ry: 19, speed: 28, phase: 2 },
    ],
    sentries: 0,
    dampeners: 1,
    beatWindow: 0.17,
  },
  {
    name: "Silent Walkway",
    description: "Keep your strikes gentle. The sentries hear every wrong note.",
    pitch: 392,
    targets: [-35, 42],
    shoals: [
      { x: 390, y: 410, rx: 45, ry: 20, speed: 32, phase: 0 },
      { x: 710, y: 370, rx: 50, ry: 22, speed: 38, phase: 1.7 },
    ],
    sentries: 1,
    dampeners: 0,
    beatWindow: 0.15,
  },
  {
    name: "Off Beat Storm",
    description: "Find the irregular pulse between fast shoals and dampeners.",
    pitch: 587,
    targets: [64, -55],
    shoals: [
      { x: 340, y: 390, rx: 50, ry: 20, speed: 44, phase: 0.8 },
      { x: 590, y: 430, rx: 55, ry: 22, speed: 48, phase: 2.4 },
      { x: 790, y: 365, rx: 43, ry: 19, speed: 40, phase: 3.2 },
    ],
    sentries: 1,
    dampeners: 1,
    beatWindow: 0.13,
  },
  {
    name: "Grand Sextant",
    description: "A final chart through every obstacle, with little room for error.",
    pitch: 659,
    targets: [-68, 61],
    shoals: [
      { x: 300, y: 415, rx: 50, ry: 22, speed: 52, phase: 0.2 },
      { x: 510, y: 370, rx: 55, ry: 24, speed: 56, phase: 1.8 },
      { x: 720, y: 430, rx: 48, ry: 20, speed: 51, phase: 3.1 },
    ],
    sentries: 2,
    dampeners: 2,
    beatWindow: 0.11,
  },
];

const MIRROR_NODES = [
  { x: 340, y: 315 },
  { x: 660, y: 275 },
];

const savedProgress = loadSavedProgress();
game.unlockedLevel = savedProgress.unlockedLevel;
game.bestScore = savedProgress.bestScore;

const stars = Array.from({ length: 110 }, (_, index) => ({
  x: ((index * 73.37) % 997) / 997 * WORLD.width,
  y: ((index * 47.91) % 991) / 991 * WORLD.height * 0.73,
  radius: 0.7 + ((index * 13) % 12) / 10,
  alpha: 0.35 + ((index * 17) % 60) / 100,
}));

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  game.width = bounds.width;
  game.height = bounds.height;
  game.scale = Math.min(bounds.width / WORLD.width, bounds.height / WORLD.height);
  game.offsetX = (bounds.width - WORLD.width * game.scale) / 2;
  game.offsetY = (bounds.height - WORLD.height * game.scale) / 2;
  context.setTransform(
    pixelRatio * game.scale,
    0,
    0,
    pixelRatio * game.scale,
    pixelRatio * game.offsetX,
    pixelRatio * game.offsetY,
  );
}

function loadSavedProgress() {
  try {
    const stored = localStorage.getItem("marimbaSextantProgress");
    if (!stored) return { unlockedLevel: 0, bestScore: 0 };
    const parsed = JSON.parse(stored);
    if (
      !parsed ||
      !Number.isInteger(parsed.unlockedLevel) ||
      !Number.isFinite(parsed.bestScore)
    ) {
      console.warn("Saved Marimba Sextant progress was invalid; starting a fresh voyage.");
      return { unlockedLevel: 0, bestScore: 0 };
    }
    return {
      unlockedLevel: Math.max(0, Math.min(LEVELS.length - 1, parsed.unlockedLevel)),
      bestScore: Math.max(0, parsed.bestScore),
    };
  } catch (error) {
    console.warn("Marimba Sextant progress could not be loaded.", error);
    return { unlockedLevel: 0, bestScore: 0 };
  }
}

function saveProgress() {
  try {
    localStorage.setItem("marimbaSextantProgress", JSON.stringify({
      unlockedLevel: game.unlockedLevel,
      bestScore: game.bestScore,
    }));
  } catch (error) {
    console.warn("Marimba Sextant progress could not be saved.", error);
  }
}

function playTone(frequency, duration = 0.16, type = "sine") {
  if (game.muted) return;
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;
  if (!audioContext) audioContext = new AudioContextConstructor();
  if (audioContext.state === "suspended") void audioContext.resume();

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function spawnBurst(x, y, color, count = 18) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 115;
    game.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.55 + Math.random() * 0.7,
      maxLife: 1.25,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function updateParticles(delta) {
  game.particles = game.particles.filter((particle) => {
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 22 * delta;
    particle.life -= delta;
    return particle.life > 0;
  });
}

function drawParticles() {
  for (const particle of game.particles) {
    context.globalAlpha = Math.min(1, particle.life / particle.maxLife);
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function toggleSound() {
  game.muted = !game.muted;
  const label = `Sound: ${game.muted ? "off" : "on"}`;
  const menuSoundButton = screenActions.querySelector('[data-action="sound"]');
  if (menuSoundButton) {
    menuSoundButton.textContent = label;
    menuSoundButton.setAttribute("aria-pressed", String(game.muted));
  }
  const controlSoundButton = controls.querySelector('[data-action="sound"]');
  if (controlSoundButton) {
    controlSoundButton.textContent = label;
    controlSoundButton.setAttribute("aria-pressed", String(game.muted));
  }
}

function pauseGame() {
  if (game.state !== "playing") return;
  showScreen(
    "paused",
    "A breath between<br>notes.",
    "Your voyage is paused. Your sea lane and progress are safe.",
    '<button class="start-button" type="button" data-action="resume">Resume voyage</button>' +
      '<button class="secondary-button" type="button" data-action="restart">Restart level</button>' +
      '<button class="secondary-button" type="button" data-action="menu">Back to title</button>',
  );
}

function resumeGame() {
  if (game.state !== "paused") return;
  game.state = "playing";
  gameContainer.classList.add("in-game");
  overlay.hidden = true;
  hud.hidden = false;
  controls.hidden = false;
}

function getDampenerPosition(index, time = game.time) {
  return {
    x: 445 + index * 205 + Math.sin(time * 0.48 + index * 1.7) * 32,
    y: 380 + (index % 2) * 48 + Math.cos(time * 0.7 + index) * 12,
  };
}

function isDampenerActive(index, time = game.time) {
  const phase = (time / 2 + index * 0.34) % 1;
  return phase > 0.22 && phase < 0.66;
}

function drawDampeners(time) {
  const count = LEVELS[game.levelIndex].dampeners;
  for (let index = 0; index < count; index += 1) {
    const position = getDampenerPosition(index, time);
    const active = isDampenerActive(index, time);
    const ripple = 30 + ((time * 24 + index * 11) % 26);
    context.save();
    context.strokeStyle = active ? "rgba(255, 115, 129, 0.42)" : "rgba(156, 221, 198, 0.2)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(position.x, position.y, ripple, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = active ? "rgba(218, 91, 105, 0.74)" : "rgba(92, 161, 150, 0.64)";
    context.strokeStyle = active ? "#ffb2b0" : "#b5ead7";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(position.x, position.y, 13, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#fff4d5";
    context.font = "700 9px Trebuchet MS";
    context.textAlign = "center";
    context.fillText(active ? "!" : "·", position.x, position.y + 3);
    context.restore();
  }
}

function getSentryPosition(index, time = game.time) {
  const level = LEVELS[game.levelIndex];
  const spacing = level.sentries > 1 ? 145 : 0;
  const phase = index * Math.PI;
  return {
    x: 500 + Math.sin(time * 0.62 + phase) * 145 + (index ? spacing : 0),
    y: 430 + Math.sin(time * 1.1 + phase) * 7,
  };
}

function updateSentryAlert(delta) {
  const level = LEVELS[game.levelIndex];
  if (!level.sentries) {
    game.alert = Math.max(0, game.alert - delta * 2);
    return;
  }
  const noticed = Array.from({ length: level.sentries }, (_, index) => {
    const sentry = getSentryPosition(index);
    return Math.hypot(game.player.x - sentry.x, game.player.y - sentry.y) < 82;
  }).some(Boolean);

  game.alert = Math.max(0, Math.min(100, game.alert + delta * (noticed ? 17 : -7)));
  if (game.alert >= 100) {
    showScreen(
      "game-over",
      "The sentries<br>heard you.",
      "Their alert meter filled. Try a quieter route and strike on the beat.",
      '<button class="start-button" type="button" data-action="retry">Retry voyage</button>' +
        '<button class="secondary-button" type="button" data-action="menu">Back to title</button>',
    );
  }
}

function drawFeedback() {
  if (game.feedbackTimer <= 0) return;
  context.save();
  context.globalAlpha = Math.min(1, game.feedbackTimer);
  context.textAlign = "center";
  context.font = "600 17px Trebuchet MS";
  context.fillStyle = game.feedbackColor || "#fff1d2";
  context.shadowColor = "#141426";
  context.shadowBlur = 8;
  context.fillText(game.lastFeedback, WORLD.width / 2, 205);
  context.restore();
}

function drawEnvironment(time) {
  const sky = context.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, "#20203d");
  sky.addColorStop(0.55, "#393253");
  sky.addColorStop(1, "#9a6570");
  context.fillStyle = sky;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  for (const star of stars) {
    context.globalAlpha = star.alpha * (0.75 + Math.sin(time * 1.5 + star.x) * 0.25);
    context.fillStyle = "#fff4d5";
    context.beginPath();
    context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;

  const horizon = 390;
  const sunset = context.createRadialGradient(500, horizon, 4, 500, horizon, 330);
  sunset.addColorStop(0, "rgba(255, 207, 142, 0.52)");
  sunset.addColorStop(1, "rgba(255, 207, 142, 0)");
  context.fillStyle = sunset;
  context.fillRect(130, 110, 740, 410);

  context.fillStyle = "#332b46";
  context.beginPath();
  context.moveTo(0, 400);
  context.quadraticCurveTo(180, 355, 310, 402);
  context.quadraticCurveTo(500, 450, 700, 394);
  context.quadraticCurveTo(870, 350, 1000, 405);
  context.lineTo(1000, 600);
  context.lineTo(0, 600);
  context.closePath();
  context.fill();

  drawAmphitheater(time);
  drawWater(time);
}

function drawAmphitheater(time) {
  context.save();
  context.lineCap = "round";

  context.strokeStyle = "rgba(236, 195, 145, 0.16)";
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(500, 390, 385, 158, 0, Math.PI, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.ellipse(500, 390, 320, 126, 0, Math.PI, Math.PI * 2);
  context.stroke();

  for (let index = 0; index < 8; index += 1) {
    const x = 120 + index * 108;
    const top = 260 + Math.abs(3.5 - index) * 9;
    context.fillStyle = index % 2 ? "#51445e" : "#625064";
    context.fillRect(x, top, 24, 132);
    context.fillStyle = "rgba(244, 205, 151, 0.38)";
    context.fillRect(x + 4, top + 8, 2, 112);
    const light = 0.3 + Math.sin(time * 2 + index) * 0.1;
    context.fillStyle = `rgba(255, 207, 142, ${light})`;
    context.beginPath();
    context.arc(x + 12, top - 4, 4, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#665269";
  context.beginPath();
  context.ellipse(500, 430, 390, 50, 0, Math.PI, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(255, 218, 164, 0.3)";
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(500, 430, 390, 50, 0, Math.PI, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawWater(time) {
  context.save();
  context.strokeStyle = "rgba(156, 221, 198, 0.12)";
  context.lineWidth = 1;
  for (let row = 0; row < 7; row += 1) {
    const y = 470 + row * 22;
    context.beginPath();
    for (let x = 0; x <= WORLD.width; x += 16) {
      const wave = Math.sin(x * 0.018 + time * (0.7 + row * 0.04) + row) * (3 + row);
      if (x === 0) context.moveTo(x, y + wave);
      else context.lineTo(x, y + wave);
    }
    context.stroke();
  }
  context.restore();
}

function renderFrame(timestamp) {
  const delta = game.lastFrameTime
    ? Math.min((timestamp - game.lastFrameTime) / 1000, 0.05)
    : 0;
  game.lastFrameTime = timestamp;
  if (game.state !== "paused") game.time += delta;
  updatePlayer(delta);
  updateParticles(delta);
  context.setTransform(
    Math.min(window.devicePixelRatio || 1, 2) * game.scale,
    0,
    0,
    Math.min(window.devicePixelRatio || 1, 2) * game.scale,
    Math.min(window.devicePixelRatio || 1, 2) * game.offsetX,
    Math.min(window.devicePixelRatio || 1, 2) * game.offsetY,
  );
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  drawEnvironment(game.time);
  drawHazards(game.time);
  drawSextant(game.time);
  drawPlayer();
  drawParticles();
  drawFeedback();
  updateHud();
  requestAnimationFrame(renderFrame);
}

function getShoalPosition(shoal, index, time = game.time) {
  const pace = shoal.speed / 105;
  return {
    x: shoal.x + Math.sin(time * pace + shoal.phase) * (48 + index * 6),
    y: shoal.y + Math.cos(time * pace * 0.72 + shoal.phase) * (18 + index * 4),
  };
}

function drawHazards(time) {
  const level = LEVELS[game.levelIndex];
  level.shoals.forEach((shoal, index) => {
    const position = getShoalPosition(shoal, index, time);
    const pulse = 1 + Math.sin(time * 3 + shoal.phase) * 0.06;
    context.save();
    context.translate(position.x, position.y);
    context.scale(pulse, 1);
    context.fillStyle = "rgba(12, 20, 35, 0.34)";
    context.beginPath();
    context.ellipse(0, 10, shoal.rx * 1.15, shoal.ry * 0.8, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#55716f";
    context.strokeStyle = "rgba(185, 225, 203, 0.42)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(0, 0, shoal.rx, shoal.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "rgba(198, 230, 211, 0.28)";
    context.beginPath();
    context.ellipse(-shoal.rx * 0.3, -shoal.ry * 0.24, shoal.rx * 0.35, shoal.ry * 0.26, -0.3, 0, Math.PI * 2);
    context.fill();

    for (let fleck = 0; fleck < 5; fleck += 1) {
      const offset = (fleck - 2) * shoal.rx * 0.32;
      context.fillStyle = "rgba(226, 238, 210, 0.42)";
      context.beginPath();
      context.arc(offset, Math.sin(fleck * 3 + time) * 3, 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  });

  drawDampeners(time);

  for (let index = 0; index < level.sentries; index += 1) {
    const sentry = getSentryPosition(index, time);
    const danger = Math.hypot(game.player.x - sentry.x, game.player.y - sentry.y) < 82;
    context.save();
    context.translate(sentry.x, sentry.y);
    context.fillStyle = "rgba(10, 14, 25, 0.38)";
    context.beginPath();
    context.ellipse(0, 15, 20, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = danger ? "#a9515d" : "#c28b6b";
    context.beginPath();
    context.arc(0, -3, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#25253c";
    context.beginPath();
    context.roundRect(-9, 7, 18, 19, 5);
    context.fill();
    context.fillStyle = danger ? "#ff655e" : "#f3c878";
    context.shadowColor = context.fillStyle;
    context.shadowBlur = danger ? 16 : 8;
    context.beginPath();
    context.arc(0, -4, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  const beaconGlow = 0.35 + (Math.sin(time * 2.4) + 1) * 0.16;
  context.save();
  context.fillStyle = `rgba(255, 215, 144, ${beaconGlow})`;
  context.shadowColor = "#ffca7b";
  context.shadowBlur = 22;
  context.beginPath();
  context.arc(930, 330, 9 + Math.sin(time * 2) * 2, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = "#fff1cf";
  context.beginPath();
  context.arc(930, 330, 3.5, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawSextant(time) {
  const targets = LEVELS[game.levelIndex].targets;
  const routeColor = game.routeOpen ? "#91f3d0" : "rgba(201, 188, 226, 0.4)";

  context.save();
  drawReflectionPreview();
  context.setLineDash(game.routeOpen ? [] : [7, 10]);
  context.lineWidth = game.routeOpen ? 4 : 2;
  context.strokeStyle = routeColor;
  context.shadowColor = game.routeOpen ? "#91f3d0" : "transparent";
  context.shadowBlur = game.routeOpen ? 18 : 0;
  context.beginPath();
  context.moveTo(78, 500);
  context.lineTo(MIRROR_NODES[0].x, MIRROR_NODES[0].y);
  context.lineTo(MIRROR_NODES[1].x, MIRROR_NODES[1].y);
  context.lineTo(930, 330);
  context.stroke();
  context.setLineDash([]);

  MIRROR_NODES.forEach((node, index) => {
    const angle = game.mirrorAngles[index] * Math.PI / 180;
    const halfLength = 34;
    const selected = game.selectedMirror === index && game.state === "playing";
    const aligned = Math.abs(game.mirrorAngles[index] - targets[index]) <= 4;

    context.strokeStyle = selected ? "#fff1bd" : aligned ? "#9cddc6" : "#f3c878";
    context.lineWidth = selected ? 9 : 7;
    context.lineCap = "round";
    context.shadowColor = aligned ? "rgba(156, 221, 198, 0.85)" : "rgba(243, 200, 120, 0.55)";
    context.shadowBlur = aligned ? 16 : 8;
    context.beginPath();
    context.moveTo(node.x - Math.cos(angle) * halfLength, node.y - Math.sin(angle) * halfLength);
    context.lineTo(node.x + Math.cos(angle) * halfLength, node.y + Math.sin(angle) * halfLength);
    context.stroke();

    context.shadowBlur = 0;
    context.fillStyle = "#191a31";
    context.beginPath();
    context.arc(node.x, node.y, 13, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = selected ? "#fff1bd" : "#f5e7cc";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#fff4d5";
    context.font = "700 12px Trebuchet MS";
    context.textAlign = "center";
    context.fillText(`M${index + 1}`, node.x, node.y - 28);
    context.fillStyle = "#e7d8c6";
    context.font = "11px Trebuchet MS";
    context.fillText(`${Math.round(game.mirrorAngles[index])}° / ${targets[index]}°`, node.x, node.y + 52);

    if (selected) {
      const pulse = 2 + Math.sin(time * 4) * 2;
      context.strokeStyle = "rgba(255, 241, 189, 0.7)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(node.x, node.y, 25 + pulse, 0, Math.PI * 2);
      context.stroke();
    }
  });
  context.restore();
}

function drawReflectionPreview() {
  const origin = game.player;
  let incoming = normalizeVector({
    x: MIRROR_NODES[0].x - origin.x,
    y: MIRROR_NODES[0].y - origin.y,
  });

  MIRROR_NODES.forEach((node, index) => {
    const radians = game.mirrorAngles[index] * Math.PI / 180;
    const normal = { x: -Math.sin(radians), y: Math.cos(radians) };
    const projection = incoming.x * normal.x + incoming.y * normal.y;
    const reflected = normalizeVector({
      x: incoming.x - 2 * projection * normal.x,
      y: incoming.y - 2 * projection * normal.y,
    });
    const rayLength = index === 0 ? 190 : 155;
    const end = {
      x: node.x + reflected.x * rayLength,
      y: node.y + reflected.y * rayLength,
    };

    context.strokeStyle = "rgba(255, 220, 148, 0.52)";
    context.lineWidth = 2;
    context.setLineDash([5, 6]);
    context.beginPath();
    context.moveTo(node.x, node.y);
    context.lineTo(end.x, end.y);
    context.stroke();
    context.setLineDash([]);

    incoming = reflected;
  });
}

function normalizeVector(vector) {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
}

function updatePlayer(delta) {
  if (game.state !== "playing" || delta === 0) return;
  let dx = Number(game.keys.has("arrowright") || game.keys.has("d")) -
    Number(game.keys.has("arrowleft") || game.keys.has("a"));
  let dy = Number(game.keys.has("arrowdown") || game.keys.has("s")) -
    Number(game.keys.has("arrowup") || game.keys.has("w"));

  if (dx === 0 && dy === 0 && game.destination) {
    dx = game.destination.x - game.player.x;
    dy = game.destination.y - game.player.y;
    if (Math.hypot(dx, dy) < 8) game.destination = null;
  }
  const magnitude = Math.hypot(dx, dy);
  if (magnitude > 0) {
    game.player.x += (dx / magnitude) * 185 * delta;
    game.player.y += (dy / magnitude) * 185 * delta;
    game.player.x = Math.max(28, Math.min(WORLD.width - 28, game.player.x));
    game.player.y = Math.max(270, Math.min(WORLD.height - 28, game.player.y));
  }
  if (game.player.x > 500 && !game.checkpointReached) {
    game.checkpointReached = true;
    game.checkpoint = { x: 500, y: game.player.y };
    game.score += 50;
    setFeedback("Midway checkpoint reached", "#9cddc6");
  } else if (game.checkpointReached && game.player.x >= 500) {
    game.checkpoint = { x: 500, y: game.player.y };
  }
  game.collisionCooldown = Math.max(0, game.collisionCooldown - delta);
  game.hitFlash = Math.max(0, game.hitFlash - delta);
  checkShoalCollisions();
  checkDampenerCollisions();
  updateSentryAlert(delta);
  if (game.malletStrike > 0) game.malletStrike = Math.max(0, game.malletStrike - delta * 2.5);
  if (game.routeTimer > 0) {
    game.routeTimer = Math.max(0, game.routeTimer - delta);
    if (game.routeTimer === 0) game.routeOpen = false;
  }
  game.feedbackTimer = Math.max(0, game.feedbackTimer - delta);
  game.progress = Math.max(0, Math.min(100, (game.player.x - 78) / 852 * 100));
  checkGoal();
}

function completeLevel() {
  const finalLevel = game.levelIndex === LEVELS.length - 1;
  game.state = finalLevel ? "victory" : "level-complete";
  game.score += 500 + game.hull * 100 + Math.round((100 - game.alert) * 2);
  game.unlockedLevel = Math.max(game.unlockedLevel, Math.min(LEVELS.length - 1, game.levelIndex + 1));
  game.bestScore = Math.max(game.bestScore, game.score);
  saveProgress();
  spawnBurst(930, 330, "#f3c878", 42);
  playTone(LEVELS[game.levelIndex].pitch * 2, 0.45, "triangle");
  showScreen(
    finalLevel ? "victory" : "level-complete",
    finalLevel ? "The stars<br>are yours." : "A new note<br>in the chart.",
    finalLevel
      ? "You charted every sea lane and completed the Grand Sextant."
      : `${LEVELS[game.levelIndex].name} complete. Your next amphitheater is waiting.`,
    (finalLevel
      ? '<button class="start-button" type="button" data-action="play-again">Sail again</button>'
      : '<button class="start-button" type="button" data-action="next">Next voyage</button>') +
      '<button class="secondary-button" type="button" data-action="menu">Back to title</button>',
  );
}

function checkGoal() {
  if (game.state !== "playing" || !game.routeOpen) return;
  if (Math.hypot(game.player.x - 930, game.player.y - 330) < 28) completeLevel();
}

function networkAligned() {
  const level = LEVELS[game.levelIndex];
  return game.mirrorAngles.every((angle, index) => Math.abs(angle - level.targets[index]) <= 4) &&
    Math.abs(game.pitch - level.pitch) <= 10;
}

function getBeatQuality(time = game.time) {
  const phase = (time / 2) % 1;
  const distance = Math.min(Math.abs(phase - 0.82), 1 - Math.abs(phase - 0.82));
  const window = LEVELS[game.levelIndex].beatWindow;
  if (distance <= window * 0.42) return "perfect";
  if (distance <= window) return "good";
  return "missed";
}

function attemptStrike() {
  game.malletStrike = 1;
  const timing = getBeatQuality();
  game.lastTiming = timing;
  playTone(game.pitch * (timing === "perfect" ? 1 : 0.72), 0.18, timing === "perfect" ? "triangle" : "sine");
  if (timing === "missed") {
    game.alert = Math.min(100, game.alert + (LEVELS[game.levelIndex].sentries ? 11 : 4));
    setFeedback("Missed the beat — listen for the pulse", "#ffb2b0");
    return false;
  }
  if (networkAligned()) {
    game.routeOpen = true;
    game.routeTimer = 24;
    game.score += timing === "perfect" ? 150 : 90;
    game.alert = Math.max(0, game.alert - 8);
    setFeedback(
      timing === "perfect" ? "Perfect strike — safe lane open" : "Good strike — safe lane open",
      "#9cddc6",
    );
    spawnBurst(MIRROR_NODES[game.selectedMirror].x, MIRROR_NODES[game.selectedMirror].y, "#9cddc6");
    playTone(game.pitch * 1.5, 0.3, "triangle");
    return true;
  }
  game.alert = Math.min(100, game.alert + (LEVELS[game.levelIndex].sentries ? 8 : 3));
  setFeedback("On the beat — now tune both mirrors and pitch", "#f3c878");
  return false;
}

function setFeedback(message, color) {
  game.lastFeedback = message;
  game.feedbackColor = color;
  game.feedbackTimer = 2.2;
}

function checkShoalCollisions() {
  if (game.collisionCooldown > 0) return;
  const shoals = LEVELS[game.levelIndex].shoals;
  const impact = shoals.some((shoal, index) => {
    const position = getShoalPosition(shoal, index);
    const dx = (game.player.x - position.x) / (shoal.rx + 17);
    const dy = (game.player.y - position.y) / (shoal.ry + 13);
    return dx * dx + dy * dy < 1;
  });
  if (!impact) return;

  applyImpact("Shoal collision — hull damaged", 12);
}

function checkDampenerCollisions() {
  if (game.collisionCooldown > 0) return;
  const count = LEVELS[game.levelIndex].dampeners;
  for (let index = 0; index < count; index += 1) {
    if (!isDampenerActive(index)) continue;
    const position = getDampenerPosition(index);
    if (Math.hypot(game.player.x - position.x, game.player.y - position.y) < 29) {
      applyImpact("Active dampener — hull damaged", 20);
      return;
    }
  }
}

function applyImpact(message, alertIncrease) {
  game.hull -= 1;
  game.alert = Math.min(100, game.alert + alertIncrease);
  game.player = { ...game.checkpoint };
  game.destination = null;
  game.collisionCooldown = 1.35;
  game.hitFlash = 0.65;
  setFeedback(message, "#ffb2b0");
  spawnBurst(game.player.x, game.player.y, "#ffb2b0", 12);
  playTone(150, 0.24, "sawtooth");
  if (game.hull <= 0) {
    showScreen(
      "game-over",
      "A rough<br>crossing.",
      "Your skiff needs a fresh start. Plot a new route and try again.",
      '<button class="start-button" type="button" data-action="retry">Retry voyage</button>' +
        '<button class="secondary-button" type="button" data-action="menu">Back to title</button>',
    );
  }
}

function drawPlayer() {
  const { x, y } = game.player;
  const pulse = game.malletStrike;
  context.save();
  if (game.hitFlash > 0 && Math.floor(game.time * 14) % 2 === 0) context.globalAlpha = 0.35;
  context.translate(x, y);
  context.rotate(-0.15);
  context.fillStyle = "rgba(11, 17, 29, 0.28)";
  context.beginPath();
  context.ellipse(0, 13, 24, 10, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f3c878";
  context.beginPath();
  context.moveTo(20, 0);
  context.lineTo(-13, -12);
  context.lineTo(-8, 0);
  context.lineTo(-13, 12);
  context.closePath();
  context.fill();
  context.strokeStyle = "#fff1d2";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-2, -2);
  context.lineTo(-13, -18 - pulse * 17);
  context.stroke();
  context.fillStyle = "#fff1d2";
  context.beginPath();
  context.arc(-13, -18 - pulse * 17, 5 + pulse * 2, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - game.offsetX) / game.scale,
    y: (event.clientY - rect.top - game.offsetY) / game.scale,
  };
}

function setMirrorFromPointer(index, point) {
  const node = MIRROR_NODES[index];
  const degrees = Math.atan2(point.y - node.y, point.x - node.x) * 180 / Math.PI;
  game.mirrorAngles[index] = Math.max(-78, Math.min(78, degrees));
}

canvas.addEventListener("pointerdown", (event) => {
  if (game.state !== "playing") return;
  const point = pointerPosition(event);
  const mirrorIndex = MIRROR_NODES.findIndex(
    (node) => Math.hypot(point.x - node.x, point.y - node.y) < 42,
  );
  if (mirrorIndex >= 0) {
    game.selectedMirror = mirrorIndex;
    game.draggingMirror = mirrorIndex;
    setMirrorFromPointer(mirrorIndex, point);
    canvas.setPointerCapture(event.pointerId);
  } else {
    game.destination = {
      x: Math.max(28, Math.min(WORLD.width - 28, point.x)),
      y: Math.max(270, Math.min(WORLD.height - 28, point.y)),
    };
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (game.draggingMirror !== null) {
    setMirrorFromPointer(game.draggingMirror, pointerPosition(event));
  }
});

canvas.addEventListener("pointerup", () => {
  game.draggingMirror = null;
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  if (game.state !== "playing") return;
  if (key === "q" || key === "e") {
    game.mirrorAngles[game.selectedMirror] += key === "e" ? 3 : -3;
    game.mirrorAngles[game.selectedMirror] = Math.max(-78, Math.min(78, game.mirrorAngles[game.selectedMirror]));
  } else if (key === "z" || key === "c") {
    game.pitch = Math.max(220, Math.min(880, game.pitch + (key === "c" ? 10 : -10)));
  } else if (key === "tab") {
    event.preventDefault();
    game.selectedMirror = (game.selectedMirror + 1) % MIRROR_NODES.length;
  } else if (key === " ") {
    attemptStrike();
  } else if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
    game.keys.add(key);
    game.destination = null;
  }
});

window.addEventListener("keyup", (event) => game.keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => game.keys.clear());

function showScreen(state, title, message, actions) {
  game.state = state;
  gameContainer.classList.remove("in-game");
  screenTitle.innerHTML = title;
  statusText.textContent = message;
  screenActions.innerHTML = actions;
  overlay.hidden = false;
  hud.hidden = true;
  controls.hidden = true;
}

function showMainMenu() {
  showScreen(
    "menu",
    "Chart a course<br>through sound.",
    `Align the horizon mirrors. Find the beat. Sail between the shoals. Best score: ${game.bestScore}.`,
    '<button id="start-button" class="start-button" type="button" data-action="start">Start game</button>' +
      '<button class="secondary-button" type="button" data-action="instructions">How to play</button>' +
      '<button class="secondary-button" type="button" data-action="levels">Choose a voyage</button>' +
      `<button id="sound-button" class="text-button" type="button" data-action="sound" aria-pressed="${game.muted}">Sound: ${game.muted ? "off" : "on"}</button>`,
  );
}

function showInstructions() {
  showScreen(
    "instructions",
    "Read the<br>stars.",
    "Rotate each mirror until both angles and your pitch match the level chart. Strike on the beat to open a sea lane, then steer your skiff to the far beacon. Shoals collide, dampeners pulse, and sentries react to mistimed notes.",
    '<button class="start-button" type="button" data-action="start">Begin voyage</button>' +
      '<button class="secondary-button" type="button" data-action="menu">Back to title</button>',
  );
}

function showLevelSelect() {
  const choices = LEVELS.map((level, index) => {
    const locked = index > game.unlockedLevel;
    const challenge = [
      `${level.shoals.length} shoals`,
      level.sentries ? `${level.sentries} sentries` : "",
      level.dampeners ? `${level.dampeners} dampeners` : "",
    ].filter(Boolean).join(", ");
    return `<button class="secondary-button level-choice" type="button" data-level="${index}" ` +
      `aria-label="Level ${index + 1}: ${level.name}. ${challenge}${locked ? ", locked" : ""}" ` +
      `title="${level.description}" ${locked ? "disabled" : ""}>` +
      `<span>0${index + 1}</span> ${level.name}${locked ? " · Locked" : ""}</button>`;
  }
  ).join("");
  showScreen(
    "levels",
    "Choose a<br>voyage.",
    "Five amphitheaters. Each one asks for a little more.",
    choices + '<button class="text-button" type="button" data-action="menu">Back to title</button>',
  );
}

function startLevel(index) {
  game.levelIndex = Math.max(0, Math.min(game.unlockedLevel, LEVELS.length - 1, index));
  game.state = "playing";
  gameContainer.classList.add("in-game");
  game.progress = 0;
  game.alert = 0;
  game.hull = 3;
  game.checkpoint = { x: 78, y: 500 };
  game.checkpointReached = false;
  game.collisionCooldown = 0;
  game.hitFlash = 0;
  game.player = { x: 78, y: 500 };
  game.pitch = LEVELS[game.levelIndex].pitch;
  game.mirrorAngles = [0, 0];
  game.routeOpen = false;
  game.routeTimer = 0;
  game.feedbackTimer = 0;
  overlay.hidden = true;
  hud.hidden = false;
  controls.hidden = false;
}

function beginVoyage(index) {
  game.score = 0;
  startLevel(index);
}

function updateHud() {
  if (game.state !== "playing") return;
  document.querySelector("#hud-level").textContent = `${game.levelIndex + 1} · ${LEVELS[game.levelIndex].name}`;
  document.querySelector("#hud-score").textContent = String(game.score);
  document.querySelector("#hud-hull").textContent = String(game.hull);
  document.querySelector("#hud-progress").textContent = `${Math.round(game.progress)}%`;
  document.querySelector("#hud-alert").textContent = `${Math.round(game.alert)}%`;
  document.querySelector("#hud-pitch").textContent =
    `${Math.round(game.pitch)} / ${LEVELS[game.levelIndex].pitch} Hz`;
  document.querySelector("#hud-mirror").textContent = `M${game.selectedMirror + 1} · ${Math.round(game.mirrorAngles[game.selectedMirror])}°`;
  document.querySelector("#hud-route").textContent = game.routeOpen ? `OPEN · ${Math.ceil(game.routeTimer)}s` : networkAligned() ? "READY · STRIKE" : "UNALIGNED";
  const progressBar = document.querySelector("#hud-progress-fill");
  const alertBar = document.querySelector("#hud-alert-fill");
  progressBar.style.width = `${game.progress}%`;
  alertBar.style.width = `${game.alert}%`;
  progressBar.parentElement.setAttribute("aria-valuenow", String(Math.round(game.progress)));
  alertBar.parentElement.setAttribute("aria-valuenow", String(Math.round(game.alert)));
  const activeDampeners = LEVELS[game.levelIndex].dampeners
    ? Array.from({ length: LEVELS[game.levelIndex].dampeners }, (_, index) => isDampenerActive(index)).filter(Boolean).length
    : 0;
  const sentryNear = Array.from({ length: LEVELS[game.levelIndex].sentries }, (_, index) => {
    const sentry = getSentryPosition(index);
    return Math.hypot(game.player.x - sentry.x, game.player.y - sentry.y) < 82;
  }).some(Boolean);
  document.querySelector("#hud-hazards").textContent = [
    activeDampeners ? `${activeDampeners} DAMPENER` : "",
    sentryNear ? "SENTRY NEAR" : "",
  ].filter(Boolean).join(" · ") || "CLEAR";
  const beatPosition = ((game.time / 2) % 1) * 100;
  document.querySelector("#beat-indicator").style.left = `${beatPosition}%`;
}

screenActions.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, level } = button.dataset;
  if (level !== undefined) beginVoyage(Number(level));
  else if (action === "start") beginVoyage(0);
  else if (action === "instructions") showInstructions();
  else if (action === "levels") showLevelSelect();
  else if (action === "menu") showMainMenu();
  else if (action === "retry") startLevel(game.levelIndex);
  else if (action === "next") startLevel(game.levelIndex + 1);
  else if (action === "play-again") {
    game.score = 0;
    startLevel(0);
  }
  else if (action === "resume") resumeGame();
  else if (action === "restart") startLevel(game.levelIndex);
  else if (action === "sound") {
    toggleSound();
  }
});

controls.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action === "sound") toggleSound();
  else if (button.dataset.action === "restart") startLevel(game.levelIndex);
  else if (button.dataset.action === "pause") pauseGame();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (game.state === "playing") pauseGame();
    else if (game.state === "paused") resumeGame();
  }
});

showMainMenu();

new ResizeObserver(resizeCanvas).observe(canvas);
resizeCanvas();
requestAnimationFrame(renderFrame);
