// NPC social simulation rules. Persist and validate all mutations on the MMO server.
export const RELATIONSHIP_TIERS = Object.freeze([
  { id: 'stranger', label: 'คนแปลกหน้า', min: 0 },
  { id: 'acquaintance', label: 'คนรู้จัก', min: 20 },
  { id: 'friend', label: 'เพื่อน', min: 45 },
  { id: 'close_friend', label: 'เพื่อนสนิท', min: 70 },
  { id: 'trusted', label: 'คนที่ไว้ใจ', min: 90 },
]);

export const NPC_TOPICS = Object.freeze([
  { id: 'introduction', label: 'ทำความรู้จัก', min: 0, stage: 'first_meeting' },
  { id: 'daily_life', label: 'ถามเรื่องชีวิตประจำวัน', min: 0, stage: 'acquaintance' },
  { id: 'city_news', label: 'ถามข่าวในเมือง', min: 0, stage: 'acquaintance' },
  { id: 'school', label: 'คุยเรื่องสถาบัน', min: 20, stage: 'acquaintance' },
  { id: 'hobbies', label: 'ถามงานอดิเรก', min: 20, stage: 'friend' },
  { id: 'personal_story', label: 'พูดคุยเรื่องส่วนตัว', min: 45, stage: 'friend' },
  { id: 'plans', label: 'ชวนวางแผนไปทำกิจกรรม', min: 45, stage: 'friend' },
  { id: 'secrets', label: 'ถามเรื่องที่ไม่เคยเล่าให้ใครฟัง', min: 70, stage: 'close_friend' },
  { id: 'promise', label: 'ให้คำมั่นว่าจะช่วยเหลือกัน', min: 90, stage: 'trusted' },
]);

const DIALOGUE = Object.freeze({
  introduction: [
    { id: 'polite', text: 'สวัสดี เราชื่ออะไรนะ? ยินดีที่ได้รู้จัก', delta: 8 },
    { id: 'curious', text: 'แถวนี้มีอะไรน่าสนใจบ้างเหรอ?', delta: 6 },
    { id: 'rude', text: 'หลบหน่อย อย่ามาขวางทาง', delta: -8 },
  ],
  daily_life: [
    { id: 'listen', text: 'ช่วงนี้เป็นยังไงบ้าง เล่าให้ฟังได้นะ', delta: 8 },
    { id: 'share', text: 'เราก็มีเรื่องคล้าย ๆ กันเหมือนกัน', delta: 6 },
    { id: 'dismiss', text: 'เรื่องแค่นี้เอง ไม่เห็นสำคัญ', delta: -7 },
  ],
  city_news: [
    { id: 'ask_more', text: 'จริงเหรอ แล้วเกิดอะไรขึ้นต่อ?', delta: 7 },
    { id: 'thank', text: 'ขอบใจที่เล่าให้ฟังนะ', delta: 6 },
    { id: 'gossip', text: 'เอาไปนินทาต่อแน่นอน', delta: -10 },
  ],
  school: [
    { id: 'respect', text: 'สถาบันนายมีเรื่องอะไรที่ภูมิใจบ้าง?', delta: 8 },
    { id: 'common', text: 'ถึงอยู่คนละกลุ่ม เราก็คุยกันได้', delta: 7 },
    { id: 'provoke', text: 'สถาบันนายสู้พวกเราไม่ได้หรอก', delta: -12 },
  ],
  hobbies: [
    { id: 'encourage', text: 'ฟังดูน่าสนุก ไว้สอนเราบ้างสิ', delta: 9 },
    { id: 'invite', text: 'วันหลังไปทำด้วยกันไหม?', delta: 8 },
    { id: 'mock', text: 'งานอดิเรกแบบนี้น่าเบื่อชะมัด', delta: -10 },
  ],
  personal_story: [
    { id: 'empathize', text: 'ขอบใจที่ไว้ใจเล่าให้ฟัง เราเข้าใจนะ', delta: 10 },
    { id: 'support', text: 'ถ้ามีอะไรให้ช่วย บอกเราได้เลย', delta: 9 },
    { id: 'interrupt', text: 'พอเถอะ เราไม่อยากฟัง', delta: -12 },
  ],
  plans: [
    { id: 'team_up', text: 'ไปทำภารกิจด้วยกันไหม?', delta: 9 },
    { id: 'suggest', text: 'ลองไปสำรวจพื้นที่ใหม่ด้วยกันดีไหม?', delta: 8 },
    { id: 'cancel', text: 'พูดไปงั้นแหละ ไม่ได้จะไปจริง', delta: -9 },
  ],
  secrets: [
    { id: 'keep_secret', text: 'เราจะเก็บเรื่องนี้ไว้ ไม่เอาไปบอกใคร', delta: 12 },
    { id: 'reassure', text: 'นายไม่ต้องรับมือเรื่องนี้คนเดียว', delta: 10 },
    { id: 'expose', text: 'เรื่องนี้ต้องเอาไปเล่าให้คนอื่นฟัง', delta: -18 },
  ],
  promise: [
    { id: 'loyal', text: 'ถ้าเดือดร้อน เราจะไม่ทิ้งนาย', delta: 10 },
    { id: 'honest', text: 'เราจะช่วยเท่าที่ทำได้และพูดกันตรง ๆ', delta: 8 },
    { id: 'use', text: 'สนิทกันไว้ เผื่อเราได้ประโยชน์', delta: -15 },
  ],
});

