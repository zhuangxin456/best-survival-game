// The island simulation: the survivor on a heightfield, hunger and health, the day-night
// clock, gathering, building (campfire, wall, tent) and the wolves that fear firelight.
// Pure simulation — no drawing, no DOM — stepped at a fixed rate by main.js.

import { makeRandom, range } from './random.js';
import { ISLAND, makeIsland } from './models.js';

export const EVENT_OVER = 1;
export const EVENT_DAY = 2;

export const CYCLE_SECONDS = 240;
export const PHASE = { dusk: 0.52, night: 0.64, dawn: 0.94 };

export const COSTS = {
  campfire: { wood: 5, stone: 2, label: 'Campfire' },
  wall: { wood: 3, stone: 0, label: 'Wooden wall' },
  tent: { wood: 6, stone: 2, label: 'Tent' },
  spikes: { wood: 4, stone: 2, label: 'Spike trap' },
  bed: { wood: 6, stone: 0, fiber: 4, label: 'Bed' },
};

/** Crafting recipes: tools are permanent, the bandage is a consumable that stacks. */
export const RECIPES = {
  axe: { wood: 2, stone: 3, fiber: 0, label: 'Stone axe', hint: 'Chop and fight twice as fast' },
  spear: { wood: 4, stone: 2, fiber: 2, label: 'Spear', hint: 'Long reach, kills a wolf in one thrust' },
  torch: { wood: 2, stone: 0, fiber: 1, label: 'Torch', hint: 'Light at night; wolves keep their distance' },
  bandage: { wood: 0, stone: 0, fiber: 3, label: 'Bandage', hint: 'Use with F to heal 35' },
  rod: { wood: 3, stone: 0, fiber: 2, label: 'Fishing rod', hint: 'Click at any shore to fish' },
};

export const FIRE_START_FUEL = 150;

/** The day-by-day objectives: a gentle campaign that teaches the whole game, then lets go. */
export const QUESTS = [
  { text: 'Gather 6 wood', done: (w) => w.stats.wood >= 6, reward: 'berries', rewardText: '+2 berries' },
  { text: 'Build a campfire', done: (w) => w.built.some((b) => b.kind === 'campfire'), reward: 'hunger', rewardText: 'a hot meal (+30 hunger)' },
  { text: 'Craft the stone axe (key 5)', done: (w) => w.tools.axe, reward: 'fiber', rewardText: '+3 fiber' },
  { text: 'Cook meat or a fish at the fire (F)', done: (w) => w.stats.cooked >= 1, reward: 'cooked', rewardText: '+1 cooked meat' },
  { text: 'Craft a rod (9) and catch a fish', done: (w) => w.stats.fished >= 1, reward: 'berries', rewardText: '+2 berries' },
  { text: 'Build a tent or a spike trap', done: (w) => w.built.some((b) => b.kind === 'tent' || b.kind === 'spikes'), reward: 'bandage', rewardText: '+1 bandage' },
  { text: 'Build a bed (0) and sleep a night away', done: (w) => w.stats.slept >= 1, reward: 'hunger', rewardText: 'a hot meal (+30 hunger)' },
  { text: 'Find the ancient ruins and open the chest', done: (w) => w.stats.ruins >= 1, reward: 'bandage', rewardText: '+1 bandage' },
  { text: 'Slay 2 wolves', done: (w) => w.stats.wolvesDown >= 2, reward: 'health', rewardText: '+40 health' },
];

const PLAYER = {
  speed: 7.4,
  reach: 3.1,
  maxHealth: 100,
  maxHunger: 100,
  hungerRate: 0.3,
  starveRate: 2.2,
  fireRegen: 1.7,
  tentRegen: 2.4,
  gatherTime: 0.55,
  attackTime: 0.34,
  attackDamage: 16,
  hurtCooldown: 0.7,
};

