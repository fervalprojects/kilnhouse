export type BeerId = "ember" | "tide" | "nightjar" | "golden-hour" | "haze" | "kokum";

export type Motif = "flames" | "waves" | "stars" | "rays" | "halftone" | "rings";

export type IngredientKind =
  | "hop"
  | "citrus"
  | "grain"
  | "bean"
  | "nib"
  | "oat"
  | "mango"
  | "salt"
  | "berry"
  | "kokum";

export type Ingredient = {
  kind: IngredientKind;
  /** Overrides the kind's default colour, e.g. lime vs. grapefruit. */
  color?: string;
};

export type Mark = {
  /** Must appear word for word in the description. */
  phrase: string;
  note: string;
};

export type TastingNote = {
  title: string;
  text: string;
  splat: string;
};

export type BeerColors = {
  can: string;
  /** Label ink, printed on the can colour. */
  ink: string;
  /** Site accent (--accent). */
  accent: string;
  /** Dark mood (--deep). */
  deep: string;
  lid: string;
  liquid: string;
  foam: string;
};

export type Beer = {
  id: BeerId;
  name: string;
  style: string;
  /** Short word painted large on the can. */
  word: string;
  release: string;
  /** Percent. */
  abv: number;
  ibu: number;
  volumeMl: number;
  priceInr: number;
  servingTempC: number;
  /** What it looks like in the glass: "Ember pours ...". */
  pours: string;
  features: [string, string, string];
  description: string;
  /** In reading order. */
  marks: [Mark, Mark, Mark];
  tastingNotes: [TastingNote, TastingNote, TastingNote];
  colors: BeerColors;
  motif: Motif;
  ingredients: Ingredient[];
};

