# NextGen isolated preview

This branch is intentionally separate from the production GitHub Pages site.

## Preview build

The workflow `.github/workflows/nextgen-preview.yml` builds the React/Vite client and uploads `dist/` as a GitHub Actions artifact. It does **not** publish to the production Pages site.

Before running the workflow, add these repository Actions secrets:

- `NEXTGEN_SUPABASE_URL`: Supabase project URL for the test environment.
- `NEXTGEN_SUPABASE_PUBLISHABLE_KEY`: publishable key for that test environment.
- `NEXTGEN_MMO_SERVER_URL`: the isolated MMO staging Worker WebSocket URL, beginning with `wss://`.

Do not set `NEXTGEN_MMO_SERVER_URL` to the production `battle-fight-mmo` Worker until its protocol has been deliberately upgraded and verified. The current NextGen client requires explicit character-ID authentication and must use a compatible Worker.

The 80×80 world pack is loaded from the existing production static asset URL. The game runtime and map are not reduced or replaced by this preview build.

## Staging deployment gates

A separate Worker configuration is provided at `server/wrangler.nextgen.jsonc`. It uses the script name `battle-fight-mmo-nextgen` and a separate SQLite Durable Object migration; do not change the production `server/wrangler.jsonc`.

To deploy after a dedicated test Supabase project is ready:

1. From the repository root, deploy with `npx wrangler deploy --config server/wrangler.nextgen.jsonc`.
2. Set the staging-only secrets with `npx wrangler secret put SUPABASE_URL --config server/wrangler.nextgen.jsonc` and `npx wrangler secret put SUPABASE_PUBLISHABLE_KEY --config server/wrangler.nextgen.jsonc`.
3. Update `ALLOWED_ORIGINS` in the staging config to the exact preview origin, then redeploy.
4. Create a separate Worker and a separate Durable Object namespace for staging.
2. Configure the staging Worker with the test Supabase project and the exact preview origin in `ALLOWED_ORIGINS`.
3. Verify the `game-control` Edge Function actions and database schema in the test Supabase project.
4. Add the three Actions secrets above and run the preview workflow.
5. Test login, character selection, world spawn, movement, collision, reconnect and two-client presence on Android.
6. Only after those checks pass should a production migration be considered.

No production Worker, production Edge Function or production Pages deployment is performed by this workflow.
