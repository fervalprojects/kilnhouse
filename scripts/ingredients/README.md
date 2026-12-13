# Ingredient photos

`public/ingredients/*.webp` are renders of 3D scans, 480 pixels across their longest side.
`recipes.json` holds the angle, tint and exposure of each one, and `bake.html` is the studio. The
hop has no scan: `hop.js` models it.

To bake again, download the scans listed in `CREDITS.md` as GLB into a folder, name them after the
recipe (or its `file`) and run this, with names after the folder to bake only those:

```sh
pnpm bake:badges /folder-with-the-scans
```

# 3D ingredients

`public/models/ingredients/*.glb` are the same kind of scans, made light for the hero with
`prepare-models.mjs`. Download the models in `CREDITS.md` into a folder, named as in the script's
`models` list, and run:

```sh
node scripts/ingredients/prepare-models.mjs /folder-with-the-scans
```

Which beer gets which, their angles and their tints are in `src/lib/ingredients/kits.ts`.
