import type { Object3D } from "three";

/** three.js works out where every object is in every frame, also the hidden ones. This
 *  leaves an object and all that's in it out while it's hidden. */
export function skipHidden<T extends Object3D>(object: T) {
  const update = object.updateMatrixWorld;
  object.updateMatrixWorld = (force) => {
    if (object.visible) update.call(object, force);
  };
  return object;
}
