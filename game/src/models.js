// Every thing in the world as flat-shaded geometry, built from the engine's primitives.
// Original proportions and colours throughout: pines are two stacked cones on a short trunk,
// the survivor is boxes with a wide-brim hat, wolves are long prisms with a wedge head.

import { Geo, ballGeo, ballGeoHD, boxGeo, coneGeo, prismGeo } from './engine.js';
import { compose, hexRgb } from './math3d.js';

export const COL = {
  trunk: hexRgb('#6e4a2c'),
  pineA: hexRgb('#1a3d1f'),
  pineB: hexRgb('#1f4522'),
  leafA: hexRgb('#4c8a3f'),
  leafB: hexRgb('#5d9c4a'),
  rockA: hexRgb('#6d7278'),
  rockB: hexRgb('#585d63'),
  rockC: hexRgb('#7d8288'),
  bush: hexRgb('#3e7a34'),
  berry: hexRgb('#d4506e'),
  sand: hexRgb('#dcc488'),
  grassA: hexRgb('#63b354'),
  grassB: hexRgb('#57a047'),
  grassC: hexRgb('#74ba60'),
  cliff: hexRgb('#9a8a72'),
  water: hexRgb('#2e6d96'),
  waterDeep: hexRgb('#275f85'),
  coat: hexRgb('#d97b2f'),
  skin: hexRgb('#e8b88a'),
  hat: hexRgb('#8a5a28'),
  pants: hexRgb('#4a4e57'),
  wolf: hexRgb('#4c5158'),
  wolfDark: hexRgb('#373b41'),
  tentA: hexRgb('#c95f38'),
  tentB: hexRgb('#a84e2e'),
  wallWood: hexRgb('#8a6238'),
  wallDark: hexRgb('#6e4c2a'),
  logBrown: hexRgb('#7a5636'),
  flameOuter: hexRgb('#e2541e'),
  flameInner: hexRgb('#ffb03a'),
  stone: hexRgb('#9aa0a6'),
  snow: hexRgb('#eef3f6'),
  dryA: hexRgb('#b3a354'),
  dryB: hexRgb('#a08d42'),
  palmLeaf: hexRgb('#3f9e4d'),
  boar: hexRgb('#5d4a38'),
  boarDark: hexRgb('#473829'),
  gold: hexRgb('#d9a441'),
  axeHead: hexRgb('#c8ccd2'),
};

/**
 * A pine built as a solid mass of foliage, the way the good low-poly forests do it: four
 * squashed foliage balls stacked so each one OVERLAPS the next and hugs a thick trunk —
 * no floating discs, no gaps, the green reads as one grown crown with a tiered silhouette.
 */
/**
 * One pine tier as a CLUSTER, not a single blob: a high-detail centre ball with three
 * satellite puffs tucked around its rim, in two neighbouring shades. Clusters are what
 * make a crown read as grown rather than modelled — the silhouette goes irregular.
 */
function pineTier(g, r, y, cMain, cSide, phase) {
  g.merge(ballGeoHD(r, cMain, 0.52), compose(0, y, 0));
  for (let i = 0; i < 3; i += 1) {
    const a = phase + (i / 3) * Math.PI * 2;
    g.merge(ballGeo(r * 0.58, i % 2 ? cSide : cMain, 0.55), compose(Math.cos(a) * r * 0.55, y - r * 0.14, Math.sin(a) * r * 0.55));
  }
}

export function pineGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.48, 4.4, 0.48, COL.trunk), compose(0, 0, 0));
  g.merge(coneGeo(0.55, 0.55, 5, COL.trunk), compose(0, 0.04, 0));
  // Two bare branch stubs low on the trunk, each ending in its own small puff.
  g.merge(boxGeo(0.14, 0.9, 0.14, COL.trunk), compose(0.5, 1.05, 0.1, 0, 1, 0, -0.9));
  g.merge(ballGeo(0.5, COL.pineA, 0.6), compose(0.95, 1.5, 0.18));
  g.merge(boxGeo(0.14, 0.8, 0.14, COL.trunk), compose(-0.45, 1.3, -0.15, 0, 1, 0, 0.9));
  g.merge(ballGeo(0.42, COL.pineB, 0.6), compose(-0.82, 1.72, -0.26));
  pineTier(g, 1.9, 1.55, COL.pineA, COL.pineB, 0.3);
  pineTier(g, 1.52, 2.45, COL.pineB, hexRgb('#254d26'), 1.4);
  pineTier(g, 1.16, 3.25, hexRgb('#254d26'), hexRgb('#2a552b'), 2.5);
  pineTier(g, 0.8, 3.95, hexRgb('#2a552b'), hexRgb('#305931'), 0.8);
  g.merge(coneGeo(0.34, 0.8, 6, hexRgb('#305931')), compose(0, 4.35, 0));
  return g;
}

/** A taller, narrower pine — the forest's second silhouette, same grown-mass construction. */
export function pineGeoB() {
  const g = new Geo();
  g.merge(boxGeo(0.42, 5.2, 0.42, COL.trunk), compose(0, 0, 0));
  g.merge(boxGeo(0.13, 0.8, 0.13, COL.trunk), compose(0.42, 1.7, -0.1, 0, 1, 0, -0.9));
  g.merge(ballGeo(0.4, COL.pineB, 0.6), compose(0.78, 2.1, -0.18));
  pineTier(g, 1.5, 2.1, COL.pineB, COL.pineA, 0.9);
  pineTier(g, 1.22, 3.0, COL.pineA, hexRgb('#254d26'), 2.0);
  pineTier(g, 0.92, 3.8, hexRgb('#254d26'), hexRgb('#2a552b'), 3.1);
  pineTier(g, 0.6, 4.5, hexRgb('#2a552b'), hexRgb('#305931'), 1.2);
  g.merge(coneGeo(0.28, 0.7, 6, hexRgb('#305931')), compose(0, 4.85, 0));
  return g;
}

/** A pale-bark tree: white trunk with dark bands, and a loose cluster of yellow-green crowns. */
export function birchGeo() {
  const g = new Geo();
  const bark = hexRgb('#e8e2d2');
  const band = hexRgb('#4c4438');
  g.merge(boxGeo(0.34, 2.9, 0.34, bark), compose(0, 0, 0));
  for (const y of [0.55, 1.2, 1.85, 2.45]) g.merge(boxGeo(0.37, 0.13, 0.37, band), compose(0, y, 0));
  g.merge(coneGeo(0.42, 0.4, 6, hexRgb('#d8d0ba')), compose(0, 0.02, 0)); // root flare
  g.merge(boxGeo(0.16, 1.0, 0.16, bark), compose(0.4, 2.4, 0.1, 0, 1, 0, -0.55));
  g.merge(boxGeo(0.13, 0.8, 0.13, bark), compose(-0.32, 2.55, -0.12, 0, 1, 0, 0.6));
  g.merge(ballGeoHD(1.25, hexRgb('#5f9e42'), 0.92), compose(0, 3.9, 0));
  g.merge(ballGeo(0.9, hexRgb('#6fae4c'), 0.9), compose(0.85, 3.3, 0.3));
  g.merge(ballGeo(0.78, hexRgb('#548c3a'), 0.9), compose(-0.8, 3.45, -0.35));
  g.merge(ballGeo(0.62, hexRgb('#6fae4c'), 0.9), compose(-0.25, 4.35, 0.42));
  g.merge(ballGeo(0.55, hexRgb('#7cb657'), 0.9), compose(0.62, 4.15, -0.5));
  g.merge(ballGeo(0.48, hexRgb('#548c3a'), 0.9), compose(-0.95, 2.95, 0.45));
  return g;
}

