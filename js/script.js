const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s),
  hero = $("header"),
  termiteImages = ["assets/images/termite-gold.webp", "assets/images/termite-red.webp"];

// Бегущие строки
const divider = '<img class="divider" src="assets/icons/termite.svg" alt="">';
all(".tape").forEach((t) => {
  const phrases = t.textContent
    .split("|")
    .map((text) => text.trim())
    .filter(Boolean);
  t.setAttribute("aria-label", phrases.join(", "));
  const strip = document.createElement("span");
  strip.setAttribute("aria-hidden", "true");
  for (const phrase of [...phrases, ...phrases]) {
    strip.append(phrase);
    strip.insertAdjacentHTML("beforeend", divider);
  }
  t.replaceChildren(
    strip,
    strip.cloneNode(true),
    strip.cloneNode(true),
    strip.cloneNode(true),
  );
});

// Термиты на первом и последнем экранах
function createTermite(parent, x, y, width, angle, colorIndex) {
  const bug = document.createElement("div");
  bug.className = "bug";
  bug.style.left = `${x}%`;
  bug.style.top = `${y}%`;
  bug.style.setProperty("--w", `${width}vw`);
  bug.style.setProperty("--a", `${angle}deg`);
  bug.style.setProperty("--s", `${3 + Math.random() * 4}s`);
  bug.style.setProperty("--d", `${-Math.random() * 4}s`);
  const image = new Image();
  image.alt = "";
  image.src = termiteImages[colorIndex];
  bug.append(image);
  parent.append(bug);
  return bug;
}

const positions = [
  [8, 28, 13, 170, 1],
  [31, 17, 6, -135, 0],
  [49, 32, 8, 66, 1],
  [76, 16, 11, -96, 0],
  [96, 42, 7, 34, 1],
  [17, 64, 6, -50, 0],
  [25, 79, 10, 75, 1],
  [71, 62, 5, 155, 1],
  [89, 78, 16, -10, 0],
  [3, 92, 5, 105, 0],
];
positions.forEach((p) => createTermite(hero, ...p));
createTermite($("#end"), 11, 65, 14, 150, 0);
createTermite($("#end"), 87, 29, 14, -20, 0);
let stopped = false,
  extra = [];
stopped = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.body.classList.toggle("stop", stopped);
hero.onclick = (e) => {
  let box = hero.getBoundingClientRect(),
    x = e.clientX - box.x,
    y = e.clientY - box.y;
  if (e.target.closest("#more")) {
    x = box.width * 0.5;
    y = box.height * 0.46;
  }
  if (e.target.matches("h1 span")) {
    e.target.classList.add("hit");
    setTimeout(() => e.target.classList.remove("hit"), 650);
  }
  for (let j = 0; j < 8; j++) {
    let r = Math.random() * 6.28,
      u = Math.cos(r),
      v = Math.sin(r),
      b = createTermite(
        hero,
        (x * 100) / box.width,
        (y * 100) / box.height,
        3 + Math.random() * 3,
        r * 57.296 + 128,
        j % 2,
      ),
      len = Math.min(box.width, box.height) * (0.18 + 0.55 * Math.random());
    let m = b.animate(
      [
        { translate: "0px 0px", opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: 0.82 },
        { translate: u * len + "px " + v * len + "px", opacity: 0 },
      ],
      { duration: 3000 + Math.random() * 2500, fill: "forwards" },
    );
    if (stopped) {
      m.currentTime = 1400;
      m.pause();
    }
    extra.push([b, m]);
    m.onfinish = () => {
      b.remove();
      extra = extra.filter((t) => t[0] !== b);
    };
    if (extra.length > 40) extra.shift()[0].remove();
  }
};
$("#giant").onclick = (e) => {
  let b = e.currentTarget;
  b.ariaPressed = b.ariaPressed !== "true" ? "true" : "false";
};

// Маска хранит только след термита. Браузеру не нужно читать пиксели локальной фотографии.
const mask = document.createElement("canvas");
const brush = mask.getContext("2d", { willReadFrequently: true });
const board = $("#board"),
  canvas = $("#grain"),
  ctx = canvas.getContext("2d"),
  tool = $("#tool"),
  count = $("#count");
let woodIndex = 0,
  canvasWidth,
  canvasHeight,
  lastPoint = null,
  isDrawing = false,
  percent = 0,
  progressPending = false;
const textures = [
  "assets/images/oak.png",
  "assets/images/ash.png",
  "assets/images/beech.png",
].map((src) => {
  const img = new Image();
  img.onload = () => {
    if (img === textures[woodIndex]) drawWood();
  };
  img.src = src;
  return img;
});

