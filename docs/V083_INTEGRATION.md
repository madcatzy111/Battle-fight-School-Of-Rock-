# V0.8.3 integration plan

Source: user-supplied BattleFight-Riverside-V0.8.2-source.zip. This archive is newer than the repository main branch; never replace it with the old local relay.

Security fix: remove `|| !!c.run` from the `plausibleMove` allowWarp argument in the newer `server/relay.mjs`. Otherwise any player in an active mission can bypass movement checks. Keep one-time `c.allowWarp` only for server-authorized teleports. Add regression tests for the movement guard.

Validation: run `npm test`, `npm run build`, `cd server && npm test`, check WebSocket with multiple clients, and test mobile. Cloudflare Pages alone cannot host the Node WebSocket relay. The game remains a prototype until authenticated multiplayer, persistence, anti-cheat and deployment are verified.