/** A roundleaf tree: a branched trunk and a seven-ball canopy in mixed greens. */
export function leafTreeGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.42, 2.0, 0.42, COL.trunk), compose(0, 0, 0));
  g.merge(coneGeo(0.5, 0.45, 6, COL.trunk), compose(0, 0.02, 0)); // root flare
  g.merge(boxGeo(0.2, 1.1, 0.2, COL.trunk), compose(0.42, 1.7, 0, 0, 1, 0, -0.6));
  g.merge(boxGeo(0.17, 0.9, 0.17, COL.trunk), compose(-0.36, 1.85, -0.1, 0, 1, 0, 0.65));
  g.merge(ballGeoHD(1.45, COL.leafA, 0.9), compose(0, 3.3, 0));
  g.merge(ballGeo(1.02, COL.leafB, 0.92), compose(0.95, 2.7, 0.35));
  g.merge(ballGeo(0.88, hexRgb('#69a854'), 0.9), compose(-0.85, 2.85, -0.3));
  g.merge(ballGeo(0.62, hexRgb('#7fb45e'), 0.9), compose(0.25, 3.95, -0.5));
  g.merge(ballGeo(0.58, COL.leafB, 0.9), compose(-0.55, 3.7, 0.62));
  g.merge(ballGeo(0.5, hexRgb('#69a854'), 0.9), compose(1.15, 3.35, -0.55));
  g.merge(ballGeo(0.44, hexRgb('#7fb45e'), 0.9), compose(0.1, 2.6, 0.95));
  // A vine spilling out of the canopy: three stem links down one side, leaves alternating.
  const vine = hexRgb('#3f7d33');
  for (let i = 0; i < 3; i += 1) {
    g.merge(boxGeo(0.05, 0.5, 0.05, vine), compose(1.28, 2.95 - i * 0.48, 0.3, 0, 1, 0, (i % 2 ? 0.14 : -0.1)));
    g.merge(ballGeo(0.14, i % 2 ? COL.leafB : hexRgb('#69a854'), 0.7), compose(1.36, 2.78 - i * 0.48, 0.34));
  }
  return g;
}

/** A craggy rock: five fused lumps and chips at the foot, sunk into the ground so it sits. */
export function rockGeo() {
  const g = new Geo();
  // Rebuilt taller (xin: rocks read as flat slabs): a chunky main mass standing
  // ~1.3 high instead of a wide low mound, lumps riding up its sides, a light cap.
  g.merge(ballGeoHD(1.05, COL.rockA, 0.92), compose(0, 0.35, 0));
  g.merge(ballGeo(0.72, COL.rockB, 0.85), compose(0.7, 0.45, 0.28));
  g.merge(ballGeo(0.52, COL.rockC, 0.85), compose(-0.55, 0.5, 0.38));
  g.merge(ballGeo(0.42, COL.rockB, 0.8), compose(0.28, 0.42, -0.6));
  g.merge(ballGeo(0.55, COL.rockC, 0.8), compose(-0.15, 0.95, -0.1)); // pale shoulder at the top
  g.merge(coneGeo(0.45, 1.1, 5, COL.rockC), compose(-0.3, 0.7, -0.28));
  g.merge(ballGeo(0.24, COL.rockB, 0.75), compose(1.25, 0.08, -0.15)); // chips at the foot
  g.merge(ballGeo(0.18, COL.rockC, 0.75), compose(-1.05, 0.06, -0.4));
  return g;
}

/** The same rock, older: a cap of moss on top and a small satellite stone at its foot. */
export function rockMossGeo() {
  const g = rockGeo();
  g.merge(ballGeo(0.62, COL.grassB, 0.35), compose(0.05, 1.3, -0.05));
  g.merge(ballGeo(0.4, hexRgb('#4c8f3e'), 0.4), compose(-0.5, 1.08, 0.3));
  g.merge(ballGeo(0.3, COL.rockB, 0.7), compose(-0.95, 0.12, 0.5));
  return g;
}

/** A distant islet: a sand-rimmed grass disc with its own tiny trees, for the horizon. */
export function isletGeo() {
  const g = new Geo();
  g.merge(coneGeo(9, 2.6, 9, COL.sand), compose(0, -1.4, 0));
  g.merge(ballGeo(7.6, COL.grassB, 0.22), compose(0, 0.9, 0));
  g.merge(pineGeo(), compose(2.2, 1.6, 1, 0.7, 1.15));
  g.merge(pineGeoB(), compose(-2.8, 1.5, -1.4, 2.1, 1.0));
  g.merge(rockGeo(), compose(0.5, 1.5, 3.4, 1.2, 0.9));
  return g;
}

/** Distant mountains: a broken ring of huge blue-grey slabs on the horizon, for depth. */
export function mountainsGeo(rand) {
  const g = new Geo();
  const cols = [hexRgb('#71879c'), hexRgb('#7e94a9'), hexRgb('#667b90')];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
    const d = 760 + rand() * 170;
    const h = 46 + rand() * 58;
    const w = 95 + rand() * 90;
    g.merge(coneGeo(w, h, 5, cols[i % 3]), compose(Math.cos(a) * d, -4, Math.sin(a) * d, rand() * 3));
    if (rand() < 0.6) { // a snow cap on the taller peaks
      g.merge(coneGeo(w * 0.34, h * 0.3, 5, hexRgb('#e9eff4')), compose(Math.cos(a) * d, h * 0.68 - 4, Math.sin(a) * d, rand() * 3));
    }
  }
  return g;
}

/** A fallen log: a horizontal capsule of bark with a pale cut face. */
export function logGeo() {
  const g = new Geo();
  g.merge(ballGeo(0.42, COL.trunk, 1), compose(0, 0.4, 0, 0, [2.6, 1, 1]));
  g.merge(ballGeo(0.4, hexRgb('#d9b98a'), 1), compose(1.28, 0.4, 0, 0, [0.25, 1, 1]));
  return g;
}

/** A tree stump with a pale top, and a toadstool pair, for forest-floor dressing. */
export function stumpGeo() {
  const g = new Geo();
  g.merge(coneGeo(0.52, 0.62, 8, COL.trunk), compose(0, 0, 0));
  const top = new Geo();
  const segs = 8;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    top.tri([0, 0.62, 0], [Math.cos(a0) * 0.3, 0.62, Math.sin(a0) * 0.3], [Math.cos(a1) * 0.3, 0.62, Math.sin(a1) * 0.3], hexRgb('#d9b98a'));
  }
  g.merge(top, compose(0, 0, 0));
  return g;
}

export function toadstoolGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.14, 0.34, 0.14, hexRgb('#efe6d0')), compose(0, 0, 0));
  g.merge(coneGeo(0.34, 0.3, 7, hexRgb('#c0452f')), compose(0, 0.3, 0));
  g.merge(boxGeo(0.1, 0.22, 0.1, hexRgb('#efe6d0')), compose(0.4, 0, 0.15));
  g.merge(coneGeo(0.22, 0.2, 7, hexRgb('#c0452f')), compose(0.4, 0.2, 0.15));
  return g;
}

/** A fern: six two-segment fronds arching out of a dark centre, for the forest floor. */
export function fernGeo() {
  const g = new Geo();
  const greens = [hexRgb('#3f7d33'), hexRgb('#4c8f3e')];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const c = greens[i % 2];
    g.merge(boxGeo(0.07, 0.55, 0.02, c), compose(Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16, a, 1, 0, 0.55));
    g.merge(boxGeo(0.06, 0.48, 0.02, c), compose(Math.cos(a) * 0.42, 0.48, Math.sin(a) * 0.42, a, 1, 0, 1.05));
  }
  g.merge(ballGeo(0.16, hexRgb('#2c5226'), 0.6), compose(0, 0.06, 0));
  return g;
}

