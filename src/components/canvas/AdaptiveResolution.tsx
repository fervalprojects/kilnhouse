import { useRef, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { useStore } from "@/store/useStore";

const STEP = 0.25;
const MAX_FLIP_FLOPS = 3;

type Props = { dpr: number; min: number; max: number; onChange: (dpr: number) => void };

/** Trades sharpness for frame rate in quarter steps. Starts after the preloader, whose
 *  loading work would look like a slow device.
 *
 *  Doesn't use the monitor's own `flipflops`: that counts every reading, so a fast
 *  machine would give up after seconds at full quality. This counts real reversals. */
export function AdaptiveResolution({ dpr, min, max, onChange }: Props) {
  const entered = useStore((state) => state.entered);
  const [settled, setSettled] = useState(false);
  const lastStep = useRef(0);
  const flipFlops = useRef(0);

  if (!entered || settled) return null;

  const move = (step: number) => {
    const next = Math.min(max, Math.max(min, dpr + step));
    if (next === dpr) return;
    if (lastStep.current * step < 0) flipFlops.current += 1;
    lastStep.current = step;
    if (flipFlops.current >= MAX_FLIP_FLOPS) {
      // Undecided between two values: keep the cheaper one.
      setSettled(true);
      onChange(Math.min(dpr, next));
    } else {
      onChange(next);
    }
  };

  return <PerformanceMonitor onIncline={() => move(STEP)} onDecline={() => move(-STEP)} />;
}
