const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const overlay = document.querySelector("#game-overlay");
const statusText = document.querySelector("#game-status");
const screenTitle = document.querySelector("#screen-title");
const screenActions = document.querySelector("#screen-actions");
const hud = document.querySelector("#game-hud");
const controls = document.querySelector("#game-controls");
const soundButton = document.querySelector("#sound-button");
const WORLD = { width: 1000, height: 600 };

const game = {
  state: "menu",
  time: 0,
  levelIndex: 0,
  score: 0,
  progress: 0,
  alert: 0,
  pitch: 440,
  selectedMirror: 0,
  mirrorAngles: [0, 0],
  routeOpen: false,
  muted: false,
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
  game.time = timestamp / 1000;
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
  updateHud();
  requestAnimationFrame(renderFrame);
}

function showScreen(state, title, message, actions) {
  game.state = state;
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
    "Align the horizon mirrors. Find the beat. Sail between the shoals.",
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
  const choices = LEVELS.map((level, index) =>
    `<button class="secondary-button level-choice" type="button" data-level="${index}">` +
      `<span>0${index + 1}</span> ${level.name}</button>`,
  ).join("");
  showScreen(
    "levels",
    "Choose a<br>voyage.",
    "Five amphitheaters. Each one asks for a little more.",
    choices + '<button class="text-button" type="button" data-action="menu">Back to title</button>',
  );
}

function startLevel(index) {
  game.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  game.state = "playing";
  game.progress = 0;
  game.alert = 0;
  game.pitch = LEVELS[game.levelIndex].pitch;
  game.mirrorAngles = [0, 0];
  game.routeOpen = false;
  overlay.hidden = true;
  hud.hidden = false;
  controls.hidden = false;
}

function updateHud() {
  if (game.state !== "playing") return;
  document.querySelector("#hud-level").textContent = `${game.levelIndex + 1} · ${LEVELS[game.levelIndex].name}`;
  document.querySelector("#hud-score").textContent = String(game.score);
  document.querySelector("#hud-progress").textContent = `${Math.round(game.progress)}%`;
  document.querySelector("#hud-alert").textContent = `${Math.round(game.alert)}%`;
  document.querySelector("#hud-pitch").textContent = `${Math.round(game.pitch)} Hz`;
  document.querySelector("#hud-route").textContent = game.routeOpen ? "OPEN" : "UNALIGNED";
}

screenActions.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, level } = button.dataset;
  if (level !== undefined) startLevel(Number(level));
  else if (action === "start") startLevel(game.levelIndex);
  else if (action === "instructions") showInstructions();
  else if (action === "levels") showLevelSelect();
  else if (action === "menu") showMainMenu();
  else if (action === "sound") {
    game.muted = !game.muted;
    button.textContent = `Sound: ${game.muted ? "off" : "on"}`;
    button.setAttribute("aria-pressed", String(game.muted));
  }
});

showMainMenu();

new ResizeObserver(resizeCanvas).observe(canvas);
resizeCanvas();
requestAnimationFrame(renderFrame);
