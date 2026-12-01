// Staged scenes for the listing screenshots: each one is arranged with the game's own rules
// and objects — a real campfire the wolves really fear, a real inventory — then frozen at the
// exact time of day the shot needs. Nothing here draws anything the game cannot.

function stockCamp(world) {
  const p = world.player;
  p.x = 0; p.z = 6; p.heading = 2.6;
  world.built.push({ kind: 'campfire', x: 2.6, z: 3.4, rot: 0.4, hp: 9999, lit: 3, fuel: 150, cool: 0 });
  world.built.push({ kind: 'wall', x: -1.8, z: 2.2, rot: 0.9, hp: 60, lit: 0, fuel: 0, cool: 0 });
  world.built.push({ kind: 'wall', x: 0.6, z: 0.4, rot: 1.7, hp: 60, lit: 0, fuel: 0, cool: 0 });
  world.built.push({ kind: 'tent', x: -5.6, z: 1.8, rot: 2.4, hp: 9999, lit: 0, fuel: 0, cool: 0 });
  world.built.push({ kind: 'spikes', x: 5.2, z: 0.6, rot: 0.2, hp: 9999, lit: 0, fuel: 0, cool: 0 });
  world.inv = { wood: 4, stone: 1, berries: 3, fiber: 4, meat: 1, cooked: 1, bandages: 1, fish: 1, cookedFish: 0 };
  world.tools.axe = true;
  world.tools.torch = true;
}

export function stageShot(name, world) {
  const p = world.player;
  switch (name) {
    case 'title': {
      world.time = 0.3;
      p.x = 0; p.z = 6; p.heading = 2.9;
      return { screen: 'title', camYaw: 2.75, camPitch: 0.4, best: 0 };
    }
    case 'day': {
      world.time = 0.13; // morning light: lower sun, longer shadows, warmer colour
      p.x = 0; p.z = 6; p.heading = 0.7;
      // Stand him beside the nearest BIRCH — its pale banded trunk reads at any distance —
      // with the forest, the sea and the far mountains behind him.
      let best = null;
      for (const t of world.trees) {
        if (t.kind !== 'birch') continue;
        const d = Math.hypot(t.x - p.x, t.z - p.z);
        if (!best || d < best.d) best = { t, d };
      }
      if (!best) for (const t of world.trees) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (!best || d < best.d) best = { t, d }; }
      if (best) {
        // Stand BESIDE the tree, not in front of it, so its canopy never hides him.
        p.x = best.t.x + 2.7; p.z = best.t.z + 0.8;
        p.heading = Math.atan2(best.t.x - p.x, best.t.z - p.z);
      }
      const camYaw = p.heading + Math.PI + 0.85;
      const camX = p.x - Math.sin(camYaw) * 11;
      const camZ = p.z - Math.cos(camYaw) * 11;
      // Clear the sightline and the camera's own foreground.
      for (const t of world.trees) {
        if (t === best?.t) continue;
        if (Math.hypot(t.x - p.x, t.z - p.z) < 9 || Math.hypot(t.x - camX, t.z - camZ) < 6) t.gone = true;
      }
      for (const r of world.rocks) if (Math.hypot(r.x - camX, r.z - camZ) < 5.5 || Math.hypot(r.x - p.x, r.z - p.z) < 2.2) r.gone = true;
      world.inv = { wood: 6, stone: 3, berries: 2, fiber: 5, meat: 1, cooked: 1, bandages: 1, fish: 1, cookedFish: 1 };
      world.tools.spear = true; // the crafted spear in his hand tells the progression story
      if (world.rabbits.length) { world.rabbits[0].x = p.x + 3.6; world.rabbits[0].z = p.z + 2.2; world.rabbits[0].heading = 2.2; }
      world.say('Click to gather — wood for building, berries for hunger.', 999);
      return { screen: 'play', camYaw, camPitch: 0.34, dist: 10, best: 0 };
    }
    case 'night': {
      world.time = 0.78;
      stockCamp(world);
      world.wolves.push({ x: 9.5, z: -2.5, hp: 32, biteT: 0, hurtT: 0, walk: 2, heading: Math.atan2(p.x - 9.5, p.z + 2.5) });
      world.wolves.push({ x: -6.5, z: -3.5, hp: 32, biteT: 0, hurtT: 0, walk: 4, heading: Math.atan2(p.x + 6.5, p.z + 3.5) });
      world.say('Night 1 — the wolves circle, but they will not cross the firelight.', 999);
      return { screen: 'play', camYaw: 2.5, camPitch: 0.46, best: 0 };
    }
    case 'ruins': {
      world.time = 0.16; // clear morning: the stonework reads in full daylight
      const r = world.ruins;
      world.ruins.opened = true;
      world.stats.ruins = 1;
      world.relic = true; // the Sun Sigil rides at his shoulder, a small gold orb
      // The plaza's entry steps face local +z; the ruins sit rotated 0.7 in the world,
      // so the approach side is the centre plus that rotated direction.
      const ax = Math.sin(0.7);
      const az = Math.cos(0.7);
      // Stand well outside the plaza (its rim is ~8 out) and a step off the entry
      // axis, so the sightline runs steps -> arch -> plaza -> chest -> tower with
      // him in the foreground, not standing in the archway itself.
      p.x = r.x + ax * 14 - az * 3;
      p.z = r.z + az * 14 + ax * 3;
      p.heading = Math.atan2(r.x - p.x, r.z - p.z);
      // Camera behind him (yaw near his heading, as in the night shot): his back
      // in the foreground, the ruins ahead of him in the frame.
      const camYaw = p.heading + 0.3;
      const camX = p.x - Math.sin(camYaw) * 12;
      const camZ = p.z - Math.cos(camYaw) * 12;
      for (const t of world.trees) {
        if (Math.hypot(t.x - p.x, t.z - p.z) < 9 || Math.hypot(t.x - camX, t.z - camZ) < 6 || Math.hypot(t.x - r.x, t.z - r.z) < 10) t.gone = true;
      }
      for (const rock of world.rocks) {
        if (Math.hypot(rock.x - camX, rock.z - camZ) < 5.5) rock.gone = true;
      }
      world.inv = { wood: 5, stone: 4, berries: 2, fiber: 6, meat: 1, cooked: 1, bandages: 2, fish: 0, cookedFish: 1 };
      world.tools.axe = true;
      world.say('The ancient ruins — the chest of the old survivors held the Sun Sigil.', 999);
      return { screen: 'play', camYaw, camPitch: 0.4, dist: 12, best: 0 };
    }
    case 'first': {
      world.time = 0.8;
      stockCamp(world);
      world.wolves.push({ x: 8, z: -1, hp: 32, biteT: 0, hurtT: 0, walk: 1, heading: Math.atan2(p.x - 8, p.z + 1) });
      return { screen: 'play', view: 'first', camYaw: 2.85, camPitch: 0.12, best: 0 };
    }
    case 'end': {
      world.time = 0.3;
      world.day = 3;
      world.stats = { gathered: 64, built: 7, wolvesDown: 3, wood: 40, stone: 18, hunted: 4, cooked: 5, crafted: 4 };
      return { screen: 'over', camYaw: 2.75, camPitch: 0.4, best: 3 };
    }
    default:
      return { screen: 'title', best: 0 };
  }
}
