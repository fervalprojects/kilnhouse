const SKETCHFAB = "https://sketchfab.com";
const LICENSES = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
};

export type Credit = {
  model: string;
  url: string;
  author: string;
  authorUrl?: string;
  license: keyof typeof LICENSES;
};

export const licenseUrl = (credit: Credit) => LICENSES[credit.license];

/** Sketchfab model: its name, its id, and its author's name and user name. */
const sketchfab = (
  model: string,
  id: string,
  author: string,
  user: string,
  license: Credit["license"] = "CC BY 4.0",
): Credit => ({ model, url: `${SKETCHFAB}/3d-models/${id}`, author, authorUrl: `${SKETCHFAB}/${user}`, license });

/** Every 3D model on the site, whether it's in the scene or was rendered onto a label.
 *  CREDITS.md says what each one is used for. */
export const credits: Credit[] = [
  sketchfab("Aluminium can 500ml", "aluminium-can-500ml-510892f099614171bb6167ab88de03d4", "YouniqueĪdeaStudio", "sinnervoncrawsz"),
  sketchfab("Grapefruit 3D Fruit Scan", "ac48f997ef5448729f73b36700336e66", "Arkify 3D", "arkify"),
  sketchfab("Grapefruit Slice 3D Scan", "3019fe19701b44f18f6c49603b4b89f9", "Arkify 3D", "arkify"),
  sketchfab("Lime Slice 3D Scan", "9a1c7a00013745ab8b79be940e77f824", "Arkify 3D", "arkify"),
  sketchfab("Mango Slice Without Pit 3D Fruit Scan", "1a8acf811bbe4b05bb32c55a8528b286", "Arkify 3D", "arkify"),
  sketchfab("Fruit - Mango", "869c7eceb12d47599d56fb6e54456533", "Jörg Ledergerber", "jledergerber"),
  sketchfab("HQ Lemon scan", "5a4cb10227924fab97ce5ce188a5024b", "Photogrammetry Guy", "alexey_ra"),
  sketchfab("Wheat", "22fc307dabed485e8a53b6a3543842f8", "DigitalFlow", "DigitalFlow"),
  sketchfab("Halite", "46d99d0ec7444391983789ea8ce4d5b0", "rocksandminerals", "rocksandminerals"),
  sketchfab("Pink Halite", "6a7f333e566c400c8cac128a3002f727", "Museo [UV] Historia Natural", "MUVHN"),
  sketchfab("Coffee beans", "8146e99925fb4b49839e4fa7ace83f0f", "kouitimizuno", "kouitimizuno"),
  sketchfab("Purple Mangosteen", "bc3773b4800f4a7b95960b894baa5a33", "mjk", "mjkzz"),
  sketchfab("BlackBerries", "1f5a007441124311a99d1f6156cb17f7", "3Dee", "mellydeeis"),
  sketchfab("Hop", "05a381c3f1324905955efad57e809658", "paradoximus", "paradoximus"),
  sketchfab("Raspberry", "0033322379a24798a6875a5cb2de54f5", "gelmi.com.br", "rodrigogelmi"),
  sketchfab("Granola Bar", "da29d9dc70354e9f9d1686db357a9779", "andrewfrueh", "andrewfrueh"),
  sketchfab("Cupaniopsis Anacardioides Leaf", "75debbf3bfe14c259bd0db21581924de", "Opus Poly", "OpusPoly"),
  sketchfab("18th century chocolate bar", "72d02d854ca64ac4bebf527d8bed2a5e", "Virtual Museums of Małopolska", "WirtualneMuzeaMalopolski", "CC0"),
  { model: "Lemon", url: "https://polyhaven.com/a/lemon", author: "Kuutti Siitonen, Poly Haven", license: "CC0" },
  { model: "Food Lime 01", url: "https://polyhaven.com/a/food_lime_01", author: "Oliver Harries, Poly Haven", license: "CC0" },
];