export const beers: Beer[] = [
  {
    id: "ember",
    name: "Ember",
    style: "West Coast IPA",
    word: "EMBER",
    release: "Release 01",
    abv: 6.5,
    ibu: 62,
    volumeMl: 500,
    priceInr: 240,
    servingTempC: 5,
    pours: "bright gold",
    features: ["Dry-hopped twice", "Fresh grapefruit zest", "Bone-dry finish"],
    description:
      "Our loudest can. Piney resin up front, a flash of grapefruit, and a bitterness that knows exactly when to leave. Brewed for people who read the hop bill first.",
    marks: [
      {
        phrase: "Piney resin up front",
        note: "Two dry hops, three days apart. The brewhouse smells like a forest for a week.",
      },
      {
        phrase: "a flash of grapefruit",
        note: "Zest goes in for the last two days. Any longer and it's marmalade.",
      },
      {
        phrase: "knows exactly when to leave",
        note: "62 IBU on a very dry base. It bites, then it lets go.",
      },
    ],
    tastingNotes: [
      { title: "Pine", text: "Sticky, green and first through the door.", splat: "#4f7a3a" },
      { title: "Grapefruit", text: "Bright pith and zest, gone before it gets sweet.", splat: "#f2664b" },
      { title: "Toast", text: "A thin slice of malt holding the whole thing up.", splat: "#c9853d" },
    ],
    colors: {
      can: "#c9331c",
      ink: "#fff1dc",
      accent: "#d23a22",
      deep: "#2a0a06",
      lid: "#d9d6d0",
      liquid: "#d9822b",
      foam: "#fff3dc",
    },
    motif: "flames",
    ingredients: [{ kind: "hop" }, { kind: "citrus", color: "#f2664b" }, { kind: "grain" }],
  },
  {
    id: "tide",
    name: "Tide",
    style: "Coastal Lager",
    word: "TIDE",
    release: "Release 02",
    abv: 4.8,
    ibu: 18,
    volumeMl: 500,
    priceInr: 190,
    servingTempC: 3,
    pours: "pale straw",
    features: ["Cold-conditioned", "Real lime peel", "A pinch of sea salt"],
    description:
      "The easiest to drink and the hardest to brew. Clean malt, a squeeze of lime, and just enough sea salt to make the next sip your idea. Built for wet sand and no signal.",
    marks: [
      {
        phrase: "the hardest to brew",
        note: "A pale lager has nowhere to hide. Every mistake shows up in the glass.",
      },
      {
        phrase: "just enough sea salt",
        note: "You shouldn't taste it. You should just notice the can is empty.",
      },
      {
        phrase: "wet sand and no signal",
        note: "We're hours from the nearest beach. This was the shortest route.",
      },
    ],
    tastingNotes: [
      { title: "Lime", text: "One clean squeeze, then it gets out of the way.", splat: "#a5cf3a" },
      { title: "Sea salt", text: "A lick of it, like your lips after a swim.", splat: "#8fc6ea" },
      { title: "Cracker", text: "Plain, crisp malt. Quiet on purpose.", splat: "#e6c67c" },
    ],
    colors: {
      can: "#1f4fc6",
      ink: "#f4f1e6",
      accent: "#2457d6",
      deep: "#06122f",
      lid: "#d5dae0",
      liquid: "#f0c850",
      foam: "#fffaf0",
    },
    motif: "waves",
    ingredients: [{ kind: "citrus", color: "#a5cf3a" }, { kind: "salt" }, { kind: "grain" }],
  },
  {
    id: "nightjar",
    name: "Nightjar",
    style: "Coffee Oat Stout",
    word: "NIGHT",
    release: "Release 03",
    abv: 7.2,
    ibu: 35,
    volumeMl: 500,
    priceInr: 260,
    servingTempC: 9,
    pours: "black as the tank room",
    features: ["Cold-brewed coffee", "Raw cacao nibs", "Thick with oats"],
    description:
      "Dark, slow and wide awake. Cold-brewed coffee first, cacao nibs close behind, and enough oats to smooth over the argument. Open it after the last message is sent.",
    marks: [
      {
        phrase: "Cold-brewed coffee first",
        note: "Chikkamagaluru beans, steeped overnight. Hot coffee goes harsh in the tank.",
      },
      {
        phrase: "enough oats to smooth over the argument",
        note: "The mash turns to porridge. We stir, we complain, we do it again.",
      },
      {
        phrase: "after the last message is sent",
        note: "Give it ten minutes out of the fridge. At 9°C the chocolate starts talking.",
      },
    ],
    tastingNotes: [
      { title: "Coffee", text: "Black, cold and not here to make friends.", splat: "#4a2a1a" },
      { title: "Cacao", text: "Bitter chocolate, the kind you break off one square at a time.", splat: "#7a4128" },
      { title: "Oat cream", text: "Soft all the way down. No sugar, just oats.", splat: "#d8bd92" },
    ],
    colors: {
      can: "#17141a",
      ink: "#e3b552",
      accent: "#c9962f",
      deep: "#0d0a10",
      lid: "#b9a27a",
      liquid: "#1c0f0a",
      foam: "#c9a277",
    },
    motif: "stars",
    ingredients: [{ kind: "bean" }, { kind: "nib" }, { kind: "oat" }],
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    style: "Czech Pilsner",
    word: "GOLDEN",
    release: "Release 04",
    abv: 5.0,
    ibu: 32,
    volumeMl: 500,
    priceInr: 200,
    servingTempC: 4,
    pours: "deep, clear gold",
    features: ["All Saaz hops", "Seven weeks cold", "Floor-malted barley"],
    description:
      "Six o'clock, canned. Warm bread, a snap of Saaz, and a lemon edge so thin you might be imagining it. It takes us seven weeks to make and you about ten minutes to finish.",
    marks: [
      {
        phrase: "a snap of Saaz",
        note: "One hop, Czech, no understudy. Spicy, a little grassy, very sure of itself.",
      },
      {
        phrase: "a lemon edge so thin",
        note: "You're not imagining it. There's a handful of peel at the end of the boil.",
      },
      {
        phrase: "seven weeks",
        note: "Mostly we stand next to a cold tank and leave it alone. That's the hard part.",
      },
    ],
    tastingNotes: [
      { title: "Warm bread", text: "The crust, not the middle.", splat: "#d99a45" },
      { title: "Saaz", text: "Pepper and cut grass, in and out in a second.", splat: "#8fa348" },
      { title: "Lemon", text: "A thin bright line right at the finish.", splat: "#f7d838" },
    ],
    colors: {
      can: "#efb013",
      ink: "#2b1703",
      accent: "#e9a800",
      deep: "#2b1a02",
      lid: "#e0d3b0",
      liquid: "#f2b52c",
      foam: "#fffaeb",
    },
    motif: "rays",
    ingredients: [{ kind: "hop" }, { kind: "grain" }, { kind: "citrus", color: "#f7d838" }],
  },
  {
    id: "haze",
    name: "Haze",
    style: "Mango NEIPA",
    word: "HAZE",
    release: "Release 05",
    abv: 6.8,
    ibu: 25,
    volumeMl: 500,
    priceInr: 250,
    servingTempC: 6,
    pours: "cloudy apricot",
    features: ["Alphonso mango", "Late hops only", "Never filtered"],
    description:
      "You can't see through it and you won't want to. Ripe mango all over the front, soft hops in the middle, and oats that land it like a pillow. Tastes like May without the heat.",
    marks: [
      {
        phrase: "can't see through it",
        note: "Never filtered. The cloud is where we keep the flavour.",
      },
      {
        phrase: "Ripe mango all over the front",
        note: "Alphonso pulp, added late so it stays loud. Mango season is our busiest week.",
      },
      {
        phrase: "soft hops in the middle",
        note: "They all go in after the boil. Plenty of smell, hardly any bite.",
      },
    ],
    tastingNotes: [
      { title: "Mango", text: "Ripe, dripping and over the sink.", splat: "#ffab2e" },
      { title: "Peach fuzz", text: "All hops, no peaches. We checked.", splat: "#ff9a76" },
      { title: "Oat", text: "The pillow. Round, soft and slow to leave.", splat: "#ecd3a4" },
    ],
    colors: {
      can: "#ff8350",
      ink: "#34100a",
      accent: "#ff7a45",
      deep: "#321008",
      lid: "#e6d8cc",
      liquid: "#f5a637",
      foam: "#fff0d6",
    },
    motif: "halftone",
    ingredients: [{ kind: "mango" }, { kind: "hop" }, { kind: "oat" }],
  },
  {
    id: "kokum",
    name: "Kokum",
    style: "Pink-Salt Sour",
    word: "KOKUM",
    release: "Release 06",
    abv: 4.2,
    ibu: 8,
    volumeMl: 500,
    priceInr: 220,
    servingTempC: 4,
    pours: "loud pink",
    features: ["Konkan kokum", "Kettle-soured", "Himalayan pink salt"],
    description:
      "Pink, sharp and a little bit rude. Konkan kokum lands first, dark berries soften the blow, and a pinch of pink salt dares you to go again. For anyone who drinks the pickle brine.",
    marks: [
      {
        phrase: "Konkan kokum lands first",
        note: "Sun-dried rind, steeped like tea. It stains the tank, the floor and us.",
      },
      {
        phrase: "dark berries soften the blow",
        note: "Jamun and mulberry. Without them, our tasters just made faces.",
      },
      {
        phrase: "a pinch of pink salt",
        note: "Same trick as salt on guava. Sour gets louder, and somehow kinder.",
      },
    ],
    tastingNotes: [
      { title: "Kokum", text: "Tart, deep and straight to the jaw.", splat: "#a3214f" },
      { title: "Dark berry", text: "Jamun-stained fingers, no regrets.", splat: "#5b2a7a" },
      { title: "Pink salt", text: "A quick crackle that resets everything.", splat: "#f3b0ae" },
    ],
    colors: {
      can: "#8f2a72",
      ink: "#ffe4ea",
      accent: "#9b2f7c",
      deep: "#250820",
      lid: "#dccbd4",
      liquid: "#d0426f",
      foam: "#ffdfe6",
    },
    motif: "rings",
    ingredients: [{ kind: "kokum" }, { kind: "salt", color: "#f3b0ae" }, { kind: "berry" }],
  },
];
