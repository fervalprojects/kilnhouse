import * as THREE from "three";

/** A soft round blot, to lay under things. */
export function createShadowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(22, 18, 14, 1)");
  gradient.addColorStop(0.4, "rgba(22, 18, 14, 0.45)");
  gradient.addColorStop(1, "rgba(22, 18, 14, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
