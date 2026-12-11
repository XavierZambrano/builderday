# Wizard Duel — Build Plan

**Goal:** a wizard duel where the player can **cast anything** by typing a spell in plain words, and every spell plays out as an animation. Built in about 90 minutes with Next.js, Claude and Supabase, deployed on Vercel.

**Hard deadline:** at **minute 55**, the live site must be an attractive, playable preview. **People vote based on it.**

## Core idea

The player types any spell. **Claude is the referee:** it reads the spell, decides what it does, narrates it, and **describes how it should look**. The **game code keeps the numbers** (HP, mana, turns), so "I cast instant victory" can't break the game. The **animation engine** turns Claude's description into an on-screen effect.

## Decisions

| Decision | Choice |
|---|---|
| Opponent | **Computer wizard**, voiced by Claude. More players come later, if time allows. |
| Spell visuals | **"Big" 2D animations with WebGL (PixiJS)**, generated in code from Claude's visual description. Chosen over 3D (Three.js), which would mean fewer spell types and a simpler landing view by minute 55. No image generation, which is too slow per turn. |
| First impression | The landing view **plays a demo duel by itself** (attract mode), so voters see big spells right away. |
| Supabase | Added **after the minute-55 preview**. The game data is shaped like the future tables from the start, so moving it over is quick. |
| Multiplayer (later) | Supabase **Realtime** to send each turn to both players. |
| Claude model | `claude-opus-5-5` at **low effort**, for fast turns |

## How one turn works

1. The player types a spell (200 characters at most), e.g. *"I summon a swarm of burning bees that chase him"*.
2. The server sends Claude the duel's current state: both wizards' HP and mana, the last few spells, and the new spell.
3. Claude replies in a **fixed format** for both the player's spell and the enemy's counter-spell:
   - **Game result:** a name, an element, a power from 1 to 10, the mana it costs, its effect (damage, heal, shield or stun) and one line of narration.
   - **Visual description:** its shape, colors, an icon and how intense it is (see Art below).
4. The code checks the result: it caps the numbers, deducts mana, applies effects and checks for a winner.
5. **The animation plays** in order: the player's spell, then the enemy's counter-spell. After that, the HP and mana bars update and the turn is added to the battle log.

## Art and animation

### How "animate anything" works

There's no way to hand-draw every possible spell, so Claude **describes** each spell using a small set of building blocks, and one animation engine combines them. Every spell looks different, but it's all one system.

Claude picks:

| Field | Options | Example ("swarm of burning bees") |
|---|---|---|
| `shape` | `projectile` · `beam` · `rain` · `burst` · `summon` · `shield` · `aura` · `wave` | `summon` |
| `colors` | 2 hex colors | `#ff7a18`, `#ffd23f` |
| `glyph` | one emoji for the thing being cast | 🐝 |
| `particles` | `sparks` · `smoke` · `bubbles` · `shards` · `leaves` · `stars` | `sparks` |
| `intensity` | 1–10 (comes from power) | 7 |

Each **shape** is one animation routine. **Colors, glyph and particles** change how it looks, so 8 shapes × any colors × any emoji covers almost any spell. Examples:
- *Swarm of burning bees:* `summon` + 🐝 + orange sparks. Dozens of bees fly across the screen and swarm the enemy.
- *Frozen lance:* `projectile` + 🧊 + pale blue shards.
- *Shield of singing turtles:* `shield` + 🐢 + green bubbles.

### What's on screen

- **Arena:** a night sky made with CSS gradients, twinkling stars and a glowing ground line. No image files needed.
- **Two wizards** facing each other: simple SVG figures, the player on the left and the enemy on the right. They bob gently while idle, glow while charging a spell, and **flash and shake when hit**.
- **Spell layer:** a full-screen canvas on top of the arena, where the particles and effects are drawn.
- **Spell title card:** the spell's name pops up in big glowing text (e.g. **SWARM OF EMBER BEES**). Cheap to build and very striking.
- **Hit feedback:** floating damage numbers, **screen shake** scaled to power, and a brief color flash.
- **HP and mana bars** over each wizard, which slide smoothly when values change.
- **Spell input:** a glowing text field at the bottom. While Claude thinks, the player's wizard charges a spell and "channeling…" pulses, which hides the wait.

### "Big" level

- **Full-screen spells:** rain covers the whole sky, beams cross the entire arena, and bursts fill the screen.
- **Glowing particles,** up to several hundred on screen, with light blending so overlapping fire really glows.
- **Cinematic moment for power 8 or more:** the arena darkens, the spell's name slams onto the screen, the effect plays briefly in slow motion, then a white flash and heavy screen shake.
- **Knockback:** the hit wizard is thrown back and slides back into place.
- **Lingering marks:** scorch marks or frost on the ground that fade over a few seconds.
- **Charge-up:** the player's wizard glows brighter while Claude decides, then the spell bursts out the moment the answer arrives.
- **Size follows power,** so small spells stay small and big ones feel special.

### Landing view (first impression for voters)

The page has to grab people **at first sight** and explain itself in about 3 seconds:
- **Attract mode:** the arena is live behind the headline, with the two wizards **trading pre-written spells on a loop**, including one cinematic power-9 spell. These spells don't call Claude, so they cost nothing.
- A big headline: **"Cast anything."**
- **Example spell chips** the visitor can click to cast instantly, e.g. "🐝 burning bee swarm", "🌊 tidal wave of soup", "⚡ lightning that tells bad jokes".
- One clear button: **Start duel**.

