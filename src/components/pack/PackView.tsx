import { Suspense, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { NeutralToneMapping, PCFShadowMap, type Group, type Mesh, type PerspectiveCamera } from "three";
import { AdaptiveResolution } from "@/components/canvas/AdaptiveResolution";
import { asset } from "@/lib/asset";
import { resolutionRange } from "@/lib/device";
import { createPackScene } from "@/lib/pack/scene";
import { lightStudio } from "@/lib/studio";

type Props = { section: RefObject<HTMLElement | null> };

function PackScene({ section }: Props) {
  const { nodes } = useGLTF(asset("/models/can.glb"), false) as unknown as { nodes: Record<string, Mesh> };
  const root = useRef<Group>(null);
  const pack = useRef<ReturnType<typeof createPackScene> | null>(null);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  // Before the scene, which warms up.
  useLayoutEffect(() => lightStudio(gl, scene, 256), [gl, scene]);

  useEffect(() => {
    const created = createPackScene(root.current!, gl, scene, camera as PerspectiveCamera, nodes, section.current!);
    pack.current = created;
    return () => {
      pack.current = null;
      created.dispose();
    };
  }, [gl, scene, camera, nodes, section]);

  useFrame((_, delta) => pack.current?.update(delta));

  return <group ref={root} />;
}

/** The six-pack's own canvas. `visible` is whether any of it is on the screen. */
export function PackView({ section, visible }: Props & { visible: boolean }) {
  const [range] = useState(resolutionRange);
  const [dpr, setDpr] = useState(range.max);
  return (
    <Canvas
      style={{ pointerEvents: "none" }}
      dpr={dpr}
      frameloop={visible ? "always" : "never"}
      shadows={{ type: PCFShadowMap }}
      gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1.05 }}
      resize={{ scroll: false }}
      onCreated={({ gl }) => void (gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production")}
    >
      <AdaptiveResolution dpr={dpr} min={range.min} max={range.max} onChange={setDpr} />
      <Suspense fallback={null}>
        <PackScene section={section} />
      </Suspense>
    </Canvas>
  );
}
