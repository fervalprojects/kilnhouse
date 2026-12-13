"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { contents, pouring } from "@/lib/pour/glass";
import { pourProgress } from "@/lib/pour/progress";
import { useLaterBeer } from "@/store/useLaterBeer";
import styles from "./Pour.module.css";

const STEPS = ["Tilt the glass to 45°", "Pour hard down the side", "Straighten up for the head"];
/** Parts of the pour at which the second and third begin. */
const STARTS = [0.01, 0.7];

/** In front: how to pour, and how it's going. */
export function PourFront() {
  const steps = useRef<HTMLOListElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const fillText = useRef<HTMLSpanElement>(null);
  const headText = useRef<HTMLSpanElement>(null);
  const beer = useLaterBeer();

  useEffect(() => {
    let drawnStep = NaN;
    let drawnAmount = NaN;
    const tick = () => {
      const { pinned } = pourProgress();
      const { amount } = pouring;
      const step = pinned < 0.03 ? -1 : STARTS.filter((start) => amount >= start).length;
      if (step !== drawnStep) {
        drawnStep = step;
        [...steps.current!.children].forEach((item, i) => {
          (item as HTMLElement).dataset.state = i === step ? "now" : i < step ? "done" : "next";
        });
      }
      if (amount === drawnAmount) return;
      drawnAmount = amount;
      const { fill, headCm, top, level } = contents(amount);
      meter.current!.style.setProperty("--fill", fill.toFixed(4));
      meter.current!.style.setProperty("--head", (fill > 0 ? (top - level) / 0.915 : 0).toFixed(4));
      fillText.current!.textContent = `${Math.round(fill * 100)}%`;
      headText.current!.textContent = `${headCm.toFixed(1)} cm`;
      meter.current!.dataset.full = String(amount > 0.9);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div className={styles.front}>
      <div className={styles.copy}>
        <p className={styles.tag}>
          <span className="font-note text-base italic">(05)</span> The pour
        </p>
        <h2 className={styles.title}>
          Pour it like <br />
          you mean it
        </h2>
        <ol ref={steps} className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step} data-state="next">
              <span className={styles.number}>{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <div
        ref={meter}
        aria-hidden
        className={styles.meter}
        style={{ "--beer": beer.colors.liquid, "--foam": beer.colors.foam } as React.CSSProperties}
      >
        <div className={styles.readings}>
          <p>
            Fill <span ref={fillText}>0%</span>
          </p>
          <p>
            Head <span ref={headText}>0.0 cm</span>
          </p>
        </div>
        <div className={styles.tube}>
          <div className={styles.level} />
          <div className={styles.head} />
        </div>
        <p className={styles.note}>
          {beer.name.toLowerCase()} pours {beer.pours}
        </p>
      </div>
    </div>
  );
}
