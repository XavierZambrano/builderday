// Shared game contract: types used by the server (/api/cast), the arena UI and the animation engine,
// plus the rules. Claude only describes spells; these functions own every number.
// Safe to import from client components (no secrets, no Node APIs).

export const MAX_HP = 100;
export const MAX_MANA = 50;
export const MANA_REGEN = 15;
export const MAX_TURNS = 10;
export const MAX_SPELL_CHARS = 200;
export const MANA_PER_POWER = 4; // power 1–10 costs 4–40 mana

export const ARBITER_STRIKE = 5; // HP the Arbiter takes from a cheating caster

export const SHAPES =["projectile", "beam", "rain", "burst", "summon", "shield", "aura", "wave"] as const;
export const PARTICLES = ["sparks", "smoke", "bubbles", "shards", "leaves", "stars"] as const;
export const EFFECTS = ["damage", "heal", "shield", "stun"] as const;
export const MOODS = ["delighted", "neutral", "bored", "wrathful"] as const;

export type Shape = (typeof SHAPES)[number];
export type Particles = (typeof PARTICLES)[number];
export type Effect = (typeof EFFECTS)[number];
/** How the Arbiter reacts to the player's spell. `wrathful` = cheating, and triggers the strike. */
export type ArbiterMood = (typeof MOODS)[number];
export type Caster = "player" | "enemy";
export type DuelStatus = "active" | "won" | "lost" | "draw";

/** How a spell looks. The animation engine draws one routine per shape. */
export interface Visual {
  shape: Shape;
  colors: [string, string];
  glyph: string;
  particles: Particles;
  intensity: number; // 1–10
}

/** What Claude decides about one spell, before the rules are applied. */
export interface SpellJudgement {
  name: string;
  element: string;
  power: number; // 1–10
  effect: Effect;
  narration: string;
  fizzle_line: string; // used if the caster can't afford it
  cheat: boolean; // "I win", "he dies instantly", etc.
  visual: Visual;
}

/** A spell after the rules ran: what actually happened. Stored as turns.player_result / enemy_result. */
export interface SpellResult extends SpellJudgement {
  caster: Caster;
  mana_cost: number;
  fizzled: boolean;
  /** Damage dealt (after shields), HP healed, or shield points gained. */
  amount: number;
  /** Damage soaked by the target's shield. */
  blocked: number;
  /** HP the Arbiter struck from the caster (cheating spells only). */
  struck: number;
}

/** Mirrors the future `duels` table, plus a few in-play fields. */
export interface Duel {
  id: string;
  created_at: string;
  player_name: string;
  enemy_name: string;
  enemy_personality: string;
  player_hp: number;
  player_mana: number;
  enemy_hp: number;
  enemy_mana: number;
  turn: number; // turns completed so far
  status: DuelStatus;
  // In-play state (not table columns yet)
  player_shield: number;
  enemy_shield: number;
  player_stunned: boolean;
  enemy_stunned: boolean;
  /** Last few spells, so Claude can weaken repeats. */
  recent: { caster: Caster; text: string; name: string }[];
}

/** Mirrors the future `turns` table. */
export interface Turn {
  id: string;
  duel_id: string;
  turn_number: number;
  created_at: string;
  player_spell_text: string;
  arbiter_verdict: string;
  arbiter_mood: ArbiterMood;
  player_result: SpellResult;
  enemy_result: SpellResult | null; // null if the player won before the enemy could answer
}

export interface CastResponse {
  duel: Duel;
  turn: Turn;
  token: string;
}

// The rival wizards of the Proving Ground (see Lore in PLAN.md).
export const ENEMIES = [
  { name: "Grumbold the Mildew Mage", personality: "Grumpy, damp, complains about everything. Spell style: fungus, rot, swamps, rain." },
  { name: "Lady Vexa Thornwhistle", personality: "Haughty, speaks in rhymes. Spell style: thorns, wind, roses with teeth." },
  { name: "Professor Quillon Hux", personality: "Pedantic, corrects the apprentice's spell wording. Spell style: equations, arcane geometry, chalk." },
  { name: "Skrimble", personality: "Chaotic goblin apprentice, overexcited. Spell style: random, explosive, often half-backfires." },
  { name: "The Hollow Bishop", personality: "Ominous, speaks in riddles. Spell style: shadows, bells, candles, whispers." },
  { name: "Madame Pyra Flambé", personality: "Theatrical chef. Spell style: fire and food, flaming soufflés, boiling soup." },
];

export function newDuel(id: string, playerName = "Apprentice"): Duel {
  const enemy = ENEMIES[Math.floor(Math.random() * ENEMIES.length)];
  return {
    id,
    created_at: new Date().toISOString(),
    player_name: playerName.slice(0, 30) || "Apprentice",
    enemy_name: enemy.name,
    enemy_personality: enemy.personality,
    player_hp: MAX_HP,
    player_mana: MAX_MANA,
    enemy_hp: MAX_HP,
    enemy_mana: MAX_MANA,
    turn: 0,
    status: "active",
    player_shield: 0,
    enemy_shield: 0,
    player_stunned: false,
    enemy_stunned: false,
    recent: [],
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));
const HEX = /^#[0-9a-f]{6}$/i;

