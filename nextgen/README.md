# Next Generation Workspace

พื้นที่พัฒนาใหม่ของ BATTLE FIGHT: SCHOOL OF ROCK

> สถานะ: Alpha — Supabase Login/Register, Character list/create, Character Studio preview, authenticated MMO WebSocket session. ยังไม่ใช่เกม 3D ที่พร้อมเล่น

## เปิด Client ใหม่ในเครื่อง

1. เข้าโฟลเดอร์ `nextgen/apps/client`
2. คัดลอก `.env.example` เป็น `.env.local`
3. ตั้งค่าตัวแปร:
   - `VITE_SUPABASE_URL` = URL โปรเจกต์ Supabase
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable/anon key เท่านั้น
   - `VITE_MMO_SERVER_URL` = URL WSS ของ Cloudflare Worker
   - `VITE_WORLD_PACK_URL` = URL world pack เดิม (ค่าเริ่มต้นชี้ไปยัง GitHub Pages asset root)
4. ติดตั้งและเปิดโปรเจกต์:

```bash
npm install
npm run dev
```

ตรวจสอบก่อนส่งขึ้น GitHub:

```bash
npm run typecheck
npm run build
```

ห้ามใส่ Supabase Service Role Key หรือ secret ของ Worker ในตัวแปรที่ขึ้นต้นด้วย `VITE_` เพราะจะถูกส่งไปยัง Browser

## ระบบที่มีใน Client ตอนนี้

- หน้า Login / Register ด้วย Supabase Auth
- กู้คืน session เดิมและ sign out
- ส่งลิงก์รีเซ็ตรหัสผ่าน
- แสดงรายการตัวละครจากตาราง `characters` ของผู้เล่นที่เข้าสู่ระบบ
- สร้างตัวละครผ่าน Supabase Edge Function `game-control`
- Character Studio ปรับเพศ ทรงผม สีผม สีผิว ชุด และสีชุด พร้อมโมเดล Preview 3D ชั่วคราว
- บันทึกรูปลักษณ์ผ่าน Edge Function โดยตรวจสอบเจ้าของตัวละครและ whitelist ค่า
- เชื่อม WebSocket ไปยัง Dedicated MMO Worker หลังผู้เล่นกดเข้าเมืองเท่านั้น
- ใช้ 80×80 world pack และ `createView` renderer เดิมร่วมกับระบบ stream รอบจุดเกิด ไม่สร้างแผนที่จำลองทับของเดิม
- เริ่ม render ตัวละครด้วย human rig/pose ที่มีอยู่ใน world pack และเติม spawn district แบบ asynchronous; พื้นที่อื่นโหลดเมื่อผู้เล่นเดินออกห่าง
- ส่ง input การเดินจากคีย์บอร์ด/ปุ่มมือถือไปยัง Worker และรับตำแหน่งที่เซิร์ฟเวอร์ตรวจสอบกลับมา
- Worker ตรวจสอบ JWT และยืนยัน character_id ที่ผู้เล่นเลือก แทนการสุ่มเลือกตัวละครล่าสุด
- Durable Object ส่งสถานะตัวละครเริ่มต้น และ heartbeat สำหรับ player session
- หน้า Login ไม่รอโหลด 3D renderer หรือแผนที่
- Session restore มี timeout เพื่อไม่ให้หน้าจอค้างแบบไม่สิ้นสุด
- หากยังไม่ตั้งค่า Supabase จะแสดงวิธีตั้งค่าแทนการเกิดหน้าว่าง

## สิ่งที่ยังไม่เปิดใช้งาน

- ผูก Character Studio preview mannequin ให้เป็น rig เดียวกับโมเดลในเกม (ตัวละครในโลกใช้ human rig เดิมแล้ว)
- เชื่อมต่อและทดสอบฉาก 3D บน GitHub Pages/Android จริง (ยังไม่ทดสอบ live)
- ปรับปรุง chunk scheduler และการสตรีมพื้นที่ไกลเพิ่มเติม
- ระบบต่อสู้ อาวุธ ยานพาหนะ NPC ภารกิจ และเศรษฐกิจใน runtime ใหม่
- Deploy Preview ของ Client ใหม่ และทดสอบการเชื่อมต่อ Supabase/Worker จริง

## เป้าหมายโครงสร้าง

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
