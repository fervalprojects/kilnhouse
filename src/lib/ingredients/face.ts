import * as THREE from "three";
import { arch, disc, grin, layers } from "./shapes";

const INK = "#1d0f0a";
const MOUTH = "#5a1420";
const TONGUE = "#ff7d93";
const BLUSH = "#ff5f7a";

const BLINK_S = 0.16;
const GASP_S = 0.75;
/** How far a pupil travels from the middle of its eye. */
const PUPIL_REACH = 0.085;

const { clamp, damp, lerp, randFloat } = THREE.MathUtils;

/** 0 to 1 and back over `duration`, staying up in the middle. */
const pulse = (time: number, duration: number) =>
  clamp(Math.min(time, duration - time) / (duration * 0.25), 0, 1);

export type Face = ReturnType<typeof createFace>;

/** A cartoon face about 1.6 units wide, made of flat shapes. The caller places it in front
 *  of the fruit and keeps it turned to the camera. */
export function createFace(brows = INK) {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  let order = 2; // after the fruit, in the order they're added

  const createPaint = () =>
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  const paint = createPaint();
  const blusher = createPaint();

  /** One mesh for each part that moves by itself. Its layers go from back to front. */
  const add = (parent: THREE.Object3D, material: THREE.Material, ...shapes: Parameters<typeof layers>) => {
    const geometry = layers(...shapes);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order++;
    parent.add(mesh);
    geometries.push(geometry);
  };
  const child = (x: number, y: number) => {
    const part = new THREE.Group();
    part.position.set(x, y, 0);
    group.add(part);
    return part;
  };

  const cheeks = [-1, 1].map((side) => {
    const cheek = child(side * 0.62, -0.14);
    add(cheek, blusher, { shape: disc(0.17, 0.13), color: BLUSH });
    return cheek;
  });

  const smile = child(0, -0.2);
  add(
    smile,
    paint,
    { shape: grin(0.98, 0.52), color: INK },
    { shape: grin(0.86, 0.41, -0.035), color: MOUTH },
    { shape: grin(0.46, 0.2, -0.21), color: TONGUE },
  );

  const round = child(0, -0.34);
  add(
    round,
    paint,
    { shape: disc(0.2, 0.23), color: INK },
    { shape: disc(0.15, 0.18), color: MOUTH },
    { shape: disc(0.1, 0.07, 0, -0.085), color: TONGUE },
  );

  const eyes = [-1, 1].map((side) => {
    // Googly: one is slightly bigger.
    const eye = child(side * 0.3, 0.2);
    const size = side < 0 ? 0.27 : 0.25;
    add(eye, paint, { shape: disc(size + 0.035), color: INK }, { shape: disc(size), color: "#ffffff" });
    const pupil = new THREE.Group();
    eye.add(pupil);
    add(
      pupil,
      paint,
      { shape: disc(0.135), color: INK },
      { shape: disc(0.045, 0.045, -0.045, 0.05), color: "#ffffff" },
    );
    return { eye, pupil };
  });

  const eyebrows = [-1, 1].map((side) => {
    const brow = child(side * 0.31, 0.6);
    brow.rotation.z = -side * 0.14;
    add(brow, paint, { shape: arch(0.24, 0.85, 0.075), color: brows });
    return brow;
  });

  let time = 0;
  let nextBlink = randFloat(1, 3);
  let nextGasp = randFloat(5, 9);
  let gaspStart = -Infinity;
  let blinkStart = -Infinity;
  let lookX = 0;
  let lookY = 0;

  /** `lookAt` points from the face to what it watches, about -1 to 1. `blow` goes from 0
   *  to 1 while it breathes out, `puff` while it fills its cheeks. */
  const update = (dt: number, lookAt: { x: number; y: number }, blow: number, puff: number) => {
    time += dt;
    if (time > nextBlink) {
      blinkStart = time;
      nextBlink = time + randFloat(2.2, 4.8);
    }
    if (time > nextGasp) {
      if (!blow && !puff) gaspStart = time;
      nextGasp = time + randFloat(6, 12);
    }
    const blink = pulse(time - blinkStart, BLINK_S);
    const gasp = pulse(time - gaspStart, GASP_S);

    const distance = Math.max(1, Math.hypot(lookAt.x, lookAt.y));
    lookX = damp(lookX, (lookAt.x / distance) * PUPIL_REACH, 12, dt);
    lookY = damp(lookY, (lookAt.y / distance) * PUPIL_REACH, 12, dt);
    const squint = blow * 0.3;
    for (const { eye, pupil } of eyes) {
      const wide = 1 + gasp * 0.16;
      eye.scale.set(wide, Math.max(0.06, (wide - squint) * (1 - blink)), 1);
      pupil.position.set(lookX, lookY, 0);
    }

    eyebrows.forEach((brow) => {
      brow.position.y = 0.6 + gasp * 0.13 + puff * 0.07 - blow * 0.06;
    });

    const open = Math.max(gasp, blow, puff * 0.6);
    smile.visible = open < 0.35;
    smile.scale.set(1 - open * 0.8, 1 - open * 0.4, 1);
    round.visible = !smile.visible;
    const flutter = blow * Math.sin(time * 38) * 0.07;
    round.scale.setScalar(lerp(0.45, 1, open) * (1 - puff * 0.35) + flutter);

    cheeks.forEach((cheek, i) => {
      cheek.scale.setScalar(1 + puff * 0.75 + blow * 0.4);
      cheek.position.x = (i ? 1 : -1) * (0.62 + puff * 0.06);
    });
    blush = 0.6 + Math.max(puff, blow) * 0.35;
  };
  let blush = 0.6;

  return {
    group,
    update,
    /** Where the breath comes from. */
    mouth: round,
    setOpacity: (opacity: number) => {
      paint.opacity = opacity;
      blusher.opacity = opacity * blush;
    },
    dispose: () => [...geometries, paint, blusher].forEach((item) => item.dispose()),
  };
}
