import { gsap } from "@/lib/gsap";

const DROPLETS = 64;
const TONES = 4;
/** The drops are laid out on a sheet this big, which covers the canvas. */
const SHEET = { width: 1000, height: 600 };
const POP_S = 0.42;
const STAGGER_S = 0.007;
const MAX_DPR = 2;

const pop = gsap.parseEase("back.out(2.2)");

/** Repeatable noise from 0 to 1: every visit gets the same drops. */
function noise(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Spatter along the swipes' diagonal, bigger near it. */
const droplets = Array.from({ length: DROPLETS }, (_, i) => {
  const along = noise(i);
  const away = (noise(i + 100) - 0.5) * 2;
  const size = 2 + noise(i + 200) ** 4 * 17 * (1.2 - Math.abs(away));
  return {
    x: 40 + along * 920,
    y: 430 - along * 270 + Math.sign(away) * (70 + Math.abs(away) * 150),
    rx: size * (1 + noise(i + 300) * 0.5),
    ry: size,
    tone: i % TONES,
  };
});

/** The spatter of one name. A canvas, because as elements they would be 64 more styles to
 *  work out in every frame of the switch. `tones` are the colours of its four swipes. */
export function createDroplets(canvas: HTMLCanvasElement, tones: () => string[]) {
  const state = { time: Infinity };
  let size = { width: 0, height: 0 };

  const draw = () => {
    const context = canvas.getContext("2d")!;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio);
    const width = Math.round(size.width * dpr);
    const height = Math.round(size.height * dpr);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    else context.clearRect(0, 0, width, height);
    const scale = Math.max(width / SHEET.width, height / SHEET.height);
    const left = (width - SHEET.width * scale) / 2;
    const top = (height - SHEET.height * scale) / 2;
    droplets.forEach(({ x, y, rx, ry, tone }, i) => {
      const p = Math.min(1, (state.time - i * STAGGER_S) / POP_S);
      if (p <= 0) return;
      const grown = pop(p) * scale;
      context.fillStyle = colours[tone];
      context.beginPath();
      context.ellipse(left + x * scale, top + y * scale, rx * grown, ry * grown, 0, 0, Math.PI * 2);
      context.fill();
    });
  };
  let colours: string[] = [];

  // Its size is only read when it changes.
  const observer = new ResizeObserver(([{ contentRect }]) => {
    size = contentRect;
    if (colours.length) draw();
  });
  observer.observe(canvas);
  canvas.width = canvas.height = 1;

  return {
    /** They pop up one after another, `delay` seconds from now. */
    paint(delay: number) {
      colours = tones();
      state.time = 0;
      draw();
      const duration = POP_S + DROPLETS * STAGGER_S;
      gsap.to(state, { time: duration, duration, delay, ease: "none", overwrite: true, onUpdate: draw });
    },
    /** All of them, at once. */
    show() {
      gsap.killTweensOf(state);
      colours = tones();
      state.time = Infinity;
      draw();
    },
    /** Gives its memory back. */
    clear() {
      if (canvas.width === 1) return;
      gsap.killTweensOf(state);
      canvas.width = canvas.height = 1;
      colours = [];
    },
    dispose() {
      gsap.killTweensOf(state);
      observer.disconnect();
    },
  };
}
export type Droplets = ReturnType<typeof createDroplets>;
