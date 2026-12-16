import { getSupabase } from '../../lib/supabase';

export type AuthoritativePlayerState = {
  id: string;
  name: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  angle: number;
  school: number;
};

export type MmoPacket = {
  type: string;
  id?: string;
  state?: AuthoritativePlayerState;
  players?: Array<{ id: string; state: AuthoritativePlayerState }>;
  message?: string;
  [key: string]: unknown;
};

export type MmoConnection = {
  sendInput: (state: { x: number; z: number; angle?: number }) => void;
  close: () => void;
};

export async function connectToMmo(
  characterId: string,
  onPacket: (packet: MmoPacket) => void,
  onDisconnect: (reason: string) => void,
): Promise<{ connection: MmoConnection; initial: MmoPacket }> {
  const endpoint = import.meta.env.VITE_MMO_SERVER_URL as string | undefined;
  if (!endpoint) throw new Error('ยังไม่ได้กำหนด VITE_MMO_SERVER_URL สำหรับเซิร์ฟเวอร์ MMO');
  if (!/^wss:\/\//i.test(endpoint)) throw new Error('MMO endpoint ต้องใช้การเชื่อมต่อ WSS ที่ปลอดภัย');

  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  const token = data.session?.access_token;
  if (!token) throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');

  const socket = new WebSocket(endpoint);
  let settled = false;
  let heartbeat: number | undefined;
  let timeout: number | undefined;
  let initialPacket: MmoPacket | null = null;
  let intentionalClose = false;
  let activeToken = token;
  let authenticated = false;

  const cleanup = () => {
    if (heartbeat !== undefined) window.clearInterval(heartbeat);
    if (timeout !== undefined) window.clearTimeout(timeout);
  };

  const initial = await new Promise<MmoPacket>((resolve, reject) => {
    timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      socket.close(4000, 'Authentication timeout');
      reject(new Error('เชื่อมต่อเซิร์ฟเวอร์เกมเกินเวลา กรุณาลองอีกครั้ง'));
    }, 12000);

    socket.addEventListener('open', () => {
      // The Worker requests the auth packet after accepting the WebSocket.
    });
    socket.addEventListener('message', (event) => {
      let packet: MmoPacket;
      try { packet = JSON.parse(String(event.data)) as MmoPacket; }
      catch { return; }

      if (packet.type === 'auth_required') {
        socket.send(JSON.stringify({ type: 'auth', token, character_id: characterId }));
        return;
      }
      if (packet.type === 'auth_error') {
        if (!settled) {
          settled = true;
          cleanup();
          reject(new Error(packet.message || 'ยืนยันบัญชีเกมไม่สำเร็จ'));
        }
        return;
      }
      if (packet.type === 'auth_ok') {
        if (!settled) {
          settled = true;
          initialPacket = packet;
          authenticated = true;
          cleanup();
          resolve(packet);
          onPacket(packet);
        }
        return;
      }
      if (settled) onPacket(packet);
    });
    socket.addEventListener('error', () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('เชื่อมต่อเซิร์ฟเวอร์ MMO ไม่สำเร็จ ตรวจสอบ URL และการตั้งค่า Worker'));
      }
    });
    socket.addEventListener('close', (event) => {
      cleanup();
      if (!settled) {
        settled = true;
        reject(new Error(event.reason || 'เซิร์ฟเวอร์ปิดการเชื่อมต่อก่อนยืนยันตัวละคร'));
      } else if (authenticated && !intentionalClose) {
        onDisconnect(event.reason || 'การเชื่อมต่อกับเซิร์ฟเวอร์สิ้นสุดแล้ว');
      }
    });
  });

  heartbeat = window.setInterval(async () => {
    if (socket.readyState !== WebSocket.OPEN) return;
    try {
      const refreshed = await getSupabase().auth.getSession();
      const nextToken = refreshed.data.session?.access_token;
      if (nextToken && nextToken !== activeToken) {
        activeToken = nextToken;
        socket.send(JSON.stringify({ type: 'refresh', token: nextToken }));
        return;
      }
    } catch { /* Keep the current authenticated socket; the next cycle retries. */ }
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'heartbeat' }));
  }, 20000);

  const connection: MmoConnection = {
    sendInput(state) {
      if (socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({ type: 'input', state }));
    },
    close() {
      intentionalClose = true;
      cleanup();
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000, 'Client left game');
      }
    },
  };

  if (!initialPacket) throw new Error('เซิร์ฟเวอร์ไม่ส่งสถานะตัวละครเริ่มต้นกลับมา');
  return { connection, initial };
}
