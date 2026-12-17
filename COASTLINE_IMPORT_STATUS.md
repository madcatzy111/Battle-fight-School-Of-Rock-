# Coastline 2.0 import status

The `coastline-2.0-fix` branch is isolated from `main`.

**Not yet imported:** the full Coastline 2.0 ZIP (including `src/coast`, GLB assets, Blender 2.79 source and maps). The existing files in this branch are still the original game until that import occurs.

**Verified locally from the provided ZIP:** `index.html` imports `./src/coast/main.js`; its CSS is imported from JavaScript; `vite.config.ts` builds `index.html`, `classic.html`, and `topup.html`. Raw ZIP upload to static hosting will therefore produce a broken/un-styled page. The ZIP has 228 files (14.6 MB uncompressed).

**Local limitation:** `npm ci --offline` fails because `zustand@5.1.0` is not cached; no successful production build has been confirmed. The branch CI workflow intentionally fails until the actual Coastline source is imported.

**Next steps:** import the complete ZIP into this branch; run `npm ci && npm run build`; verify `dist/index.html` and assets; test Android; only then set up a separate Cloudflare Pages preview. Do not deploy this branch over the production game.
