import {
  Anybody,
  Big_Shoulders,
  Fraunces,
  Fredoka,
  Instrument_Serif,
  Inter_Tight,
  Sedgwick_Ave_Display,
} from "next/font/google";

// Giant type. Width (50-150%) and weight (100-900) are both animatable.
const anybody = Anybody({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anybody",
});

// Italic accents and handwritten-style notes.
const fraunces = Fraunces({
  subsets: ["latin"],
  style: "italic",
  axes: ["opsz"],
  variable: "--font-fraunces",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
});

// Logo wordmark.
const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
});

// Brushed hero names.
const sedgwick = Sedgwick_Ave_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-sedgwick",
});

// Painted onto the can labels only. No DOM text uses these, so the browser won't
// fetch them by itself: call document.fonts.load() before drawing to a canvas.
const bigShoulders = Big_Shoulders({
  subsets: ["latin"],
  preload: false,
  adjustFontFallback: false,
  variable: "--font-big-shoulders",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  preload: false,
  variable: "--font-instrument-serif",
});

export const fontVariables = [
  anybody,
  fraunces,
  interTight,
  fredoka,
  sedgwick,
  bigShoulders,
  instrumentSerif,
]
  .map((font) => font.variable)
  .join(" ");
