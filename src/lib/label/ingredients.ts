import { circle, type Ctx } from "./canvas";
import { NAMES, photoUrl, type IngredientName } from "./photos";

export type { IngredientName };
export type Photos = Map<IngredientName, HTMLImageElement>;

/** Photos that fail to load are left out, and stay drawn as vectors. */
export async function loadPhotos(): Promise<Photos> {
  const photos: Photos = new Map();
  await Promise.allSettled(
    NAMES.map(async (name) => {
      const image = new Image();
      image.src = photoUrl(name);
      await image.decode();
      photos.set(name, image);
    }),
  );
  return photos;
}

export type Placement = {
  name: IngredientName;
  x: number;
  y: number;
  /** Longest side. */
  size: number;
  /** Degrees. */
  rotate?: number;
};

export function drawIngredient(ctx: Ctx, photos: Photos, placement: Placement) {
  const { name, x, y, size, rotate = 0 } = placement;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotate * Math.PI) / 180);
  const photo = photos.get(name);
  if (photo) {
    const scale = size / Math.max(photo.naturalWidth, photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    ctx.drawImage(photo, -width / 2, -height / 2, width, height);
  } else {
    ctx.scale(size / 2, size / 2);
    drawVector(ctx, name);
  }
  ctx.restore();
}

function ellipse(ctx: Ctx, color: string, x: number, y: number, rx: number, ry: number, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx: Ctx, color: string, points: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function citrusSlice(ctx: Ctx, rind: string, pith: string, flesh: string) {
  ellipse(ctx, rind, 0, 0, 1, 1);
  ellipse(ctx, pith, 0, 0, 0.9, 0.9);
  ctx.fillStyle = flesh;
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle + 0.35) * 0.1, Math.sin(angle + 0.35) * 0.1);
    ctx.arc(0, 0, 0.8, angle + 0.05, angle + 0.65);
    ctx.closePath();
    ctx.fill();
  }
}

function crystal(ctx: Ctx, light: string, mid: string, dark: string) {
  polygon(ctx, light, [[-0.8, -0.3], [0, -0.75], [0.8, -0.3], [0, 0.1]]);
  polygon(ctx, mid, [[-0.8, -0.3], [0, 0.1], [0, 0.9], [-0.8, 0.45]]);
  polygon(ctx, dark, [[0.8, -0.3], [0, 0.1], [0, 0.9], [0.8, 0.45]]);
}

/** Stand-ins while the photos load, drawn in a box from -1 to 1. */
function drawVector(ctx: Ctx, name: IngredientName) {
  switch (name) {
    case "hop":
      ctx.fillStyle = "#5f7d2a";
      ctx.fillRect(-0.04, -1, 0.08, 0.4);
      for (let row = 0; row < 5; row++) {
        const y = 0.65 - row * 0.3;
        const half = [0.2, 0.42, 0.5, 0.46, 0.3][row];
        for (const side of [-1, 0, 1]) {
          ellipse(ctx, side ? "#8fb548" : "#a9cc5c", side * half * 0.6, y, half * 0.5, 0.3);
        }
      }
      break;
    case "grapefruit":
      ctx.beginPath();
      ctx.rect(-1, -0.15, 2, 1.2);
      ctx.clip();
      ctx.translate(0, -0.15);
      citrusSlice(ctx, "#ee8a3c", "#ffe3cf", "#ee5a48");
      break;
    case "lime":
      citrusSlice(ctx, "#5d8f23", "#e9f2c4", "#a9cf4b");
      break;
    case "lemon":
      ellipse(ctx, "#f5cb1f", 0, 0, 0.82, 0.6, -0.4);
      ellipse(ctx, "#f5cb1f", 0.78, -0.33, 0.2, 0.14, -0.4);
      ellipse(ctx, "#ffe672", -0.15, -0.2, 0.4, 0.18, -0.4);
      break;
    case "barley":
      ctx.strokeStyle = "#d8b465";
      ctx.lineWidth = 0.03;
      for (let row = 0; row < 7; row++) {
        const y = 0.6 - row * 0.2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 0.1, y);
          ctx.lineTo(side * 0.36, y - 0.6);
          ctx.stroke();
          ellipse(ctx, "#c9994a", side * 0.12, y, 0.09, 0.18, side * 0.4);
        }
      }
      break;
    case "salt":
      crystal(ctx, "#ffffff", "#dfe7ec", "#bccad3");
      break;
    case "pink-salt":
      crystal(ctx, "#ffdcdc", "#f3b0ae", "#dc8a8f");
      break;
    case "bean":
      ellipse(ctx, "#4a2a1a", 0, 0, 0.62, 0.95);
      ctx.strokeStyle = "#c48a50";
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      ctx.moveTo(0.04, -0.85);
      ctx.bezierCurveTo(-0.2, -0.3, 0.22, 0.3, -0.02, 0.85);
      ctx.stroke();
      break;
    case "mango":
      ellipse(ctx, "#f0862f", 0, 0, 0.95, 0.7, 0.2);
      ellipse(ctx, "#d63f36", -0.25, -0.12, 0.6, 0.48, 0.2);
      break;
    case "mango-cut":
      ellipse(ctx, "#8f9a2c", 0, 0.04, 0.97, 0.72);
      ellipse(ctx, "#ffb03a", 0, -0.03, 0.92, 0.64);
      ellipse(ctx, "#f59324", 0, -0.02, 0.5, 0.32);
      break;
    case "kokum":
      ellipse(ctx, "#8f1d33", 0, 0.15, 0.8, 0.78);
      ellipse(ctx, "#b5324a", -0.25, 0, 0.3, 0.24, -0.5);
      for (const angle of [-0.9, -0.3, 0.3, 0.9]) {
        ellipse(ctx, "#d9796f", Math.sin(angle) * 0.4, -0.5, 0.26, 0.16, angle);
      }
      break;
    case "berry":
      for (let i = 0; i < 19; i++) {
        const radius = 0.15 * Math.sqrt(i);
        const x = Math.cos(i * 2.4) * radius;
        const y = Math.sin(i * 2.4) * radius * 1.2;
        ellipse(ctx, "#2c1638", x, y, 0.2, 0.2);
        ellipse(ctx, "#6b4a80", x - 0.05, y - 0.06, 0.05, 0.05);
      }
      break;
  }
}

/** Solid disc with a ring, the base of every badge. */
export function drawBadgeDisc(ctx: Ctx, x: number, y: number, radius: number, fill: string, ring: string) {
  circle(ctx, x, y, radius);
  ctx.fillStyle = ring;
  ctx.fill();
  circle(ctx, x, y, radius - 14);
  ctx.fillStyle = fill;
  ctx.fill();
  circle(ctx, x, y, radius - 28);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 4;
  ctx.stroke();
}
