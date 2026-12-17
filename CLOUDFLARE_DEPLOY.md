# Cloudflare Pages — Battle Fight 1.9.0

This release branch preserves the existing game source, world data, 3D models and image assets. The production bundle is generated from source at deploy time; do not upload the repository root as the Pages output.

## Build locally

Requirements: Node.js 22 or newer.

```sh
npm ci
npm run build
```

Vite writes the complete static site to `dist/`. The build includes the game entry, shop and admin pages, bundled JavaScript/CSS and copied public assets.

## Deploy to Cloudflare Pages

### Git-connected Pages project

- Repository: `madcatzy111/Battle-fight-School-Of-Rock-`
- Preview branch: `release/cloudflare-v1.9.0`
- Build command: `npm run build`
- Build output directory: `dist`
- Node version: `22`

Connect the repository in Cloudflare Pages and enable this branch for preview deployments. The branch is intentionally separate from `main`; it does not change the production branch.

### Direct upload

After a successful local build, upload the contents of `dist/` (not the source repository folder) to the Cloudflare Pages project. With Wrangler installed/authenticated:

```sh
npx wrangler pages deploy dist --project-name=battle-fight
```

The Pages project must already exist, and the account must be authenticated with permission to deploy.

## Release notes

- Release identifier: 1.9.0
- Retains original game modules and existing 3D/world assets from the release branch.
- Uses Vite production bundling and tree-shaking; source textures/models are not recompressed or downscaled by this release setup.
- This branch does not alter `main` and does not deploy to Cloudflare automatically unless the repository is connected to a Pages project and branch previews are enabled.

## Verification

GitHub Actions runs the existing automated game tests, TypeScript project build and Vite production build on pushes to this branch. A successful workflow must produce `dist/index.html`, `dist/shop.html` and `dist/admin.html`.
