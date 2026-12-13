import { SectionLink } from "@/components/nav/SectionLink";
import { beers } from "@/data/beers";
import { address, directionsUrl } from "@/data/taproom";
import { CanList } from "./CanList";
import { Credits } from "./Credits";
import styles from "./Footer.module.css";
import { Hours } from "./Hours";
import { Wordmark } from "./Wordmark";

const follow = [
  { name: "Instagram", url: "https://www.instagram.com/" },
  { name: "Untappd", url: "https://untappd.com/" },
  { name: "YouTube", url: "https://www.youtube.com/" },
];

/** Hard edges: each beer gets a sixth of the line. */
const stripe = `linear-gradient(90deg, ${beers
  .map(({ colors }, i) => `${colors.accent} ${(i / beers.length) * 100}% ${((i + 1) / beers.length) * 100}%`)
  .join(", ")})`;

function BackToTop() {
  return (
    <SectionLink to="hero" aria-label="Back to the top" className={styles.sticker}>
      {/* Two drawings: one that turns whole is painted only once. */}
      <svg viewBox="0 0 120 120" aria-hidden className={styles.turning}>
        <circle cx="60" cy="60" r="59" />
        <path id="footer-sticker" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0" fill="none" />
        <text>
          <textPath href="#footer-sticker" textLength="262">
            BACK TO THE TOP ✦
          </textPath>
        </text>
      </svg>
      <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0">
        <path d="M60 78V43M45 57l15-15 15 15" className={styles.arrow} />
      </svg>
    </SectionLink>
  );
}

export function Footer() {
  return (
    <footer data-tint="footer" className={styles.footer}>
      <div aria-hidden className={styles.stripe} style={{ background: stripe }} />
      <div aria-hidden className={styles.glow} />
      <div aria-hidden className="grain absolute inset-0" />

      <div className={styles.top}>
        <section className={styles.signup}>
          <p className={styles.kicker}>fresh drops, first</p>
          <h2 className={styles.title}>
            Get on the <span className={styles.list}>can list</span>
          </h2>
          <CanList />
        </section>

        <section className={styles.column}>
          <h3>Taproom</h3>
          <address>
            {address.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </address>
          <a href={directionsUrl} target="_blank" rel="noreferrer" className={styles.link}>
            Get directions <span aria-hidden>↗</span>
          </a>
        </section>

        <section className={styles.column}>
          <h3>Hours</h3>
          <Hours />
        </section>

        <section className={styles.column}>
          <h3>Follow</h3>
          <ul className={styles.follow}>
            {follow.map(({ name, url }) => (
              <li key={name}>
                <a href={url} target="_blank" rel="noreferrer" className={styles.link}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <BackToTop />
      <Wordmark />

      <div className={styles.legal}>
        <div className={styles.lines}>
          <p>© 2026 Kilnhouse</p>
          <p>Please drink responsibly.</p>
        </div>
        <Credits />
      </div>
    </footer>
  );
}
