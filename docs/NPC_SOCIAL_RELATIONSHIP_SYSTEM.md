# NPC Social & Relationship System

## Player-facing loop
- NPCs retain daily routines and do not follow the player automatically.
- Interacting starts a conversation with exactly three choices for each available topic.
- Dialogue choices change a 0–100 relationship meter and unlock deeper topics.
- Relationship tiers: stranger, acquaintance, friend, close friend, trusted.
- Tier rewards are claimable once per tier: local snack, first-aid kit, rare materials, keepsake.
- NPCs only respond to phone summons when they are classmates, the player owns a phone, and relationship is at least Friend. Ordinary citizens cannot be summoned.
- Trusted NPCs may provide short defensive assistance when the player is under attack, subject to a cooldown.

## Topic progression
Introduction -> daily life / city news -> school -> hobbies / personal stories / shared plans -> secrets -> promises.

## Integration and security
This is a pure gameplay rules module plus tests. It is not yet wired to 3D NPC interactions, phone UI, relationship HUD, animation, or persistent database records. Online relationship changes, gifts, summon cooldowns, and ally assistance must be validated and persisted by the authoritative MMO server; do not trust client state or award inventory from the browser.
