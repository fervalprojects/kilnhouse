import { Suspense, useEffect, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { resolutionRange } from "@/lib/device";
import { useStore } from "@/store/useStore";
import { AdaptiveResolution } from "./AdaptiveResolution";
import { Beer } from "./Beer";
import { Cans } from "./Cans";
import { Cold } from "./Cold";
import { Ingredients } from "./Ingredients";
import { Lighting } from "./Lighting";
import { Peekers } from "./Peekers";
import { Pour } from "./Pour";
import { Storm } from "./Storm";

export { PackView } from "@/components/pack/PackView";

/** Behind the gate the scene only ticks, slowly: enough for everything to be in its place
 *  when it opens. */
const GATE_TICK_MS = 250;

/** Draws the frames, except those that the gate would cover. */
function Draw() {
  const entered = useStore((state) => state.entered);
  const advance = useThree((state) => state.advance);

  useEffect(() => {
    if (entered) return;
    const timer = setInterval(() => advance(performance.now() / 1000), GATE_TICK_MS);
    return () => clearInterval(timer);
  }, [entered, advance]);

  // With a priority, it takes over from React Three Fiber.
  useFrame(({ gl, scene, camera }) => {
    if (useStore.getState().entered) gl.render(scene, camera);
  }, 1);
  return null;
}

/** The page's main WebGL canvas (the six-pack has its own). CanvasLayer loads it. */
export function World() {
  const [range] = useState(resolutionRange);
  const [dpr, setDpr] = useState(range.max);
  const seen = useStore((state) => state.entered && !state.covered && !state.menuOpen);

  return (
    <Canvas
      style={{ pointerEvents: "none" }}
      dpr={dpr}
      frameloop={seen ? "always" : "never"}
      camera={{ position: [0, 0.35, 10], fov: 30 }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: NeutralToneMapping,
        toneMappingExposure: 1.05,
      }}
      resize={{ scroll: false }}
      // Asking the driver whether a shader is right makes everything wait for it.
      onCreated={({ gl }) => void (gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production")}
    >
      <Draw />
      <AdaptiveResolution dpr={dpr} min={range.min} max={range.max} onChange={setDpr} />
      <Suspense fallback={null}>
        <Lighting />
        <Cans />
        <Ingredients />
        <Beer />
        <Storm />
        <Cold />
        <Pour />
        <Peekers />
      </Suspense>
    </Canvas>
  );
}