### Tech

**2D, drawn with WebGL.** It gives the glowing, full-screen look without the time cost and risk of 3D.

| Library | Job |
|---|---|
| **PixiJS** | Draws spell effects with fast WebGL. Handles thousands of particles, and its light blending makes effects glow |
| **pixi-filters** | Bloom (glow halo) and flash effects |
| **GSAP** | Times each cast like a film scene, and slows everything down for the cinematic moment |
| **React + CSS** | Wizards, HP and mana bars, input, battle log, landing view |

Check that the versions work with this project's Next.js before installing, and read `node_modules/next/dist/docs/` first, as `AGENTS.md` asks.

**Three stacked layers:**
1. **Arena (React and CSS):** night sky, ground, SVG wizards, bars, spell input.
2. **Effects layer (PixiJS):** a see-through, full-screen canvas on top. Clicks pass through it to the input.
3. **Director (GSAP):** turns Claude's visual description into a sequence: **charge → launch → travel → impact → cinematic (power 8+) → aftermath**. The player's spell plays first, then the enemy's counter-spell. The HP and mana numbers update afterwards.

**Details:**
- **Emoji become sprites:** each emoji is drawn once into a small image, so hundreds of copies are cheap.
- **One clock for slow motion:** GSAP and PixiJS share a time source, so particles, wizards and shake all slow down together.
- **Particles are recycled** instead of created and deleted, which avoids stutters.
- **Lighter on phones:** fewer particles on small screens, and softer effects for people who've turned on "reduce motion".
- **Loads after the page appears:** PixiJS runs only in the browser, so the landing view appears instantly.
- **Safe fallback:** an unknown or broken visual description plays a generic magic burst instead of crashing.
- No external images; emoji are the spell art.

## Rules

- **Mana is the limit.** Stronger spells cost more. A spell the player can't afford **fizzles**, with a funny line and a sad puff of smoke.
- **Creativity is rewarded.** Vivid, specific spells get a bonus; vague ones ("big fireball") are weak.
- **Repeats get weaker.** Casting the same idea again loses power.
- **Cheating spells backfire.** "I win" or "he dies instantly" costs all your mana and does almost nothing.
- **Elements counter each other**, as Claude judges it (water beats fire, and so on).
- **Starting values:** 100 HP and 50 mana each, plus 15 mana regained per turn.
- **The duel ends** when a wizard reaches 0 HP, or after **10 turns** (most HP left wins).

## Data (shaped for Supabase)

**`duels`**
- `id`, `created_at`
- `player_name`, `enemy_name`, `enemy_personality`
- `player_hp`, `player_mana`, `enemy_hp`, `enemy_mana`
- `turn`, `status` (`active` / `won` / `lost` / `draw`)

**`turns`**
- `id`, `duel_id`, `turn_number`, `created_at`
- `player_spell_text`
- `player_result` (json, includes the visual description), `enemy_result` (json)

Only the server writes to Supabase. That needs the Supabase **secret key** (`SUPABASE_SECRET_KEY`) in `.env` and in Vercel. It must never be prefixed with `NEXT_PUBLIC_`.

## Protecting Claude credits

The site is public, and every turn costs money. **This must be in place before the minute-55 deploy**, because voters will play it.

- Spells are limited to 200 characters.
- Each duel is limited to 10 turns.
- A simple limit on duels per visitor.
- `/api/health` already works only on your own computer.

## Timeline

| Time | Work | Done |
|---|---|---|
| 0–15 min | `/api/cast` route: Claude prompt, reply format (game result + visual description), game rules, credit limits | ☐ |
| 15–25 min | Arena screen: sky, SVG wizards, HP and mana bars, spell input, battle log | ☐ |
| 25–45 min | Big animation engine: PixiJS layer, GSAP director, the 8 shapes, glow, cinematic moment, knockback, damage numbers | ☐ |
| 45–50 min | Landing view: attract-mode demo duel, headline, example spell chips, Start duel button, end screen | ☐ |
| 50–55 min | **Add `ANTHROPIC_API_KEY` to Vercel, push, test the live site → preview ready** | ☐ |
| 55–70 min | Supabase: create tables, save duels and turns | ☐ |
| 70–90 min | Polish (enemy personalities, sound) and stretch goals | ☐ |

If the animation engine runs late, cut shapes down to 4 (`projectile`, `beam`, `burst`, `summon`) rather than pushing back the minute-55 deploy. **Attract mode and the cinematic moment are the top visual priorities**, because they're what voters see first.

## If there's time left

1. **Hall of Spells:** a page listing the most creative spells, read from Supabase.
2. **Two-player duels:** a shareable duel link, with turns synced through Supabase Realtime.
3. **Sound:** a short sound effect per shape, generated in the browser.

## Already done

- [x] Next.js app with a "hello" page
- [x] Supabase and Claude connected (checked through `/api/health`)
- [x] GitHub repo: XavierZambrano/builderday (public)
- [x] Vercel: https://builderday-pearl.vercel.app, auto-deploys on push to `main`
- [x] Plan committed and pushed
