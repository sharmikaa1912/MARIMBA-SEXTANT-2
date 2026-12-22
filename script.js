const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const overlay = document.querySelector("#game-overlay");
const statusText = document.querySelector("#game-status");
const startButton = document.querySelector("#start-button");
const WORLD = { width: 1000, height: 600 };

const game = {
  state: "menu",
  time: 0,
  width: 0,
  height: 0,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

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
  requestAnimationFrame(renderFrame);
}

startButton.addEventListener("click", () => {
  game.state = "playing";
  overlay.hidden = true;
});

new ResizeObserver(resizeCanvas).observe(canvas);
resizeCanvas();
requestAnimationFrame(renderFrame);