/** A rabbit: cream body, long ears, a puff tail — the island's walking lunch. */
export function rabbitGeo() {
  const g = new Geo();
  const fur = hexRgb('#ddd3c0');
  const dark = hexRgb('#b8ab90');
  g.merge(ballGeo(0.34, fur, 0.85), compose(0, 0.3, -0.05)); // body
  g.merge(ballGeo(0.2, fur, 0.95), compose(0, 0.48, 0.28)); // head
  g.merge(ballGeo(0.09, hexRgb('#e8a0a8'), 0.8), compose(0, 0.44, 0.47)); // nose
  g.merge(boxGeo(0.09, 0.42, 0.04, fur), compose(-0.09, 0.82, 0.24, 0, 1, 0, 0.12)); // ears
  g.merge(boxGeo(0.09, 0.42, 0.04, fur), compose(0.09, 0.82, 0.24, 0, 1, 0, -0.12));
  g.merge(ballGeo(0.12, hexRgb('#ffffff'), 1), compose(0, 0.38, -0.38)); // tail puff
  g.merge(boxGeo(0.1, 0.16, 0.22, dark), compose(-0.14, 0, 0.18)); // feet
  g.merge(boxGeo(0.1, 0.16, 0.22, dark), compose(0.14, 0, 0.18));
  g.merge(boxGeo(0.1, 0.14, 0.2, dark), compose(-0.15, 0, -0.22));
  g.merge(boxGeo(0.1, 0.14, 0.2, dark), compose(0.15, 0, -0.22));
  return g;
}

/** A spike trap: a low frame of sharpened stakes, angled to meet a charging wolf. */
export function spikesGeo() {
  const g = new Geo();
  g.merge(boxGeo(2.2, 0.14, 2.2, COL.wallDark), compose(0, 0.02, 0));
  for (const sx of [-0.7, 0, 0.7]) for (const sz of [-0.7, 0, 0.7]) {
    g.merge(coneGeo(0.13, 0.85, 5, COL.wallWood), compose(sx, 0.32, sz, 0, 1, sx * 0.14, sz * 0.14));
  }
  g.merge(boxGeo(2.3, 0.1, 0.16, COL.logBrown), compose(0, 0.1, 1.05));
  g.merge(boxGeo(2.3, 0.1, 0.16, COL.logBrown), compose(0, 0.1, -1.05));
  return g;
}

/** A fibre plant: tall pale blades with seed heads — the gatherable cousin of the fern. */
export function fiberGeo() {
  const g = new Geo();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    g.merge(coneGeo(0.07, 0.95, 4, hexRgb('#a9bd6a')), compose(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 0, 1, 0, Math.cos(a) * 0.35));
    g.merge(ballGeo(0.09, hexRgb('#e3cf8e'), 1), compose(Math.cos(a) * 0.38, 0.92, Math.sin(a) * 0.38));
  }
  g.merge(ballGeo(0.2, hexRgb('#7d9b4e'), 0.6), compose(0, 0.08, 0));
  return g;
}

/** A berry bush: a low ball of leaf with berries as tiny emissive-ready balls. */
export function bushGeo(withBerries = true) {
  const g = new Geo();
  g.merge(ballGeo(0.92, hexRgb('#356b2c'), 0.55), compose(0, 0.34, 0)); // dark under-mass
  g.merge(ballGeoHD(0.85, COL.bush, 0.66), compose(0, 0.5, 0));
  g.merge(ballGeo(0.52, hexRgb('#4c8a3f'), 0.7), compose(0.55, 0.62, 0.4)); // lit shoulder puffs
  g.merge(ballGeo(0.46, hexRgb('#356b2c'), 0.7), compose(-0.58, 0.55, -0.3));
  g.merge(ballGeo(0.4, hexRgb('#5d9c4a'), 0.7), compose(-0.1, 0.78, 0.62));
  if (withBerries) {
    const spots = [[0.5, 0.72, 0.3], [-0.45, 0.8, 0.42], [0.05, 0.95, -0.5], [-0.2, 0.6, -0.62], [0.62, 0.55, -0.25], [0.85, 0.7, 0.55], [-0.75, 0.62, 0.15]];
    for (const s of spots) g.merge(ballGeo(0.13, COL.berry, 1), compose(s[0], s[1], s[2]));
  }
  return g;
}

/**
 * The survivor, in articulated parts so the walk cycle can swing real limbs: he is on screen
 * for every second of third-person play, so he gets the most geometry of anything in the game.
 * Parts pivot at their joints — legs at the hip (y=0.78), arms at the shoulder (y=1.52).
 * Palette: rust-red coat, mustard scarf, cream hat, teal backpack with a rolled blanket.
 */
export const SURVIVOR = {
  coat: hexRgb('#b8432f'),
  coatDark: hexRgb('#96352a'),
  scarf: hexRgb('#e8a91c'),
  skin: hexRgb('#eebd93'),
  hair: hexRgb('#4a3220'),
  hat: hexRgb('#e6d3a3'),
  hatBand: hexRgb('#7a4a21'),
  pants: hexRgb('#3d5a66'),
  boot: hexRgb('#4c3826'),
  pack: hexRgb('#2e6f6a'),
  packRoll: hexRgb('#c95f38'),
  eye: hexRgb('#2b2320'),
};

