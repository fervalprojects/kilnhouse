import { beers, type BeerId } from "@/data/beers";
import { boxIn } from "@/lib/boxIn";
import { flyToCart } from "@/lib/cart/token";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import { viewport } from "@/lib/scroll";
import { useStore } from "@/store/useStore";
import { canOnScreen, cards, LIFT, panelTop, type Card } from "./cards";

const DAMPING = 9;
/** Width of an open card, in pixels, if there's room. */
const OPEN_WIDTH = { wide: 285, phone: 300 };
const MARGIN = 10;
/** At the left, for the character beside a wide open card. */
const PEEK_MARGIN = 46;
const NAV_PX = 76;
/** A can is this wide for its height. */
const CAN_ASPECT = 0.42;
/** Closes once the page has moved by this part of the screen. */
const SCROLL_AWAY = 0.2;
const DIMMED = 0.45;
const PEEK_DELAY_S = 0.3;

const { clamp } = gsap.utils;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const indexOf = (id: BeerId | null) => beers.findIndex((beer) => beer.id === id);

/** Part of rig.range in which each can lands: the active one first, then its neighbours. */
function landing(index: number, active: number) {
  if (index === active) return { from: 0, to: 0.45 };
  const nearest = beers
    .map((_, i) => i)
    .filter((i) => i !== active)
    .sort((a, b) => Math.abs(a - active) - Math.abs(b - active));
  const from = 0.3 + nearest.indexOf(index) * 0.1;
  return { from, to: from + 0.3 };
}

/** The open card will be under this one's can, which the canvas draws over every card. */
function covers(open: Card, card: Card) {
  const { x, y, height } = card.front;
  const right = (open.width * open.openScale) / 2 + height * CAN_ASPECT * 0.5;
  const down = (open.height * open.openScale) / 2 + height * 0.5;
  return (
    Math.abs(open.centre.x + open.openShift.x - x) < right &&
    Math.abs(open.centre.y + open.openShift.y - y) < down
  );
}

/** Sends the card's can to the cart, and puts a new one in its place. */
export function sendToCart(id: BeerId) {
  const card = cards[indexOf(id)];
  flyToCart(id, () => canOnScreen(card, { x: 0, y: 0, height: 1 }));
  if (reducedMotion()) return;
  gsap.fromTo(card.pop, { value: 0 }, { value: 1, duration: 0.7, delay: 0.2, ease: "back.out(1.8)", overwrite: true });
}

