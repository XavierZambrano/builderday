import type { ArbiterMood, Caster, Effect, Particles, Shape, SpellResult } from "../../lib/game";

// Pre-written spells for attract mode on the landing view. They never call Claude, so they cost nothing.

type Demo = { spell: SpellResult; mood?: ArbiterMood };

function demo(caster: Caster, name: string, shape: Shape, glyph: string, colors: [string, string], particles: Particles, power: number, effect: Effect = "damage", mood?: ArbiterMood): Demo {
  return {
    mood,
    spell: {
      name, element: "arcane", power, effect, narration: "", fizzle_line: "", cheat: false,
      visual: { shape, colors, glyph, particles, intensity: power },
      caster, mana_cost: 0, fizzled: false, amount: power * 3, blocked: 0, struck: 0,
    },
  };
}

export const DEMO_SPELLS: Demo[] = [
  demo("player", "Swarm of Ember Bees", "summon", "🐝", ["#ff7a18", "#ffd23f"], "sparks", 7, "damage", "delighted"),
  demo("enemy", "Tidal Wave of Hot Soup", "wave", "🍲", ["#ff6b3d", "#ffd1a1"], "bubbles", 6),
  demo("player", "Lance of Singing Icicles", "projectile", "🧊", ["#9be7ff", "#e0f7ff"], "shards", 6, "damage", "neutral"),
  demo("enemy", "Rain of Biting Roses", "rain", "🌹", ["#e11d48", "#22c55e"], "leaves", 6),
  demo("player", "Meteor of Terrible Puns", "projectile", "☄️", ["#ff4d00", "#ffb347"], "sparks", 9, "damage", "delighted"),
  demo("enemy", "Shield of Singing Turtles", "shield", "🐢", ["#3ddc84", "#b6ffcf"], "bubbles", 5, "shield"),
  demo("player", "Lightning That Tells Bad Jokes", "beam", "⚡", ["#3ab0ff", "#d6f0ff"], "stars", 7, "damage", "neutral"),
  demo("enemy", "Exploding Chalk Equation", "burst", "📐", ["#f5f5f4", "#a78bfa"], "stars", 6),
];
