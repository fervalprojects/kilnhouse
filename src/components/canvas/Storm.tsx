import { useFrame } from "@react-three/fiber";
import { createStorm } from "@/lib/storm/scene";
import { useScene } from "./useScene";

/** The ingredients that burst out of the can. */
export function Storm() {
  const [root, storm] = useScene(4, createStorm);

  useFrame(({ viewport, size }, delta) => {
    storm.current?.update(delta, viewport.width, viewport.height, size.height);
  });

  return <group ref={root} />;
}
