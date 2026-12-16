# Online MMO backend rollout

This folder contains database migrations and rollout guidance for the next online-service phase. The game frontend is now configured to target the Supabase project URL `https://gvizccnudfrhasflgsst.supabase.co` by default. The project is not visible in the currently connected Supabase accounts, so its Auth settings, schema, and migrations could not be inspected or changed from this session. Do not assume that the migrations in this repository have been applied.

## Creator Owner account

The migration `20261217000100_secure_mmo_core.sql` binds Owner to the verified Supabase Auth identity whose email is exactly `madcatzy111@gmail.com`. It handles both an already-registered verified account and a later email-confirmation event. It does not trust a display name, browser storage, or editable user metadata.

To activate it:
1. Open the Supabase project used by the game.
2. Confirm that `madcatzy111@gmail.com` is the creator's account and complete email verification.
3. Review and apply migrations in timestamp order using the Supabase migration workflow.
4. Verify the row in `public.user_roles` has the creator's Auth UUID and role `Owner`.
5. Sign out and sign in again so the client refreshes its session.

Do not send a database password, service-role key, or payment secret in chat or commit one to GitHub.

## Data and permissions

- Player profile, character, session, chat, product, purchase, inventory, admin audit, and private telemetry tables are created with RLS enabled.
- Players can read their own private records. Staff reads are restricted to database roles.
- Clients cannot promote roles, grant inventory, mark a purchase paid, write audit records, or read telemetry.
- Trusted backend services must perform grants and purchase fulfilment after validating the authenticated user and payment-provider webhook signature. Every grant must be idempotent.
- IP and device telemetry is separated from public profile data. Store it only after notice/consent, show it only to Owner/Admin, and purge expired rows at least daily. Province is an approximate network-derived location, not GPS or guaranteed accuracy.
- The RP chat moderation trigger rejects a starter set of Thai and English profanity and rejects unrecognized slash commands. A production moderation service still needs a maintained dictionary, rate limits, report/mute/ban tools, and human appeal handling.

## RP command contract

The current database accepts these command identifiers: `/me`, `/do`, `/ooc`, `/try`, `/roll`, `/911`, `/ad`, `/tweet`, and `/report`. The game server must parse the command, validate channel and permissions, rate-limit it, and write the normalized command plus body. Do not let the browser decide staff permissions.

## Still required for a production MMORPG

1. Deploy a persistent authoritative WebSocket/game server (not PeerJS/P2P and not a localhost-only relay) and configure TLS, health checks, reconnect, room sharding, rate limits, server-side movement/combat validation, and backups. The server must validate Supabase access tokens against the project's Auth/JWKS, bind each socket to the verified Auth user, own player state/ticks, and broadcast server snapshots; clients may send inputs but never authoritative positions, hit results, currency, or item grants.
2. Add trusted server endpoints for session lifecycle, cloud saves, inventory grants, admin actions, and payment webhooks. Use a secret key only in the server environment.
3. Build the web admin dashboard with role-gated player search, session history, moderation, item grants, server status, and immutable audit trails.
4. Add WebRTC proximity voice signaling with TURN support, mute/block/report controls, and no recording by default.
5. Implement a real payment provider and verify signed webhooks before issuing items. Never trust a success redirect from the browser.
6. Replace the existing PeerJS/WebRTC peer mesh in the game client with the authoritative server transport; connect the client to server-owned character, gender-specific uniform/animation, RP chat, shop and inventory APIs. Do not leave a fallback that silently re-enables P2P in production.
7. Finish the Blender 2.79b Python 3.5 asset pass for weapon models, city lots, signs, spawn plaza, street/canal lighting, vehicles and wheelie rigs. The procedural mesh pass must be visually inspected in game; code generation alone does not prove asset quality.
8. Test staging end-to-end, including account recovery, creator Owner assignment, non-owner denial, chat moderation, reconnect, purchases, grants, and data-retention deletion.

## Privacy

Collect only what is necessary for security and moderation. Provide a privacy notice, a retention/deletion process, restricted access, and a way to report inaccurate location estimates. Never display full IP addresses publicly or imply that an IP reliably identifies a person's exact province or physical location.
