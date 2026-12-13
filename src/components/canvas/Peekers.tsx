import { useFrame } from "@react-three/fiber";
import { createPeekers } from "@/lib/range/scene";
import { useScene } from "./useScene";

/** The characters behind the cans of the range. Mounted after the cans, which say where
 *  they are in this same frame. */
export function Peekers() {
  const [root, range] = useScene(5, createPeekers);

  useFrame(({ viewport }, delta) => range.current?.update(delta, viewport.width, viewport.height));

  return <group ref={root} />;
}
