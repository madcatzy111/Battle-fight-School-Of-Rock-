# BATTLE FIGHT: SCHOOL OF ROCK — Next Generation

สถานะ: **เริ่มต้นโครงสร้างเวอร์ชันใหม่ (ยังไม่ใช่เกมที่พร้อมเล่น)**

เวอร์ชันนี้พัฒนาบน branch `next-generation` แยกจาก `main` เพื่อรักษาเวอร์ชันเดิมไว้เป็นแหล่งอ้างอิงและแหล่ง assets

## เป้าหมาย

สร้างเกม MMO RPG / RP-DM / Action Fighting ธีมโรงเรียนช่างกลไทย โดยปรับโครงสร้างระบบใหม่ให้แยกส่วน ทดสอบได้ โหลดโลกได้โดยไม่บล็อกหน้า Login และให้เซิร์ฟเวอร์เป็นผู้ตัดสินสถานะสำคัญของเกม

## สิ่งที่ต้องรักษา

- โลกขนาด 80×80 cells; ขนาด cell ตามสเปกเดิม 256 เมตร (พื้นที่เป้าหมายประมาณ 20.48×20.48 กม.)
- 8 เขตหลัก: Riverside City, Western City, Chinatown City, Boyaland, Country Tree, Fishing Jerry, School Of Rock และ Industrial District
- โมเดลและงานสร้างโลกเดิม เช่น `public/models/CityKit.glb`, `public/world/sor279.bin`, Blender 2.79b scripts และไฟล์ฉากเดิม
- ระบบบัญชี Supabase, โปรไฟล์/ตัวละคร, การแต่งตัว, Level/EXP, เงินและธนาคาร
- ระบบเดิน วิ่ง กระโดด ว่ายน้ำ กล้อง และ Mobile Controls
- ระบบต่อสู้ Combo, อาวุธ, ทักษะ, Stun, Critical, Fury และ Ultimate
- อาชีพ โรงเรียน การฝึก ภารกิจ NPC และ Boss
- ยานพาหนะ รถไฟ สถานี และระบบขนส่ง
- Inventory, Equipment, Shops, Economy และ Admin
- Dedicated Authoritative MMO Server ผ่าน Cloudflare Workers / Durable Objects และ WebSocket

## หลักการออกแบบ

1. **Login ไม่รอโหลดโลก** — Auth, Character Select และ World Boot เป็นคนละขั้นตอน
2. **World streaming ไม่บล็อกเกม** — โหลดพื้นที่เกิดก่อน แล้วค่อยเติม chunk รอบผู้เล่น
3. **Server authoritative** — เงิน ไอเท็ม HP/Damage ตำแหน่งสำคัญ การซื้อขาย และผลภารกิจต้องตรวจที่เซิร์ฟเวอร์
4. **Client เป็น presentation/input** — ห้ามให้ client เป็นผู้ตัดสินผล PvP หรือเศรษฐกิจ
5. **Feature modules** — แยก Account, World, Character, Combat, NPC, Vehicles, Inventory, Economy และ UI
6. **Asset continuity** — ใช้โมเดลเดิมต่อได้ ไม่สร้างเมืองทดแทนแบบลดคุณภาพหรือทำให้เขตหาย
7. **Mobile-first** — รองรับ Android/iOS, แนวตั้ง/แนวนอน และ touch controls
8. **Deploy แยก environment** — development/staging/production และตรวจ build ก่อนเผยแพร่

## ขอบเขตโครงสร้างใหม่

โค้ดเวอร์ชันใหม่จะอยู่ภายใต้ `nextgen/` โดยไม่ย้ายหรือลบโค้ดเดิมจนกว่าจะผ่านการตรวจสอบและทดสอบเทียบระบบ

## สถานะเริ่มต้น

- [x] สร้าง branch แยกจาก main
- [x] บันทึกข้อกำหนดและรายการระบบที่ต้องรักษา
- [ ] สร้าง Client application shell และ test baseline
- [ ] แยก Auth / Character flow
- [ ] แยก World Runtime และ non-blocking streaming
- [ ] เชื่อมระบบ Multiplayer กับ authoritative server
- [ ] ย้ายระบบ gameplay ทีละโมดูล
- [ ] ทดสอบ Android และ GitHub Pages
- [ ] เปิด staging preview ก่อนสลับใช้งานจริง

**ข้อควรทราบ:** การมีโค้ดหรือข้อมูลในเวอร์ชันเดิมไม่ได้แปลว่าระบบนั้นสมบูรณ์หรือผ่านการทดสอบแล้ว ทุกโมดูลต้องถูกตรวจและติดป้ายสถานะเป็น implemented, partial, planned หรือ verified ในระหว่างการย้ายระบบ