const WOLF = { speed: 5.6, hp: 32, damage: 9, biteCooldown: 0.95, fireFear: 8.5, maxNight: 6, spawnEvery: 5 };

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function dist2d(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

export class World {
  constructor(seed) {
    this.rand = makeRandom(seed);
    const island = makeIsland(this.rand);
    this.heightAt = island.heightAt;
    this.islandGeo = island.geo;
    this.reset(seed);
  }

  reset(seed) {
    // NEVER rebuild the island here. The renderer uploads the constructor's island mesh
    // once; if reset swapped in a differently-bumped heightAt, the survivor would walk
    // on invisible ground — sinking half into hills the eye cannot see (a real bug a
    // playtester caught). Layouts reshuffle per run; the terrain itself is eternal.
    if (seed !== undefined) this.rand = makeRandom(seed);
    const rand = this.rand;
    this.time = 0.07;
    this.day = 1;
    this.over = false;
    this.player = {
      x: 4, z: -2, heading: Math.PI, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, // spawn (xin): open meadow, a big pine behind-left
      hurtT: 0, gatherT: 0, gatherTarget: null, attackT: 0, swing: 0, walk: 0, moving: false,
      stamina: 100, sprinting: false, useT: 0, airY: 0, vy: 0, fishT: 0, graceT: 0, sleeping: false, sleepT: 0, sleepJumped: false,
    };
    this.inv = { wood: 0, stone: 0, berries: 0, fiber: 0, meat: 0, cooked: 0, bandages: 0, fish: 0, cookedFish: 0 };
    this.tools = { axe: false, spear: false, torch: false, rod: false };
    this.torchCharge = 0; // seconds of light left in the carried torch (xin: 15s, then it is spent)
    this.relic = false; // the Sun Sigil, the ruins chest's special treasure (xin)
    this.stats = { gathered: 0, built: 0, wolvesDown: 0, wood: 0, stone: 0, hunted: 0, cooked: 0, crafted: 0, fished: 0, slept: 0, ruins: 0 };
    this.questIdx = 0;
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.fibers = [];
    this.rabbits = [];
    this.rabbitT = 4;
    this.boars = [];
    this.boarT = 6;
    for (let i = 0; i < 6; i += 1) this.spawnBoar();
    // Somewhere out there, the people who came before left a stone circle and a chest.
    this.ruins = null;
    for (let tries = 0; tries < 80 && !this.ruins; tries += 1) {
      const a = rand() * Math.PI * 2;
      const d = 120 + rand() * 95;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const h = this.heightAt(x, z);
      if (h > 1.8 && h < 4.6) this.ruins = { x, z, opened: false };
    }
    if (!this.ruins) this.ruins = { x: 40, z: -60, opened: false };
    this.wolves = [];
    this.built = [];
    this.spawnT = 5;
    this.fx = [];
    this.message = '';
    this.messageT = 0;

    // One shared exclusion list for every scatter pass: no tree inside a rock, no bush
    // inside a tree. Models overlapping each other read as broken geometry (穿模).
    const taken = [{ x: -1.5, z: 4 }]; // reserved: the hero pine behind the spawn (pushed into trees below)
    const place = (minH, maxH, clearR) => {
      for (let tries = 0; tries < 40; tries += 1) {
        const a = rand() * Math.PI * 2;
        const d = 6 + rand() * (ISLAND.radius - 14);
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        const h = this.heightAt(x, z);
        if (h < minH || h > maxH) continue;
        if (dist2d(x, z, 4, -2) < clearR) continue;
        if (taken.some((t) => dist2d(x, z, t.x, t.z) < 1.8)) continue;
        taken.push({ x, z });
        return { x, z };
      }
      return null;
    };
    // Forests clump: most trees grow in groves around a handful of centres, the rest
    // scatter — an island of uniform confetti reads as a garden, not a wilderness.
    const forests = [];
    for (let i = 0; i < 14; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = 30 + rand() * 215;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const h = this.heightAt(x, z);
      if (h > 0.9 && h < 5.6) forests.push({ x, z });
    }
    const placeTree = () => {
      if (forests.length && rand() < 0.55) {
        const c = forests[Math.floor(rand() * forests.length)];
        const x = c.x + (rand() + rand() - 1) * 27;
        const z = c.z + (rand() + rand() - 1) * 27;
        const h = this.heightAt(x, z);
        if (h >= 0.8 && h <= 5.4 && dist2d(x, z, 4, -2) >= 11 && !taken.some((t) => dist2d(x, z, t.x, t.z) < 1.8)) {
          taken.push({ x, z });
          return { x, z };
        }
        return null;
      }
      return place(0.8, 5.4, 11); // trees keep 11m off the spawn: the opening view (and the camera lane behind him) stays open
    };
    for (let i = 0; i < 650; i += 1) {
      const p = placeTree();
      if (p) { const r = rand(); this.trees.push({ ...p, kind: r < 0.34 ? 'pine' : r < 0.52 ? 'pineB' : r < 0.68 ? 'birch' : 'leaf', hp: 3, scale: range(rand, 0.85, 1.3), rot: rand() * Math.PI * 2, gone: false, wobble: 0 }); }
    }
    for (let i = 0; i < 80; i += 1) {
      const p = place(0.35, 0.95, 5);
      if (p) this.trees.push({ ...p, kind: 'palm', hp: 2, scale: range(rand, 0.9, 1.25), rot: rand() * Math.PI * 2, gone: false, wobble: 0 });
    }
    // The hero pine: spawn faces north (-z), so this stands right behind him (xin asked for a tree at his back).
    this.trees.push({ x: -1.5, z: 4, kind: 'pine', hp: 3, scale: 1.35, rot: 0.7, gone: false, wobble: 0 });
    for (let i = 0; i < 240; i += 1) {
      const p = place(0.6, 5.8, 5);
      if (p) this.rocks.push({ ...p, hp: 3, scale: range(rand, 0.8, 1.5), rot: rand() * Math.PI * 2, gone: false, wobble: 0, mossy: rand() < 0.4 });
    }
    // The high country carries its own MINEABLE boulders (xin: the slope rocks
    // were pure scenery and would not interact). Above the snow line they wear
    // white caps (snowy) so the mineable ones read the same as the scenery did.
    for (let i = 0; i < 130; i += 1) {
      const p = place(4.6, 9.6, 5);
      if (p) this.rocks.push({ ...p, hp: 3, scale: range(rand, 0.9, 1.7), rot: rand() * Math.PI * 2, gone: false, wobble: 0, mossy: false });
    }
    for (let i = 0; i < 50; i += 1) {
      const p = place(9.7, 14.5, 5);
      if (p) this.rocks.push({ ...p, hp: 3, scale: range(rand, 0.9, 1.8), rot: rand() * Math.PI * 2, gone: false, wobble: 0, mossy: false, snowy: true });
    }
    for (let i = 0; i < 210; i += 1) {
      const p = place(0.8, 4.6, 4);
      if (p) this.bushes.push({ ...p, berries: true, regrow: 0, rot: rand() * Math.PI * 2 });
    }
    for (let i = 0; i < 190; i += 1) {
      const p = place(0.9, 4.8, 4);
      if (p) this.fibers.push({ ...p, ready: true, regrow: 0, rot: rand() * Math.PI * 2 });
    }
    for (let i = 0; i < 14; i += 1) {
      const p = place(0.7, 4.4, 9);
      if (p) this.rabbits.push({ ...p, hp: 20, heading: rand() * Math.PI * 2, hopT: range(rand, 0, 1.6), hop: 0, hurtT: 0 });
    }
  }

  /** The best weapon in hand decides damage and reach: spear > stone axe > bare hands. */
  weapon() {
    if (this.tools.spear) return { damage: 40, reach: 4.4, name: 'spear' };
    if (this.tools.axe) return { damage: 26, reach: 3.6, name: 'axe' };
    return { damage: PLAYER.attackDamage, reach: 3.4, name: 'hands' };
  }

  torchLit() { return this.tools.torch && this.darkness() > 0.25; }

  fireLit(b) { return b.kind === 'campfire' && b.fuel > 0; }

  craft(id) {
    const r = RECIPES[id];
    if (!r) return false;
    if (id !== 'bandage' && this.tools[id]) { this.say(`You already carry a ${r.label.toLowerCase()}.`); return false; }
    if (this.inv.wood < r.wood || this.inv.stone < r.stone || this.inv.fiber < r.fiber) {
      this.say(`Not enough for a ${r.label.toLowerCase()}: needs ${r.wood} wood, ${r.stone} stone, ${r.fiber} fiber.`);
      return false;
    }
    this.inv.wood -= r.wood;
    this.inv.stone -= r.stone;
    this.inv.fiber -= r.fiber;
    if (id === 'bandage') this.inv.bandages += 1;
    else { this.tools[id] = true; if (id === 'torch') this.torchCharge = 15; }
    this.stats.crafted += 1;
    this.say(`${r.label} crafted. ${r.hint}.`);
    return true;
  }

  /** F key, context by what is at hand: cook at a lit fire, feed a dying one, bandage a wound. */
  use() {
    const p = this.player;
    if (p.useT > 0) return false;
    if (this.ruins && !this.ruins.opened && dist2d(p.x, p.z, this.ruins.x, this.ruins.z) < 3.8) {
      p.useT = 0.8;
      this.ruins.opened = true;
      this.stats.ruins = 1;
      this.inv.cooked += 1;
      this.inv.bandages += 1;
      this.addItem('fiber', 3);
      this.relic = true;
      this.say('The chest creaks open: +1 cooked meat, +1 bandage, +3 fiber — and the ☀️ SUN SIGIL, treasure of the old survivors: wolves will not come near its bearer, and it glows in the dark.');
      return true;
    }
    const bed = this.built.find((b) => b.kind === 'bed' && dist2d(p.x, p.z, b.x, b.z) < 3.2);
    if (bed && this.darkness() > 0.3) {
      p.x = bed.x;
      p.z = bed.z;
      p.heading = bed.rot;
      p.sleeping = true;
      p.sleepT = 0;
      p.sleepJumped = false;
      this.say('You lie down on the bed and close your eyes…');
      return true;
    }
    const fire = this.built.find((b) => b.kind === 'campfire' && dist2d(p.x, p.z, b.x, b.z) < 3.4);
    if (fire && this.fireLit(fire) && this.inv.meat > 0) {
      p.useT = 0.8;
      this.inv.meat -= 1;
      this.inv.cooked += 1;
      this.stats.cooked += 1;
      this.say('Meat cooked over the fire. Eat it with Q: +55 hunger, +12 health.');
      return true;
    }
    if (fire && this.fireLit(fire) && this.inv.fish > 0) {
      p.useT = 0.8;
      this.inv.fish -= 1;
      this.inv.cookedFish += 1;
      this.stats.cooked += 1;
      this.say('Fish grilled over the fire. Eat it with Q: +48 hunger, +8 health.');
      return true;
    }
    if (fire && this.inv.wood > 0) {
      p.useT = 0.5;
      this.inv.wood -= 1;
      fire.fuel += 60;
      this.say(`Fire fed (+60s). The flames stand back up.`);
      return true;
    }
    if (this.inv.bandages > 0 && p.health < PLAYER.maxHealth - 5) {
      p.useT = 0.8;
      this.inv.bandages -= 1;
      p.health = clamp(p.health + 35, 0, PLAYER.maxHealth);
      this.say('Bandaged. +35 health.');
      return true;
    }
    if (fire && !this.fireLit(fire)) this.say('The fire is out — feed it wood with F.');
    return false;
  }

  isNight() { return this.time >= PHASE.night && this.time < PHASE.dawn; }

  darkness() {
    const t = this.time;
    if (t < PHASE.dusk) return 0;
    if (t < PHASE.night) return (t - PHASE.dusk) / (PHASE.night - PHASE.dusk);
    if (t < PHASE.dawn) return 1;
    return 1 - (t - PHASE.dawn) / (1 - PHASE.dawn);
  }

  phaseLabel() {
    const t = this.time;
    if (t < PHASE.dusk) return 'Day';
    if (t < PHASE.night) return 'Dusk';
    if (t < PHASE.dawn) return 'Night';
    return 'Dawn';
  }

  say(text, seconds = 2.8) { this.message = text; this.messageT = seconds; }

  addItem(kind, n) {
    this.inv[kind] += n;
    this.stats.gathered += n;
    if (kind === 'wood') this.stats.wood += n;
    if (kind === 'stone') this.stats.stone += n;
  }

  groundY(x, z) { return this.heightAt(x, z); }

  nearestNode() {
    const p = this.player;
    let best = null;
    let bestD = PLAYER.reach;
    const consider = (node, kind) => {
      if (node.gone) return;
      if (kind === 'bush' && !node.berries) return;
      if (kind === 'fiber' && !node.ready) return;
      const d = dist2d(p.x, p.z, node.x, node.z);
      if (d < bestD) { bestD = d; best = { node, kind }; }
    };
    this.trees.forEach((n) => consider(n, 'tree'));
    this.rocks.forEach((n) => consider(n, 'rock'));
    this.bushes.forEach((n) => consider(n, 'bush'));
    this.fibers.forEach((n) => consider(n, 'fiber'));
    return best;
  }

  /** What the survivor is effectively aiming at: the nearest gatherable he is roughly
   *  facing (or standing on top of). Drives the on-screen prompt and highlight, so a new
   *  player can SEE that the world answers back before they ever press a key. */
  aimNode() {
    const hit = this.nearestNode();
    if (!hit) return null;
    const p = this.player;
    const d = dist2d(p.x, p.z, hit.node.x, hit.node.z);
    if (d < 1.5) return hit;
    const ang = Math.atan2(hit.node.x - p.x, hit.node.z - p.z);
    let diff = Math.abs(ang - p.heading);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff < 1.15 ? hit : null;
  }

  spawnBoar() {
    const p = this.player;
    for (let tries = 0; tries < 24; tries += 1) {
      const a = this.rand() * Math.PI * 2;
      const d = range(this.rand, 14, 30); // close enough to actually meet (xin found none)
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      const h = this.heightAt(x, z);
      if (h > 0.8 && h < 6.5) {
        this.boars.push({ x, z, hp: 42, heading: this.rand() * Math.PI * 2, hurtT: 0, wanderT: 0, chargeT: 0 });
        return;
      }
    }
  }

  // Wildlife that has wandered too far from the survivor quietly moves back into
  // his wider neighbourhood (xin played a long while without meeting a single
  // boar): the island stays alive around him wherever he goes.
  relocate(e, minD, maxD) {
    const p = this.player;
    for (let tries = 0; tries < 24; tries += 1) {
      const a = this.rand() * Math.PI * 2;
      const d = range(this.rand, minD, maxD);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      const h = this.heightAt(x, z);
      if (h > 0.8 && h < 6.5) { e.x = x; e.z = z; return; }
    }
  }

  /**
   * Is there fishable water just ahead of where he stands and faces? Forgiving
   * on purpose: the old test demanded near-seabed ground within 2.6 units, so
   * whole stretches of beach silently refused to fish. Standing IN the water
   * counts too, now that he can wade.
   */
  shoreAhead() {
    const p = this.player;
    if (p.inWater) return true;
    const sx = Math.sin(p.heading);
    const sz = Math.cos(p.heading);
    for (const d of [1.7, 2.6, 3.5]) {
      if (this.heightAt(p.x + sx * d, p.z + sz * d) < 0.22) return true;
    }
    return false;
  }

  /** Water close enough that a "step to the edge" hint is honest. */
  nearWater() {
    const p = this.player;
    if (p.inWater) return true;
    return this.heightAt(p.x + Math.sin(p.heading) * 5, p.z + Math.cos(p.heading) * 5) < 0.3;
  }

  /**
   * One cast resolves (xin: a catch gave NO feedback at all — the toast alone
   * was invisible in play). Now every cast splashes at the water point, and a
   * catch also pops a fish up in front of him, with the splash sound voiced
   * brighter in main/audio when final=true.
   */
  finishCast() {
    const p = this.player;
    const sx = Math.sin(p.heading);
    const sz = Math.cos(p.heading);
    const caught = this.rand() < 0.68;
    this.fx.push({ kind: 'splash', x: p.x + sx * 2.2, z: p.z + sz * 2.2, final: caught });
    if (caught) {
      this.addItem('fish', 1);
      this.stats.fished += 1;
      this.fx.push({ kind: 'catch', x: p.x + sx * 1.1, z: p.z + sz * 1.1, final: true });
      this.say('🐟 Caught a fish! +1 raw fish — cook it at the fire (F), eat with Q.');
    } else {
      this.say('It slipped off the hook... cast again.');
    }
  }

  build(kind) {
    const cost = COSTS[kind];
    if (!cost) return false;
    const fiberCost = cost.fiber || 0;
    if (this.inv.wood < cost.wood || this.inv.stone < cost.stone || this.inv.fiber < fiberCost) {
      this.say(`Not enough for a ${cost.label.toLowerCase()}: needs ${cost.wood} wood${cost.stone ? ` and ${cost.stone} stone` : ''}${fiberCost ? ` and ${fiberCost} fiber` : ''}.`);
      return false;
    }
    this.inv.wood -= cost.wood;
    this.inv.stone -= cost.stone;
    this.inv.fiber -= fiberCost;
    const p = this.player;
    const x = p.x + Math.sin(p.heading) * 2.6;
    const z = p.z + Math.cos(p.heading) * 2.6;
    this.built.push({ kind, x, z, rot: p.heading, hp: kind === 'wall' ? 60 : 9999, lit: 0, fuel: kind === 'campfire' ? FIRE_START_FUEL : 0, cool: 0 });
    this.stats.built += 1;
    this.say(`${cost.label} built.`);
    return true;
  }

  /**
   * A live wayfinding hint appended to the ruins objective (xin never found
   * the place): distance plus a bearing RELATIVE to where he faces, so it
   * works with no compass UI — turn until it says "straight ahead".
   */
  questHint() {
    const q = QUESTS[this.questIdx];
    if (!q || !q.text.includes('ruins') || !this.ruins || this.ruins.opened) return '';
    const p = this.player;
    const dx = this.ruins.x - p.x;
    const dz = this.ruins.z - p.z;
    const d = Math.round(Math.hypot(dx, dz));
    if (d < 14) return ' — you are close: look for the broken stone tower';
    let diff = Math.atan2(dx, dz) - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const a = Math.abs(diff);
    const where = a < 0.4 ? 'straight ahead of you' : a < 1.2 ? (diff > 0 ? 'ahead, to your right' : 'ahead, to your left') : a < 2.2 ? (diff > 0 ? 'to your right' : 'to your left') : 'behind you';
    return ` — the ruins lie ${d}m ${where}`;
  }

  /** The nearest of his own buildings within reach and roughly in front of him. */
  nearestBuilt() {
    const p = this.player;
    let bestB = null;
    let bestD = 3.4;
    for (const b of this.built) {
      const d = dist2d(p.x, p.z, b.x, b.z);
      if (d < bestD) { bestB = b; bestD = d; }
    }
    if (!bestB) return null;
    if (bestD < 1.6) return bestB;
    const ang = Math.atan2(bestB.x - p.x, bestB.z - p.z);
    let diff = Math.abs(ang - p.heading);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    return diff < 1.15 ? bestB : null;
  }

  /** What taking a building apart gives back: about half of each material. */
  refundText(kind) {
    const cost = COSTS[kind];
    if (!cost) return '';
    const parts = [];
    for (const k of ['wood', 'stone', 'fiber']) {
      const n = Math.round((cost[k] || 0) * 0.5);
      if (n > 0) parts.push(`+${n} ${k}`);
    }
    return parts.join(' · ');
  }

  /**
   * Recycle one of his own buildings (xin's feature): the building is gone for
   * good — never returned as an item — and about half of each raw material
   * comes back. The rest is lost in the taking apart.
   */
  dismantle() {
    const b = this.nearestBuilt();
    if (!b) return false;
    const cost = COSTS[b.kind];
    this.built.splice(this.built.indexOf(b), 1);
    for (const k of ['wood', 'stone', 'fiber']) {
      this.inv[k] += Math.round((cost[k] || 0) * 0.5);
    }
    this.say(`${cost.label} dismantled: ${this.refundText(b.kind)} back. The rest was lost.`);
    return true;
  }

  eat() {
    const p = this.player;
    if (p.hunger >= PLAYER.maxHunger - 1 && this.inv.cooked <= 0 && this.inv.cookedFish <= 0) { this.say('You are full. Save food for the night.'); return false; }
    if (this.inv.cookedFish > 0) {
      if (p.hunger >= PLAYER.maxHunger - 1 && p.health >= PLAYER.maxHealth - 8) { this.say('You are full and hale. Save the fish.'); return false; }
      this.inv.cookedFish -= 1;
      p.hunger = clamp(p.hunger + 48, 0, PLAYER.maxHunger);
      p.health = clamp(p.health + 8, 0, PLAYER.maxHealth);
      this.say('Grilled fish: +48 hunger, +8 health.');
      return true;
    }
    if (this.inv.cooked > 0) {
      if (p.hunger >= PLAYER.maxHunger - 1 && p.health >= PLAYER.maxHealth - 12) { this.say('You are full and hale. Save the cooked meat.'); return false; }
      this.inv.cooked -= 1;
      p.hunger = clamp(p.hunger + 55, 0, PLAYER.maxHunger);
      p.health = clamp(p.health + 12, 0, PLAYER.maxHealth);
      this.say('Cooked meat: +55 hunger, +12 health.');
      return true;
    }
    if (this.inv.berries <= 0) { this.say('No food — berries from bushes, or hunt and cook meat.'); return false; }
    if (p.hunger >= PLAYER.maxHunger - 1) { this.say('You are full. Save the berries for the night.'); return false; }
    this.inv.berries -= 1;
    p.hunger = clamp(p.hunger + 26, 0, PLAYER.maxHunger);
    return true;
  }

  nearestFire(x, z) {
    let bestD = Infinity;
    for (const b of this.built) {
      if (!this.fireLit(b)) continue;
      bestD = Math.min(bestD, dist2d(x, z, b.x, b.z));
    }
    return bestD;
  }

  nearTent(x, z) {
    for (const b of this.built) if (b.kind === 'tent' && dist2d(x, z, b.x, b.z) < 3.2) return true;
    return false;
  }

  spawnWolf() {
    const p = this.player;
    const a = this.rand() * Math.PI * 2;
    const d = range(this.rand, 26, 34);
    let x = p.x + Math.cos(a) * d;
    let z = p.z + Math.sin(a) * d;
    if (this.heightAt(x, z) < 0.5) { x = p.x - Math.cos(a) * d * 0.6; z = p.z - Math.sin(a) * d * 0.6; }
    this.wolves.push({ x, z, hp: WOLF.hp, biteT: 0, hurtT: 0, walk: range(this.rand, 0, 6), heading: 0 });
  }

  /** move: {x (strafe), z (forward)} in survivor-heading space; heading handled by main via player.heading. */
  step(dt, move, act) {
    if (this.over) return 0;
    let events = 0;
    const p = this.player;

    // Sleeping (xin's cinematic): he lies in the bed while the world holds its
    // breath; at the black midpoint (1.5s in) the night is swapped for dawn,
    // and at 3s he wakes. main.js fades the screen and lays the survivor down
    // off these same fields.
    if (p.sleeping) {
      p.sleepT += dt;
      p.moving = false;
      if (p.sleepT >= 1.5 && !p.sleepJumped) {
        p.sleepJumped = true;
        this.time = 0.985;
        this.wolves = [];
        p.hunger = clamp(p.hunger - 16, 1, PLAYER.maxHunger);
        p.health = clamp(p.health + 12, 0, PLAYER.maxHealth);
        this.stats.slept += 1;
      }
      if (p.sleepT >= 3.0) {
        p.sleeping = false;
        p.sleepT = 0;
        p.sleepJumped = false;
        this.say('Dawn. You slept through the night — the wolves kept the dark, you keep the day.');
      }
      if (this.messageT > 0) this.messageT -= dt;
      return events;
    }

    // Torch battery (xin): one torch holds 15 seconds of light. The charge
    // drains only while the torch is actually lit; at zero the torch is spent
    // for good and a new one must be crafted.
    if (this.torchLit()) {
      this.torchCharge -= dt;
      if (this.torchCharge <= 0) {
        this.torchCharge = 0;
        this.tools.torch = false;
        this.say('🔋 The torch went out — its battery is spent. Craft a new one [7]: 2 wood · 1 fiber.');
      }
    }

    const before = this.time;
    this.time += dt / CYCLE_SECONDS;
    if (this.time >= 1) {
      this.time -= 1;
      this.day += 1;
      events |= EVENT_DAY;
      this.say(`Day ${this.day}. You made it through the night.`);
    } else if (before < PHASE.night && this.time >= PHASE.night) {
      this.say('Night falls. Wolves are coming — stay near the fire.');
    } else if (before < PHASE.dusk && this.time >= PHASE.dusk) {
      this.say('Dusk. Build before dark, or be dinner.');
    }
    if (this.messageT > 0) this.messageT -= dt;

    // Movement in world space: main passes a world-space wish direction.
    const mag = Math.hypot(move.x, move.z);
    p.moving = mag > 0.05;
    p.sprinting = p.moving && !!act.sprint && p.stamina > 1;
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
    else p.stamina = Math.min(100, p.stamina + (p.moving ? 9 : 17) * dt);
    // Wading (xin's ruling, refined): the RIVER is shallow enough to cross on
    // foot — its bed sits around -0.2 — but big water is not: the lake and the
    // sea stop him where the bed drops below -0.5. Water underfoot halves his
    // speed either way.
    p.inWater = this.heightAt(p.x, p.z) < 0.3;
    const speedNow = PLAYER.speed * (p.sprinting ? 1.45 : 1) * (p.inWater ? 0.5 : 1);
    if (p.moving) {
      const nx = move.x / (mag > 1 ? mag : 1);
      const nz = move.z / (mag > 1 ? mag : 1);
      const tx = p.x + nx * speedNow * dt;
      const tz = p.z + nz * speedNow * dt;
      if (this.heightAt(tx, tz) > -0.5) { p.x = tx; p.z = tz; }
      else if (this.heightAt(tx, p.z) > -0.5) p.x = tx;
      else if (this.heightAt(p.x, tz) > -0.5) p.z = tz;
      p.heading = Math.atan2(nx, nz);
      p.walk += dt * 9;
      // Walls block.
      for (const b of this.built) {
        if (b.kind !== 'wall') continue;
        const d = dist2d(p.x, p.z, b.x, b.z);
        if (d < 1.5 && d > 0.001) {
          p.x = b.x + ((p.x - b.x) / d) * 1.5;
          p.z = b.z + ((p.z - b.z) / d) * 1.5;
        }
      }
      // Rocks and tree trunks are solid (xin: he walked straight through boulders).
      // A soft circle push-out, same as walls: he slides around them, and the radii
      // stay well inside gathering reach (2.9) so mining/chopping still works.
      for (const r of this.rocks) {
        if (r.gone) continue;
        const rr = 0.95 * (r.scale || 1);
        const d = dist2d(p.x, p.z, r.x, r.z);
        if (d < rr && d > 0.001) { p.x = r.x + ((p.x - r.x) / d) * rr; p.z = r.z + ((p.z - r.z) / d) * rr; }
      }
      for (const t of this.trees) {
        if (t.gone) continue;
        const rr = 0.34 * (t.scale || 1);
        const d = dist2d(p.x, p.z, t.x, t.z);
        if (d < rr && d > 0.001) { p.x = t.x + ((p.x - t.x) / d) * rr; p.z = t.z + ((p.z - t.z) / d) * rr; }
      }
    }

    // Jumping: a simple ballistic hop. Horizontal control keeps working in the air;
    // airY is an offset above the local ground, so slopes land themselves.
    if (act.jump && p.airY <= 0 && p.vy <= 0) { p.vy = 8.6; p.airY = 0.01; }
    if (p.airY > 0 || p.vy > 0) {
      p.vy -= 30 * dt;
      p.airY += p.vy * dt;
      if (p.airY <= 0) { p.airY = 0; p.vy = 0; }
    }

    // Hunger and health.
    const resting = this.nearTent(p.x, p.z);
    p.hunger = clamp(p.hunger - PLAYER.hungerRate * dt * (p.moving ? 1.25 : 1) * (p.sprinting ? 1.35 : 1) * (resting ? 0.5 : 1), 0, PLAYER.maxHunger);
    if (p.useT > 0) p.useT -= dt;
    const fireD = this.nearestFire(p.x, p.z);
    if (p.hunger <= 0) p.health -= PLAYER.starveRate * dt;
    else if (fireD < 9) p.health = clamp(p.health + PLAYER.fireRegen * dt, 0, PLAYER.maxHealth);
    else if (resting) p.health = clamp(p.health + PLAYER.tentRegen * dt, 0, PLAYER.maxHealth);
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.health <= 0) { p.health = 0; this.over = true; return events | EVENT_OVER; }

    // Gathering.
    p.gatherTarget = null;
    for (const n of this.trees) if (n.wobble > 0) n.wobble = Math.max(0, n.wobble - dt * 2.4);
    for (const n of this.rocks) if (n.wobble > 0) n.wobble = Math.max(0, n.wobble - dt * 2.4);
    // A click is a promise: the gather intent lingers for a grace window after the
    // input itself ends, so a click ALWAYS completes a full gather cycle even when
    // frames stutter (a playtester proved clicks could be eaten alive before this).
    // A mouse click is ONE action, never a stream (xin's rule): facing a node it
    // lands exactly one gather hit, on fishable water it makes exactly one cast,
    // and facing nothing it throws exactly one attack swing.
    if (act.hitOnce) {
      const hit0 = this.nearestNode();
      if (hit0) {
        p.gatherTarget = hit0;
        if (hit0.kind !== 'bush' && hit0.kind !== 'fiber') hit0.node.wobble = 1;
        p.gatherT = PLAYER.gatherTime / (this.tools.axe && hit0.kind !== 'bush' && hit0.kind !== 'fiber' ? 1.8 : 1);
        act.gather = true;
      } else if (this.tools.rod && this.shoreAhead()) {
        p.swing = 1;
        this.finishCast();
      } else { act.attack = true; p.attackT = 0; }
    }
    if (act.gather) p.graceT = 0.3;
    else if (p.graceT > 0) p.graceT -= dt;
    if (act.gather || p.graceT > 0) {
      const hit = this.nearestNode();
      if (hit) {
        p.gatherTarget = hit;
        if (hit.kind !== 'bush' && hit.kind !== 'fiber') hit.node.wobble = 1;
        p.gatherT += dt;
        const gatherNeed = PLAYER.gatherTime / (this.tools.axe && hit.kind !== 'bush' && hit.kind !== 'fiber' ? 1.8 : 1);
        if (p.gatherT >= gatherNeed) {
          p.gatherT = 0;
          p.swing = 1;
          const node = hit.node;
          if (hit.kind === 'bush') {
            node.berries = false;
            node.regrow = 45;
            node.flash = 1;
            node.punch = 1;
            this.fx.push({ kind: 'bush', x: node.x, z: node.z, final: true });
            this.addItem('berries', 2);
            this.say('+2 berries. Eat with Q when hunger bites.');
          } else if (hit.kind === 'fiber') {
            node.ready = false;
            node.regrow = 60;
            node.flash = 1;
            node.punch = 1;
            this.fx.push({ kind: 'fiber', x: node.x, z: node.z, final: true });
            this.addItem('fiber', 2);
            this.say('+2 fiber. For torches, spears and bandages (keys 5-8).');
          } else {
            node.hp -= 1;
            node.flash = 1;
            node.punch = 1;
            this.fx.push({ kind: hit.kind, x: node.x, z: node.z, final: node.hp <= 0 });
            if (node.hp <= 0) {
              node.gone = true;
              if (hit.kind === 'tree') { this.addItem('wood', 3); this.say('Tree down: +3 wood.'); }
              else { this.addItem('stone', 2); this.say('Rock split: +2 stone.'); }
            }
          }
        }
      } else if (this.tools.rod && this.shoreAhead()) {
        p.gatherT = 0;
        p.fishT += dt;
        if (p.fishT >= 1.6) {
          p.fishT = 0;
          this.finishCast();
        }
      } else { p.gatherT = 0; p.fishT = 0; }
    } else { p.gatherT = 0; p.fishT = 0; }
    for (const b of this.bushes) {
      if (!b.berries && b.regrow > 0) { b.regrow -= dt; if (b.regrow <= 0) b.berries = true; }
    }
    for (const f of this.fibers) {
      if (!f.ready && f.regrow > 0) { f.regrow -= dt; if (f.regrow <= 0) f.ready = true; }
    }

    // Attacking: the weapon in hand sets damage and reach; wolves and rabbits both count.
    if (p.attackT > 0) p.attackT -= dt;
    if (act.attack && p.attackT <= 0) {
      p.attackT = PLAYER.attackTime;
      p.swing = 1;
      const wep = this.weapon();
      const strike = (t, isRabbit) => {
        const d = dist2d(p.x, p.z, t.x, t.z);
        if (d > wep.reach) return;
        const ang = Math.atan2(t.x - p.x, t.z - p.z);
        let diff = Math.abs(ang - p.heading);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.5 || d < 1.4) {
          t.hp -= wep.damage;
          t.hurtT = 0.25;
          if (!isRabbit) { t.x += Math.sin(ang) * 1.1; t.z += Math.cos(ang) * 1.1; }
        }
      };
      for (const w of this.wolves) strike(w, false);
      for (const r of this.rabbits) strike(r, true);
      for (const b of this.boars) strike(b, false);
      for (const b of this.boars) {
        if (b.hp <= 0 && !b.looted) {
          b.looted = true;
          this.addItem('meat', 3);
          this.stats.hunted += 1;
          this.say('Boar down: +3 raw meat. Cook it at the fire.');
        }
      }
      this.boars = this.boars.filter((b) => b.hp > 0);
    }
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3.2);

    // Rabbits: they graze in hops, flee the survivor, and are worth a meal.
    this.rabbitT -= dt;
    if (this.rabbitT <= 0 && this.rabbits.length < 7) {
      this.rabbitT = 9;
      const a = this.rand() * Math.PI * 2;
      const d = range(this.rand, 14, 26);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (this.heightAt(x, z) > 0.7) this.rabbits.push({ x, z, hp: 20, heading: this.rand() * Math.PI * 2, hopT: 0, hop: 0, hurtT: 0 });
    }
    this.rabbits = this.rabbits.filter((r) => {
      if (r.hp <= 0) { this.stats.hunted += 1; this.addItem('meat', 1); this.say('Rabbit down: +1 raw meat. Cook it at a fire (F).'); return false; }
      return true;
    });
    for (const r of this.rabbits) {
      if (r.hurtT > 0) r.hurtT -= dt;
      r.hopT -= dt;
      const pd = dist2d(r.x, r.z, p.x, p.z);
      if (pd > 95) this.relocate(r, 16, 32); // same far-wander recycle as the boars
      if (r.hopT <= 0) {
        r.hopT = range(this.rand, 0.7, 1.8);
        r.hop = 0.32;
        r.heading = pd < 6 ? Math.atan2(r.x - p.x, r.z - p.z) : this.rand() * Math.PI * 2;
      }
      if (r.hop > 0) {
        r.hop -= dt;
        const nx = r.x + Math.sin(r.heading) * 3.4 * dt;
        const nz = r.z + Math.cos(r.heading) * 3.4 * dt;
        if (this.heightAt(nx, nz) > 0.45) { r.x = nx; r.z = nz; }
        else r.heading += 2.2 * dt;
      }
    }

    // Boars: they root around by day and charge anything that crowds them. Three meat
    // a carcass, but they hit back — the island's daytime danger.
    this.boarT -= dt;
    if (this.boarT <= 0 && this.boars.length < 8) { this.boarT = 9; this.spawnBoar(); }
    for (const b of this.boars) {
      if (b.hurtT > 0) b.hurtT -= dt;
      if (b.chargeT > 0) b.chargeT -= dt;
      const d = dist2d(p.x, p.z, b.x, b.z);
      if (d > 95) { this.relocate(b, 16, 32); continue; }
      const nf = this.nearestFire(b.x, b.z);
      const fireNear = nf && dist2d(b.x, b.z, nf.x, nf.z) < 5;
      if (d < 7 && b.chargeT <= 0 && !fireNear) {
        const ang = Math.atan2(p.x - b.x, p.z - b.z);
        b.heading = ang;
        b.x += Math.sin(ang) * 6.3 * dt;
        b.z += Math.cos(ang) * 6.3 * dt;
        if (d < 1.6 && p.hurtT <= 0) {
          p.health -= 11;
          p.hurtT = PLAYER.hurtCooldown;
          b.chargeT = 1.6;
          this.say('The boar gores you! Fight back (click / J) or run.');
        }
      } else {
        b.wanderT -= dt;
        if (b.wanderT <= 0) { b.wanderT = 2 + this.rand() * 3; b.heading = this.rand() * Math.PI * 2; }
        b.x += Math.sin(b.heading) * 1.1 * dt;
        b.z += Math.cos(b.heading) * 1.1 * dt;
      }
      if (this.heightAt(b.x, b.z) < 0.45) { b.x -= Math.sin(b.heading) * 2.4 * dt; b.z -= Math.cos(b.heading) * 2.4 * dt; b.heading += Math.PI; }
    }

    // Wolves.
    if (this.isNight()) {
      this.spawnT -= dt;
      const cap = Math.min(WOLF.maxNight, 2 + this.day);
      if (this.spawnT <= 0 && this.wolves.length < cap) { this.spawnT = WOLF.spawnEvery; this.spawnWolf(); }
    }
    this.wolves = this.wolves.filter((w) => {
      if (w.hp <= 0 && !w.goneAway) {
        this.stats.wolvesDown += 1;
        this.addItem('meat', 2);
        this.say('Wolf down: +2 raw meat. Cook it before the next night.');
      }
      return w.hp > 0;
    });
    for (const w of this.wolves) {
      if (w.hurtT > 0) w.hurtT -= dt;
      if (w.biteT > 0) w.biteT -= dt;
      w.walk += dt * 7;
      const d = dist2d(w.x, w.z, p.x, p.z);
      if (!this.isNight() && this.darkness() < 0.4) {
        const a = Math.atan2(w.x - p.x, w.z - p.z);
        w.x += Math.sin(a) * WOLF.speed * 0.7 * dt;
        w.z += Math.cos(a) * WOLF.speed * 0.7 * dt;
        w.heading = a;
        if (d > 46 || this.heightAt(w.x, w.z) < 0.3) { w.hp = 0; w.goneAway = true; }
        continue;
      }
      const wFireD = this.nearestFire(w.x, w.z);
      const scared = (wFireD < WOLF.fireFear || (this.torchLit() && d < 7.5) || (this.relic && d < 10)) && d > 3.4;
      // Spike traps punish a wolf that closes in anyway.
      for (const b of this.built) {
        if (b.kind !== 'spikes') continue;
        if (b.cool > 0) b.cool -= dt;
        if (b.cool <= 0 && dist2d(w.x, w.z, b.x, b.z) < 1.7) {
          b.cool = 0.8;
          w.hp -= 12;
          w.hurtT = 0.25;
          this.say('The spike trap bites a wolf.');
        }
      }
      const a = Math.atan2(p.x - w.x, p.z - w.z) + (scared ? Math.PI : 0);
      if (d > 2.2 || scared) {
        const nx = w.x + Math.sin(a) * WOLF.speed * (scared ? 0.8 : 1) * dt;
        const nz = w.z + Math.cos(a) * WOLF.speed * (scared ? 0.8 : 1) * dt;
        if (this.heightAt(nx, nz) > 0.3) { w.x = nx; w.z = nz; }
        w.heading = a;
      } else w.heading = Math.atan2(p.x - w.x, p.z - w.z);
      for (const b of this.built) if (b.kind === 'wall' && dist2d(w.x, w.z, b.x, b.z) < 2.4) b.hp -= 6 * dt;
      this.built = this.built.filter((b) => b.kind !== 'wall' || b.hp > 0);
      if (d < 2.3 && w.biteT <= 0 && p.hurtT <= 0) {
        w.biteT = WOLF.biteCooldown;
        p.hurtT = PLAYER.hurtCooldown;
        p.health -= WOLF.damage;
        if (p.health <= 0) { p.health = 0; this.over = true; return events | EVENT_OVER; }
      }
    }
    if (!this.isNight()) this.wolves = this.wolves.filter((w) => dist2d(w.x, w.z, p.x, p.z) < 48);

    // Fires burn their fuel; a fed fire is the island's one true safe place.
    for (const b of this.built) {
      if (b.kind !== 'campfire') continue;
      if (b.fuel > 0) { b.fuel = Math.max(0, b.fuel - dt); b.lit += dt; if (b.fuel <= 0) this.say('A campfire gutters out. Feed the next one wood (F).'); }
    }

    // Objectives: completing one pays out supplies and deals the next.
    if (this.questIdx < QUESTS.length) {
      const q = QUESTS[this.questIdx];
      if (q.done(this)) {
        this.questIdx += 1;
        if (q.reward === 'berries') this.inv.berries += 2;
        else if (q.reward === 'hunger') p.hunger = clamp(p.hunger + 30, 0, PLAYER.maxHunger);
        else if (q.reward === 'fiber') this.inv.fiber += 3;
        else if (q.reward === 'cooked') this.inv.cooked += 1;
        else if (q.reward === 'bandage') this.inv.bandages += 1;
        else if (q.reward === 'health') p.health = clamp(p.health + 40, 0, PLAYER.maxHealth);
        this.say(`Objective complete: ${q.rewardText}.`);
      }
    }
    return events;
  }
}
