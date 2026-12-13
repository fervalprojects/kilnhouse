import { Texture, type Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { asset } from "@/lib/asset";
import { isPhone } from "@/lib/device";
import type { ModelName } from "./kits";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = new Map<ModelName, Promise<Mesh>>();

/** Widest texture on a phone, where no ingredient is drawn larger than this. */
const PHONE_TEXTURE = 512;

/** Before they get to the GPU: a texture of half the width takes a quarter of the memory. */
async function shrinkTextures(mesh: Mesh) {
  const textures = new Set(Object.values(mesh.material).filter((value) => value instanceof Texture));
  await Promise.all(
    [...textures].map(async (texture: Texture<ImageBitmap | HTMLImageElement>) => {
      const { image } = texture;
      const scale = PHONE_TEXTURE / Math.max(image.width, image.height);
      if (scale >= 1) return;
      texture.image = await createImageBitmap(image, {
        resizeWidth: Math.round(image.width * scale),
        resizeHeight: Math.round(image.height * scale),
        resizeQuality: "high",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
      texture.needsUpdate = true;
      if ("close" in image) image.close();
    }),
  );
}

/** Each model is loaded once and shared by the hero and the storm, so nobody disposes it.
 *  Decoding leaves a scale and an offset in its matrixWorld. */
export function loadModel(name: ModelName) {
  let model = models.get(name);
  if (!model) {
    model = loader.loadAsync(asset(`/models/ingredients/${name}.glb`)).then(async ({ scene }) => {
      let mesh: Mesh | undefined;
      scene.updateMatrixWorld(true);
      scene.traverse((object) => {
        if (!mesh && (object as Mesh).isMesh) mesh = object as Mesh;
      });
      if (!mesh) throw new Error(`No mesh in ${name}.glb`);
      // At full size if this browser can't.
      if (isPhone()) await shrinkTextures(mesh).catch(() => {});
      return mesh;
    });
    models.set(name, model);
  }
  return model;
}
