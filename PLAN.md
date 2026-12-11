# Wizard Duel — Build Plan

**Goal:** a wizard duel where the player can **cast anything** by typing a spell in plain words. Built in about 90 minutes with Next.js, Claude and Supabase, deployed on Vercel.

## Core idea

The player types any spell. **Claude is the referee:** it reads the spell, decides what it does and narrates it. The **game code keeps the numbers** (HP, mana, turns), so "I cast instant victory" can't break the game.

## Decisions

| Decision | Choice |
|---|---|
| Opponent | **Computer wizard**, voiced by Claude. More players come later, if time allows. |
| Supabase | Added **around minute 45**, once the duel works. The game data is shaped like the future tables from the start, so moving it over is quick. |
| Multiplayer (later) | Supabase **Realtime** to send each turn to both players. |
| Claude model | `claude-opus-5-5` at **low effort**, for fast turns |

## How one turn works

1. The player types a spell (200 characters at most), e.g. *"I summon a swarm of burning bees that chase him"*.
2. The server sends Claude the duel's current state: both wizards' HP and mana, the last few spells, and the new spell.
3. Claude replies in a **fixed format** with:
   - **The player's spell result:** a name, an element, a power from 1 to 10, the mana it costs, its effect (damage, heal, shield or stun) and one line of narration.
   - **The enemy's counter-spell**, in the same format. One call covers the whole turn, so the player waits only once.
4. The code checks the result: it caps the numbers, deducts mana, applies effects and checks for a winner.
5. The screen updates the HP and mana bars and adds the turn to the battle log.

## Rules

- **Mana is the limit.** Stronger spells cost more. A spell the player can't afford **fizzles**, with a funny line.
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
- `player_result` (json), `enemy_result` (json)

Only the server writes to Supabase. That needs the Supabase **secret key** (`SUPABASE_SECRET_KEY`) in `.env` and in Vercel. It must never be prefixed with `NEXT_PUBLIC_`.

## Protecting Claude credits

The site is public, and every turn costs money.

- Spells are limited to 200 characters.
- Each duel is limited to 10 turns.
- A simple limit on duels per visitor.
- `/api/health` already works only on your own computer.

## Timeline

| Time | Work | Done |
|---|---|---|
| 0–20 min | `/api/cast` route: Claude prompt, reply format, game rules | ☐ |
| 20–45 min | Duel screen: HP and mana bars, spell input, battle log, end screen | ☐ |
| 45–60 min | Supabase: create tables, save duels and turns | ☐ |
| 60–75 min | Polish: enemy personalities, "channeling…" loading text, styling | ☐ |
| 75–90 min | Add keys to Vercel, push to deploy, test, spare time | ☐ |

## If there's time left

1. **Hall of Spells:** a page listing the most creative spells, read from Supabase.
2. **Two-player duels:** a shareable duel link, with turns synced through Supabase Realtime.
3. **Effects:** screen shake on big hits, and colors by element.

## Already done

- [x] Next.js app with a "hello" page
- [x] Supabase and Claude connected (checked through `/api/health`)
- [x] GitHub repo: XavierZambrano/builderday (public)
- [x] Vercel: https://builderday-pearl.vercel.app, auto-deploys on push to `main`
