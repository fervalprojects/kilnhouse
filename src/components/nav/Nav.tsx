import { LogoSvg } from "@/components/logo/LogoSvg";
import { CartPill } from "./CartPill";
import styles from "./Nav.module.css";
import { NavLinks } from "./NavLinks";
import { PhoneMenu } from "./PhoneMenu";
import { SectionLink } from "./SectionLink";
import { Toast } from "./Toast";

/** Floating glass pill. The glass is a layer beside the content, not its parent, so the
 *  logo can show over the preloader without it. Must not re-render: lib/logo/intro.ts
 *  animates the logo and the wordmark, and lets go of `inert` when the gate opens. */
export function Nav() {
  return (
    <header data-nav inert className={`${styles.header} pointer-events-none fixed top-2.5 right-(--safe-right) left-(--safe-left) z-50`}>
      <div className="pointer-events-auto relative mx-auto grid h-15 w-[calc(100%-1.25rem)] max-w-[980px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-full pr-2 pl-5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div aria-hidden className={`${styles.ui} absolute inset-0 rounded-full`}>
          <div className={styles.glass} />
          <svg className={styles.hairline}>
            <linearGradient id="nav-hairline">
              <stop className={styles.hairlineStart} />
              <stop offset="1" className={styles.hairlineEnd} />
            </linearGradient>
            <rect fill="none" stroke="url(#nav-hairline)" />
          </svg>
        </div>

        <SectionLink
          to="hero"
          aria-label="Kilnhouse, back to the top"
          className="relative flex max-w-full min-w-0 items-center gap-2.5 justify-self-start"
        >
          <span data-logo-slot className="block aspect-[120/172] h-11 shrink-0">
            <span data-logo className="block h-full" style={{ visibility: "hidden" }}>
              <LogoSvg />
            </span>
          </span>
          <span className="min-w-0 overflow-clip">
            <span
              data-nav-word
              className="block font-logo text-xl font-semibold"
              style={{ visibility: "hidden" }}
            >
              KILNHOUSE
            </span>
          </span>
        </SectionLink>

        <NavLinks />

        <div className={`${styles.ui} relative flex items-center gap-2 justify-self-end`}>
          <CartPill />
          <PhoneMenu />
        </div>
      </div>
      <Toast />
    </header>
  );
}