export function survivorParts() {
  const S = SURVIVOR;
  // Core: torso, belt, scarf, head with a face, hat, backpack. Legs/arms attach separately.
  const core = new Geo();
  core.merge(boxGeo(0.8, 0.74, 0.46, S.coat), compose(0, 0.78, 0)); // coat torso
  core.merge(boxGeo(0.84, 0.12, 0.5, S.hair), compose(0, 0.8, 0)); // belt line
  core.merge(boxGeo(0.17, 0.09, 0.03, S.scarf), compose(0, 0.86, 0.26)); // belt buckle
  core.merge(boxGeo(0.2, 0.17, 0.03, S.coatDark), compose(-0.23, 0.98, 0.24)); // coat pockets
  core.merge(boxGeo(0.2, 0.17, 0.03, S.coatDark), compose(0.23, 0.98, 0.24));
  core.merge(boxGeo(0.12, 0.58, 0.02, S.pack), compose(-0.21, 1.06, 0.245)); // backpack straps
  core.merge(boxGeo(0.12, 0.58, 0.02, S.pack), compose(0.21, 1.06, 0.245));
  core.merge(boxGeo(0.86, 0.1, 0.52, S.coatDark), compose(0, 1.44, 0)); // coat collar
  core.merge(boxGeo(0.6, 0.2, 0.56, S.scarf), compose(0, 1.52, 0)); // scarf ring
  core.merge(boxGeo(0.3, 0.34, 0.1, S.scarf), compose(0.14, 1.2, 0.26)); // scarf tail
  // Head: skin block, hair cap behind and above, two eyes and a nose on the face.
  core.merge(boxGeo(0.52, 0.54, 0.5, S.skin), compose(0, 1.66, 0));
  core.merge(boxGeo(0.56, 0.18, 0.54, S.hair), compose(0, 2.1, 0));
  core.merge(boxGeo(0.56, 0.4, 0.12, S.hair), compose(0, 1.86, -0.22));
  core.merge(boxGeo(0.09, 0.11, 0.03, S.eye), compose(-0.13, 1.78, 0.26));
  core.merge(boxGeo(0.09, 0.11, 0.03, S.eye), compose(0.13, 1.78, 0.26));
  core.merge(boxGeo(0.13, 0.03, 0.02, S.hair), compose(-0.13, 1.93, 0.26)); // eyebrows
  core.merge(boxGeo(0.13, 0.03, 0.02, S.hair), compose(0.13, 1.93, 0.26));
  core.merge(boxGeo(0.1, 0.08, 0.06, S.skin), compose(0, 1.66, 0.27));
  core.merge(boxGeo(0.14, 0.03, 0.02, S.coatDark), compose(0, 1.52, 0.26)); // mouth
  core.merge(boxGeo(0.08, 0.16, 0.08, S.skin), compose(-0.3, 1.8, 0)); // ears
  core.merge(boxGeo(0.08, 0.16, 0.08, S.skin), compose(0.3, 1.8, 0));
  for (const by of [1.32, 1.14, 0.96]) core.merge(ballGeo(0.045, S.scarf, 1), compose(0, by, 0.245)); // coat buttons
  core.merge(boxGeo(0.16, 0.2, 0.05, S.scarf), compose(-0.05, 1.38, 0.27)); // scarf knot
  // Hat: wide cream brim and crown with a brown band, tipped very slightly.
  core.merge(boxGeo(0.94, 0.09, 0.94, S.hat), compose(0, 2.2, 0, 0, 1, 0, 0.03));
  core.merge(boxGeo(0.58, 0.3, 0.58, S.hat), compose(0, 2.24, 0, 0, 1, 0, 0.03));
  core.merge(boxGeo(0.62, 0.1, 0.62, S.hatBand), compose(0, 2.28, 0, 0, 1, 0, 0.03));
  // Backpack: teal body, flap, front pocket, a water bottle on the side, orange bedroll on top.
  core.merge(boxGeo(0.62, 0.72, 0.3, S.pack), compose(0, 0.86, -0.38));
  core.merge(boxGeo(0.66, 0.2, 0.34, S.packRoll), compose(0, 1.3, -0.38));
  core.merge(boxGeo(0.4, 0.3, 0.06, S.scarf), compose(0, 0.98, -0.55));
  core.merge(boxGeo(0.36, 0.3, 0.05, hexRgb('#265c57')), compose(0, 0.82, -0.56)); // front pocket
  core.merge(boxGeo(0.13, 0.34, 0.13, hexRgb('#7a4a21')), compose(0.4, 0.88, -0.38)); // bottle
  core.merge(boxGeo(0.09, 0.08, 0.09, COL.axeHead), compose(0.4, 1.24, -0.38)); // bottle cap

  const limb = (sleeve, lower, w = 0.22) => {
    const g = new Geo();
    g.merge(boxGeo(w, 0.42, w, sleeve), compose(0, -0.42, 0)); // upper, hanging down from the pivot
    g.merge(boxGeo(w * 0.9, 0.4, w * 0.9, lower), compose(0, -0.82, 0));
    return g;
  };
  const armL = limb(S.coat, S.skin);
  const armR = limb(S.coat, S.skin);
  // Weapons are separate parts now, drawn with the right arm's transform: what he holds
  // is what he has crafted. The hand axe is the starting tool.
  const weaponAxe = new Geo();
  weaponAxe.merge(boxGeo(0.08, 0.95, 0.08, COL.logBrown), compose(0, -1.05, 0.1, 0, 1, -0.35));
  weaponAxe.merge(boxGeo(0.34, 0.22, 0.05, COL.axeHead), compose(0.14, -1.32, 0.26));
  const weaponSpear = new Geo();
  weaponSpear.merge(boxGeo(0.07, 2.1, 0.07, COL.logBrown), compose(0, -1.35, 0.12, 0, 1, -0.3));
  weaponSpear.merge(coneGeo(0.11, 0.42, 5, COL.axeHead), compose(0.3, -2.2, 0.3, Math.PI, 1, -0.3));
  // A torch for the left hand: a wrapped stick; the flame is drawn separately when lit.
  const torch = new Geo();
  torch.merge(boxGeo(0.07, 0.8, 0.07, COL.logBrown), compose(0, -0.95, 0.08, 0, 1, -0.2));
  torch.merge(ballGeo(0.13, hexRgb('#8a6a42'), 0.9), compose(0.07, -1.32, 0.14));
  const legL = limb(S.pants, S.boot, 0.27);
  const legR = limb(S.pants, S.boot, 0.27);
  for (const leg of [legL, legR]) {
    leg.merge(boxGeo(0.29, 0.08, 0.38, hexRgb('#33261a')), compose(0, -0.82, 0.03)); // boot soles, toes forward
    leg.merge(boxGeo(0.26, 0.12, 0.26, S.hair), compose(0, -0.68, 0)); // boot cuffs
  }
  for (const arm of [armL, armR]) arm.merge(boxGeo(0.24, 0.14, 0.24, S.coatDark), compose(0, -0.5, 0)); // sleeve cuffs
  return { core, armL, armR, legL, legR, weaponAxe, weaponSpear, torch };
}

/** A wolf: deep chest, a proper snout, cone ears, a two-piece tail. About 2.4 long. */
export function wolfGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.6, 0.66, 1.55, COL.wolf), compose(0, 0.66, -0.1)); // body
  g.merge(boxGeo(0.64, 0.72, 0.5, COL.wolf), compose(0, 0.7, 0.72)); // chest
  g.merge(boxGeo(0.68, 0.3, 0.9, COL.wolfDark), compose(0, 1.06, 0.15, 0, 1, 0.16)); // neck ruff / mane
  g.merge(boxGeo(0.3, 0.22, 1.2, COL.wolfDark), compose(0, 1.0, -0.25)); // spine ridge
  g.merge(boxGeo(0.44, 0.44, 0.55, COL.wolf), compose(0, 0.98, 1.05)); // head
  g.merge(boxGeo(0.24, 0.22, 0.42, COL.wolfDark), compose(0, 0.86, 1.42)); // snout
  g.merge(boxGeo(0.13, 0.1, 0.1, hexRgb('#14161a')), compose(0, 0.94, 1.64)); // nose
  g.merge(boxGeo(0.2, 0.12, 0.3, COL.wolfDark), compose(0, 0.68, 1.38)); // jaw
  g.merge(coneGeo(0.13, 0.3, 4, COL.wolfDark), compose(-0.15, 1.32, 0.98, Math.PI / 4));
  g.merge(coneGeo(0.13, 0.3, 4, COL.wolfDark), compose(0.15, 1.32, 0.98, Math.PI / 4));
  for (const sx of [-0.19, 0.19]) for (const sz of [-0.55, 0.55]) {
    g.merge(boxGeo(0.16, 0.66, 0.16, COL.wolfDark), compose(sx, 0, sz));
    g.merge(boxGeo(0.2, 0.09, 0.26, COL.wolf), compose(sx, 0, sz + 0.04)); // paws
  }
  g.merge(boxGeo(0.15, 0.15, 0.62, COL.wolfDark), compose(0, 1.0, -1.05, 0, 1, -0.45)); // tail, raised
  g.merge(boxGeo(0.13, 0.13, 0.45, COL.wolf), compose(0, 1.22, -1.42, 0, 1, -0.15));
  g.merge(boxGeo(0.11, 0.11, 0.3, COL.wolfDark), compose(0, 1.3, -1.68, 0, 1, 0.1)); // tail tip
  return g;
}

