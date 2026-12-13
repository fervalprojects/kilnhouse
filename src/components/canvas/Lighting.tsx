import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, type AmbientLight, type DirectionalLight } from "three";
import { beers } from "@/data/beers";
import { labelLight } from "@/lib/canMaterials";
import { dew } from "@/lib/cold/dew";
import { lightOnLabel } from "@/lib/read/progress";
import { rig } from "@/lib/rig";
import { lightStudio } from "@/lib/studio";
import { useStore } from "@/store/useStore";

const HOUSE = { ambient: 0.5, key: 1.6, fill: 0.95 };
const KEY_WARM = new Color("#fff0da");
const KEY_COLD = new Color("#dcefff");
const RIM_INTENSITY = 5;
/** What's left of the reflections once the house lights are down. */
const DARK_ENVIRONMENT = 0.2;
const DAMPING = 9;

/** The house lights go down while the back of the can is being read. Two orange ones
 *  come up behind it, and a band of light moves down its text. */
function Lights() {
  const ambient = useRef<AmbientLight>(null);
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<DirectionalLight>(null);
  const left = useRef<DirectionalLight>(null);
  const right = useRef<DirectionalLight>(null);

  useFrame(({ scene }, delta) => {
    const k = 1 - Math.exp(-DAMPING * Math.min(delta, 0.1));
    const { uSpot, uBand } = labelLight;
    uSpot.value += (rig.spot - uSpot.value) * k;
    const spot = uSpot.value;
    const house = 1 - spot;

    ambient.current!.intensity = house * HOUSE.ambient;
    key.current!.intensity = house * HOUSE.key;
    key.current!.color.lerpColors(KEY_WARM, KEY_COLD, dew.uFrost.value);
    fill.current!.intensity = house * HOUSE.fill;
    left.current!.intensity = spot * RIM_INTENSITY;
    right.current!.intensity = spot * RIM_INTENSITY;
    scene.environmentIntensity = 1 + (DARK_ENVIRONMENT - 1) * spot;

    const { centre, half } = lightOnLabel(beers[useStore.getState().active].id);
    uBand.value.x += (centre - uBand.value.x) * k;
    uBand.value.y += (half - uBand.value.y) * k;
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={HOUSE.ambient} />
      <directionalLight ref={key} position={[4, 6, 6]} intensity={HOUSE.key} color="#fff0da" />
      <directionalLight ref={fill} position={[-6, 2, 3]} intensity={HOUSE.fill} color="#cfe1ff" />
      <directionalLight ref={left} position={[-5, 1.5, -4]} color="#ff7a1f" intensity={0} />
      <directionalLight ref={right} position={[5, 1.5, -4]} color="#ff7a1f" intensity={0} />
    </>
  );
}

export function Lighting() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  // Before the effects of anything that warms up.
  useLayoutEffect(() => lightStudio(gl, scene, 512), [gl, scene]);
  return <Lights />;
}
