"use client";

import { useSyncExternalStore } from "react";
import { doorSign, timetable } from "@/data/taproom";
import styles from "./Footer.module.css";

const CHECK_MS = 5000;

const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, CHECK_MS);
  return () => window.clearInterval(timer);
};
const minuteNow = () => Math.floor(Date.now() / 60_000);

/** Opening hours, with whether it's open right now in Bengaluru. */
export function Hours() {
  // The page is built long before it's read, so the HTML doesn't say.
  const minute = useSyncExternalStore(subscribe, minuteNow, () => null);
  const sign = minute === null ? null : doorSign(minute);

  return (
    <>
      <p data-open={sign?.open} className={styles.sign}>
        {sign?.text ?? "Bengaluru time"}
      </p>
      <dl className={styles.hours}>
        {timetable.map(({ label, days, hours }) => (
          <div key={label} data-today={sign !== null && days.includes(sign.day)}>
            <dt>{label}</dt>
            <dd>{hours}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