/** A campfire: stone ring, crossed logs, and a cooking tripod with a hanging pot. */
export function campfireGeo() {
  const g = new Geo();
  g.merge(ballGeo(0.95, hexRgb('#5c564c'), 0.1), compose(0, 0.03, 0)); // ash disc under the fire
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.12;
    g.merge(ballGeo(0.19 + (i % 3) * 0.03, COL.stone, 0.8), compose(Math.cos(a) * 0.88, 0.1, Math.sin(a) * 0.88));
  }
  g.merge(boxGeo(1.15, 0.2, 0.24, COL.logBrown), compose(0, 0.12, 0, 0.5));
  g.merge(boxGeo(1.15, 0.2, 0.24, COL.logBrown), compose(0, 0.12, 0, -0.6));
  g.merge(boxGeo(0.95, 0.17, 0.2, hexRgb('#654628')), compose(0, 0.3, 0, 1.1)); // third log, stacked
  // Three short poles leaning into a tripod, and the pot that hangs over the flame.
  const iron = hexRgb('#3a3d42');
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    g.merge(boxGeo(0.07, 1.5, 0.07, COL.logBrown), compose(Math.cos(a) * 0.46, 0.42, Math.sin(a) * 0.46, 0, 1, -Math.sin(a) * 0.38, Math.cos(a) * 0.38));
  }
  g.merge(boxGeo(0.05, 0.34, 0.05, iron), compose(0, 0.98, 0));
  g.merge(ballGeo(0.3, iron, 0.85), compose(0, 0.72, 0));
  g.merge(boxGeo(0.66, 0.07, 0.66, hexRgb('#2c2e33')), compose(0, 0.97, 0));
  // A roasting spit to the side: two forked sticks, a crossbar, and tonight's dinner.
  for (const s of [-1, 1]) {
    g.merge(boxGeo(0.07, 1.0, 0.07, COL.logBrown), compose(s * 0.95, 0, 0.55));
    g.merge(boxGeo(0.05, 0.3, 0.05, COL.logBrown), compose(s * 0.95 + 0.08, 0.95, 0.55, 0, 1, 0, -0.5));
  }
  g.merge(boxGeo(2.0, 0.06, 0.06, COL.logBrown), compose(0, 1.02, 0.55));
  g.merge(ballGeo(0.21, hexRgb('#9c5a30'), 0.9), compose(0.3, 0.78, 0.55));
  g.merge(boxGeo(0.05, 0.3, 0.05, hexRgb('#efe6d0')), compose(0.3, 0.95, 0.55, 0, 1, 0, 0.4));
  return g;
}

export function flameGeo() {
  const g = new Geo();
  g.merge(coneGeo(0.42, 1.15, 6, COL.flameOuter), compose(0, 0.18, 0));
  g.merge(coneGeo(0.24, 0.78, 6, COL.flameInner), compose(0.05, 0.2, 0.03));
  return g;
}

/** A wooden wall: five planks of uneven height with pointed tops, lashed by two crossbars. */
export function wallGeo() {
  const g = new Geo();
  const heights = [1.42, 1.58, 1.5, 1.62, 1.44];
  for (let i = 0; i < 5; i += 1) {
    const x = (i - 2) * 0.44;
    const h = heights[i];
    g.merge(boxGeo(0.4, h, 0.15, i % 2 ? COL.wallWood : hexRgb('#96703f')), compose(x, 0, 0));
    g.merge(coneGeo(0.28, 0.3, 4, i % 2 ? COL.wallWood : hexRgb('#96703f')), compose(x, h, 0, Math.PI / 4));
  }
  g.merge(boxGeo(2.25, 0.2, 0.19, COL.wallDark), compose(0, 1.02, 0));
  g.merge(boxGeo(2.25, 0.2, 0.19, COL.wallDark), compose(0, 0.34, 0));
  g.merge(boxGeo(2.1, 0.17, 0.06, COL.wallDark), compose(0, 0.68, -0.13, 0, 1, 0, 0.42)); // diagonal brace, back face
  // Rope lashings where the crossbars meet the end posts: two small X wraps per bar.
  for (const bx of [-0.88, 0.88]) for (const by of [1.02, 0.34]) {
    g.merge(boxGeo(0.3, 0.07, 0.22, hexRgb('#c9b18a')), compose(bx, by, 0, 0, 1, 0, 0.6));
    g.merge(boxGeo(0.3, 0.07, 0.22, hexRgb('#c9b18a')), compose(bx, by, 0, 0, 1, 0, -0.6));
  }
  return g;
}

/** A tent: an orange prism with ridge poles, a tied door flap and a little pennant. */
export function tentGeo() {
  const g = new Geo();
  g.merge(prismGeo(2.3, 1.7, 2.9, COL.tentA), compose(0, 0, 0));
  g.merge(boxGeo(0.9, 1.15, 0.08, COL.tentB), compose(0, 0, -1.47)); // back vent panel
  for (const s of [-1, 1]) g.merge(boxGeo(0.11, 1.5, 0.11, COL.logBrown), compose(s * 1.02, 0, 1.42, 0, 1, 0, -s * 0.62)); // A-frame legs
  g.merge(boxGeo(0.14, 0.14, 3.5, COL.logBrown), compose(0, 1.72, 0)); // ridge pole, proud of both ends
  g.merge(boxGeo(0.9, 1.15, 0.08, COL.tentB), compose(0, 0, 1.47)); // door
  g.merge(boxGeo(0.4, 0.7, 0.06, hexRgb('#8a4526')), compose(0.42, 0, 1.5, 0, 1, 0, 0.5)); // flap, tied open
  g.merge(boxGeo(2.5, 0.06, 3.1, hexRgb('#8a5a3a')), compose(0, 0.01, 0)); // groundsheet edge
  // The pennant: a pole at the ridge end and a small scarf-orange flag.
  g.merge(boxGeo(0.06, 0.8, 0.06, COL.logBrown), compose(0, 1.78, -1.55));
  const flag = new Geo();
  flag.tri([0, 2.32, -1.55], [0, 2.02, -1.55], [0.62, 2.17, -1.55], hexRgb('#e8a91c'));
  g.merge(flag, compose(0, 0, 0));
  // Guy ropes from both ridge ends down to pegs — the detail that makes a tent read as pitched.
  for (const e of [-1, 1]) {
    g.merge(boxGeo(0.035, 1.95, 0.035, hexRgb('#d8cbb2')), compose(0, 0.72, e * 1.95, 0, 1, e * 0.62));
    g.merge(boxGeo(0.09, 0.3, 0.09, COL.logBrown), compose(0, 0, e * 2.42, 0, 1, 0, e * 0.3));
  }
  return g;
}

/** A snare: a bent sapling and a rope loop on the ground. */
export function snareGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.12, 1.15, 0.12, COL.logBrown), compose(0.7, 0, 0, 0, 1, 0, -0.45));
  const loop = new Geo();
  const segs = 9;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    loop.tri([Math.cos(a0) * 0.55, 0.05, Math.sin(a0) * 0.55], [Math.cos(a1) * 0.55, 0.05, Math.sin(a1) * 0.55], [0, 0.05, 0], COL.wallDark);
  }
  g.merge(loop, compose(0, 0, 0));
  return g;
}

/**
 * The island: a radial heightfield — a grass dome falling to a sand ring and under the sea.
 * `heightAt(x, z)` is exported alongside so the simulation walks the same ground the eye sees.
 */
export const ISLAND = { radius: 300, waterY: 0 };

