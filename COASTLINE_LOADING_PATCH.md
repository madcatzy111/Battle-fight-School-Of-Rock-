# Coastline 2.0 loading patch

Inspected the full uploaded source locally. In `src/coast/main.js`, `init()` enables the Start button after `show(0)` and `frame(performance.now())`, but never sets `window.__coastlineReady` or `canvas[data-engine-ready="true"]`. The 45-second timeout in `index.html` therefore cannot detect successful initialization. The source ZIP patch fixes this by setting both readiness signals immediately before enabling the Start button.

The original timeout also only reported a failure when an element with id `loading` existed and was visible; the Coastline HTML instead has `button#start`. The patch makes the timeout report the failure regardless of that missing element.

The complete patched ZIP was assembled and its ZIP CRC/integrity check passed locally. It is NOT yet imported to this GitHub branch. The production build remains unverified because `npm ci --offline` cannot retrieve `zustand@5.1.0`. Import the full patched source and run CI before any public deployment. Keep `main` unchanged.