/** Clamp whatever Claude returned into valid ranges. */
export function sanitize(j: SpellJudgement): SpellJudgement {
  const power = clamp(j.power, 1, 10);
  const [c1, c2] = j.visual.colors ?? [];
  return {
    ...j,
    name: String(j.name).slice(0, 40),
    element: String(j.element).slice(0, 20),
    narration: String(j.narration).slice(0, 220),
    fizzle_line: String(j.fizzle_line).slice(0, 160),
    effect: EFFECTS.includes(j.effect) ? j.effect : "damage",
    power: j.cheat ? 1 : power,
    visual: {
      shape: SHAPES.includes(j.visual.shape) ? j.visual.shape : "projectile",
      particles: PARTICLES.includes(j.visual.particles) ? j.visual.particles : "sparks",
      colors: [HEX.test(c1) ? c1 : "#a78bfa", HEX.test(c2) ? c2 : "#f0abfc"],
      glyph: Array.from(String(j.visual.glyph || "✨"))[0] ?? "✨",
      intensity: j.cheat ? 1 : power,
    },
  };
}

type Side = { hp: "player_hp" | "enemy_hp"; mana: "player_mana" | "enemy_mana"; shield: "player_shield" | "enemy_shield"; stunned: "player_stunned" | "enemy_stunned" };
const SIDES: Record<Caster, Side> = {
  player: { hp: "player_hp", mana: "player_mana", shield: "player_shield", stunned: "player_stunned" },
  enemy: { hp: "enemy_hp", mana: "enemy_mana", shield: "enemy_shield", stunned: "enemy_stunned" },
};

/** Apply one spell to the duel (mutates `d`) and return what happened. */
export function resolveSpell(d: Duel, caster: Caster, judged: SpellJudgement): SpellResult {
  const j = sanitize(judged);
  const me = SIDES[caster];
  const them = SIDES[caster === "player" ? "enemy" : "player"];

  let power = j.power;
  if (d[me.stunned]) {
    power = Math.max(1, Math.ceil(power / 2));
    d[me.stunned] = false;
  }

  // Law 4, "No one writes the ending": cheating costs all mana, does nothing to the target,
  // and the Arbiter strikes the caster (never fatally).
  if (j.cheat) {
    const cost = d[me.mana];
    const struck = Math.min(ARBITER_STRIKE, d[me.hp] - 1);
    d[me.mana] = 0;
    d[me.hp] -= struck;
    return { ...j, power: 1, caster, mana_cost: cost, amount: 0, blocked: 0, struck, fizzled: false };
  }

  const cost = power * MANA_PER_POWER;
  const base = { ...j, power, caster, mana_cost: cost, amount: 0, blocked: 0, struck: 0 };

  if (cost > d[me.mana]) {
    return { ...base, mana_cost: 0, fizzled: true, visual: { ...j.visual, shape: "burst", particles: "smoke", intensity: 1 } };
  }
  d[me.mana] -= cost;
  const result: SpellResult = { ...base, fizzled: false };

  const hit = (raw: number) => {
    const blocked = Math.min(d[them.shield], raw);
    d[them.shield] -= blocked;
    const dealt = raw - blocked;
    d[them.hp] = Math.max(0, d[them.hp] - dealt);
    result.amount = dealt;
    result.blocked = blocked;
  };

  switch (j.effect) {
    case "damage":
      hit(power * 3);
      break;
    case "stun":
      hit(Math.round(power * 1.5));
      d[them.stunned] = true;
      break;
    case "heal": {
      const before = d[me.hp];
      d[me.hp] = Math.min(MAX_HP, d[me.hp] + Math.round(power * 2.5));
      result.amount = d[me.hp] - before;
      break;
    }
    case "shield":
      result.amount = power * 3;
      d[me.shield] = Math.min(40, d[me.shield] + result.amount);
      break;
  }
  return result;
}

/** Highest power the caster can afford right now (used to tell Claude what the enemy can cast). */
export function affordablePower(d: Duel, caster: Caster): number {
  return Math.min(10, Math.floor(d[SIDES[caster].mana] / MANA_PER_POWER));
}

/** End-of-turn bookkeeping: regen, turn count, winner. Mutates `d`. */
export function endTurn(d: Duel, spellText: string, player: SpellResult, enemy: SpellResult | null) {
  d.turn += 1;
  d.recent = [
    ...d.recent,
    { caster: "player" as const, text: spellText, name: player.name },
    ...(enemy ? [{ caster: "enemy" as const, text: enemy.narration, name: enemy.name }] : []),
  ].slice(-6);
  d.status = winner(d);
  if (d.status === "active") {
    d.player_mana = Math.min(MAX_MANA, d.player_mana + MANA_REGEN);
    d.enemy_mana = Math.min(MAX_MANA, d.enemy_mana + MANA_REGEN);
  }
}

export function winner(d: Duel): DuelStatus {
  if (d.player_hp <= 0 && d.enemy_hp <= 0) return "draw";
  if (d.enemy_hp <= 0) return "won";
  if (d.player_hp <= 0) return "lost";
  if (d.turn >= MAX_TURNS) {
    if (d.player_hp === d.enemy_hp) return "draw";
    return d.player_hp > d.enemy_hp ? "won" : "lost";
  }
  return "active";
}
