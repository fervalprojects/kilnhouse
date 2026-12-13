// Turns the downloaded can into public/models/can.glb:  node scripts/prepare-can.mjs
//
// - 1 unit tall, centred on the origin, upright, mouth of the lid towards +Z
// - three meshes: "label" (the straight wall), "shoulder", "metal" (lid, tab, rim, base)
// - label and shoulder get new UVs: u wraps 0-1 left to right with u = 0.5 at +Z,
//   v runs 0-1 from bottom to top
import { Document, NodeIO } from "@gltf-transform/core";
import { joinPrimitives, prune, simplifyPrimitive, weld, weldPrimitive } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";

const SOURCE = "assets/aluminium_can_500ml.glb";
const OUTPUT = "public/models/can.glb";

// Measured on the source, in millimetres. Its axis is z and the lid sits at z = 0.
const BOTTOM = -157.37;
const TOP = 4.9;
const HEIGHT = TOP - BOTTOM;
const WALL = { bottom: -148.15, top: -13.55, minRadius: 32.8 };
const SHOULDER = { top: 2.55, minRadius: 26.05 };
const EPSILON = 0.1;

await MeshoptSimplifier.ready;
const io = new NodeIO();
const source = await io.read(SOURCE);
const credit = source.getRoot().getAsset().extras;

const parts = {
  label: { positions: [], normals: [], uvs: [] },
  shoulder: { positions: [], normals: [], uvs: [] },
  lid: { positions: [], normals: [], uvs: null },
  base: { positions: [], normals: [], uvs: null },
};

function classify(corners) {
  const inside = (bottom, top, minRadius) =>
    corners.every(
      ([x, y, z]) =>
        z > bottom - EPSILON && z < top + EPSILON && Math.hypot(x, y) > minRadius - EPSILON,
    );
  if (inside(WALL.bottom, WALL.top, WALL.minRadius)) return "label";
  if (inside(WALL.top, SHOULDER.top, SHOULDER.minRadius)) return "shoulder";
  return corners[0][2] < WALL.bottom + 1 ? "base" : "lid";
}

// z-up to y-up, then half a turn so the mouth faces +Z.
const upright = ([x, y, z]) => [-x, z, y];

for (const mesh of source.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const position = primitive.getAttribute("POSITION");
    const normal = primitive.getAttribute("NORMAL");
    const indices = primitive.getIndices();
    for (let i = 0; i < indices.getCount(); i += 3) {
      const triangle = [0, 1, 2].map((k) => indices.getScalar(i + k));
      const corners = triangle.map((v) => position.getElement(v, []).map((c) => c * 1000));
      const name = classify(corners);
      const part = parts[name];

      const points = corners.map(upright);
      const centre = Math.atan2(
        points.reduce((sum, p) => sum + p[0], 0),
        points.reduce((sum, p) => sum + p[2], 0),
      );
      const [low, high] =
        name === "label" ? [WALL.bottom, WALL.top] : [WALL.top, SHOULDER.top];

      points.forEach(([x, y, z], k) => {
        part.positions.push(x / HEIGHT, (y - BOTTOM) / HEIGHT - 0.5, z / HEIGHT);
        part.normals.push(...upright(normal.getElement(triangle[k], [])));
        if (part.uvs) {
          // Unwrapped next to the triangle's centre, so the one at the seam doesn't
          // run backwards across the whole label.
          let angle = Math.atan2(x, z);
          if (angle - centre > Math.PI) angle -= 2 * Math.PI;
          if (angle - centre < -Math.PI) angle += 2 * Math.PI;
          part.uvs.push(0.5 + angle / (2 * Math.PI), (y - low) / (high - low));
        }
      });
    }
  }
}

const output = new Document();
output.getRoot().getAsset().extras = credit;
const buffer = output.createBuffer();
const scene = output.createScene("can");
const attribute = (type, values) =>
  output.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);

const primitives = {};
for (const [name, { positions, normals, uvs }] of Object.entries(parts)) {
  const primitive = output
    .createPrimitive()
    .setAttribute("POSITION", attribute("VEC3", positions))
    .setAttribute("NORMAL", attribute("VEC3", normals));
  if (uvs) primitive.setAttribute("TEXCOORD_0", attribute("VEC2", uvs));
  weldPrimitive(primitive);
  primitives[name] = primitive;
}

// Only the base, a third of the triangles and rarely seen. Simplifying the lid breaks
// its normals, which shows at once on polished metal.
simplifyPrimitive(primitives.base, { simplifier: MeshoptSimplifier, ratio: 0.2, error: 0.0005 });

const meshes = {
  label: primitives.label,
  shoulder: primitives.shoulder,
  metal: joinPrimitives([primitives.lid, primitives.base]),
};
for (const [name, primitive] of Object.entries(meshes)) {
  scene.addChild(
    output.createNode(name).setMesh(output.createMesh(name).addPrimitive(primitive)),
  );
}

await output.transform(weld(), prune({ keepAttributes: true }));
await io.write(OUTPUT, output);

for (const mesh of output.getRoot().listMeshes()) {
  const [primitive] = mesh.listPrimitives();
  const position = primitive.getAttribute("POSITION");
  console.log(
    mesh.getName(),
    `${primitive.getIndices().getCount() / 3} triangles`,
    position.getMin([]).map((v) => v.toFixed(3)),
    position.getMax([]).map((v) => v.toFixed(3)),
    primitive.getAttribute("TEXCOORD_0")?.getMin([]),
    primitive.getAttribute("TEXCOORD_0")?.getMax([]),
  );
}
