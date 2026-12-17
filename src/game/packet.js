import { validState } from './rules.js'
export function cleanState(m) {
  if (!validState(m)) return null
  return {
    x: m.x,
    z: m.z,
    angle: m.angle,
    name: m.name,
    gender:m.gender===1?1:0,school: m.school,
    hp: m.hp,
    speed: m.speed,
    attack: m.attack,
    kick: !!m.kick,
    crew: m.crew,
    mode: m.mode,
    team: m.team === 1 ? 1 : 0,
    cap: !!m.cap,
    bag: !!m.bag,
    ride: m.ride === 1 ? 1 : m.ride === 2 ? 2 : 0,
    model: typeof m.model === 'string' ? m.model.slice(0, 12) : '',
    outfit: [0, 1, 2, 3].includes(m.outfit) ? m.outfit : 0,
    hair: [0, 1, 2, 3, 4].includes(m.hair) ? m.hair : 0,
    headset: !!m.headset,
    held: typeof m.held === 'string' ? m.held.slice(0, 24) : '',
    chatId: Number.isSafeInteger(m.chatId) ? m.chatId : 0,
    text: typeof m.text === 'string' ? m.text.slice(0, 120) : '',
    vip: ['VIP', 'SuperVIP', 'HeadVIP'].includes(m.vip) ? m.vip : '',
    indoor: !!m.indoor,
    ranged: !!m.ranged,
    look:
      Array.isArray(m.look) && m.look.length === 8
        ? m.look.map((n, i) => (Number.isInteger(n) && n >= 0 && n < [5, 3, 3, 4, 2, 2, 2, 2][i] ? n : 0))
        : [0, 0, 0, 0, 0, 0, 0, 0],
    stamp: Number.isSafeInteger(m.stamp) ? m.stamp : 0,
    target: typeof m.target === 'string' ? m.target.slice(0, 80) : '',
    flag: Number.isInteger(m.flag) ? m.flag : -1,
    sale: typeof m.sale === 'string' ? m.sale.slice(0, 32) : '',
    buy: typeof m.buy === 'string' ? m.buy.slice(0, 80) : '',
    sold: typeof m.sold === 'string' ? m.sold.slice(0, 80) : '',
    item: typeof m.item === 'string' ? m.item.slice(0, 32) : '',
  }
}
