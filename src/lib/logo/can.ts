/** One cartoon can of the logo: a plain state that timelines animate, the beer inside it,
 *  and a render that writes both to the SVG. */

const FOOT = { x: 60, y: 163 };
const EMPTY_LEVEL = 172;
const FULL_LEVEL = 92;

/** Spring that brings the beer's surface back to level. */
const STIFFNESS = 90;
const DAMPING = 4.2;
const MAX_SLOPE = 0.75;

export function createCanState() {
  return {
    /** Offset of the foot, in drawing units. */
    x: 0,
    y: 0,
    /** Degrees, clockwise. */
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    /** 0 to 1: how much of each piece is there. */
    outline: 1,
    band: 1,
    lid: 1,
    tab: 1,
    color: 1,
    level: 1,
    slot: 1,
    /** Tint of the other can's colour. */
    blend: 0,
    /** 0 to 1 sweeps a highlight across. */
    shine: 0,
    /** Degrees the tab is lifted by. */
    tabAngle: 0,
  };
}

export type CanState = ReturnType<typeof createCanState>;

export type LogoCan = {
  state: CanState;
  /** Knocks the beer sideways. */
  kick: (force: number) => void;
  /** `scrollSpeed` in viewport heights per second; `extraTilt` is rotation from outside the SVG. */
  step: (dt: number, time: number, scrollSpeed: number, extraTilt: number) => void;
  render: () => void;
};

const round = (value: number) => Math.round(value * 100) / 100;

/** A filled shape whose top (or bottom, for the pour) edge is `edge(x)`. */
function fillFrom(edge: (x: number) => number, far: number) {
  let d = `M0 ${far}`;
  for (let x = 0; x <= 120; x += 5) d += `L${x} ${round(edge(x))}`;
  return `${d}L120 ${far}Z`;
}

/** `mirror` is -1 for the can drawn facing the other way. */
export function createLogoCan(root: SVGElement, mirror: 1 | -1): LogoCan {
  const part = (name: string) => root.querySelector<SVGElement>(`[data-part="${name}"]`)!;
  const parts = {
    inside: part("inside"),
    outline: part("outline"),
    band: part("band"),
    lid: part("lid"),
    tab: part("tab"),
    slot: part("slot"),
    color: part("color"),
    back: part("liquid-back"),
    front: part("liquid-front"),
    blend: part("blend"),
    shine: part("shine"),
  };
  const bubbles = Array.from(part("bubbles").children, (element, i) => ({
    element,
    x: Number(element.getAttribute("cx")),
    offset: (i * 0.37) % 1,
    speed: 0.16 + (i % 4) * 0.05,
  }));

  const state = createCanState();
  // The surface: its slope in the can's own frame, and how choppy it is.
  let slope = 0;
  let slopeSpeed = 0;
  let chop = 0;
  let clock = 0;

  const popped = (amount: number, x: number, y: number, angle = 0) =>
    `translate(${x} ${y}) rotate(${round(angle)}) scale(${round(Math.max(0, amount))}) translate(${-x} ${-y})`;

  return {
    state,

    kick(force) {
      slopeSpeed += force;
      chop = Math.min(7, chop + Math.abs(force) * 0.7);
    },

    step(dt, time, scrollSpeed, extraTilt) {
      clock = time;
      // Beer stays level while the can turns, so in the can's frame it turns back.
      const tilt = ((state.rotation + extraTilt) * mirror * Math.PI) / 180;
      const level = -Math.tan(Math.max(-0.64, Math.min(0.64, tilt)));
      const push = Math.max(-1, Math.min(1, scrollSpeed * 0.3));
      const target = level + push * 0.32 * Math.sin(time * 9);
      // Small fixed steps: one long frame must not blow the spring up.
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        slopeSpeed += (STIFFNESS * (target - slope) - DAMPING * slopeSpeed) * h;
        slope += slopeSpeed * h;
      }
      slope = Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, slope));
      const wanted = 1.5 + Math.abs(push) * 3.5 + Math.min(3, Math.abs(slopeSpeed) * 0.6);
      chop += (wanted - chop) * (1 - Math.exp(-3 * dt));
    },

    render() {
      const s = state;
      root.setAttribute(
        "transform",
        `translate(${round(FOOT.x + s.x)} ${round(FOOT.y + s.y)}) rotate(${round(s.rotation)}) ` +
          `scale(${round(s.scaleX * mirror)} ${round(s.scaleY)}) translate(${-FOOT.x} ${-FOOT.y})`,
      );
      root.setAttribute("opacity", String(round(s.opacity)));

      parts.outline.setAttribute("stroke-dasharray", s.outline < 1 ? `${round(s.outline)} 2` : "none");
      parts.outline.setAttribute("opacity", s.outline > 0.005 ? "1" : "0");
      parts.band.setAttribute("transform", popped(s.band, 60, 150));
      parts.lid.setAttribute("transform", popped(s.lid, 60, 24));
      parts.tab.setAttribute("transform", popped(s.tab, 52, 13, s.tabAngle));
      parts.slot.setAttribute("transform", popped(s.slot, 52, 19));
      parts.inside.setAttribute("opacity", s.outline >= 1 || s.color > 0 ? "1" : "0");
      parts.blend.setAttribute("opacity", String(round(s.blend)));
      parts.shine.setAttribute("transform", `translate(${round(s.shine * 190)} 0)`);

      const pour = 18 + s.color * 170;
      parts.color.setAttribute(
        "d",
        s.color >= 1
          ? "M0 0H120V172H0Z"
          : fillFrom((x) => pour + Math.sin(x * 0.13 + clock * 7) * 7 * (1 - s.color * 0.5), 0),
      );

      const level = EMPTY_LEVEL + (FULL_LEVEL - EMPTY_LEVEL) * s.level;
      const surface = (x: number) =>
        level + slope * (x - 60) + Math.sin(x * 0.085 + clock * 2.6) * chop;
      parts.front.setAttribute("d", fillFrom((x) => surface(x) + 5, 180));
      parts.back.setAttribute(
        "d",
        fillFrom((x) => level + slope * 0.8 * (x - 60) + Math.sin(x * 0.1 - clock * 2.1 + 2) * chop * 1.2, 180),
      );
      for (const { element, x, offset, speed } of bubbles) {
        const rise = (clock * speed + offset) % 1;
        const top = surface(x) + 9;
        const y = 162 - (162 - top) * rise;
        element.setAttribute("cy", String(round(y)));
        element.setAttribute("cx", String(round(x + Math.sin(clock * 3 + offset * 9) * 1.5)));
        // Fade in at the bottom and burst at the surface.
        const visible = s.level > 0.1 ? Math.min(1, rise * 6, (1 - rise) * 8) : 0;
        element.setAttribute("opacity", String(round(visible * 0.9)));
      }
    },
  };
}
