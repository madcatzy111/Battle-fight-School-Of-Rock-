# NextGen preview

This branch is intentionally separate from the production GitHub Pages site.

## Supabase connection

The project owner has explicitly selected the existing production Supabase project for NextGen:

- Project: `Battlefightschoolofrock`
- Project ref: `gvizccnudfrhasflgsst`
- URL: `https://gvizccnudfrhasflgsst.supabase.co`

This is a shared production database, not an isolated staging database. NextGen authentication, profiles and character data will use the same Supabase Auth and database as the existing game. Do not run destructive migrations, truncate data, or change production policies/functions without a separate review and explicit approval.

The existing project is ACTIVE_HEALTHY. Its public schema includes `player_profiles`, `characters`, `player_sessions`, `user_roles`, inventory, economy, moderation and game-event tables, all with RLS enabled. The active `game-control` Edge Function is version 5 with JWT verification enabled. Its `save_character` action accepts a character snapshot and optional `character_id`.

Before testing account or character writes, verify the NextGen client payloads against the deployed function. Use only the project's publishable key in browser builds; never expose the service-role key.

## Preview build

The workflow `.github/workflows/nextgen-preview.yml` builds the React/Vite client and uploads `dist/` as a GitHub Actions artifact. It does **not** publish to the production Pages site.

Add these repository Actions secrets:

- `NEXTGEN_SUPABASE_URL`: `https://gvizccnudfrhasflgsst.supabase.co`
- `NEXTGEN_SUPABASE_PUBLISHABLE_KEY`: the enabled publishable key for project `gvizccnudfrhasflgsst`
- `NEXTGEN_MMO_SERVER_URL`: the isolated NextGen MMO Worker WebSocket URL, beginning with `wss://`

Do not point NextGen at the production `battle-fight-mmo` Worker until its protocol has been deliberately upgraded and verified. The current NextGen client requires explicit character-ID authentication and must use a compatible Worker. The Worker currently allows localhost preview origins only; add the exact hosted preview origin to `ALLOWED_ORIGINS` before testing from a hosted page.

The 80×80 world pack is loaded from the existing production static asset URL. The game runtime and map are not reduced or replaced by this preview build.

## Isolated MMO preview Worker

A separate Worker configuration is provided at `server/wrangler.nextgen.jsonc`. It uses the script name `battle-fight-mmo-nextgen` and a separate SQLite Durable Object migration; do not change the production `server/wrangler.jsonc`.

Before deploying it:

1. The isolated Worker config already contains the selected Supabase URL and publishable key. The Worker verifies each player's access token and calls the `game-control` Edge Function; it does not need a service-role key. Keep the service-role key only in Supabase's server-side Edge Function secrets.
2. Set `ALLOWED_ORIGINS` to the exact preview origin.
3. Deploy with `npx wrangler deploy --config server/wrangler.nextgen.jsonc`.
4. Verify the Worker authentication and MMO protocol against the existing production Supabase project's deployed `game-control` function and schema.
5. Add the three Actions secrets above and run the preview workflow.
6. Test login, character selection, world spawn, movement, collision, reconnect and two-client presence on Android.

No production Worker or production Pages deployment is performed by this workflow. Because Supabase is shared with production, test only with controlled accounts and avoid destructive operations.
