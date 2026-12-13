import { useFrame } from "@react-three/fiber";
import { createCold } from "@/lib/cold/scene";
import { useScene } from "./useScene";

/** Condensation and bubbles for the cold room. */
export function Cold() {
  const [root, cold] = useScene(3, createCold);

  useFrame(({ viewport, size }, delta) => {
    cold.current?.update(delta, viewport.height, size.height * viewport.dpr);
  });

  return <group ref={root} />;
}