export const NPC_GIFTS = Object.freeze([
  { tier: 'acquaintance', item: 'local_snack', quantity: 1, label: 'ขนมจากร้านประจำ' },
  { tier: 'friend', item: 'first_aid_kit', quantity: 1, label: 'ชุดปฐมพยาบาล' },
  { tier: 'close_friend', item: 'rare_material_bundle', quantity: 1, label: 'ชุดวัตถุดิบหายาก' },
  { tier: 'trusted', item: 'personal_keepsake', quantity: 1, label: 'ของสำคัญจากเพื่อน' },
]);

export function createSocialState(seed = {}) {
  return {
    npcId: String(seed.npcId || ''),
    relationship: Math.max(0, Math.min(100, Number(seed.relationship) || 0)),
    met: Boolean(seed.met),
    conversationCount: Math.max(0, Number(seed.conversationCount) || 0),
    unlockedTopics: [...new Set(seed.unlockedTopics || ['introduction'])],
    claimedGifts: [...new Set(seed.claimedGifts || [])],
    lastConversationAt: Number(seed.lastConversationAt) || 0,
    lastHelpAt: Number(seed.lastHelpAt) || 0,
  };
}

export function relationshipTier(score) {
  return [...RELATIONSHIP_TIERS].reverse().find((tier) => score >= tier.min) || RELATIONSHIP_TIERS[0];
}

export function availableTopics(state) {
  const score = state.relationship || 0;
  return NPC_TOPICS.filter((topic) => score >= topic.min && state.unlockedTopics.includes(topic.id));
}

export function startNpcConversation(state, npcId, now = Date.now()) {
  if (state.npcId && state.npcId !== npcId) return { ok: false, reason: 'ข้อมูลความสัมพันธ์ไม่ตรงกับ NPC' };
  const next = createSocialState({ ...state, npcId, met: true });
  next.conversationCount += 1;
  next.lastConversationAt = now;
  if (!next.unlockedTopics.includes('daily_life')) next.unlockedTopics.push('daily_life', 'city_news');
  return { ok: true, state: next, topics: availableTopics(next) };
}

export function dialogueChoices(state, topicId) {
  if (!availableTopics(state).some((topic) => topic.id === topicId)) return [];
  return (DIALOGUE[topicId] || []).map(({ id, text }) => ({ id, text }));
}

