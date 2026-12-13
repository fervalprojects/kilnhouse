import { gsap } from "@/lib/gsap";
import { EMPTY_PACK, useStore } from "@/store/useStore";

const PACKED_S = 2.8;

/** Takes the cans out of the carrier, adds each to the cart, and says when all are there. */
type Flight = (onDone: () => void) => void;

/** The scene puts its flight here while it exists. */
export const departures: { fly: Flight | null } = { fly: null };

export function checkout() {
  const { pack, packStage, refusePack, setPackStage, addToCart } = useStore.getState();
  if (packStage !== "building") return;
  if (pack.includes(null)) return refusePack();

  const done = () => {
    useStore.setState({ pack: EMPTY_PACK, packStage: "packed" });
    useStore.getState().showToast("Your six-pack is in the cart");
    // Unless another one has been started by then.
    gsap.delayedCall(PACKED_S, () => {
      if (useStore.getState().packStage === "packed") setPackStage("building");
    });
  };

  setPackStage("leaving");
  if (departures.fly) departures.fly(done);
  else {
    pack.forEach((id) => addToCart(id!, { quiet: true }));
    done();
  }
}