export function makeIsland(rand) {
  // Landforms, layered: a broad dome, a scatter of hills, one real mountain with a
  // snowline, a highland shoulder, and a lake scooped below the water table inland.
  // THE MAP, drawn properly this time — a place, not a dome:
  // · an irregular coastline (headlands and a south-east bay), not a circle;
  // · the home meadow at the centre-south, flat grass around the spawn point;
  // · a river that rises on the mountain's foothills, bends past the meadow's edge
  //   (the ford there is the crossing) and runs south-east to the bay;
  // · the snow mountain in the north-west, a lake in the west hills, a rocky
  //   shoulder in the north-east, the dry savanna across the south.
  const bumps = [];
  for (let i = 0; i < 16; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = 24 + rand() * 225;
    bumps.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 26 + rand() * 36, h: 0.5 + rand() * 1.1 });
  }
  const MTN = { x: -140, z: -110, r: 66, h: 12 };
  const HIGH = { x: 140, z: -60, r: 70, h: 3.4 };
  const LAKE = { x: -135, z: 35, r: 38, h: -4.8 };
  const SAV = { x: 40, z: 175, r: 88 };
  const RIVER = [[-95, -70], [-55, -45], [-20, -40], [30, 5], [62, 60], [78, 120], [105, 185], [150, 240]];
  const FORDS = [[30, 5], [78, 120]];
  const gauss = (x, z, f) => { const d2 = (x - f.x) ** 2 + (z - f.z) ** 2; return Math.exp(-d2 / (f.r * f.r)); };
  const segDist = (x, z, ax, az, bx, bz) => {
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - (ax + vx * t), z - (az + vz * t));
  };
  const riverDist = (x, z) => {
    let d = 1e9;
    for (let i = 0; i < RIVER.length - 1; i += 1) d = Math.min(d, segDist(x, z, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
    return d;
  };
  const coastAt = (theta) => ISLAND.radius * (1 + 0.13 * Math.sin(3 * theta + 1.7) + 0.08 * Math.sin(6 * theta + 0.5) + 0.05 * Math.sin(11 * theta + 2.9));
  const heightAt = (x, z) => {
    const d = Math.sqrt(x * x + z * z);
    let h = 2.1;
    for (const b of bumps) {
      const bd = Math.sqrt((x - b.x) ** 2 + (z - b.z) ** 2);
      if (bd < b.r) h += b.h * (1 - bd / b.r);
    }
    h += MTN.h * gauss(x, z, MTN) + HIGH.h * gauss(x, z, HIGH);
    // Rocky shoulders on the great mountain, so its cone is not one smooth dune.
    h += 3.6 * gauss(x, z, { x: MTN.x + 34, z: MTN.z + 18, r: 30 }) + 2.8 * gauss(x, z, { x: MTN.x - 28, z: MTN.z + 30, r: 24 });
    h += LAKE.h * gauss(x, z, LAKE);
    // The river cuts toward a fixed waterline, fading out on high ground (its
    // headwaters are a hillside trickle, not a canyon through the summit).
    const rd = riverDist(x, z);
    if (rd < 26) {
      let w = Math.exp(-((rd / 7) ** 2)) * Math.max(0, 1 - Math.max(0, h - 5) / 3);
      h -= w * (h + 0.35) * 0.95;
      for (const f of FORDS) {
        const fd = Math.hypot(x - f[0], z - f[1]);
        if (fd < 10) h += 0.85 * Math.exp(-((fd / 8) ** 2));
      }
    }
    // The rim falls away to the sea along the irregular coast.
    const coast = coastAt(Math.atan2(z, x));
    const rim = Math.max(0, (d - coast * 0.8) / (coast * 0.2));
    h -= rim * rim * 6.5;
    // Home meadow: flat grass around the spawn point (4, -2), by design.
    const sd = Math.sqrt((x - 4) ** 2 + (z + 2) ** 2);
    const sw = Math.max(0, 1 - sd / 30);
    h = h * (1 - sw * sw) + 2.0 * (sw * sw);
    return h;
  };
  const seg = 300;
  const size = ISLAND.radius * 2;
  const g = new Geo();
  const pt = (i, j) => {
    const x = -ISLAND.radius + (i / seg) * size;
    const z = -ISLAND.radius + (j / seg) * size;
    return [x, heightAt(x, z), z];
  };
  const SANDS = [COL.sand, hexRgb('#e6cf9a'), hexRgb('#cdb276')];
  const ROCKS = [COL.cliff, hexRgb('#94846c'), hexRgb('#a08e76'), hexRgb('#8d7d66'), hexRgb('#97876d')];
  const SNOWS = [COL.snow, hexRgb('#dde7ee'), hexRgb('#f7fafc')];
  const colourFor = (x, z, h, rand2) => {
    // Every landform speaks in more than one shade, the way the grass already does —
    // a single flat colour per band reads as plastic, three neighbours read as rock.
    const pick = rand2();
    const from = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
    if (h < 0.55) return from(SANDS, pick);
    if (h > 10.5) return from(SNOWS, pick);
    if (h > 6.8) return from(ROCKS, pick);
    if (h < 0.95 && pick < 0.3) return from(SANDS, pick); // a patchy, worn shoreline, not a hard line
    if (gauss(x, z, SAV) > 0.42 && h < 6) return pick < 0.45 ? COL.dryA : pick < 0.8 ? COL.dryB : hexRgb('#c2b06a'); // the dry savanna
    return pick < 0.4 ? COL.grassA : pick < 0.75 ? COL.grassB : COL.grassC;
  };
  let seedN = 12345;
  const rand2 = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < seg; j += 1) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      const hMid = (a[1] + c[1]) / 2;
      const col = colourFor((a[0] + c[0]) / 2, (a[2] + c[2]) / 2, hMid, rand2);
      g.tri(a, b, c, col);
      g.tri(a, c, d, col);
    }
  }
  return { geo: g, heightAt };
}

/** A grass tuft: three small cones leaning apart — ground detail that kills the "empty" look. */
export function grassTuftGeo() {
  const g = new Geo();
  const greens = [COL.grassB, COL.grassC, COL.leafB, COL.grassA, COL.grassC];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    g.merge(coneGeo(0.08, 0.5 + (i % 3) * 0.12, 4, greens[i]), compose(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, 0, 1, 0, Math.cos(a) * 0.3));
  }
  g.merge(coneGeo(0.07, 0.62, 4, COL.grassB), compose(0, 0, 0));
  return g;
}

/** The same tuft gone to straw — dry grass for the savanna and the worn dirt. */
export function dryTuftGeo() {
  const g = new Geo();
  const straws = [hexRgb('#b3a354'), hexRgb('#a08d42'), hexRgb('#c2b06a'), hexRgb('#b3a354'), hexRgb('#a08d42')];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    g.merge(coneGeo(0.08, 0.5 + (i % 3) * 0.12, 4, straws[i]), compose(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, 0, 1, 0, Math.cos(a) * 0.3));
  }
  g.merge(coneGeo(0.07, 0.62, 4, hexRgb('#b3a354')), compose(0, 0, 0));
  return g;
}

/** A wildflower: a thin stem, a bright head, and four tiny petals around it. */
export function flowerGeo(color) {
  const g = new Geo();
  g.merge(boxGeo(0.05, 0.5, 0.05, COL.bush), compose(0, 0, 0));
  g.merge(ballGeo(0.1, hexRgb('#f2d54e'), 0.8), compose(0, 0.56, 0));
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.merge(ballGeo(0.09, color, 0.6), compose(Math.cos(a) * 0.13, 0.55, Math.sin(a) * 0.13));
  }
  return g;
}

/** A cloud: flattened white balls fused into one drifting slab. */
export function cloudGeo() {
  const g = new Geo();
  const white = hexRgb('#ffffff');
  g.merge(ballGeoHD(2.6, white, 0.36), compose(0, 0, 0));
  g.merge(ballGeo(1.9, white, 0.34), compose(2.2, -0.15, 0.4));
  g.merge(ballGeo(1.6, white, 0.34), compose(-2.1, -0.1, -0.3));
  g.merge(ballGeo(1.3, white, 0.3), compose(0.8, 0.28, -0.9));
  g.merge(ballGeo(1.1, white, 0.32), compose(-0.9, 0.32, 0.7));
  g.merge(ballGeo(0.9, white, 0.3), compose(3.1, -0.05, -0.5));
  return g;
}

/** A single impact chip — wood, leaf or stone — small enough to fly in a burst. */
export function chipGeo(col) { return boxGeo(0.12, 0.05, 0.12, col); }

/** A soft contact shadow: a very flat, dark disc that grounds an object on the grass. */
export function shadowGeo() {
  return ballGeo(1, hexRgb('#2e4526'), 0.06);
}

