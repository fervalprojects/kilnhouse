import { create } from "zustand";
import { beers, type BeerId } from "@/data/beers";

export type Direction = 1 | -1;

/** `key` changes on every toast, so repeating a message still restarts it. */
export type Toast = { key: number; message: string };

/** The six cells of the carrier: the back row first. */
export type Pack = (BeerId | null)[];
export const EMPTY_PACK: Pack = [null, null, null, null, null, null];

type State = {
  /** Index into `beers`. */
  active: number;
  /** The same, once its entrance is over: for what is out of sight meanwhile. */
  settled: number;
  /** Direction of the last change of `active`. */
  direction: Direction;
  hoveredCard: BeerId | null;
  openCard: BeerId | null;
  /** The 3D scene is prepared. */
  ready: boolean;
  /** The preloader's gate is opening. */
  entered: boolean;
  logoDone: boolean;
  cart: Partial<Record<BeerId, number>>;
  toast: Toast | null;
  pack: Pack;
  /** "leaving" while its cans fly to the cart, "packed" for a moment after that. */
  packStage: "building" | "leaving" | "packed";
  /** Goes up whenever something doesn't fit. */
  packRefusals: number;
  /** The end of the page hides the main canvas completely. */
  covered: boolean;
  /** So does the phone menu. */
  menuOpen: boolean;
};

type Actions = {
  /** Wraps around. Without a direction, takes the shorter way (forward on a tie). */
  setActive: (index: number, direction?: Direction) => void;
  next: () => void;
  setSettled: (settled: number) => void;
  setHoveredCard: (id: BeerId | null) => void;
  /** Opens the card, or closes it if it is already open. */
  tapCard: (id: BeerId) => void;
  closeCard: () => void;
  addToCart: (id: BeerId, options?: { quiet?: boolean }) => void;
  showToast: (message: string) => void;
  clearToast: () => void;
  /** Puts a can in the next free cell, if there is one. */
  addToPack: (id: BeerId) => void;
  takeFromPack: (cell: number) => void;
  /** Replaces the whole pack. */
  setPack: (pack: Pack) => void;
  refusePack: () => void;
  setPackStage: (stage: State["packStage"]) => void;
  setCovered: (covered: boolean) => void;
  setMenuOpen: (menuOpen: boolean) => void;
  setReady: () => void;
  setEntered: () => void;
  setLogoDone: () => void;
};

let toastKey = 0;

const count = beers.length;
const replaceAt = (pack: Pack, cell: number, id: BeerId | null) => pack.map((old, i) => (i === cell ? id : old));
const wrap = (index: number) => ((index % count) + count) % count;

export const useStore = create<State & Actions>()((set, get) => ({
  active: 0,
  settled: 0,
  direction: 1,
  hoveredCard: null,
  openCard: null,
  ready: false,
  entered: false,
  logoDone: false,
  cart: {},
  toast: null,
  pack: EMPTY_PACK,
  packStage: "building",
  packRefusals: 0,
  covered: false,
  menuOpen: false,

  setSettled: (settled) => set({ settled }),

  setActive: (index, direction) => {
    const { active } = get();
    const target = wrap(index);
    if (target === active) return;
    const stepsForward = wrap(target - active);
    set({
      active: target,
      direction: direction ?? (stepsForward <= count / 2 ? 1 : -1),
    });
  },
  next: () => get().setActive(get().active + 1, 1),

  setHoveredCard: (hoveredCard) => set({ hoveredCard }),
  tapCard: (id) => set((s) => ({ openCard: s.openCard === id ? null : id })),
  closeCard: () => set({ openCard: null }),

  addToCart: (id, { quiet = false } = {}) =>
    set((s) => {
      const cart = { ...s.cart, [id]: (s.cart[id] ?? 0) + 1 };
      if (quiet) return { cart };
      const name = beers.find((beer) => beer.id === id)?.name;
      return { cart, toast: { key: ++toastKey, message: `${name} is in the crate` } };
    }),
  showToast: (message) => set({ toast: { key: ++toastKey, message } }),
  clearToast: () => set({ toast: null }),

  addToPack: (id) => {
    const { pack, packStage, refusePack, setPack } = get();
    if (packStage === "leaving") return;
    const cell = pack.indexOf(null);
    if (cell < 0) refusePack();
    else setPack(replaceAt(pack, cell, id));
  },
  takeFromPack: (cell) => get().setPack(replaceAt(get().pack, cell, null)),
  setPack: (pack) => {
    if (get().packStage !== "leaving") set({ pack, packStage: "building" });
  },
  refusePack: () => set((s) => ({ packRefusals: s.packRefusals + 1 })),
  setPackStage: (packStage) => set({ packStage }),
  setCovered: (covered) => set({ covered }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),

  setReady: () => set({ ready: true }),
  setEntered: () => set({ entered: true }),
  setLogoDone: () => set({ logoDone: true }),
}));
