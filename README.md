[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zhuangxin456/best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zhuangxin456/best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Ember Isle — Survive the Nights

An original **3D** survival game for the make.fun bounty "Make the best survival game"
(best-survival-game-20261130-2200), rendered by a hand-written WebGL engine — no game
engine, no libraries, no build step. You wash ashore on a low-poly island at dawn with
empty pockets and a whole island to cross: 600 paces of meadow and pine forest, palm
beaches, a dry savanna, an inland lake, and a snow-capped mountain above it all.
What you become by nightfall is up to you.

## The game

- **Gather** wood, stone, berries and fiber by day — trees, rocks, berry bushes and
  fiber plants, each with its own yield and regrowth.
- **Hunt** the island's rabbits for raw meat; **cook** it at your campfire (F) — a
  cooked meal restores three times what berries do, and heals besides.
- **Mind the boars**: they graze the woods by day, charge anything that crowds them,
  and are worth three cuts of meat if you win.
- **Fish** the shores and the lake once you craft a rod — grilled fish is a meal that
  never asks you to chase it first.
- **Build** a camp before dark: campfire, wooden walls, a tent, spike traps that
  bite back, and a **bed** — sleep beside it after dark and skip the dangerous night
  entirely, at the cost of a hungry morning. Fires **burn fuel** — a starved fire is
  just stones, so feed it wood.
- **Craft** your way up: a stone axe (chop and fight twice as fast), a spear (a wolf
  dies in one thrust), a torch (your own pool of light; wolves will not close in),
  and bandages to close your wounds.
- **Survive the night**: wolf packs grow with every day. They fear firelight and
  torchlight, they chew through walls, and they are worth two cuts of meat each.
- **Explore**: somewhere inland, the people who came before you left a ring of
  standing stones and a chest that was never claimed. It is marked on no map.
- **Follow the gold objectives** — a nine-step campaign that teaches the whole game
  and pays out supplies — then free-survive as long as you can. Sprint on stamina,
  rest by the tent, and watch the hunger bar: it never stops ticking down.

## Play it

```
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.
No build step, no network requests: plain ES modules and WebGL.

- **WASD / arrows** move · **Shift** sprint · **drag the mouse** to look · **hold E** to gather
- **Space** jump · **hold E or hold left mouse** to gather · **click / J** swing your weapon
- **Q** eat · **F** cook / feed the fire / bandage · the bottom prompt always names your next move
- **1–4** build campfire / wall / tent / spike trap · **5–8** craft axe / spear / torch / bandage
- **V** (or the on-screen button) switch between **first and third person** · **M** mute

## How it is made

- `game/src/engine.js` — a hand-written WebGL renderer: one flat-shading shader with
  a directional sun, a cool sky-bounce fill, **real shadow mapping** (a depth pass from
  the sun's seat every frame), up to six point lights, and distance fog
- `game/src/models.js` — every object as flat-shaded geometry built from primitives:
  clustered pine crowns, banded birches, rabbits, the articulated survivor (separate
  arms and legs, so the walk cycle swings real limbs; what he holds is what he crafted)
- `game/src/world.js` — the simulation: seeded island generation, hunger, health and
  stamina, the day-night clock, gathering, hunting, cooking, fire fuel, crafting,
  spike traps, the objective chain, and wolf AI that fears light
- `game/src/main.js` — the orbit/first-person camera, the fixed-step loop, the HUD,
  title and game-over screens, and the staged screenshot scenes in `shots.js`

The island is dressed, not bare: hundreds of grass tufts, wildflowers and ferns,
shoreline foam and pebbles, drifting clouds, two far islets and a ring of snowy
mountains. The sun crosses the sky for real, so dawn, noon, dusk and night are four
different games of light on the same island — and the survivor alone is rendered a
shade brighter than the world, because he is the point of all of it.

## Screenshots

The four images in `screenshots/` are staged with the game's own rules (`shots.json`):
a real camp the wolves really fear, a real inventory, frozen at the right hour.
