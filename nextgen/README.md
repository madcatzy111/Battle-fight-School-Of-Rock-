# Next Generation Workspace

พื้นที่พัฒนาใหม่ของ BATTLE FIGHT: SCHOOL OF ROCK

> สถานะปัจจุบัน: architecture bootstrap — ยังไม่ใช่ตัวเกมที่พร้อม deploy หรือเล่นได้

## เป้าหมายของโฟลเดอร์นี้

สร้าง client/runtime และโมดูลเกมใหม่โดยไม่รบกวนระบบเดิมที่ root ของ repository ใช้ทำงานอยู่

## โครงสร้างเป้าหมาย

```
nextgen/
  apps/
    client/              # React + Vite game client
    admin/               # Admin tools (later phase)
  packages/
    contracts/           # Shared protocol and schema contracts
    game-core/           # Deterministic gameplay rules
    world-runtime/       # World data, chunk streaming, collision
    character/           # Character state and appearance
    combat/              # Combat simulation and presentation
    vehicles/            # Vehicle control and state
    economy/             # Inventory, shops and economy contracts
    ui/                  # Shared mobile-first UI
  services/
    realtime/            # Cloudflare Worker / Durable Object service
  tests/
    integration/
    fixtures/
  docs/
    ARCHITECTURE.md
    MIGRATION.md
```

## Source of truth

- Account identity: Supabase Auth
- Persistent player data: Supabase with strict RLS and server-validated writes
- Real-time session and authoritative gameplay: Cloudflare Worker + Durable Objects
- World source assets: existing Blender 2.79b build scripts and existing GLB/world pack assets
- Client: renders state and sends input; it must not authoritatively grant rewards, money, items or combat outcomes

## Development rules

- Never put secrets in source control. Use environment variables and `.env.example`.
- Keep the current root application working until the new client has a tested migration path.
- Every module must have unit tests for rules and integration tests for network/storage boundaries.
- Keep asset references stable; validate GLB, world-pack schema and collision before changing world format.
- Use feature flags for staged migration.
- Do not claim a feature is complete until its acceptance tests pass.

See [Architecture](docs/ARCHITECTURE.md) and [Migration plan](docs/MIGRATION.md).
