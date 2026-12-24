import { prefersReducedMotion } from "./settings";

/**
 * Particles on one full-screen canvas. The canvas and its animation loop only exist while something
 * is moving, so there is no cost at rest.
 */
type Kind = "confetti" | "star" | "drop" | "dot";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  life: number;
  age: number;
  gravity: number;
  drag: number;
  color: string;
  kind: Kind;
}

const PARTY = ["#ff6a55", "#14b8a6", "#ffc83d", "#8b5cf6", "#5eeaa0", "#ff8fc0"];

let canvas: HTMLCanvasElement | null = null;
let g: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let last = 0;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function start(): void {
  if (canvas) return;
  canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60";
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;
  document.body.appendChild(canvas);
  g = canvas.getContext("2d");
  g?.scale(scale, scale);
  last = performance.now();
  requestAnimationFrame(frame);
}

function stop(): void {
  canvas?.remove();
  canvas = null;
  g = null;
  particles = [];
}

function star(c: CanvasRenderingContext2D, r: number): void {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const d = i % 2 === 0 ? r : r * 0.35;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
}

function frame(now: number): void {
  if (!canvas || !g) return;
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  g.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter((p) => (p.age += dt) < p.life && p.y < window.innerHeight + 40);
  if (particles.length === 0) return stop();
  for (const p of particles) {
    if (p.age < 0) continue;
    const slow = Math.exp(-p.drag * dt);
    p.vx *= slow;
    p.vy = p.vy * slow + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    const left = 1 - p.age / p.life;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.angle);
    g.globalAlpha = Math.min(1, left * 3);
    g.fillStyle = p.color;
    if (p.kind === "confetti") {
      g.scale(1, Math.cos(p.age * 9 + p.spin)); // flutter
      g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
    } else if (p.kind === "star") {
      star(g, p.size * (0.4 + left * 0.6));
    } else {
      g.beginPath();
      g.arc(0, 0, p.size * (p.kind === "drop" ? 0.5 + left * 0.5 : left), 0, Math.PI * 2);
      g.fill();
      if (p.kind === "drop") {
        g.fillStyle = "rgb(255 255 255 / 0.55)";
        g.beginPath();
        g.arc(-p.size * 0.25, -p.size * 0.3, p.size * 0.22, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
  requestAnimationFrame(frame);
}

function add(count: number, make: () => Partial<Particle> & Pick<Particle, "x" | "y" | "kind" | "color">): void {
  if (typeof document === "undefined" || document.hidden || prefersReducedMotion()) return;
  for (let i = 0; i < count; i++) {
    particles.push({ vx: 0, vy: 0, size: 8, spin: rnd(-6, 6), angle: rnd(0, 6), life: 1, age: 0, gravity: 0, drag: 1, ...make() });
  }
  start();
}

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Confetti from both sides of the screen. */
export function confetti(count = 110): void {
  let i = 0;
  add(count, () => {
    const left = i++ % 2 === 0;
    return {
      kind: "confetti",
      color: pick(PARTY),
      x: left ? -10 : window.innerWidth + 10,
      y: window.innerHeight * rnd(0.35, 0.6),
      vx: (left ? 1 : -1) * rnd(120, 620),
      vy: rnd(-900, -350),
      size: rnd(7, 13),
      life: rnd(2, 3.4),
      age: -rnd(0, 0.5),
      gravity: 900,
      drag: 1.1,
    };
  });
}

/** A ring of sparkles. */
export function sparkle(x: number, y: number, color = "#ffe58a", count = 16): void {
  add(count, () => {
    const a = rnd(0, Math.PI * 2);
    const v = rnd(90, 300);
    return { kind: "star", color: Math.random() < 0.3 ? "#ffffff" : color, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(4, 10), life: rnd(0.45, 0.9), drag: 3 };
  });
}

/** A jelly splat: heavy glossy drops. */
export function splat(x: number, y: number, color = "#ff6a55", count = 26): void {
  add(count, () => {
    const a = rnd(-Math.PI, 0);
    const v = rnd(120, 520);
    return { kind: "drop", color, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(4, 12), life: rnd(0.8, 1.5), gravity: 1300, drag: 0.6 };
  });
}

/** Centre of an element, for aiming a burst at it. */
export function centreOf(el: Element | null | undefined): { x: number; y: number } {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}
