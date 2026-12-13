/** A hop cone: pointed bracts overlapping like roof tiles up an egg-shaped core.
 *  Modelled here because no freely licensed scan of one exists. */
export function createHop(THREE) {
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const ACROSS = 10;
  const ALONG = 16;
  function createBract(colour) {
    const positions = [];
    const colours = [];
    const indices = [];
    const tip = colour.clone().offsetHSL(-0.02, 0.05, 0.07);
    const root = colour.clone().offsetHSL(0.03, 0.05, -0.17);
    for (let j = 0; j <= ALONG; j++) {
      const v = j / ALONG;
      const width = 0.46 * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.2 + v * 0.8)), 0.75);
      for (let i = 0; i <= ACROSS; i++) {
        const u = (i / ACROSS) * 2 - 1;
        const vein = Math.cos(u * 16) * 0.008 * Math.sin(Math.PI * v);
        // Cupped across, bulging in the middle, with the tip flicking outwards.
        const z = -0.2 * u * u * width + 0.2 * Math.sin(Math.PI * v * 0.8) + 0.3 * Math.pow(v, 4) + vein;
        positions.push(u * width, -v * 1.05, z);
        const shade = root.clone().lerp(tip, v).multiplyScalar(1 - 0.12 * (Math.cos(u * 16) < -0.4 ? 1 : 0));
        colours.push(shade.r, shade.g, shade.b);
        if (i < ACROSS && j < ALONG) {
          const a = j * (ACROSS + 1) + i;
          indices.push(a, a + ACROSS + 1, a + 1, a + 1, a + ACROSS + 1, a + ACROSS + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const hop = new THREE.Group();
  const COUNT = 46;
  for (let i = 0; i < COUNT; i++) {
    const t = i / (COUNT - 1); // 0 at the bottom tip, 1 at the stem
    const angle = i * 2.39996;
    const radius = 0.62 * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 0.7) * (0.75 + 0.3 * t);
    const colour = new THREE.Color().setHSL(0.215 + random() * 0.03, 0.52 + random() * 0.14, 0.27 + random() * 0.08);
    const bract = new THREE.Mesh(createBract(colour), material);
    bract.scale.setScalar(0.62 + 0.4 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.75)));
    bract.rotation.x = -0.22 - 0.45 * Math.max(0, t - 0.75);
    const arm = new THREE.Group();
    arm.position.set(Math.sin(angle) * radius, -1.0 + 2.5 * t, Math.cos(angle) * radius);
    arm.rotation.y = angle + (random() - 0.5) * 0.15;
    arm.add(bract);
    hop.add(arm);
  }
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.2, 0),
        new THREE.Vector3(0.02, 1.75, 0),
        new THREE.Vector3(0.16, 2.2, 0.03),
      ]),
      16, 0.055, 10,
    ),
    new THREE.MeshStandardMaterial({ color: "#6f8a35", roughness: 0.7 }),
  );
  hop.add(stem);
  return hop;
}
