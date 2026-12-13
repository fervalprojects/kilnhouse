/** Everything that needs three.js, in one chunk: in two, each would bring its own copy. */
const load = () => import("./canvas/World");

// Asked for as soon as this module runs, and not when React gets to the component.
export const world = typeof window === "undefined" ? null : load();