// Масштабирование фотографии без искажения пропорций
function drawWood() {
  const photo = textures[woodIndex];
  if (!photo.naturalWidth) return;
  canvasWidth = canvas.width = photo.naturalHeight;
  canvasHeight = canvas.height = Math.round(
    (canvasWidth * board.offsetHeight) / board.offsetWidth,
  );
  const scale = Math.max(
    canvasWidth / photo.naturalHeight,
    canvasHeight / photo.naturalWidth,
  );
  mask.width = canvasWidth;
  mask.height = canvasHeight;
  brush.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();
  ctx.translate(canvasWidth / 2, canvasHeight / 2);
  ctx.rotate(Math.PI / 2);
  ctx.scale(scale, scale);
  ctx.drawImage(photo, -photo.naturalWidth / 2, -photo.naturalHeight / 2);
  ctx.restore();
  for (const layer of [ctx, brush]) {
    layer.globalCompositeOperation = "destination-out";
    layer.lineCap = "round";
    layer.lineWidth = Math.max(70, canvasHeight * 0.14);
  }
  lastPoint = null;
  percent = 0;
  count.textContent = "Съедено 0%";
  tool.style.left = "50%";
  tool.style.top = "50%";
}

// Подсчёт прогресса и открытие скрытой надписи
function updateProgress() {
  progressPending = false;
  let data = brush.getImageData(0, 0, canvasWidth, canvasHeight).data,
    clear = 0,
    total = 0;
  for (let j = 3; j < data.length; j += 4 * 211) {
    total++;
    if (!data[j]) clear++;
  }
  percent = Math.round((100 * clear) / total);
  if (percent >= 65) {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    brush.clearRect(0, 0, canvasWidth, canvasHeight);
    percent = 100;
  }
  count.textContent = "Съедено " + percent + "%";
}
function bite(x, y) {
  x = Math.max(0, Math.min(canvasWidth, x));
  y = Math.max(0, Math.min(canvasHeight, y));
  let [a, b] = lastPoint || [x, y];
  for (const layer of [ctx, brush]) {
    layer.beginPath();
    layer.moveTo(a, b);
    layer.lineTo(x + 0.01, y);
    layer.stroke();
  }
  let r = ctx.lineWidth / 2;
  for (let i = 0; i < 12; i++) {
    let t = i * 0.524;
    const radius = r * 0.16 * Math.random();
    for (const layer of [ctx, brush]) {
      layer.beginPath();
      layer.arc(x + 0.94 * r * Math.cos(t), y + 0.94 * r * Math.sin(t), radius, 0, 7);
      layer.fill();
    }
  }
  tool.style.left = (100 * x) / canvasWidth + "%";
  tool.style.top = (100 * y) / canvasHeight + "%";
  lastPoint = [x, y];
  if (!progressPending) {
    progressPending = true;
    requestAnimationFrame(updateProgress);
  }
}

// Управление мышью, касанием и клавиатурой
function handlePointer(e) {
  let r = board.getBoundingClientRect();
  bite(
    ((e.clientX - r.x) * canvasWidth) / r.width,
    ((e.clientY - r.y) * canvasHeight) / r.height,
  );
}
board.onpointerdown = (e) => {
  board.setPointerCapture(e.pointerId);
  lastPoint = null;
  isDrawing = true;
  handlePointer(e);
};
board.onpointermove = (e) => {
  if (isDrawing || e.pointerType === "mouse") handlePointer(e);
};
board.onpointerup =
  board.onpointercancel =
  board.onpointerleave =
    () => {
      isDrawing = false;
      lastPoint = null;
    };
board.onkeydown = (e) => {
  let dir = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    Enter: [0, 0],
    " ": [0, 0],
  }[e.key];
  if (dir) {
    e.preventDefault();
    let [x, y] = lastPoint || [canvasWidth / 2, canvasHeight / 2];
    bite(x + dir[0] * 42, y + dir[1] * 42);
  }
};
all("#choice button").forEach(
  (b, i) =>
    (b.onclick = () => {
      woodIndex = i;
      all("#choice button").forEach((el) => el.setAttribute("aria-pressed", el === b));
      drawWood();
    }),
);
$("#reset").onclick = drawWood;
drawWood();
let timer;
window.addEventListener("resize", () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (
      Math.abs(board.offsetHeight / board.offsetWidth - canvasHeight / canvasWidth) > 0.05
    )
      drawWood();
  }, 200);
});