export function chooseDialogue(state, topicId, choiceId, now = Date.now()) {
  const choices = DIALOGUE[topicId];
  if (!availableTopics(state).some((topic) => topic.id === topicId) || !choices) {
    return { ok: false, reason: 'หัวข้อนี้ยังไม่เปิดให้พูดคุย' };
  }
  const choice = choices.find((entry) => entry.id === choiceId);
  if (!choice) return { ok: false, reason: 'ไม่พบตัวเลือกบทสนทนา' };
  const next = createSocialState(state);
  next.relationship = Math.max(0, Math.min(100, next.relationship + choice.delta));
  next.lastConversationAt = now;
  const score = next.relationship;
  for (const topic of NPC_TOPICS) {
    if (score >= topic.min && !next.unlockedTopics.includes(topic.id)) next.unlockedTopics.push(topic.id);
  }
  return {
    ok: true,
    state: next,
    delta: choice.delta,
    tier: relationshipTier(next.relationship),
    topics: availableTopics(next),
    newlyUnlocked: next.unlockedTopics.filter((id) => !state.unlockedTopics.includes(id)),
  };
}

export function claimRelationshipGift(state) {
  const tier = relationshipTier(state.relationship);
  const gift = NPC_GIFTS.find((entry) => entry.tier === tier.id);
  if (!gift) return { ok: false, reason: 'ความสัมพันธ์ยังไม่ถึงระดับรับของขวัญ' };
  if (state.claimedGifts.includes(gift.tier)) return { ok: false, reason: 'รับของขวัญระดับนี้ไปแล้ว' };
  const next = createSocialState(state);
  next.claimedGifts.push(gift.tier);
  return { ok: true, state: next, gift };
}

// NPCs keep their own routines. They never autonomously follow the player.
export function npcAmbientDecision({ npc, playerNearby, currentlyTalking = false }) {
  if (currentlyTalking && playerNearby) return { action: 'face_player', followPlayer: false };
  if (npc?.routine === 'work') return { action: 'continue_work', followPlayer: false };
  if (npc?.routine === 'social') return { action: 'talk_to_nearby_npc', followPlayer: false };
  return { action: 'continue_routine', followPlayer: false };
}

export function requestNpcPhoneCall({ npc, state, hasPhone, now = Date.now(), cooldownMs = 60000 }) {
  if (!hasPhone) return { ok: false, reason: 'ต้องมีโทรศัพท์ก่อน' };
  if (npc?.kind !== 'classmate') return { ok: false, reason: 'ประชาชนทั่วไปไม่สามารถเรียกมาหาได้' };
  if (state.relationship < 45) return { ok: false, reason: 'ต้องสนิทกันระดับเพื่อนก่อน' };
  if (now - (state.lastConversationAt || 0) < 0) return { ok: false, reason: 'คำขอไม่ถูกต้อง' };
  if (now - (npc.lastSummonedAt || 0) < cooldownMs) return { ok: false, reason: 'เพื่อนยังติดธุระอยู่ ลองโทรหาใหม่ภายหลัง' };
  return { ok: true, action: 'travel_to_player', etaSeconds: 20, meetAt: 'near_player_safe_location' };
}

export function npcAllyAssist({ npc, state, playerUnderAttack, now = Date.now(), cooldownMs = 180000 }) {
  if (!playerUnderAttack) return { ok: false, reason: 'ยังไม่มีเหตุให้เข้าช่วย' };
  if (state.relationship < 70) return { ok: false, reason: 'ความสัมพันธ์ยังไม่แน่นแฟ้นพอ' };
  if (now - (state.lastHelpAt || 0) < cooldownMs) return { ok: false, reason: 'เพื่อนกำลังพักหลังช่วยเหลือครั้งก่อน' };
  return {
    ok: true,
    action: 'defensive_assist',
    npcId: npc.id,
    style: npc.kind === 'classmate' ? 'schoolmate_backup' : 'trusted_contact_backup',
    durationSeconds: 25,
  };
}