/** Runs the cards. `panel` is the section's back panel. */
export function startRange(panel: HTMLElement) {
  const elements = [...panel.querySelectorAll<HTMLElement>("[data-card]")].map((element) => ({
    body: element.querySelector<HTMLElement>("[data-body]")!,
    flipper: element.querySelector<HTMLElement>("[data-flipper]")!,
    boxes: [...element.querySelectorAll<HTMLElement>("[data-can-box]")],
    element,
  }));

  // ---- Layout. Only when something changes size.
  const measure = () => {
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const portrait = width < 768 || width < height;
    elements.forEach(({ element, boxes }, i) => {
      const card = cards[i];
      const whole = boxIn(panel, element);
      const [front, back] = boxes.map((box) => {
        const { x, y, ...size } = boxIn(panel, box);
        const tall = Math.min(size.height, size.width / CAN_ASPECT);
        // It stands on the floor of its box.
        return { x, y: y + (size.height - tall) / 2, height: tall };
      });
      const wanted = (portrait ? OPEN_WIDTH.phone : OPEN_WIDTH.wide) / whole.width;
      const top = Math.min(NAV_PX, height * 0.2);
      const room = height - top - MARGIN * 2;
      const openScale = clamp(1.05, portrait ? 1.6 : 1.7, Math.min(wanted, room / whole.height));
      const inside = (centre: number, size: number, end: number, start: number) => {
        const half = (size * openScale) / 2 + MARGIN;
        return clamp(start + half, Math.max(start + half, end - half), centre) - centre;
      };
      Object.assign(card, {
        centre: { x: whole.x, y: whole.y },
        width: whole.width,
        height: whole.height,
        front,
        back,
        openScale,
        openShift: {
          x: inside(whole.x, whole.width, width, portrait ? 0 : PEEK_MARGIN),
          y: inside(whole.y, whole.height, height, top),
        },
      });
    });
  };
  const observer = new ResizeObserver(measure);
  observer.observe(panel.closest("[data-panel]")!);
  elements.forEach(({ element }) => observer.observe(element));
  measure();

  // ---- Opening and closing. Both start from wherever the card is.
  let openedAt = 0;
  const open = (card: Card) => {
    const still = reducedMotion();
    openedAt = viewport.scrollY;
    card.openFor = 0;
    gsap.killTweensOf(card, "flip,scale,spin");
    if (still) return void Object.assign(card, { flip: 1, scale: card.openScale });
    gsap.to(card, { flip: 1, duration: 0.85, delay: 0.08, ease: "back.out(1.25)" });
    gsap
      .timeline()
      .to(card, { scale: 0.92, duration: 0.1, ease: "power2.out" })
      .to(card, { scale: card.openScale, duration: 0.9, ease: "elastic.out(1, 0.62)" });
    gsap.fromTo(card, { spin: 0 }, { spin: Math.PI * 2, duration: 1.3, ease: "power3.out" });
  };
  const close = (card: Card) => {
    card.openFor = Infinity;
    gsap.killTweensOf(card, "flip,scale,spin");
    if (reducedMotion()) return void Object.assign(card, { flip: 0, scale: 1, spin: 0 });
    gsap.to(card, { flip: 0, scale: 1, duration: 0.55, ease: "power3.out" });
    gsap.to(card, { spin: Math.round(card.spin / (Math.PI * 2)) * Math.PI * 2, duration: 0.55, ease: "power3.out" });
  };
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.openCard === previous.openCard) return;
    if (previous.openCard) close(cards[indexOf(previous.openCard)]);
    if (state.openCard) open(cards[indexOf(state.openCard)]);
  });
  const stop = new AbortController();
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && useStore.getState().openCard) useStore.getState().closeCard();
    },
    { signal: stop.signal },
  );

  // ---- Every frame.
  const landedFor = cards.map(() => 0);
  const drawn = cards.map(() => "");
  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs / 1000, 0.1);
    const { active, openCard, hoveredCard, closeCard } = useStore.getState();
    if (openCard && Math.abs(viewport.scrollY - openedAt) > viewport.stageHeight * SCROLL_AWAY) closeCard();
    const near = panelTop() < viewport.stageHeight * 1.1;

    const k = 1 - Math.exp(-DAMPING * dt);
    const opened = openCard ? cards[indexOf(openCard)] : null;
    cards.forEach((card, i) => {
      const { id } = beers[i];
      const { from, to } = landing(i, active);
      const target = clamp(0, 1, (rig.range - from) / (to - from));
      card.land += (target - card.land) * k;
      if (Math.abs(target - card.land) < 0.0005) card.land = target;

      // A beat after the can.
      landedFor[i] = card.land > 0.94 ? landedFor[i] + dt : 0;
      const other = opened !== null && opened !== card;
      const out = landedFor[i] > PEEK_DELAY_S && !other ? 1 : 0;
      const tucked = other && covers(opened, card) ? 1 : 0;
      card.tuck += (tucked - card.tuck) * (1 - Math.exp(-16 * dt));
      if (Math.abs(tucked - card.tuck) < 0.001) card.tuck = tucked;
      card.peek += (out - card.peek) * (1 - Math.exp(-(out ? 6 : 14) * dt));

      const hovered = hoveredCard === id && !openCard && near ? 1 : 0;
      card.hover += (hovered - card.hover) * k;
      if (Math.abs(hovered - card.hover) < 0.001) card.hover = hovered;
      card.dim.value += ((other ? DIMMED : 1) - card.dim.value) * k;
      if (card.openFor !== Infinity) card.openFor += dt;

      if (!near) return;
      const { hover, flip, scale, openShift } = card;
      const state = `${hover.toFixed(3)} ${flip.toFixed(4)} ${scale.toFixed(4)}`;
      if (state === drawn[i]) return; // at rest, nothing is written
      drawn[i] = state;
      const { body, flipper, element } = elements[i];
      const x = openShift.x * flip;
      const y = openShift.y * flip - hover * LIFT;
      body.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(4)})`;
      flipper.style.transform = `rotateY(${(flip * 180).toFixed(2)}deg)`;
      flipper.toggleAttribute("data-turned", flip > 0.5);
      element.style.zIndex = flip > 0.01 ? "2" : "";
    });
  };
  gsap.ticker.add(tick);

  return () => {
    stop.abort();
    unsubscribe();
    observer.disconnect();
    gsap.ticker.remove(tick);
    gsap.killTweensOf(cards);
  };
}
