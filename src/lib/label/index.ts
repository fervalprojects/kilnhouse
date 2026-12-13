import * as THREE from "three";
import { beers, type Beer } from "@/data/beers";
import { isPhone } from "@/lib/device";
import { HEIGHT, WIDTH } from "./canvas";
import { loadLabelFonts } from "./fonts";
import { loadPhotos, type Photos } from "./ingredients";
import { paintLabel } from "./paint";
import { labelLines, painted } from "./painted";

const PHONE_SCALE = 0.62;
const PHOTO_TIMEOUT_MS = 2500;

export type LabelTexture = THREE.CanvasTexture<HTMLCanvasElement>;

const copies = new Set<() => void>();

/** Smaller copies of the painted labels, for the second canvas, which can't share the
 *  first one's textures. Call it once the labels are painted; if they're repainted
 *  later, so are these. */
export function copyLabels(width: number) {
  const textures = beers.map((beer) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round((width * HEIGHT) / WIDTH);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return { texture, canvas, id: beer.id };
  });
  const copy = () => {
    for (const { texture, canvas, id } of textures) {
      const source = painted.get(id);
      if (source) canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
      texture.needsUpdate = true;
    }
  };
  copy();
  copies.add(copy);
  return {
    textures: textures.map(({ texture }) => texture),
    dispose() {
      copies.delete(copy);
      textures.forEach(({ texture }) => texture.dispose());
    },
  };
}

/** A label that is only its flat colour until `paintLabels` gets to it. */
export function createLabelTexture(beer: Beer): LabelTexture {
  const scale = isPhone() ? PHONE_SCALE : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(HEIGHT * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = beer.colors.can;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) => new Promise<null>((resolve) => setTimeout(resolve, ms, null));

/** Paints every label, one per animation frame. Resolves when all have been painted
 *  once; if the photos are late that is with drawn fruit, and the labels are repainted
 *  when the photos arrive. `textures` is in the order of `beers`. */
export async function paintLabels(
  textures: LabelTexture[],
  onPainted: (texture: LabelTexture) => void,
  signal: AbortSignal,
) {
  const photosLoading = loadPhotos();
  const [fonts, punctual] = await Promise.all([
    loadLabelFonts(),
    Promise.race([photosLoading, wait(PHOTO_TIMEOUT_MS)]),
  ]);

  const paintAll = async (photos: Photos) => {
    for (const [index, beer] of beers.entries()) {
      await nextFrame();
      if (signal.aborted) return;
      labelLines[beer.id] = paintLabel(textures[index].image, beer, fonts, photos);
      painted.set(beer.id, textures[index].image);
      textures[index].needsUpdate = true;
      onPainted(textures[index]);
    }
    copies.forEach((copy) => copy());
  };

  await paintAll(punctual ?? new Map());
  if (!punctual) void photosLoading.then(paintAll);
}
