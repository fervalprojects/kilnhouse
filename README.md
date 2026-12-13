# Kilnhouse

One-page, scroll-driven 3D site for a fictional craft brewery. Next.js, exported as static files.

```sh
pnpm dev      # http://localhost:3000
pnpm build    # writes out/
pnpm preview  # builds, and serves out/ as Cloudflare would
```

## Baked pictures

Two scripts draw pictures with the Chrome that's installed and write them to `public/`:

```sh
pnpm bake:badges <folder with the scans>  # ingredients on the labels (scripts/ingredients/README.md)
pnpm bake:names [address]                 # the hero's names and swipes, from the running site
```

When a picture changes, its folder's number in `scripts/versions.json` goes up by one. It's the
`?v=` of their addresses, so commit it with them, and restart `pnpm dev` to see it.

## Deploy

```sh
pnpm exec wrangler login  # once
pnpm run deploy           # builds and uploads out/ (wrangler.jsonc); "run" matters, pnpm has its own deploy
```

How long browsers keep each file is in `public/_headers`.
