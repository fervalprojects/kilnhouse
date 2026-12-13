// Turns the downloaded scans into public/models/ingredients/*.glb, light enough for nine
// of them to float around the can:
//
//   node scripts/ingredients/prepare-models.mjs <folder with the scans>
//
// Every model ends up centred on the origin and 1 unit across its longest side, as a
// single mesh with at most a colour and a normal texture.
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  flatten,
  getBounds,
  join as joinMeshes,
  meshopt,
  metalRough,
  prune,
  simplify,
  textureCompress,
  transformMesh,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const OUTPUT = "public/models/ingredients";

/** The chocolate was scanned lying on a plate. Keeps what is above the plate, in the
 *  scan's millimetres, and adds its mirror image as the underside nobody scanned. */
function takeOffPlate(document, primitive) {
  const PLATE = 1.8;
  const position = primitive.getAttribute("POSITION");
  const indices = primitive.getIndices();
  const kept = [];
  for (let i = 0; i < indices.getCount(); i += 3) {
    const triangle = [0, 1, 2].map((k) => indices.getScalar(i + k));
    const onTop = triangle.every((v) => {
      const [x, y, z] = position.getElement(v, []);
      return y > PLATE && Math.abs(x) < 33.5 && Math.abs(z - 10.6) < 38;
    });
    if (onTop) kept.push(...triangle);
  }

  const count = position.getCount();
  for (const semantic of primitive.listSemantics()) {
    const attribute = primitive.getAttribute(semantic);
    const size = attribute.getElementSize();
    const values = new Float32Array(count * 2 * size);
    for (let v = 0; v < count; v++) {
      const element = attribute.getElement(v, []);
      values.set(element, v * size);
      if (semantic === "POSITION") element[1] = 2 * PLATE - element[1];
      if (semantic === "NORMAL") element[1] *= -1;
      values.set(element, (count + v) * size);
    }
    primitive.setAttribute(semantic, document.createAccessor().setType(attribute.getType()).setArray(values));
  }
  const mirrored = [];
  for (let i = 0; i < kept.length; i += 3) {
    mirrored.push(kept[i] + count, kept[i + 2] + count, kept[i + 1] + count);
  }
  primitive.setIndices(
    document.createAccessor().setType("SCALAR").setArray(new Uint32Array([...kept, ...mirrored])),
  );
}

/** `triangles` is a target: seams and fine detail can stop the simplifier earlier. */
const models = {
  "grapefruit-slice": { file: "grapefruit.glb", triangles: 5000, texture: 768 },
  grapefruit: { file: "grapefruit-whole.glb", triangles: 4000, texture: 1024 },
  "lime-slice": { file: "lime.glb", triangles: 5000, texture: 768 },
  lime: { file: "ph-food_lime_01/food_lime_01.gltf", triangles: 4000, texture: 1024 },
  lemon: { file: "ph-lemon/lemon.gltf", triangles: 4000, texture: 1024 },
  "mango-cut": { file: "mango-cut.glb", triangles: 5000, texture: 768 },
  mango: { file: "mango.glb", triangles: 4000, texture: 1024 },
  mangosteen: { file: "kokum.glb", triangles: 6000, texture: 1024 },
  raspberry: { file: "raspberry.glb", triangles: 6000, texture: 512 },
  halite: { file: "pink-salt.glb", triangles: 5000, texture: 512 },
  barley: { file: "barley.glb", triangles: 14000, texture: 512 },
  bean: { file: "bean.glb", triangles: 5000, texture: 1024 },
  chocolate: { file: "chocolate.glb", triangles: 3000, texture: 512, edit: takeOffPlate },
  granola: { file: "granola.glb", triangles: 900, texture: 768 },
  hop: { file: "hop.glb", triangles: 6400, texture: 512 },
  leaf: { file: "leaf.glb", triangles: 1200, texture: 512 },
};

const folder = process.argv[2];
if (!folder) throw new Error("Pass the folder with the scans");

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .setLogger(new Logger(Logger.Verbosity.ERROR))
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
mkdirSync(OUTPUT, { recursive: true });

function applyTransforms(root) {
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue;
    transformMesh(node.getMesh(), node.getWorldMatrix());
    node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }
}

const countTriangles = (document) =>
  document
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .reduce((sum, p) => sum + (p.getIndices() ?? p.getAttribute("POSITION")).getCount() / 3, 0);

for (const [name, { file, triangles, texture, edit }] of Object.entries(models)) {
  const document = await io.read(join(folder, file));
  document.setLogger(new Logger(Logger.Verbosity.ERROR));
  const root = document.getRoot();
  await document.transform(metalRough());

  for (const material of root.listMaterials()) {
    // Nothing here is metal, and the scans' own roughness is mostly noise.
    material
      .setMetallicRoughnessTexture(null)
      .setOcclusionTexture(null)
      .setEmissiveTexture(null)
      .setEmissiveFactor([0, 0, 0])
      .setMetallicFactor(0)
      .setRoughnessFactor(0.6);
  }
  for (const primitive of root.listMeshes().flatMap((mesh) => mesh.listPrimitives())) {
    for (const semantic of primitive.listSemantics()) {
      if (!["POSITION", "NORMAL", "TEXCOORD_0"].includes(semantic)) {
        primitive.setAttribute(semantic, null);
      }
    }
  }

  await document.transform(prune(), dedup(), flatten(), joinMeshes({ keepNamed: false }), weld());
  applyTransforms(root);
  if (edit) {
    edit(document, root.listMeshes()[0].listPrimitives()[0]);
    await document.transform(prune(), weld());
  }
  const ratio = Math.min(1, triangles / countTriangles(document));
  if (ratio < 1) {
    await document.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }));
  }

  const [scene] = root.listScenes();
  const { min, max } = getBounds(scene);
  const size = Math.max(...max.map((value, i) => value - min[i]));
  const centre = max.map((value, i) => (value + min[i]) / 2);
  for (const mesh of root.listMeshes()) {
    const k = 1 / size;
    transformMesh(mesh, [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, ...centre.map((value) => -value * k), 1]);
  }

  await document.transform(
    prune(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [texture, texture], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  const output = join(OUTPUT, `${name}.glb`);
  await io.write(output, document);
  console.log(
    name.padEnd(17),
    `${Math.round(countTriangles(document))} triangles`,
    `${root.listMeshes().flatMap((mesh) => mesh.listPrimitives()).length} primitives`,
    `${Math.round(statSync(output).size / 1024)} KB`,
  );
}
