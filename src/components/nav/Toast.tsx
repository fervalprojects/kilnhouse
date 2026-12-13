"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/store/useStore";
import styles from "./Nav.module.css";

const VISIBLE_MS = 2200;

export function Toast() {
  const toast = useStore((state) => state.toast);
  // Kept after the toast is cleared, so the words don't vanish before the pill does.
  const [last, setLast] = useState(toast);
  if (toast && toast !== last) setLast(toast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => useStore.getState().clearToast(), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div role="status" className="pointer-events-none absolute inset-x-2.5 top-20 flex justify-center">
      <p
        data-open={toast !== null}
        className={`${styles.toast} flex items-center gap-2.5 rounded-full border border-paper/15 bg-ink py-2.5 pr-5 pl-4 text-sm font-medium text-paper`}
      >
        <span className="size-2.5 shrink-0 rounded-full bg-accent" />
        {last?.message}
      </p>
    </div>
  );
}
