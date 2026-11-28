// Brings the start screen's background to life. A field of dots moves away from the cursor (or finger),
// and shapes in the app's own style pop up around the edges, drift, and vanish.
// Runs only while the start screen is showing. With reduced motion the dots stay still and no shapes appear.

const SPAWN_EVERY_MS = 650;
const MAX_SHAPES = 9;
const KINDS = ["circle", "diamond", "square", "triangle", "plus", "ring"];
const FILLS = ["#a8e4dc", "#e8b5ab", "transparent", "transparent"];

const GAP = 24; // space between dots
const REACH = 130; // how close the cursor must be to move a dot
const PUSH = 18; // how far the nearest dots are pushed

const startScreen = document.getElementById("screen-start");
const layer = document.getElementById("backdrop");
const canvas = document.getElementById("backdrop-dots");

const between = (min, max) => min + Math.random() * (max - min);
const pick = (items) => items[Math.floor(Math.random() * items.length)];

// A spot away from the middle, where the logo, name and button are.
function edgeSpot() {
  const wide = window.innerWidth >= 700;
  for (;;) {
    const x = between(3, 97);
    const y = between(4, 96);
    const overContent = wide ? x > 28 && x < 72 && y > 12 && y < 88 : y > 16 && y < 82 && x > 6 && x < 94;
    if (!overContent) return { x, y };
  }
}

function spawn() {
  if (layer.childElementCount >= MAX_SHAPES) return;
  const kind = pick(KINDS);
  const { x, y } = edgeSpot();
  const shape = document.createElement("div");
  shape.className = `shape shape-${kind}`;
  shape.style.left = `${x}%`;
  shape.style.top = `${y}%`;
  shape.style.setProperty("--size", `${Math.round(between(18, window.innerWidth >= 700 ? 64 : 36))}px`);
  shape.style.setProperty("--fill", pick(FILLS));
  shape.style.setProperty("--spin", `${Math.round(between(-140, 140))}deg`);
  shape.style.setProperty("--drift-x", `${Math.round(between(-30, 30))}px`);
  shape.style.setProperty("--drift-y", `${Math.round(between(-46, 10))}px`);
  shape.style.animationDuration = `${between(3.2, 6).toFixed(2)}s`;
  shape.appendChild(document.createElement("i"));
  shape.addEventListener("animationend", () => shape.remove());
  layer.appendChild(shape);
}

function dotField() {
  const context = canvas.getContext("2d");
  let dots = [];
  let width = 0;
  let height = 0;
  let pointer = null;
  let frame = 0;

  // Moves each dot toward where it should be and repaints. Returns true while any dot is still moving.
  const paint = () => {
    let moving = false;
    context.clearRect(0, 0, width, height);

    for (const dot of dots) {
      let toX = 0;
      let toY = 0;
      let near = 0;
      if (pointer) {
        const dx = dot.x - pointer.x;
        const dy = dot.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        near = Math.max(0, 1 - distance / REACH);
        toX = (dx / distance) * near * PUSH;
        toY = (dy / distance) * near * PUSH;
      }
      dot.dx += (toX - dot.dx) * 0.16;
      dot.dy += (toY - dot.dy) * 0.16;
      dot.near += (near - dot.near) * 0.16;
      if (Math.abs(toX - dot.dx) + Math.abs(toY - dot.dy) + Math.abs(near - dot.near) * 10 > 0.1) moving = true;

      context.globalAlpha = 0.18 + dot.near * 0.7;
      context.fillStyle = dot.near > 0.35 ? "#b45a52" : "#000000";
      context.beginPath();
      context.arc(dot.x + dot.dx, dot.y + dot.dy, 1.3 + dot.near * 2.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    return moving;
  };

  // The loop sleeps once the dots have settled, and wakes on the next move.
  const loop = () => {
    frame = 0;
    if (paint()) frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(loop);
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    dots = [];
    for (let y = GAP / 2; y < height; y += GAP) {
      for (let x = GAP / 2; x < width; x += GAP) dots.push({ x, y, dx: 0, dy: 0, near: 0 });
    }
    paint();
  };

  new ResizeObserver(resize).observe(canvas);

  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const follow = (event) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      wake();
    };
    const release = () => {
      pointer = null;
      wake();
    };
    startScreen.addEventListener("pointermove", follow, { passive: true });
    startScreen.addEventListener("pointerdown", follow, { passive: true });
    startScreen.addEventListener("pointerleave", release);
    startScreen.addEventListener("pointercancel", release);
    startScreen.addEventListener("pointerup", (event) => {
      if (event.pointerType !== "mouse") release();
    });
  }
}

function shapes() {
  let timer = 0;

  // Waits for the opening animation to finish before anything starts popping up.
  const update = () => {
    const showing = startScreen.classList.contains("is-on") && !document.getElementById("intro") && !document.hidden;
    if (showing && !timer) {
      startScreen.classList.add("is-alive");
      spawn();
      timer = window.setInterval(spawn, SPAWN_EVERY_MS);
    } else if (!showing && timer) {
      window.clearInterval(timer);
      timer = 0;
      layer.replaceChildren();
      startScreen.classList.remove("is-alive");
    }
  };

  const watch = new MutationObserver(update);
  watch.observe(startScreen, { attributes: true, attributeFilter: ["class"] });
  watch.observe(document.body, { childList: true });
  document.addEventListener("visibilitychange", update);
  update();
}

if (startScreen && layer && canvas) {
  dotField();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) shapes();
}
