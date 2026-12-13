"use client";

import { useEffect, useState, type ComponentProps, type ComponentType, type RefObject } from "react";
import { world } from "@/components/world";
import { idle } from "@/lib/idle";
import { BLEED_PX } from "@/lib/pack/bleed";
import { useStore } from "@/store/useStore";
import type { PackView } from "./PackView";
import styles from "./Pack.module.css";

/** After the gate opens, so it doesn't compete with the rest of the page getting ready. */
const MOUNT_DELAY_MS = 7000;

type Props = { section: RefObject<HTMLElement | null> };

/** A second canvas, only for this section. It's mounted while the browser is idle, or as
 *  soon as the section is near, and only draws while the section is on the screen. */
export function PackCanvas({ section }: Props) {
  const ready = useStore((state) => state.ready && state.entered);
  const [View, setView] = useState<ComponentType<ComponentProps<typeof PackView>> | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let cancel = () => {};
    const mount = () => void world?.then((loaded) => setView(() => loaded.PackView));
    const timer = window.setTimeout(() => (cancel = idle(mount)), MOUNT_DELAY_MS);
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && mount(), {
      rootMargin: "100% 0px",
    });
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "2% 0px" });
    near.observe(section.current!);
    seen.observe(section.current!);
    return () => {
      window.clearTimeout(timer);
      cancel();
      near.disconnect();
      seen.disconnect();
    };
  }, [ready, section]);

  if (!View) return null;
  return (
    <div aria-hidden className={styles.canvas} style={{ top: -BLEED_PX }}>
      <View section={section} visible={visible} />
    </div>
  );
}
