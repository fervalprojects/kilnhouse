/** Label coordinates: the texture wraps the can once, with the front at its centre
 *  and the seam at x = 0 = WIDTH. Painters always use these units; phones get the
 *  same drawing through a smaller canvas and a scaled context. */
export const WIDTH = 2048;
export const HEIGHT = 1316;
export const FRONT = WIDTH / 2;
export const BADGE = { x: FRONT, y: 500, radius: 260 };

export type Ctx = CanvasRenderingContext2D;

/** Solid offset shadow, like a misregistered second ink. Canvas shadows ignore the
 *  context's transform, so the offset is scaled by hand. */
export function setHardShadow(ctx: Ctx, color: string, offset: number) {
  const scale = ctx.canvas.width / WIDTH;
  ctx.shadowColor = color;
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = offset * scale;
  ctx.shadowOffsetY = offset * scale;
}

export function circle(ctx: Ctx, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}
