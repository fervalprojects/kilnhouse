import { createCondensation, type CondensationRequest } from "./condensation";

// The page's types call this a window.
const scope = self as unknown as {
  onmessage: (event: MessageEvent<CondensationRequest>) => void;
  postMessage: (message: unknown, transfer: Transferable[]) => void;
};

scope.onmessage = ({ data }) => {
  const maps = createCondensation(data);
  scope.postMessage(maps, [maps.normal.buffer, maps.lens.buffer, maps.mist.buffer]);
};
