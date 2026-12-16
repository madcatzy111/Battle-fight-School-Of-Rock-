const preservedSystems = [
  'โลก 80×80 และ 8 เขตหลัก',
  'ตัวละครและการปรับแต่ง',
  'ต่อสู้ Combo และระบบอาวุธ',
  'โรงเรียน อาชีพ ภารกิจ และ NPC',
  'ยานพาหนะและระบบขนส่ง',
  'Inventory ร้านค้า และเศรษฐกิจ',
  'Dedicated Authoritative MMO Server',
];

export default function App() {
  return (
    <main className="shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <div className="brand-mark">BF</div>
        <div className="brand-copy">
          <span className="eyebrow">MADCATZYAPP.INC PRESENTS</span>
          <strong>BATTLE FIGHT</strong>
          <span className="subtitle">SCHOOL OF ROCK · NEXT GENERATION</span>
        </div>
        <span className="version">v1.0 ALPHA</span>
      </header>

      <section className="hero">
        <p className="kicker">A NEW GENERATION BEGINS</p>
        <h1>เมืองของเรา<br /><span>กติกาของเรา</span></h1>
        <p className="intro">
          โปรเจกต์เวอร์ชันใหม่กำลังเริ่มต้น โดยรักษาโลก ตัวละคร และระบบเกมที่สร้างไว้
          พร้อมแยกโครงสร้างใหม่เพื่อให้ Login และการเข้าโลกทำงานเป็นอิสระต่อกัน
        </p>
        <div className="status-panel" role="status" aria-live="polite">
          <span className="status-dot" />
          <div>
            <strong>กำลังเตรียมระบบเวอร์ชันใหม่</strong>
            <p>หน้านี้เป็น Client Foundation เท่านั้น ยังไม่เชื่อม Login หรือเปิดเกมจริง</p>
          </div>
        </div>
      </section>

      <section className="systems" aria-labelledby="systems-title">
        <div className="section-heading">
          <span className="kicker">PRESERVE THE WORLD</span>
          <h2 id="systems-title">ระบบหลักที่จะนำมาพัฒนาต่อ</h2>
        </div>
        <div className="system-grid">
          {preservedSystems.map((system, index) => (
            <article className="system-card" key={system}>
              <span className="system-index">{String(index + 1).padStart(2, '0')}</span>
              <strong>{system}</strong>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>POWERED BY MADCATZYAPP.INC</span>
        <span>BUILDING THE NEXT GENERATION</span>
      </footer>
    </main>
  );
}
