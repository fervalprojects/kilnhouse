import { useFrame } from "@react-three/fiber";
import { createBeer } from "@/lib/dive/scene";
import { useScene } from "./useScene";

/** The beer that swallows the can. */
export function Beer() {
  const [root, dive] = useScene(2, createBeer);

  useFrame(({ size, viewport }, delta) => {
    dive.current?.update(delta, size.width, size.height, viewport.dpr);
  });

  return <group ref={root} />;
}
