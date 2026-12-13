import { beers, type BeerId } from "@/data/beers";
import { asset } from "@/lib/asset";
import { picture } from "@/lib/hero/pictures";
import { kits, type Kit } from "@/lib/ingredients/kits";
import { NAMES, photoUrl } from "@/lib/label/photos";

const modelsOf = ({ large, character, small }: Kit) => [large, character, small].map(({ model }) => model);
const modelUrl = (name: string) => asset(`/models/ingredients/${name}.glb`);

const [first, ...others] = beers.map(({ id }) => id);
const firstModels = new Set<string>([...modelsOf(kits[first]), "leaf"]);
const otherModels = new Set<string>(others.flatMap((id) => modelsOf(kits[id]))).difference(firstModels);

const names = (id: BeerId) => [picture(id, "name"), picture(id, "swipes")];

/** What the gate waits for, then what shows when it opens, then the rest: all at once they'd
 *  share the connection, and the can would be the last to arrive. */
const stages = [
  [asset("/models/can.glb"), ...NAMES.map(photoUrl)],
  [...[...firstModels].map(modelUrl), ...names(first)],
  [...others.flatMap(names), ...[...otherModels].map(modelUrl)],
];

/** Runs in the head, long before the app does. Safari, like every browser on iOS, would
 *  download it all twice, so it's only for the engines of Chrome and Firefox. */
const script = `(function () {
  if (!/(Chrome|Firefox)\\/\\d/.test(navigator.userAgent)) return;
  var stages = ${JSON.stringify(stages)};
  (function next() {
    var files = stages.shift(), left = files ? files.length : 0;
    (files || []).forEach(function (file) {
      var link = document.createElement("link");
      link.rel = "preload";
      link.as = /\\.glb/.test(file) ? "fetch" : "image";
      if (link.as === "fetch") link.crossOrigin = "anonymous";
      link.fetchPriority = "low";
      link.onload = link.onerror = function () { if (!--left) next(); };
      if (file.srcset) {
        link.imageSizes = file.sizes;
        link.imageSrcset = file.srcset;
      } else link.href = file;
      document.head.appendChild(link);
    });
  })();
})()`;

export function Preloads() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
