# Coastline 2.0 branch deployment repair

This branch is isolated from main. The uploaded Coastline 2.0 source ZIP has NOT yet been imported into this branch.

## Root cause of the unstyled mobile page
The Coastline source's index.html references ./src/coast/main.js directly. That module imports ./ui.css and bare npm dependencies (including three), so publishing raw source as static files fails. Vite must compile the project first.

## Source-specific build settings
The uploaded Coastline package.json runs `tsc -b && npm test`; its pretest script runs `vite build`. This is an unusual but valid build chain if dependencies and tests pass. The Coastline vite.config.ts uses base: './' and emits index.html, classic.html and topup.html.

## Deploy only after importing and validating the source
1. Import the Coastline 2.0 ZIP into this branch without touching main.
2. Run `npm ci` then `npm run build`.
3. Verify dist/index.html contains hashed / relative compiled assets and not the raw src/coast/main.js import.
4. Configure Cloudflare Pages to use this branch, command `npm run build`, output `dist`, Node 22.
5. Test Chrome Android, WebGL, loading UI, vehicle controls, and online server separately.
6. Do not enable automatic GitHub Pages deployment from this branch until verification.

The GitHub workflow coastline-verify.yml is verification-only and uploads dist as an Actions artifact. It does not deploy.
