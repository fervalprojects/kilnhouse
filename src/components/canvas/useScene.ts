import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { Camera, Group, Scene, WebGLRenderer } from "three";
import { turn } from "@/lib/warmup";

/** Builds a part of the 3D world in a group, when its turn comes. Returns the group's ref,
 *  and one to what was made, for the component to update in every frame. */
export function useScene<T extends { dispose: () => void }>(
  rank: number,
  create: (root: Group, gl: WebGLRenderer, scene: Scene, camera: Camera) => T,
) {
  const root = useRef<Group>(null);
  const made = useRef<T | null>(null);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    let stopped = false;
    const build = () => {
      if (!stopped) made.current = create(root.current!, gl, scene, camera);
    };
    turn(rank, build, true).catch(console.error);
    return () => {
      stopped = true;
      made.current?.dispose();
      made.current = null;
    };
  }, [rank, create, gl, scene, camera]);

  return [root, made] as const;
}
