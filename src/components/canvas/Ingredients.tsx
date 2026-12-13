import { useFrame } from "@react-three/fiber";
import { createIngredients } from "@/lib/ingredients/scene";
import { useScene } from "./useScene";

/** The pieces floating around the hero can. */
export function Ingredients() {
  const [root, ingredients] = useScene(1, createIngredients);

  useFrame(({ viewport, size }, delta) => {
    ingredients.current?.update(delta, {
      width: viewport.width,
      height: viewport.height,
      canvasHeight: size.height,
    });
  });

  return <group ref={root} />;
}
