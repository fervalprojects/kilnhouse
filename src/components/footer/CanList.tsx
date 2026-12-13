"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/store/useStore";
import styles from "./Footer.module.css";

/** The sign-up. There's no backend: the address goes nowhere. */
export function CanList() {
  const [joined, setJoined] = useState(false);
  const thanks = useRef<HTMLParagraphElement>(null);

  // The form, which had the focus, is gone.
  useEffect(() => {
    if (joined) thanks.current!.focus({ preventScroll: true });
  }, [joined]);

  if (joined) {
    return (
      <p ref={thanks} tabIndex={-1} className={styles.thanks}>
        <span aria-hidden>✓</span> You’re on the list. See you at the next drop.
      </p>
    );
  }
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        setJoined(true);
        useStore.getState().showToast("You’re on the can list");
      }}
    >
      <input
        type="email"
        name="email"
        required
        autoComplete="email"
        aria-label="Email address"
        placeholder="you@example.com"
        className={styles.email}
      />
      <button type="submit" className={styles.join}>
        JOIN <span aria-hidden>→</span>
      </button>
    </form>
  );
}
