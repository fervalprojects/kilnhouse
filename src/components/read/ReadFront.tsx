"use client";

import { useEffect, useRef } from "react";
import { type Beer } from "@/data/beers";
import { findPhrases, startReader } from "@/lib/read/reader";
import { useLaterBeer } from "@/store/useLaterBeer";
import styles from "./Read.module.css";

/** In front of the can: its description, read word by word in step with the light on
 *  the label. Everything that moves is written by lib/read/reader.ts. */
export function ReadFront() {
  const beer = useLaterBeer();
  // A new beer is new text, so start from scratch.
  return <Reader key={beer.id} beer={beer} />;
}

function Reader({ beer }: { beer: Beer }) {
  const root = useRef<HTMLDivElement>(null);
  const words = beer.description.split(" ");
  const phrases = findPhrases(beer);

  useEffect(() => startReader(root.current!, beer), [beer]);

  const word = (index: number) => (
    <span key={index} data-word={words[index]} className={styles.word}>
      {words[index]}
    </span>
  );
  const spaced = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, i) => [word(from + i), " "]);

  return (
    <div ref={root} className={styles.front}>
      <h2 className={styles.header}>
        <span className="font-note italic">(02)</span> Turn it around
        <svg data-turn aria-hidden viewBox="0 0 24 24" className={styles.turn}>
          <path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7" />
          <path d="M17.6 2.4v4.4h-4.4" />
        </svg>
      </h2>

      <p className="sr-only">{beer.description}</p>
      <div data-text aria-hidden className={styles.text}>
        <svg data-under className={styles.marks} />
        {phrases.map(({ from, to }, mark) => (
          <span key={from}>
            {spaced(phrases[mark - 1]?.to ?? 0, from)}
            <span data-phrase={mark} className={styles.phrase}>
              {spaced(from, to - 1)}
              {/* The number never wraps away from the last word. */}
              <span className="whitespace-nowrap">
                {word(to - 1)}
                <sup data-number className={styles.number}>
                  {mark + 1}
                </sup>
              </span>
            </span>{" "}
          </span>
        ))}
        {spaced(phrases[phrases.length - 1].to, words.length)}
        <svg data-over className={styles.marks} />
        <span data-scan className={styles.scan} />
        <span data-comet className={styles.comet} />
      </div>

      <div aria-hidden className={styles.meter}>
        <div className={styles.fuse}>
          <span data-burnt className={styles.burnt} />
          <span data-rope className={styles.rope} />
          <span data-spark className={styles.spark} />
        </div>
        <p className={styles.count}>
          <span className={styles.odometer}>
            <span data-tens className={styles.digits}>
              {Array.from({ length: Math.floor(words.length / 10) + 1 }, (_, i) => (
                <span key={i}>{i}</span>
              ))}
            </span>
            <span data-ones className={styles.digits}>
              {words.concat("").map((_, i) => (
                <span key={i}>{i % 10}</span>
              ))}
            </span>
          </span>
          / {words.length} words read
        </p>
      </div>

      <div className={styles.notes}>
        <p className={styles.notesTitle}>Brewer&rsquo;s note</p>
        <div className="grid">
          <p data-note className={styles.note}>
            Three phrases on this can come with a note.
          </p>
          {beer.marks.map(({ note }, i) => (
            <p key={note} data-note className={styles.note}>
              <span className={styles.noteNumber}>{i + 1}</span> {note}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