/** The night sky's stars: tiny balls scattered over a dome, drawn emissive after dark. */
export function starsGeo(rand) {
  const g = new Geo();
  const white = hexRgb('#dfe8ff');
  for (let i = 0; i < 210; i += 1) {
    const a = rand() * Math.PI * 2;
    const y = 0.18 + rand() * 0.75;
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * 165;
    g.merge(ballGeo(0.5 + rand() * 0.4, white, 1), compose(Math.cos(a) * r, y * 165, Math.sin(a) * r));
  }
  return g;
}

/** A flat white foam blob for the shoreline, drawn where the sea meets the sand. */
export function foamGeo() {
  return ballGeo(0.55, hexRgb('#eef6f2'), 0.18);
}

/** The sea: a wide disc at water level, in two tones of facet. */
export function seaGeo() {
  // One flat plane at y = 0, exactly. The old build alternated two blues in a
  // checkerboard of wedges, which read as a faceted, segmented surface instead of
  // water; now each ring shades by radius alone — a smooth gradient into the deep,
  // uniform all the way around, and the fog finishes it at the horizon.
  const g = new Geo();
  const R = 1500;
  const rings = [];
  for (let r = 0; r < R; r += 125) rings.push(r);
  rings.push(R);
  const segs = 64;
  const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const p = (rr, a) => [Math.cos(a) * rr, 0, Math.sin(a) * rr];
      const col = lerpC(COL.water, COL.waterDeep, (rings[r] / R) ** 1.5);
      g.quad(p(rings[r], a0), p(rings[r], a1), p(rings[r + 1], a1), p(rings[r + 1], a0), col);
    }
  }
  return g;
}

/** A beach palm: a trunk that leans as it climbs, a burst of long fronds, two coconuts. */
export function palmGeo() {
  const g = new Geo();
  // A palm is a leaning stack of trunk rings and a crown of ARCING fronds. The first
  // build made each frond a tall vertical plank; the second made two wide segments
  // that read as green roof beams with a lightning kink. Now each frond is three
  // NARROW segments with progressive tilt — rise, level, fall — a smooth arc.
  const darkTrunk = hexRgb('#66452a');
  const lean = [[0, 0], [0.16, 1.22], [0.34, 2.42], [0.55, 3.6]];
  lean.forEach(([lx, ly], i) => {
    g.merge(boxGeo(0.36 - i * 0.03, 1.3, 0.36 - i * 0.03, i % 2 ? darkTrunk : COL.trunk), compose(lx, ly, 0, 0, 1, 0, 0.07 + i * 0.05));
  });
  const crown = { x: 0.72, y: 4.62 };
  const frond = (col) => {
    const f = new Geo();
    f.merge(boxGeo(0.20, 0.05, 1.0, col), compose(0, 0.21, 0.47, 0, 1, -0.40, 0)); // rises out of the crown
    f.merge(boxGeo(0.155, 0.045, 0.85, col), compose(0, 0.335, 1.28, 0, 1, 0.12, 0)); // levels off
    f.merge(boxGeo(0.11, 0.04, 0.8, col), compose(0, 0.16, 1.95, 0, 1, 0.66, 0)); // then droops
    return f;
  };
  const frondA = frond(COL.palmLeaf);
  const frondB = frond(hexRgb('#55b968'));
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    g.merge(i % 2 ? frondB : frondA, compose(crown.x, crown.y, 0, a, 1));
  }
  const nut = hexRgb('#6d4c2f');
  g.merge(ballGeo(0.17, nut, 0.85), compose(crown.x - 0.15, crown.y - 0.2, 0.1));
  g.merge(ballGeo(0.15, nut, 0.85), compose(crown.x + 0.16, crown.y - 0.22, -0.08));
  g.merge(ballGeo(0.14, nut, 0.85), compose(crown.x + 0.01, crown.y - 0.26, 0.2));
  return g;
}

/** A boar: low, heavy, all shoulders — dark hide, pale tusks, a snout built for charging. */
export function boarGeo() {
  const g = new Geo();
  // v3 — v2 had TWO faults: its barrel merge passed the scale array as rotX,
  // which NaN-poisoned the vertices so the body never rendered at all (what
  // players saw was hump + head + legs under a flat mane slab: a table), and
  // the mane itself was a wide flat board. Now the barrel is really there,
  // the crest is a NARROW bristle ridge stepping down the spine, the head is
  // low and heavy with jowls, and the legs are short and thick.
  const hide = COL.boar;
  const dark = COL.boarDark;
  g.merge(ballGeo(1, hide, 0.62), compose(0, 0.8, -0.05, 0, [0.76, 0.78, 1.22])); // barrel, long in z
  g.merge(ballGeo(0.58, hide, 0.66), compose(0, 0.98, 0.38)); // shoulder hump
  g.merge(ballGeo(0.52, hexRgb('#6e5844'), 0.6), compose(0, 0.48, -0.1, 0, [0.68, 0.5, 1.05])); // belly shade
  g.merge(boxGeo(0.15, 0.2, 0.85, dark), compose(0, 1.3, 0.28, 0, 1, 0.10, 0)); // bristle crest, front
  g.merge(boxGeo(0.14, 0.17, 0.8, dark), compose(0, 1.22, -0.5, 0, 1, 0.16, 0)); // bristle crest, rear
  for (let i = 0; i < 4; i += 1) g.merge(coneGeo(0.06, 0.22, 4, dark), compose(0, 1.4 - i * 0.04, 0.55 - i * 0.3)); // crest spikes
  g.merge(ballGeo(0.46, hide, 0.72), compose(0, 0.72, 0.95, 0, [0.9, 0.85, 1.0])); // head, carried low
  g.merge(ballGeo(0.2, dark, 0.7), compose(0.26, 0.56, 1.05)); // jowls
  g.merge(ballGeo(0.2, dark, 0.7), compose(-0.26, 0.56, 1.05));
  g.merge(boxGeo(0.4, 0.3, 0.36, dark), compose(0, 0.56, 1.38)); // snout
  g.merge(ballGeo(0.15, hexRgb('#8a6a52'), 0.55), compose(0, 0.58, 1.58)); // nose disc
  g.merge(coneGeo(0.08, 0.38, 4, COL.snow), compose(0.2, 0.5, 1.42, 0, 1, -0.55, 0)); // tusks curl up
  g.merge(coneGeo(0.08, 0.38, 4, COL.snow), compose(-0.2, 0.5, 1.42, 0, 1, -0.55, 0));
  g.merge(ballGeo(0.05, hexRgb('#14100c'), 1), compose(0.24, 0.82, 1.22)); // eyes
  g.merge(ballGeo(0.05, hexRgb('#14100c'), 1), compose(-0.24, 0.82, 1.22));
  g.merge(coneGeo(0.13, 0.34, 4, dark), compose(0.28, 1.08, 0.78, 0, 1, 0, -0.4)); // ears, swept back
  g.merge(coneGeo(0.13, 0.34, 4, dark), compose(-0.28, 1.08, 0.78, 0, 1, 0, 0.4));
  for (const [lx, lz] of [[0.28, 0.5], [-0.28, 0.5], [0.28, -0.55], [-0.28, -0.55]]) {
    g.merge(boxGeo(0.2, 0.52, 0.2, dark), compose(lx, 0, lz)); // short thick legs
  }
  g.merge(boxGeo(0.08, 0.42, 0.08, dark), compose(0, 0.72, -1.18, 0, 1, 0.5, 0)); // tail
  g.merge(ballGeo(0.09, dark, 1), compose(0, 0.48, -1.3)); // tail tuft
  return g;
}

/** A fish built to cruise at the surface: plump body, forked tail, dorsal fin. */
export function fishGeo(color) {
  const g = new Geo();
  g.merge(ballGeo(0.5, color, 0.8), compose(0, 0, 0, 0, [0.44, 0.36, 1.05])); // body, long in z
  g.merge(ballGeo(0.2, color, 0.8), compose(0, 0.01, 0.4)); // head swell
  g.merge(boxGeo(0.05, 0.36, 0.3, color), compose(0, 0, -0.62, 0, 1, 0, 0.6)); // tail fin, forked read
  g.merge(boxGeo(0.05, 0.2, 0.3, color), compose(0, 0.2, -0.05)); // dorsal fin
  return g;
}

