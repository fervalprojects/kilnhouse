"use client";

import { credits, licenseUrl } from "@/data/credits";
import { scrollToEnd } from "@/lib/scroll";
import styles from "./Footer.module.css";

/** Closed until asked for. It opens past the bottom of the screen, so the page follows. */
export function Credits() {
  return (
    <details className={styles.credits} onToggle={(event) => event.currentTarget.open && scrollToEnd()}>
      <summary>Credits</summary>
      <p>3D models, adapted for this site: simplified, recoloured, rescaled or rendered onto the labels.</p>
      <ul>
        {credits.map((credit) => (
          <li key={credit.url}>
            <a href={credit.url} target="_blank" rel="noreferrer">
              {credit.model}
            </a>{" "}
            by{" "}
            {credit.authorUrl ? (
              <a href={credit.authorUrl} target="_blank" rel="noreferrer">
                {credit.author}
              </a>
            ) : (
              credit.author
            )}
            ,{" "}
            <a href={licenseUrl(credit)} target="_blank" rel="noreferrer license">
              {credit.license}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
