const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const startButton = document.querySelector("#start-button");
const gameStatus = document.querySelector("#game-status");

let gameStarted = false;
let width = 0;
let height = 0;

const stars = Array.from({ length: 90 }, (_, index) => ({
  x: ((index * 73.37) % 997) / 997,
  y: ((index * 47.91) % 991) / 991,
  radius: 0.7 + ((index * 13) % 12) / 10,
  alpha: 0.35 + ((index * 17) % 60) / 100,
}));

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawScene();
}

function drawScene() {
  context.clearRect(0, 0, width, height);

  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#20203d");
  sky.addColorStop(0.62, "#373052");
  sky.addColorStop(1, "#9a6570");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  for (const star of stars) {
    context.globalAlpha = star.alpha;
    context.fillStyle = "#fff4d5";
    context.beginPath();
    context.arc(star.x * width, star.y * height * 0.76, star.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;

  const horizon = height * 0.76;
  const glow = context.createRadialGradient(width * 0.5, horizon, 4, width * 0.5, horizon, width * 0.44);
  glow.addColorStop(0, "rgba(255, 207, 142, 0.5)");
  glow.addColorStop(1, "rgba(255, 207, 142, 0)");
  context.fillStyle = glow;
  context.fillRect(0, horizon - width * 0.44, width, width * 0.88);

  context.fillStyle = "#29263e";
  context.beginPath();
  context.ellipse(width * 0.5, height * 1.12, width * 0.72, height * 0.49, 0, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(247, 215, 164, 0.35)";
  context.lineWidth = 1;
  context.beginPath();
  context.ellipse(width * 0.5, height * 1.12, width * 0.61, height * 0.4, 0, Math.PI, Math.PI * 2);
  context.stroke();
}

startButton.addEventListener("click", () => {
  gameStarted = !gameStarted;
  startButton.textContent = gameStarted ? "Restart game" : "Start game";
  gameStatus.textContent = gameStarted
    ? "The stars are yours to explore."
    : "Your next adventure is written in the stars.";
});

const resizeObserver = new ResizeObserver(resizeCanvas);
resizeObserver.observe(canvas);
