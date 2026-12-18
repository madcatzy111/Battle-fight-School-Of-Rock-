import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSocialState, startNpcConversation, dialogueChoices, chooseDialogue,
  relationshipTier, claimRelationshipGift, npcAmbientDecision,
  requestNpcPhoneCall, npcAllyAssist,
} from '../src/game/npc-social.js';

test('first meeting opens exactly three introduction choices', () => {
  const started = startNpcConversation(createSocialState(), 'npc-1', 1000);
  assert.equal(started.ok, true);
  assert.equal(dialogueChoices(started.state, 'introduction').length, 3);
});

test('dialogue changes relationship and unlocks topics by trust', () => {
  let state = startNpcConversation(createSocialState(), 'npc-1', 1000).state;
  for (let i = 0; i < 6; i++) {
    const result = chooseDialogue(state, 'introduction', 'polite', 2000 + i);
    assert.equal(result.ok, true);
    state = result.state;
  }
  assert.equal(relationshipTier(state.relationship).id, 'friend');
  assert.ok(state.unlockedTopics.includes('hobbies'));
  assert.ok(dialogueChoices(state, 'personal_story').length === 3);
});

test('gifts are tier-based and each tier can only be claimed once', () => {
  const state = createSocialState({ npcId: 'npc-1', relationship: 75 });
  const first = claimRelationshipGift(state);
  assert.equal(first.ok, true);
  assert.equal(first.gift.item, 'rare_material_bundle');
  assert.equal(claimRelationshipGift(first.state).ok, false);
});

test('NPC continues daily routine and never follows player by default', () => {
  const result = npcAmbientDecision({ npc: { routine: 'work' }, playerNearby: true });
  assert.equal(result.action, 'continue_work');
  assert.equal(result.followPlayer, false);
});

test('phone summon is restricted to close classmates with a phone', () => {
  const state = createSocialState({ relationship: 55, lastConversationAt: 0 });
  assert.equal(requestNpcPhoneCall({ npc: { id: 'citizen', kind: 'citizen' }, state, hasPhone: true, now: 100000 }).ok, false);
  assert.equal(requestNpcPhoneCall({ npc: { id: 'mate', kind: 'classmate' }, state, hasPhone: false, now: 100000 }).ok, false);
  assert.equal(requestNpcPhoneCall({ npc: { id: 'mate', kind: 'classmate' }, state, hasPhone: true, now: 100000 }).ok, true);
});

test('trusted NPC can defend player during a group attack', () => {
  const state = createSocialState({ relationship: 85, lastHelpAt: 0 });
  assert.equal(npcAllyAssist({ npc: { id: 'mate', kind: 'classmate' }, state, playerUnderAttack: true, now: 200000 }).ok, true);
  assert.equal(npcAllyAssist({ npc: { id: 'mate', kind: 'classmate' }, state, playerUnderAttack: false, now: 200000 }).ok, false);
});
