import type { BeerColors, BeerId } from "@/data/beers";
import { createRandom } from "@/lib/random";
import { BADGE, HEIGHT, WIDTH, circle, setHardShadow, type Ctx } from "./canvas";
import { drawBadgeDisc, drawIngredient, type Photos, type Placement } from "./ingredients";

type LabelArt = {
  /** Everything behind the type. Must meet itself at the seam: whole repeats around
   *  the can, or mirrored around the front. */
  pattern: (ctx: Ctx, colors: BeerColors) => void;
  badge: { fill: string; ring: string };
  ingredients: Placement[];
  /** Between the disc and the ingredients. */
  emblem?: (ctx: Ctx) => void;
  /** Second ink, under the beer's name. */
  shadow: string;
};

const TAU = Math.PI * 2;
const { x: BX, y: BY } = BADGE;

/** Rays out of the badge, mirrored around the front, so they meet at the seam. */
function rays(ctx: Ctx, color: string, count: number) {
  ctx.fillStyle = color;
  const half = TAU / count / 4;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (i / count) * TAU;
    ctx.beginPath();
    ctx.moveTo(BX, BY);
    ctx.lineTo(BX + Math.cos(angle - half) * 2400, BY + Math.sin(angle - half) * 2400);
    ctx.lineTo(BX + Math.cos(angle + half) * 2400, BY + Math.sin(angle + half) * 2400);
    ctx.fill();
  }
}

/** A row of licking flames; `count` must be a multiple of 3. */
function flames(ctx: Ctx, color: string, count: number, base: number, height: number, shift: number) {
  const width = WIDTH / count;
  ctx.fillStyle = color;
  ctx.fillRect(0, base - 2, WIDTH, HEIGHT - base + 2);
  for (let i = -2; i <= count; i++) {
    const tall = height * [1, 0.62, 0.82][(i + 3) % 3];
    const x = (i + shift) * width;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.12, base);
    ctx.bezierCurveTo(
      x - width * 0.1, base - tall * 0.45,
      x + width * 0.62, base - tall * 0.5,
      x + width * 0.42, base - tall,
    );
    ctx.bezierCurveTo(
      x + width, base - tall * 0.72,
      x + width * 1.22, base - tall * 0.35,
      x + width * 1.12, base,
    );
    ctx.fill();
  }
}

/** Dots on a staggered grid. `size` gives the radius, from 0 to 1, for a height. */
function halftone(ctx: Ctx, color: string, columns: number, size: (y: number) => number) {
  const pitch = WIDTH / columns;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let row = 0; row * pitch * 0.5 < HEIGHT; row++) {
    const y = row * pitch * 0.5;
    const radius = size(y) * pitch * 0.5;
    if (radius < 1) continue;
    // One extra column: a dot cut by one edge has its other half on the opposite one.
    for (let column = 0; column <= columns; column++) {
      const x = (column + (row % 2) / 2) * pitch;
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, TAU);
    }
  }
  ctx.fill();
}

/** Fills everything below a wave. */
function wave(ctx: Ctx, color: string, top: number, amplitude: number, periods: number, phase: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT);
  for (let x = 0; x <= WIDTH; x += 8) {
    const t = (x / WIDTH) * periods * TAU + phase;
    ctx.lineTo(x, top + Math.sin(t) * amplitude + Math.sin(t * 2) * amplitude * 0.25);
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? radius * 0.24 : radius;
    ctx.lineTo(x + Math.cos((i / 8) * TAU) * r, y + Math.sin((i / 8) * TAU) * r);
  }
  ctx.fill();
}

