import type { Beer } from "@/data/beers";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import { wordsRead } from "./progress";

const clamp01 = gsap.utils.clamp(0, 1);
const bare = (word: string) => word.replace(/[.,]$/, "");

/** The marked phrases as ranges of words, `to` not included. Words are the description
 *  split at spaces, as on the label. */
export function findPhrases({ description, marks }: Beer) {
  const words = description.split(" ").map(bare);
  return marks.map(({ phrase }) => {
    const parts = phrase.split(" ");
    const from = words.findIndex((_, i) => parts.every((part, j) => words[i + j] === part));
    return { from, to: from + parts.length };
  });
}

type Box = { left: number; right: number; top: number; bottom: number };
/** A stretch of a phrase on one line, with the strokes that mark it. */
type Fragment = { box: Box; strokes: { path: SVGPathElement; late: number }[]; drawn: number };

const SVG = "http://www.w3.org/2000/svg";

/** Pen and marker strokes for a box of text, as path data. Each is a little off, always
 *  in the same way. `em` is the font size. */
const draw = [
  // Highlighter: one fat stroke.
  ({ left, right, top, bottom }: Box, em: number) => {
    const y = (top + bottom) / 2;
    const bend = em * 0.06;
    return [
      `M${left - em * 0.1} ${y + bend} Q${(left + right) / 2} ${y - bend} ${right + em * 0.1} ${y}`,
    ];
  },
  // Double underline.
  ({ left, right, bottom }: Box, em: number) =>
    [0, 1].map((n) => {
      const y = bottom - em * (0.02 - n * 0.13);
      const inset = n * em * 0.2;
      return `M${left + inset} ${y + em * 0.03} C${left + (right - left) * 0.3} ${y - em * 0.06} ${left + (right - left) * 0.7} ${y + em * 0.07} ${right - inset * 0.4} ${y - em * 0.03}`;
    }),
  // Ring: a lap and a bit, not quite closing on itself.
  ({ left, right, top, bottom }: Box, em: number) => {
    const points = Array.from({ length: 61 }, (_, i) => {
      const turn = (i / 60) * 1.07;
      const angle = turn * Math.PI * 2 - 2.5;
      const grow = 1 + turn * 0.05;
      const round = (value: number) => Math.sign(value) * Math.abs(value) ** 0.72;
      const x = (left + right) / 2 + round(Math.cos(angle)) * ((right - left) / 2 + em * 0.24) * grow ** 0.2;
      const y = (top + bottom) / 2 + round(Math.sin(angle)) * ((bottom - top) / 2 + em * 0.05) * grow;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    return [`M${points.join("L")}`];
  },
];

/** Runs the reading of one description. Returns a function that stops it. */
export function startReader(root: HTMLElement, beer: Beer) {
  const one = <T extends Element>(name: string) => root.querySelector<T & HTMLElement>(`[data-${name}]`)!;
  const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-${name}]`)];

  const text = one("text");
  const words = all("word");
  const numbers = all("number");
  const notes = all("note");
  const scan = one("scan");
  const comet = one("comet");
  const [burnt, rope, spark, turn] = [one("burnt"), one("rope"), one("spark"), one("turn")];
  const [tens, ones] = [one("tens"), one("ones")];
  const under = root.querySelector<SVGSVGElement>("[data-under]")!;
  const over = root.querySelector<SVGSVGElement>("[data-over]")!;
  const phrases = findPhrases(beer);

  let boxes: Box[] = [];
  let fragments: Fragment[] = [];
  let fuse = 0;
  let trail = 1;
  let drawn = -1;

  // Offsets are read only here, when the size of something or a font has changed.
  const measure = () => {
    // On a change of beer Safari reports the old text once more, when it's already gone.
    if (!text.isConnected) return;
    const em = parseFloat(getComputedStyle(text).fontSize);
    trail = comet.offsetWidth;
    fuse = burnt.offsetWidth;
    boxes = words.map(({ offsetLeft, offsetTop, offsetWidth, offsetHeight }) => ({
      left: offsetLeft,
      right: offsetLeft + offsetWidth,
      top: offsetTop,
      bottom: offsetTop + offsetHeight,
    }));

    under.replaceChildren();
    over.replaceChildren();
    fragments = phrases.flatMap(({ from, to }, mark) => {
      const lines: Box[] = [];
      for (const box of boxes.slice(from, to)) {
        const last = lines[lines.length - 1];
        if (last?.top === box.top) last.right = box.right;
        else lines.push({ ...box });
      }
      return lines.map((box) => ({
        box,
        drawn: -1,
        strokes: draw[mark](box, em).map((d, n) => {
          const path = document.createElementNS(SVG, "path");
          path.setAttribute("d", d);
          path.setAttribute("pathLength", "1");
          path.dataset.mark = String(mark);
          (mark === 0 ? under : over).append(path);
          // The second underline follows the first.
          return { path, late: n * 0.35 };
        }),
      }));
    });
    drawn = -1;
  };

  const write = (read: number) => {
    const total = words.length;
    const current = Math.min(total - 1, Math.floor(read));
    const reading = read > 0 && read < total;

    words.forEach((word, i) => {
      const lit = clamp01(read - i).toFixed(3);
      if (word.style.getPropertyValue("--lit") !== lit) word.style.setProperty("--lit", lit);
      word.toggleAttribute("data-now", reading && i === current);
    });

    // The head crosses the space to the next word too, if it's on the same line.
    const box = boxes[current];
    const next = boxes[current + 1];
    const end = next?.top === box.top ? next.left : box.right;
    const x = box.left + (end - box.left) * clamp01(read - current);
    comet.style.transform = `translate(${x - trail}px, ${box.bottom}px) scaleX(${clamp01(x / trail)})`;
    scan.style.transform = `translateY(${box.bottom}px)`;
    comet.style.opacity = scan.style.opacity = reading ? "1" : "0";

    for (const fragment of fragments) {
      const { left, right, top } = fragment.box;
      const done = top < box.top ? 1 : top > box.top ? 0 : clamp01((x - left) / (right - left));
      const progress = read >= total ? 1 : done;
      if (progress === fragment.drawn) continue;
      fragment.drawn = progress;
      for (const { path, late } of fragment.strokes) {
        const length = clamp01((progress - late) / (1 - late));
        path.style.strokeDashoffset = String(1 - length);
        // A round cap would show as a dot.
        path.style.visibility = length > 0 ? "" : "hidden";
      }
    }

    let note = 0;
    phrases.forEach(({ from, to }, mark) => {
      if (read > from) note = mark + 1;
      numbers[mark].toggleAttribute("data-shown", read >= to);
    });
    notes.forEach((element, i) => element.toggleAttribute("data-shown", i === note));

    const part = read / total;
    burnt.style.transform = `scaleX(${part})`;
    rope.style.transform = `scaleX(${1 - part})`;
    spark.style.transform = `translateX(${part * fuse}px)`;
    spark.toggleAttribute("data-lit", reading);

    const count = Math.floor(read + 0.001);
    tens.style.transform = `translateY(${-Math.floor(count / 10)}em)`;
    ones.style.transform = `translateY(${-count}em)`;
  };

  let turned = -1;
  let opacity = 1;
  const tick = () => {
    // It leaves with the dark: light type can't be read once the page is pale again.
    const visible = rig.read < 1 ? 1 : clamp01(rig.spot * 8 - 7);
    if (visible !== opacity) root.style.opacity = String((opacity = visible));
    if (rig.read !== turned) {
      turned = rig.read;
      turn.style.transform = `rotate(${turned * 720}deg)`;
    }
    const read = wordsRead(words.length);
    if (read === drawn) return;
    drawn = read;
    write(read);
  };

  // Fires once when it starts, which is the first measurement.
  const observer = new ResizeObserver(measure);
  observer.observe(text);
  let stopped = false;
  void document.fonts.ready.then(() => {
    if (!stopped) measure();
  });
  measure();
  gsap.ticker.add(tick);

  return () => {
    stopped = true;
    observer.disconnect();
    gsap.ticker.remove(tick);
  };
}
