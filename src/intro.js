// "Boarding to anywhere": the plane wanders (indecision), drops a pin for each vibe, makes up its mind
// and lands where the logo is. Then the cover tears open onto the start screen.
// Plays once per visit, skips on any tap or key, and never runs with reduced motion (see index.html).

const FLIGHT_MS = 1700;
const LAND_MS = 380;
const TEAR_MS = 620;
const SEEN_KEY = "spontrip-intro-seen";

// Where along the flight each vibe pin pops up.
const PINS = [
  { at: 0.2, icon: "restaurant" },
  { at: 0.4, icon: "favorite" },
  { at: 0.62, icon: "landscape" },
  { at: 0.8, icon: "music_note" },
];

const intro = document.getElementById("intro");
const startScreen = document.getElementById("screen-start");
const logo = document.getElementById("start-logo");

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function element(className, icon) {
  const el = document.createElement("div");
  el.className = className;
  if (icon) el.innerHTML = `<span class="material-symbols-outlined">${icon}</span>`;
  return el;
}

// A wandering route from off-screen, with one loop, that ends on the logo.
function route(width, height, target) {
  const x = (n) => Math.round(width * n);
  const y = (n) => Math.round(height * n);
  // A phone is too narrow for the loop, so the plane weaves up the whole screen instead.
  if (height > width) {
    return [
      `M ${-60} ${y(0.9)}`,
      `C ${x(0.4)} ${y(0.93)} ${x(0.86)} ${y(0.86)} ${x(0.8)} ${y(0.68)}`,
      `C ${x(0.74)} ${y(0.52)} ${x(0.22)} ${y(0.66)} ${x(0.18)} ${y(0.48)}`,
      `C ${x(0.12)} ${y(0.28)} ${x(0.14)} ${y(0.13)} ${x(0.48)} ${y(0.13)}`,
      `C ${x(0.9)} ${y(0.13)} ${x(0.96)} ${y(0.36)} ${target.x} ${target.y}`,
    ].join(" ");
  }
  return [
    `M ${-60} ${y(0.84)}`,
    `C ${x(0.18)} ${y(0.8)} ${x(0.08)} ${y(0.2)} ${x(0.34)} ${y(0.2)}`,
    `C ${x(0.56)} ${y(0.2)} ${x(0.44)} ${y(0.52)} ${x(0.3)} ${y(0.4)}`,
    `C ${x(0.18)} ${y(0.28)} ${x(0.52)} ${y(0.04)} ${x(0.74)} ${y(0.16)}`,
    `C ${x(0.96)} ${y(0.28)} ${x(0.86)} ${y(0.58)} ${target.x} ${target.y}`,
  ].join(" ");
}

async function play() {
  let done = false;
  let frame = 0;

  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    intro.remove();
    window.removeEventListener("keydown", finish);
  };
  intro.addEventListener("pointerdown", finish);
  window.addEventListener("keydown", finish);

  // Icon names would show as words until the icon font arrives.
  await Promise.race([document.fonts.ready, wait(900)]);
  if (done) return;

  const box = logo.getBoundingClientRect();
  const target = { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
  const width = window.innerWidth;
  const height = window.innerHeight;

  // The trail is dotted, and revealed by a mask that grows behind the plane.
  const d = route(width, height, target);
  const sky = intro.querySelector("svg");
  sky.setAttribute("viewBox", `0 0 ${width} ${height}`);
  sky.innerHTML = `
    <mask id="trail-mask" maskUnits="userSpaceOnUse" x="-100" y="0" width="${width + 200}" height="${height}">
      <path d="${d}" fill="none" stroke="#fff" stroke-width="14" />
    </mask>
    <path class="intro-trail" d="${d}" mask="url(#trail-mask)" />`;
  const reveal = sky.querySelector("mask path");
  const length = reveal.getTotalLength();
  reveal.style.strokeDasharray = String(length);
  reveal.style.strokeDashoffset = String(length);

  const pins = PINS.map(({ at, icon }, index) => {
    const point = reveal.getPointAtLength(length * at);
    const pin = element(`intro-pin ${index % 2 ? "intro-pin-warm" : ""}`, icon);
    pin.style.left = `${point.x}px`;
    pin.style.top = `${point.y}px`;
    intro.appendChild(pin);
    return { at, pin };
  });

  const plane = element("intro-plane", "flight");
  intro.appendChild(plane);

  await new Promise((resolve) => {
    const started = performance.now();
    const step = (now) => {
      if (done) return;
      const progress = easeInOut(Math.min(1, (now - started) / FLIGHT_MS));
      const here = reveal.getPointAtLength(length * progress);
      const ahead = reveal.getPointAtLength(Math.min(length, length * progress + 4));
      const behind = reveal.getPointAtLength(Math.max(0, length * progress - 4));
      // The icon points up, so a quarter turn lines its nose up with the route.
      const heading = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI + 90;
      plane.style.transform = `translate(${here.x}px, ${here.y}px) translate(-50%, -50%) rotate(${heading}deg)`;
      reveal.style.strokeDashoffset = String(length * (1 - progress));
      for (const { at, pin } of pins) if (progress >= at) pin.classList.add("is-down");
      if (progress < 1) frame = requestAnimationFrame(step);
      else resolve();
    };
    frame = requestAnimationFrame(step);
  });
  if (done) return;

  // Touchdown: the plane becomes the logo.
  const landed = element("intro-logo", "flight_takeoff");
  // Measured again now: late-loading fonts and styles can move the real logo a few pixels during the flight.
  const now = logo.getBoundingClientRect();
  landed.style.left = `${now.left + now.width / 2}px`;
  landed.style.top = `${now.top + now.height / 2}px`;
  landed.style.width = `${logo.offsetWidth}px`;
  landed.style.height = `${logo.offsetHeight}px`;
  plane.remove();
  intro.appendChild(landed);
  await wait(LAND_MS);
  if (done) return;

  startScreen.classList.add("intro-arrive");
  intro.classList.add("is-tearing");
  await wait(TEAR_MS);
  finish();
}

if (intro && !document.documentElement.classList.contains("no-intro")) {
  // A returning user who is part-way through the steps goes straight back to them.
  if (!logo || !startScreen.classList.contains("is-on")) {
    intro.remove();
  } else {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Private windows may refuse storage; the intro just plays again next time.
    }
    play().catch(() => intro.remove());
  }
} else {
  intro?.remove();
}