/** Calls `draw` at scattered points, and again across the seam for those touching it. */
function scatter(
  seed: number,
  count: number,
  top: number,
  bottom: number,
  margin: number,
  draw: (x: number, y: number, random: number) => void,
) {
  const random = createRandom(seed);
  for (let i = 0; i < count; i++) {
    // One per column, so they spread evenly.
    const x = ((i + random()) / count) * WIDTH;
    const y = top + random() * (bottom - top);
    const r = random();
    draw(x, y, r);
    if (x < margin) draw(x + WIDTH, y, r);
    if (x > WIDTH - margin) draw(x - WIDTH, y, r);
  }
}

/** A nightjar from below: long pointed wings, long fanned tail. */
function nightjar(ctx: Ctx, color: string, spots: string) {
  ctx.save();
  ctx.translate(BX + 4, BY - 48);
  ctx.rotate(0.3);
  ctx.scale(205, 205);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-0.01, -0.4);
    ctx.bezierCurveTo(0.08, -0.4, 0.11, -0.33, 0.1, -0.25);
    ctx.bezierCurveTo(0.25, -0.36, 0.5, -0.62, 1, -0.46);
    ctx.bezierCurveTo(0.82, -0.36, 0.64, -0.2, 0.5, -0.07);
    ctx.bezierCurveTo(0.36, -0.02, 0.22, 0.02, 0.13, 0.1);
    ctx.bezierCurveTo(0.12, 0.28, 0.16, 0.48, 0.24, 0.74);
    ctx.lineTo(0.12, 0.7);
    ctx.lineTo(-0.01, 0.76);
    ctx.fill();
    ctx.fillStyle = spots;
    ctx.beginPath();
    ctx.ellipse(0.72, -0.38, 0.07, 0.028, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export const labelArt: Record<BeerId, LabelArt> = {
  ember: {
    pattern(ctx, colors) {
      rays(ctx, "#ef7a1f", 32);
      flames(ctx, "#f59a23", 18, 1130, 330, 0);
      flames(ctx, "#ffc94f", 24, 1190, 230, 0.5);
      flames(ctx, colors.deep, 30, 1230, 130, 0.2);
    },
    badge: { fill: "#ffd98a", ring: "#2a0a06" },
    ingredients: [
      { name: "barley", x: BX - 150, y: BY - 20, size: 420, rotate: -32 },
      { name: "hop", x: BX + 92, y: BY - 62, size: 400, rotate: 14 },
      { name: "grapefruit", x: BX - 48, y: BY + 96, size: 350, rotate: 6 },
    ],
    shadow: "#2a0a06",
  },

  tide: {
    pattern(ctx, colors) {
      halftone(ctx, "#ffffff", 48, (y) => (y < 230 ? 0 : Math.min(0.62, (y - 230) / 1000)));
      wave(ctx, "#f4f1e6", 850, 34, 8, 0);
      wave(ctx, "#4f8df0", 905, 34, 8, 0.9);
      wave(ctx, colors.can, 960, 36, 8, 1.8);
      wave(ctx, "#f4f1e6", 1130, 26, 10, 0.4);
      wave(ctx, colors.deep, 1165, 26, 10, 1.2);
    },
    badge: { fill: "#f4f1e6", ring: "#06122f" },
    ingredients: [
      { name: "barley", x: BX + 150, y: BY - 50, size: 420, rotate: 30 },
      { name: "lime", x: BX - 45, y: BY - 30, size: 320, rotate: -10 },
      { name: "salt", x: BX + 95, y: BY + 112, size: 230, rotate: 8 },
    ],
    shadow: "#06122f",
  },

  nightjar: {
    pattern(ctx, colors) {
      ctx.fillStyle = colors.ink;
      scatter(21, 34, 220, 860, 60, (x, y, r) => star(ctx, x, y, 12 + r * r * 44));
      ctx.fillStyle = "#8f6f34";
      scatter(5, 90, 200, 900, 10, (x, y, r) => {
        circle(ctx, x, y, 1.5 + r * 3);
        ctx.fill();
      });
      // Rows of scallops, like the bird's barred feathers.
      const columns = 32;
      const width = WIDTH / columns;
      for (let row = 0; row < 6; row++) {
        for (let column = -1; column <= columns; column++) {
          circle(ctx, (column + 0.5 + (row % 2) / 2) * width, 1090 + row * 42, width * 0.56);
          ctx.fillStyle = row % 2 ? "#2b2416" : colors.can;
          ctx.fill();
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }
    },
    badge: { fill: "#e3b552", ring: "#17141a" },
    emblem(ctx) {
      ctx.fillStyle = "#d3a23c";
      for (const [x, y, radius] of [[-120, -110, 38], [130, 70, 52], [-40, 150, 30], [60, -170, 22]]) {
        circle(ctx, BX + x, BY + y, radius);
        ctx.fill();
      }
      nightjar(ctx, "#17141a", "#e3b552");
    },
    ingredients: [
      { name: "bean", x: BX - 112, y: BY + 172, size: 150, rotate: -38 },
      { name: "bean", x: BX + 4, y: BY + 196, size: 170, rotate: 24 },
      { name: "bean", x: BX + 120, y: BY + 168, size: 140, rotate: 74 },
    ],
    shadow: "#7a5a1e",
  },

  "golden-hour": {
    pattern(ctx) {
      rays(ctx, "#ffd65a", 28);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i < 5 ? "#f08a1d" : "#dd6a12";
        ctx.fillRect(0, 850 + i * 52, WIDTH, 10 + i * 5);
      }
    },
    badge: { fill: "#fff3cf", ring: "#2b1703" },
    ingredients: [
      { name: "barley", x: BX - 168, y: BY - 16, size: 520, rotate: -24 },
      { name: "barley", x: BX + 168, y: BY - 16, size: 520, rotate: 24 },
      { name: "hop", x: BX, y: BY - 66, size: 360, rotate: 4 },
      { name: "lemon", x: BX + 12, y: BY + 118, size: 270, rotate: 8 },
    ],
    shadow: "#fff3cf",
  },

  haze: {
    pattern(ctx) {
      halftone(ctx, "#ff5f8f", 40, (y) => 0.18 + 0.82 * Math.max(0, (y - 120) / HEIGHT));
    },
    badge: { fill: "#ffe9c9", ring: "#34100a" },
    ingredients: [
      { name: "hop", x: BX + 128, y: BY - 108, size: 330, rotate: 34 },
      { name: "mango", x: BX - 46, y: BY - 44, size: 400, rotate: -14 },
      { name: "mango-cut", x: BX + 70, y: BY + 112, size: 300, rotate: 10 },
    ],
    shadow: "#fff0d6",
  },

  kokum: {
    pattern(ctx) {
      // Centred on the front, so both edges cut the rings at the same heights.
      ctx.strokeStyle = "#e86aa8";
      for (let i = 0; i < 15; i++) {
        ctx.lineWidth = 30 - i * 1.4;
        circle(ctx, BX, BY, 310 + i * 66);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffe4ea";
      scatter(9, 26, 240, 1260, 40, (x, y, r) => {
        const size = 14 + r * 22;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r * 3);
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      });
    },
    badge: { fill: "#ffd3de", ring: "#250820" },
    ingredients: [
      { name: "berry", x: BX + 138, y: BY - 96, size: 290, rotate: 22 },
      { name: "kokum", x: BX - 46, y: BY - 34, size: 370, rotate: -6 },
      { name: "pink-salt", x: BX + 78, y: BY + 128, size: 270, rotate: -6 },
    ],
    shadow: "#250820",
  },
};

export function paintBadge(ctx: Ctx, art: LabelArt, photos: Photos) {
  drawBadgeDisc(ctx, BX, BY, BADGE.radius, art.badge.fill, art.badge.ring);
  art.emblem?.(ctx);
  ctx.save();
  setHardShadow(ctx, art.badge.ring, 7);
  for (const placement of art.ingredients) drawIngredient(ctx, photos, placement);
  ctx.restore();
}
