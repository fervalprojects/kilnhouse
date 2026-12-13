/** The logo: a cartoon can with the wordmark stuck on it, and the blue twin it meets in
 *  the preloader. This is only the markup, in its finished state. lib/logo moves it by
 *  writing to the elements marked data-part, so this component must never re-render. */

/** Drawing box of one can. Its foot stands at (60, 163). */
export const LOGO_VIEW_BOX = { width: 120, height: 172 };

const BODY =
  "M34 24H86Q90 24 93 27L103 38Q106 41 106 46V148Q106 153 102 156L96 161Q93 163 89 163H31Q27 163 24 161L18 156Q14 153 14 148V46Q14 41 17 38L27 27Q30 24 34 24Z";

const INK = "#16120e";
const PAPER = "#fffaf0";
const BUBBLES = 9;

/** Changing beer. */
const FILL = "fill 0.8s var(--ease-brand)";

function CartoonCan({ name, color }: { name: "main" | "twin"; color: string }) {
  const clip = `logo-body-${name}`;
  return (
    <g data-can={name}>
      <clipPath id={clip}>
        <path d={BODY} />
      </clipPath>

      <g data-part="tab">
        <path
          d="M50 13V9.500Q50 5 54.500 5H71Q75 5 75 8.500T71 12H62"
          fill="none"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <g data-part="inside" clipPath={`url(#${clip})`}>
        <path d={BODY} fill={PAPER} />
        <path data-part="color" d="M0 0H120V172H0Z" style={{ fill: color, transition: FILL }} />
        <path data-part="liquid-back" d="M0 92H120V172H0Z" fill="#ffe7ac" />
        <path data-part="liquid-front" d="M0 97H120V172H0Z" fill="#f7c65f" />
        <g data-part="bubbles" fill={PAPER}>
          {Array.from({ length: BUBBLES }, (_, i) => (
            <circle key={i} cx={24 + ((i * 37) % 73)} cy={110 + ((i * 23) % 45)} r={1.6 + (i % 3) * 0.9} />
          ))}
        </g>
        <path data-part="blend" d="M0 0H120V172H0Z" fill="#2457d6" opacity="0" />
        <rect x="24" y="44" width="7" height="92" rx="3.500" fill="#fff" opacity="0.75" />
        <rect x="24" y="141" width="7" height="8" rx="3.500" fill="#fff" opacity="0.75" />
        <path data-part="shine" d="M-30 0H-4L-30 172H-56Z" fill="#fff" opacity="0.7" />
      </g>

      <path
        data-part="outline"
        d={BODY}
        pathLength="1"
        fill="none"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <g data-part="band">
        <path d="M16 150H104" stroke={INK} strokeWidth="4" />
      </g>
      <g data-part="lid">
        <rect x="30" y="13" width="60" height="11" rx="4" fill="#dcd6cb" stroke={INK} strokeWidth="4.500" />
        <path data-part="slot" d="M42 17.500Q52 21.500 62 17.500" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  );
}

// Advance widths of Fredoka 700, so each letter can fall on its own.
const WORDS = [
  { text: "Kiln", size: 51, y: 88, color: "var(--accent)", offsets: [0, 0.597, 0.823, 1.134], width: 1.7 },
  { text: "house", size: 41, y: 124, color: "#d98608", offsets: [0, 0.563, 1.121, 1.689, 2.146], width: 2.681 },
];

function Wordmark() {
  return (
    <g transform="rotate(-5 60 100)" fontWeight="700" style={{ fontFamily: "var(--font-fredoka)" }}>
      {WORDS.map(({ text, size, y, color, offsets, width }) => {
        const letters = [...text].map((letter, i) => ({
          letter,
          x: 60 + (offsets[i] - width / 2) * size,
        }));
        return (
          <g key={text} fontSize={size}>
            {/* Every outline goes under every fill, or a letter's edge would cut into the one before. */}
            {letters.map(({ letter, x }, i) => (
              <g key={i} data-letter={`${text}-${i}`}>
                <text x={x} y={y} fill={PAPER} stroke={PAPER} strokeWidth="11" strokeLinejoin="round">
                  {letter}
                </text>
              </g>
            ))}
            {letters.map(({ letter, x }, i) => (
              <g key={i} data-letter={`${text}-${i}`}>
                <text x={x} y={y} style={{ fill: color, transition: FILL }}>
                  {letter}
                </text>
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
}

const STAR = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2;
  const radius = i % 2 ? 15 : 34 + (i % 4) * 4;
  return `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
}).join("L");

export function LogoSvg() {
  return (
    <svg
      data-logo-svg
      viewBox={`0 0 ${LOGO_VIEW_BOX.width} ${LOGO_VIEW_BOX.height}`}
      className="h-full w-auto overflow-visible"
      aria-hidden
    >
      <g data-part="extras" display="none">
        <CartoonCan name="twin" color="#2457d6" />
      </g>
      <CartoonCan name="main" color="var(--accent)" />
      <Wordmark />
      <g data-part="effects" display="none">
        <path data-part="star" d={`M${STAR}Z`} fill="#ffd65a" stroke={INK} strokeWidth="3.500" strokeLinejoin="round" />
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={`d${i}`} data-drop r={2 + (i % 4)} fill={i % 3 ? "#f7c65f" : PAPER} stroke={INK} strokeWidth="1.500" />
        ))}
        {Array.from({ length: 20 }, (_, i) => (
          <circle key={`f${i}`} data-fizz r={1.6 + (i % 3) * 1.1} fill={PAPER} stroke={INK} strokeWidth="1.200" />
        ))}
      </g>
    </svg>
  );
}