/** A camp bed: plank frame, cream mattress, orange blanket, a small pillow. */
export function bedGeo() {
  const g = new Geo();
  g.merge(boxGeo(1.1, 0.18, 2.3, COL.wallDark), compose(0, 0.22, 0));
  for (const [lx, lz] of [[0.48, 1.05], [-0.48, 1.05], [0.48, -1.05], [-0.48, -1.05]]) {
    g.merge(boxGeo(0.14, 0.3, 0.14, COL.wallDark), compose(lx, 0, lz));
  }
  g.merge(boxGeo(1.0, 0.16, 2.15, hexRgb('#e6ddc4')), compose(0, 0.4, 0)); // mattress
  g.merge(boxGeo(1.0, 0.1, 1.25, COL.coat), compose(0, 0.5, -0.4)); // blanket
  g.merge(boxGeo(0.62, 0.14, 0.42, hexRgb('#f2ecd8')), compose(0, 0.52, 0.82)); // pillow
  g.merge(boxGeo(1.1, 0.55, 0.12, COL.wallDark), compose(0, 0.3, 1.14)); // headboard
  return g;
}

/** The ancient ruins: a broken ring of standing stones around a mossy altar. */
export function ruinsGeo() {
  const g = new Geo();
  // v2 (xin could not find the ruins AT ALL): the old site was a ring of
  // knee-high stones lost among the trees. Now it is a landmark — a two-tier
  // stone plaza, a ring of real columns, a broken arch, a fallen column, and
  // a broken tower near nine units tall that pokes above the canopy.
  const S = COL.stone;
  const SB = hexRgb('#7d838a'); // COL.rockB at landmark scale read as black slabs
  g.merge(ballGeo(1, SB, 0.34), compose(0, 0, 0, 0, [8.4, 1, 8.4])); // plaza, lower tier — thickened (xin: the site read as flat)
  g.merge(ballGeo(1, S, 0.34), compose(0, 0.34, 0, 0, [5.8, 1, 5.8])); // plaza, upper tier (top ~0.68)
  // A curb ring of edge stones on the lower tier, so the platform has a readable rim.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    g.merge(boxGeo(1.9, 0.42, 0.55, i % 2 ? S : SB), compose(Math.cos(a) * 7.9, 0.3, Math.sin(a) * 7.9, Math.atan2(-Math.cos(a), -Math.sin(a))));
  }
  // Entry steps up to the plaza, on the arch side.
  g.merge(boxGeo(2.6, 0.2, 1.1, SB), compose(0, 0, 9.1, 0));
  g.merge(boxGeo(2.6, 0.42, 1.1, S), compose(0, 0, 8.0, 0));
  // The broken tower, back-left of the plaza: shrinking, slightly rotated
  // storeys and a jagged crown; one crown block lies fallen beside it.
  const tx = -4.4, tz = -3.6;
  g.merge(boxGeo(3.4, 2.6, 3.4, S), compose(tx, 0.3, tz, 0.3));
  g.merge(boxGeo(2.95, 2.6, 2.95, SB), compose(tx, 2.9, tz, 0.44));
  g.merge(boxGeo(2.5, 2.4, 2.5, S), compose(tx, 5.5, tz, 0.18));
  g.merge(boxGeo(1.75, 1.7, 1.75, SB), compose(tx - 0.3, 7.9, tz, 0.55));
  g.merge(boxGeo(0.95, 0.9, 0.95, S), compose(tx + 0.45, 8.15, tz + 0.3, 0.95));
  g.merge(boxGeo(0.7, 1.5, 0.7, SB), compose(tx + 1.9, 0.6, tz + 1.2, 0.2, 1, 0, 0.5));
  // Column ring on the upper tier; standing columns wear capitals.
  const cols = [[3.4, 0, 3.9, 0.03], [2.4, 2.4, 2.7, -0.06], [0, 3.4, 4.5, 0], [-2.4, 2.4, 1.7, 0.14], [-3.4, 0, 3.0, -0.04], [2.4, -2.4, 1.2, 0.3], [0, -3.4, 2.3, 0.06]];
  for (const [x, z, h, tilt] of cols) {
    g.merge(boxGeo(0.82, h, 0.82, S), compose(x, 0.62, z, Math.atan2(x, z), 1, tilt, 0));
    if (h > 2.5) g.merge(boxGeo(1.1, 0.34, 1.1, SB), compose(x, 0.62 + h, z, Math.atan2(x, z), 1, tilt, 0));
  }
  // The broken arch at the plaza's front edge: two pillars, one lintel up,
  // the other half fallen.
  g.merge(boxGeo(0.9, 3.3, 0.9, S), compose(-1.7, 0.28, 6.4, 0));
  g.merge(boxGeo(0.9, 3.3, 0.9, S), compose(1.7, 0.28, 6.4, 0));
  g.merge(boxGeo(4.6, 0.75, 1.0, SB), compose(0, 3.58, 6.4, 0, 1, 0, 0.045));
  g.merge(boxGeo(2.0, 0.7, 0.95, SB), compose(3.6, 0.15, 7.6, 0.7, 1, 0, 1.25));
  // A fallen column in three drums, spilt from the ring.
  for (let i = 0; i < 3; i += 1) g.merge(boxGeo(0.85, 1.25, 0.85, S), compose(4.6 + i * 0.95, 0.3, 3.4 - i * 0.35, 0.4 * i, 1, Math.PI / 2, 0));
  // The altar, centre stage: slab, moss, two guardian obelisks.
  g.merge(boxGeo(1.9, 0.75, 1.15, SB), compose(0, 0.62, 0, 0.4));
  g.merge(boxGeo(2.35, 0.26, 1.55, S), compose(0, 1.37, 0, 0.4));
  g.merge(ballGeo(1, COL.bush, 0.16), compose(0.3, 1.52, 0.1, 0, [1.1, 0.5, 0.8])); // moss on the altar
  g.merge(coneGeo(0.34, 1.7, 4, SB), compose(-2.2, 0.62, -1.4, 0.4));
  g.merge(coneGeo(0.34, 1.25, 4, SB), compose(2.2, 0.62, -1.4, 0.4, 1, 0, 0.16));
  // Rubble: the centuries, scattered.
  const rub = [[5.8, -2.2, 0.5], [-6.1, 1.8, 0.8], [1.8, -5.9, 0.4], [-2.6, 5.6, 0.65], [6.4, 3.1, 0.35], [-5.2, -4.8, 0.55]];
  for (const [x, z, sc] of rub) g.merge(boxGeo(0.9, 0.6, 0.7, SB), compose(x, 0.3, z, x * 1.7, sc + 0.4));
  return g;
}

/** The ruins chest: dark wood, iron bands, a golden clasp. It practically glows "open me". */
export function chestGeo() {
  const g = new Geo();
  g.merge(boxGeo(0.95, 0.55, 0.62, COL.wallDark), compose(0, 0, 0));
  g.merge(ballGeo(1, COL.wallWood, 0.5), compose(0, 0.52, 0, 0, [0.48, 0.3, 0.31])); // curved lid
  g.merge(boxGeo(0.12, 0.62, 0.66, COL.rockB), compose(0.3, 0, 0));
  g.merge(boxGeo(0.12, 0.62, 0.66, COL.rockB), compose(-0.3, 0, 0));
  g.merge(boxGeo(0.2, 0.26, 0.08, COL.gold), compose(0, 0.34, 0.32)); // clasp
  return g;
}
