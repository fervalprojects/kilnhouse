import { beers, type Beer, type BeerId } from "@/data/beers";
import { gsap } from "@/lib/gsap";
import { paintedLabel } from "@/lib/label/painted";
import { useStore } from "@/store/useStore";

const FLIGHT_S = 0.85;
/** How far the curve's control point is above the higher end, in pixels. */
const LIFT_PX = 90;
/** Height of the token when it reaches the badge, in pixels. */
const LANDED_PX = 26;
const TILT_DEG = 16;

/** The can's outline, in can heights from its top. The same can as the 3D model. */
const CAN = { radius: 0.2027, lid: 0.158, foot: 0.165, rim: 0.016, label: 0.114, labelEnd: 0.943 };
const WIDTH = 0.42;

/** Where a token takes off: its centre on the screen and its height, in pixels. */
export type Source = { x: number; y: number; height: number };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The front half of the label at the size it's needed. Shrinking it in one go, before
 *  it's cut into columns, keeps small type from breaking up. */
function frontOf(label: HTMLCanvasElement, width: number, height: number) {
  const front = document.createElement("canvas");
  front.width = width;
  front.height = height;
  const ctx = front.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(label, label.width / 4, 0, label.width / 2, label.height, 0, 0, width, height);
  return front;
}

/** Paints a can seen from the front, wearing its real label. */
function drawCan(beer: Beer, height: number) {
  const size = Math.round(height * Math.min(2, window.devicePixelRatio));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(size * WIDTH);
  canvas.height = size;
  Object.assign(canvas.style, { width: `${height * WIDTH}px`, height: `${height}px` });
  const ctx = canvas.getContext("2d")!;

  const middle = Math.round(canvas.width / 2);
  const radius = Math.round(CAN.radius * size);
  const top = Math.round(CAN.label * size);
  const bottom = Math.round(CAN.labelEnd * size);
  const { can, lid } = beer.colors;

  // Bare aluminium: the rim of the lid, and the foot.
  const metal = ctx.createLinearGradient(middle - radius, 0, middle + radius, 0);
  for (const [stop, color] of [
    [0, "#6d6a66"],
    [0.16, "#f7f5f1"],
    [0.34, lid],
    [0.62, "#8d8a85"],
    [0.82, "#fbfaf7"],
    [1, "#5f5c58"],
  ] as const) {
    metal.addColorStop(stop, color);
  }
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.roundRect(middle - CAN.lid * size, 0, CAN.lid * size * 2, CAN.rim * size * 1.6, CAN.rim * size * 0.7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(middle - radius, bottom);
  ctx.lineTo(middle + radius, bottom);
  ctx.quadraticCurveTo(middle + radius * 0.97, size * 0.975, middle + CAN.foot * size, size);
  ctx.lineTo(middle - CAN.foot * size, size);
  ctx.quadraticCurveTo(middle - radius * 0.97, size * 0.975, middle - radius, bottom);
  ctx.fill();

  // The painted shoulder.
  ctx.fillStyle = can;
  ctx.beginPath();
  ctx.moveTo(middle - radius, top + 1);
  ctx.quadraticCurveTo(middle - radius, top * 0.72, middle - CAN.lid * size, CAN.rim * size);
  ctx.lineTo(middle + CAN.lid * size, CAN.rim * size);
  ctx.quadraticCurveTo(middle + radius, top * 0.72, middle + radius, top + 1);
  ctx.fill();

  // The label goes round a cylinder: a column at x shows the paper at angle asin(x), so
  // towards the edges each column takes in more of it.
  ctx.fillRect(middle - radius, top, radius * 2, bottom - top);
  const label = paintedLabel(beer.id);
  if (label) {
    const front = frontOf(label, Math.round(Math.PI * radius), bottom - top);
    const along = (x: number) => (0.5 + Math.asin(x / radius) / Math.PI) * front.width;
    for (let x = -radius; x < radius; x++) {
      const from = along(x);
      ctx.drawImage(front, from, 0, along(x + 1) - from, front.height, middle + x, top, 1, front.height);
    }
  }

  // Shading, only where there's can: dark edges and a strip of light.
  ctx.globalCompositeOperation = "source-atop";
  const shade = ctx.createLinearGradient(middle - radius, 0, middle + radius, 0);
  for (const [stop, color] of [
    [0, "rgb(10 6 4 / 0.5)"],
    [0.13, "rgb(10 6 4 / 0.08)"],
    [0.2, "rgb(255 255 255 / 0.42)"],
    [0.29, "rgb(255 255 255 / 0.3)"],
    [0.34, "rgb(255 255 255 / 0)"],
    [0.7, "rgb(10 6 4 / 0.04)"],
    [0.9, "rgb(10 6 4 / 0.28)"],
    [0.96, "rgb(255 255 255 / 0.18)"],
    [1, "rgb(10 6 4 / 0.5)"],
  ] as const) {
    shade.addColorStop(stop, color);
  }
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Adds a can to the cart once a picture of it has flown there. The positions are read
 *  when it takes off and not before, in case the page has scrolled since. */
export function flyToCart(id: BeerId, source: () => Source, options: { quiet?: boolean; onLand?: () => void } = {}) {
  const land = () => {
    useStore.getState().addToCart(id, { quiet: options.quiet });
    options.onLand?.();
  };
  const badge = document.querySelector("[data-cart-badge]");
  if (reducedMotion() || !badge) return land();

  const { height } = source();
  const token = drawCan(beers.find((beer) => beer.id === id)!, height);
  token.setAttribute("aria-hidden", "true");
  // Over the nav, which is at z-50.
  Object.assign(token.style, {
    position: "fixed",
    top: "0",
    left: "0",
    zIndex: "60",
    pointerEvents: "none",
    willChange: "transform",
    visibility: "hidden",
  });
  document.body.append(token);

  const from = { x: 0, y: 0 };
  const to = { x: 0, y: 0 };
  const flight = { t: 0 };
  const draw = () => {
    const { t } = flight;
    // Quadratic Bézier.
    const a = (1 - t) ** 2;
    const b = 2 * t * (1 - t);
    const c = t ** 2;
    const x = a * from.x + (b * (from.x + to.x)) / 2 + c * to.x;
    const y = a * from.y + b * (Math.min(from.y, to.y) - LIFT_PX) + c * to.y;
    const scale = 1 + (LANDED_PX / height - 1) * t;
    const tilt = Math.sign(to.x - from.x) * TILT_DEG * t;
    token.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${tilt.toFixed(1)}deg) scale(${scale.toFixed(4)})`;
  };
  gsap.to(flight, {
    t: 1,
    duration: FLIGHT_S,
    ease: "power2.in",
    onStart: () => {
      const { x, y } = source();
      const { left, top, width, height: tall } = badge.getBoundingClientRect();
      Object.assign(from, { x, y });
      Object.assign(to, { x: left + width / 2, y: top + tall / 2 });
      token.style.visibility = "";
    },
    onUpdate: draw,
    onComplete: () => {
      token.remove();
      land();
    },
  });
}
