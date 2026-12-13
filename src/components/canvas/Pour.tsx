import { useFrame } from "@react-three/fiber";
import { createPour } from "@/lib/pour/scene";
import { useScene } from "./useScene";

/** The pint glass and the beer that falls into it. Mounted after the cans: it needs to know
 *  where the lip is in this same frame. */
export function Pour() {
  const [root, pour] = useScene(3, createPour);

  useFrame(({ viewport, size }, delta) => {
    pour.current?.update(delta, viewport.width, viewport.height, size.height, viewport.dpr);
  });

  return <group ref={root} />;
}
