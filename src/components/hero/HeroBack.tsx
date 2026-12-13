import styles from "./Hero.module.css";
import { HeroNames } from "./HeroNames";

function Wash() {
  return (
    <div data-wash className={styles.wash}>
      <div className={styles.light} />
      <div className={styles.light} />
    </div>
  );
}

/** Rough edges, then gaps between the bristles in the patches where the brush ran dry.
 *  Sizes are in pixels, so small names need a gentler one. A higher `paint` leaves fewer gaps. */
function DryBrush({ id, roughness, paint }: { id: string; roughness: number; paint: number }) {
  return (
    <filter id={id} x="-5%" y="-25%" width="110%" height="150%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="3" seed="4" result="edge" />
      <feDisplacementMap
        in="SourceGraphic"
        in2="edge"
        scale={roughness}
        xChannelSelector="R"
        yChannelSelector="G"
        result="rough"
      />
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.2" numOctaves="2" seed="11" result="bristles" />
      <feTurbulence type="fractalNoise" baseFrequency="0.005 0.012" numOctaves="2" seed="3" result="patches" />
      <feComposite in="bristles" in2="patches" operator="arithmetic" k2="0.5" k3="0.5" />
      <feColorMatrix values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  14 0 0 0 ${paint}`} result="paint" />
      <feComposite in="rough" in2="paint" operator="in" />
    </filter>
  );
}

/** Behind the can: the backdrop and the giant names. Never re-renders. */
export function HeroBack() {
  return (
    <div data-hero-back className={styles.back}>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <DryBrush id="hero-dry-brush" roughness={13} paint={-5} />
        <DryBrush id="hero-dry-brush-small" roughness={6} paint={-4.3} />
        <filter id="hero-speed-blur" x="0" y="0" width="100%" height="100%">
          <feGaussianBlur data-speed-blur stdDeviation="0 0" />
        </filter>
      </svg>

      <div data-backdrop className="absolute inset-x-0 top-0 -bottom-(--spill)">
        <Wash />
        <Wash />
        <div className={styles.glow} />
        <div className="grain absolute inset-0" />
      </div>
      <HeroNames />
      <div data-fade className={styles.fade} />
    </div>
  );
}
