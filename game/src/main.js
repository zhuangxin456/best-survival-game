// Ember Isle's entry point: owns the WebGL renderer, the follow/orbit camera with its
// first-person mode, the fixed-step loop, the DOM HUD and the three screens. The simulation
// lives in world.js, the geometry in models.js, the GPU in engine.js.

import { Renderer } from './engine.js';
import { compose, hexRgb, lerp3, clamp, mat4Multiply, mat4Perspective, mat4LookAt, mat4Ortho } from './math3d.js';
import { bedGeo, birchGeo, boarGeo, bushGeo, campfireGeo, chestGeo, chipGeo, cloudGeo, fernGeo, fiberGeo, flameGeo, dryTuftGeo, fishGeo, foamGeo, flowerGeo, grassTuftGeo, isletGeo, leafTreeGeo, logGeo, mountainsGeo, palmGeo, pineGeo, pineGeoB, rabbitGeo, rockGeo, rockMossGeo, ruinsGeo, seaGeo, shadowGeo, snareGeo, spikesGeo, starsGeo, stumpGeo, survivorParts, tentGeo, toadstoolGeo, wallGeo, wolfGeo, ISLAND } from './models.js';
import { Geo, ballGeo } from './engine.js';
import { makeRandom } from './random.js';
import { mat4Multiply as mm, mat4RotateX } from './math3d.js';
import { World, EVENT_DAY, EVENT_OVER, QUESTS } from './world.js';
import { stageShot } from './shots.js';
import { Sound } from './audio.js';

const STEP = 1 / 60;
const VIEW_W = 1280;
const VIEW_H = 720;
const BEST_KEY = 'ember-isle.best';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = new Renderer(canvas);

function fitCanvas() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const CREATURE = 0.85; // xin: survivor and animals a touch smaller against the island; gameplay radii untouched
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const world = new World(seed);
const sound = new Sound();

// Uploaded geometry handles.
const H = {
  island: renderer.upload(world.islandGeo),
  sea: renderer.upload(seaGeo()),
  pine: renderer.upload(pineGeo()),
  pineB: renderer.upload(pineGeoB()),
  birch: renderer.upload(birchGeo()),
  palm: renderer.upload(palmGeo()),
  boar: renderer.upload(boarGeo()),
  bed: renderer.upload(bedGeo()),
  ruins: renderer.upload(ruinsGeo()),
  chest: renderer.upload(chestGeo()),
  mountains: renderer.upload(mountainsGeo(makeRandom(seed * 41 + 9))),
  leaf: renderer.upload(leafTreeGeo()),
  rock: renderer.upload(rockGeo()),
  rockMoss: renderer.upload(rockMossGeo()),
  rockSnow: (() => { const g = new Geo(); g.merge(rockGeo(() => 0.5), compose(0, 0, 0, 0, 1)); g.merge(ballGeo(0.6, [0.92, 0.95, 0.98], 0.5), compose(0, 1.14, 0, 0, 1)); return renderer.upload(g); })(),
  islet: renderer.upload(isletGeo()),
  logSeat: renderer.upload(logGeo()),
  bush: renderer.upload(bushGeo(true)),
  bushBare: renderer.upload(bushGeo(false)),
  survivor: (() => { const parts = survivorParts(); const out = {}; for (const k of Object.keys(parts)) out[k] = renderer.upload(parts[k]); return out; })(),
  wolf: renderer.upload(wolfGeo()),
  campfire: renderer.upload(campfireGeo()),
  flame: renderer.upload(flameGeo()),
  wall: renderer.upload(wallGeo()),
  tent: renderer.upload(tentGeo()),
  spikes: renderer.upload(spikesGeo()),
  rabbit: renderer.upload(rabbitGeo()),
  fiber: renderer.upload(fiberGeo()),
  snare: renderer.upload(snareGeo()),
  eye: renderer.upload(ballGeo(0.055, [1, 0.25, 0.2], 1)),
  tentGlow: (() => { const q = new Geo(); q.quad([-0.33, -0.48, 0], [0.33, -0.48, 0], [0.33, 0.48, 0], [-0.33, 0.48, 0], [0.8, 0.55, 0.3]); q.quad([0.33, -0.48, 0], [-0.33, -0.48, 0], [-0.33, 0.48, 0], [0.33, 0.48, 0], [0.8, 0.55, 0.3]); return renderer.upload(q); })(),
  shadow: renderer.upload(shadowGeo()),
  chipWood: renderer.upload(chipGeo([0.42, 0.28, 0.13])),
  chipWoodL: renderer.upload(chipGeo([0.6, 0.44, 0.21])),
  chipLeaf: renderer.upload(chipGeo([0.16, 0.35, 0.12])),
  chipLeafL: renderer.upload(chipGeo([0.33, 0.63, 0.26])),
  chipStone: renderer.upload(chipGeo([0.52, 0.54, 0.57])),
  chipStoneD: renderer.upload(chipGeo([0.33, 0.34, 0.37])),
  chipBerry: renderer.upload(chipGeo([0.78, 0.22, 0.17])),
  chipFoam: renderer.upload(chipGeo([0.93, 0.97, 1.0])),
  chipSplash: renderer.upload(chipGeo([0.55, 0.78, 0.92])),
  spark: renderer.upload(ballGeo(0.05, [1, 0.62, 0.2], 1)),
  stars: renderer.upload(starsGeo(makeRandom(seed * 13 + 5))),
  fishA: renderer.upload(fishGeo(hexRgb('#e07b39'))),
  fishB: renderer.upload(fishGeo(hexRgb('#7fb3c8'))),
  fishC: renderer.upload(fishGeo(hexRgb('#c95f4e'))),
  relic: renderer.upload(ballGeo(0.16, hexRgb('#f2b53a'), 1)),
};
void H.snare;

// ---------- ground dressing ----------
// Hundreds of small things merged into ONE static geometry: grass tufts and wildflowers on
// the meadow, pebbles and foam where the sand meets the sea. Density is what separates
// "low-poly diorama" from "empty tech demo", and merging keeps it to a single draw call.
function buildDecor() {
  const rand = makeRandom(seed * 31 + 7);
  const CH = 100;
  const chunks = new Map();
  const geoFor = (x, z) => {
    const key = `${Math.floor(x / CH)},${Math.floor(z / CH)}`;
    if (!chunks.has(key)) chunks.set(key, { geo: new Geo(), x: Math.floor(x / CH) * CH + CH / 2, z: Math.floor(z / CH) * CH + CH / 2 });
    return chunks.get(key).geo;
  };
  const tuft = grassTuftGeo();
  const foam = foamGeo();
  const pebble = ballGeo(0.3, [0.62, 0.62, 0.6], 0.6);
  const flowerCols = [[0.85, 0.3, 0.45], [0.95, 0.8, 0.25], [0.9, 0.9, 0.95], [0.65, 0.45, 0.9]];
  const flowers = flowerCols.map((c) => flowerGeo(c));
  const scatter = (count, fn) => {
    for (let i = 0; i < count; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (ISLAND.radius - 4);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      fn(geoFor(x, z), x, z, world.groundY(x, z));
    }
  };
  // Band-targeted scattering: plain scatter samples the whole island disc, so a
  // thin band (rock slopes, the snow cap) catches only a sliver of the tries —
  // the mountain ended up wearing ~20 boulders instead of hundreds and read as
  // bare plastic. scatterOn keeps sampling until the band itself is full.
  const scatterOn = (count, ok, fn) => {
    let placed = 0;
    for (let tries = 0; tries < count * 60 && placed < count; tries += 1) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (ISLAND.radius - 4);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const h = world.groundY(x, z);
      if (ok(x, z, h)) { fn(geoFor(x, z), x, z, h); placed += 1; }
    }
  };
  scatter(12000, (g, x, z, h) => { if (h > 0.7 && h < 6.5) g.merge(tuft, compose(x, h - 0.03, z, rand() * 6.3, 0.8 + rand() * 0.7)); });
  scatter(2600, (g, x, z, h) => { if (h > 0.8 && h < 6.5) g.merge(flowers[Math.floor(rand() * 4)], compose(x, h - 0.02, z, rand() * 6.3, 0.7 + rand() * 0.35)); });
  scatter(2400, (g, x, z, h) => { if (h > 0.15 && h < 0.75) g.merge(pebble, compose(x, h - 0.05, z, rand() * 6.3, 0.5 + rand())); });
  scatter(1500, (g, x, z, h) => { if (h > -0.25 && h < 0.3) g.merge(foam, compose(x, 0.06, z, rand() * 6.3, 0.7 + rand() * 1.3)); });
  const dirt = ballGeo(1, [0.3, 0.24, 0.16], 0.05);
  const patch = ballGeo(1, [0.14, 0.28, 0.09], 0.04);
  scatter(420, (g, x, z, h) => { if (h > 0.8 && h < 8) g.merge(patch, compose(x, h + 0.012, z, rand() * 6.3, [0.8 + rand() * 0.9, 1, 0.7 + rand() * 0.8])); });
  const log = logGeo();
  const stump = stumpGeo();
  const shroom = toadstoolGeo();
  scatter(420, (g, x, z, h) => { if (h > 0.8 && h < 7) g.merge(dirt, compose(x, h + 0.015, z, rand() * 6.3, [0.7 + rand() * 0.9, 1, 0.6 + rand() * 0.7])); });
  scatter(280, (g, x, z, h) => { if (h > 0.8 && h < 7.5) g.merge(log, compose(x, h - 0.04, z, rand() * 6.3, 0.8 + rand() * 0.5)); });
  scatter(190, (g, x, z, h) => { if (h > 0.8 && h < 7.5) g.merge(stump, compose(x, h - 0.03, z, rand() * 6.3, 0.9 + rand() * 0.4)); });
  scatter(280, (g, x, z, h) => { if (h > 0.9 && h < 7) g.merge(shroom, compose(x, h - 0.02, z, rand() * 6.3, 0.9 + rand() * 0.6)); });
  const fern = fernGeo();
  scatter(1500, (g, x, z, h) => { if (h > 1.0 && h < 7) g.merge(fern, compose(x, h - 0.02, z, rand() * 6.3, 0.9 + rand() * 0.8)); });
  // The high country, dressed: scree fields on the rock band and a pine
  // tree-line climbing the slopes. (The big boulders up here are world.rocks
  // now — mineable, not scenery.)
  const scree = ballGeo(0.3, [0.55, 0.53, 0.5], 0.55);
  scatterOn(450, (x, z, h) => h > 6.2 && h < 11.5, (g, x, z, h) => g.merge(scree, compose(x, h - 0.04, z, rand() * 6.3, 0.5 + rand() * 0.6)));
  const slopePine = pineGeo();
  scatterOn(240, (x, z, h) => h > 5.0 && h < 8.8, (g, x, z, h) => g.merge(slopePine, compose(x, h - 0.08, z, rand() * 6.3, 0.75 + rand() * 0.55)));
  // The dry country, dressed: straw tufts, bare thorn bushes and extra snags
  // across the southern savanna, so the dirt is a place and not a void.
  const dryTuft = dryTuftGeo();
  const bareBush = bushGeo(false);
  const inSav = (x, z, h) => h > 0.8 && h < 6 && Math.hypot(x - 40, z - 175) < 85;
  scatterOn(2200, inSav, (g, x, z, h) => g.merge(dryTuft, compose(x, h - 0.03, z, rand() * 6.3, 0.8 + rand() * 0.7)));
  scatterOn(130, inSav, (g, x, z, h) => g.merge(bareBush, compose(x, h - 0.04, z, rand() * 6.3, 0.9 + rand() * 0.5)));
  scatterOn(70, inSav, (g, x, z, h) => g.merge(stump, compose(x, h - 0.03, z, rand() * 6.3, 0.9 + rand() * 0.5)));
  return [...chunks.values()];
}
H.decorChunks = buildDecor().map((c) => ({ h: renderer.upload(c.geo), x: c.x, z: c.z }));

// Fish (xin: "I never see any fish"): schools cruising at the surface of the
// lake, the river and the coast, placed only where the water is really water.
const fishes = [];
{
  const rand = makeRandom(seed * 41 + 3);
  const handles = ['fishA', 'fishB', 'fishC'];
  const addSchool = (cx, cz, r, n) => {
    if (!(world.heightAt(cx, cz) < -0.25)) return;
    if (!(world.heightAt(cx + r, cz) < 0 && world.heightAt(cx - r, cz) < 0 && world.heightAt(cx, cz + r) < 0 && world.heightAt(cx, cz - r) < 0)) return;
    for (let i = 0; i < n; i += 1) {
      fishes.push({ cx, cz, r: r * (0.55 + rand() * 0.45), phase: rand() * Math.PI * 2, speed: 0.25 + rand() * 0.3, dir: rand() < 0.5 ? -1 : 1, scale: 0.8 + rand() * 0.5, h: handles[Math.floor(rand() * 3)] });
    }
  };
  addSchool(-135, 35, 17, 7);
  addSchool(-126, 26, 9, 5);
  for (const [rx, rz] of [[-55, -45], [-20, -40], [30, 5], [78, 120], [105, 185]]) addSchool(rx, rz, 3, 2);
  let shore = 0;
  for (let a = 0; a < Math.PI * 2 && shore < 8; a += 0.45) {
    for (let d = 285; d > 190 && shore < 8; d -= 12) {
      const cx = Math.cos(a) * d;
      const cz = Math.sin(a) * d;
      if (world.heightAt(cx, cz) < -0.5) { addSchool(cx, cz, 5, 2); shore += 1; break; }
    }
  }
}

// Clouds: a handful of slabs drifting slowly across the sky, rebuilt as transforms per frame.
const clouds = [];
{
  const rand = makeRandom(seed * 77 + 3);
  H.cloud = renderer.upload(cloudGeo());
  for (let i = 0; i < 14; i += 1) {
    clouds.push({ x: (rand() - 0.5) * 1100, z: (rand() - 0.5) * 1100, y: 38 + rand() * 16, s: 1.6 + rand() * 2.2, v: 0.55 + rand() * 0.5 });
  }
}

// ---------- sky and sun ----------
const SKY_STOPS = [
  [0.0, hexRgb('#f2a56b')], [0.08, hexRgb('#8ec9ee')], [0.42, hexRgb('#79bfe8')],
  [0.55, hexRgb('#e8845f')], [0.64, hexRgb('#232c4e')], [0.8, hexRgb('#161e3a')],
  [0.93, hexRgb('#1c2444')], [0.985, hexRgb('#f2a56b')], [1.0, hexRgb('#f2a56b')],
];
function skyAt(t) {
  for (let i = 0; i < SKY_STOPS.length - 1; i += 1) {
    const [t0, c0] = SKY_STOPS[i];
    const [t1, c1] = SKY_STOPS[i + 1];
    if (t >= t0 && t <= t1) return lerp3(c0, c1, (t - t0) / Math.max(0.0001, t1 - t0));
  }
  return SKY_STOPS[0][1];
}

function sunState(t) {
  // The sun crosses the sky during [0, 0.58]; the moon takes the night shift.
  const dayFrac = clamp(t / 0.58, 0, 1);
  const ang = dayFrac * Math.PI;
  const elev = Math.sin(ang);
  const dir = [-Math.cos(ang), Math.max(0.06, elev), 0.38];
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  const sunDir = [dir[0] / l, dir[1] / l, dir[2] / l];
  const dayAmt = clamp(elev * 1.6, 0, 1);
  const duskAmt = clamp(1 - Math.abs(elev - 0.12) * 5, 0, 1) * (t < 0.64 ? 1 : 0);
  const sunColor = lerp3(lerp3([0.16, 0.2, 0.34], [1.0, 0.62, 0.34], duskAmt), [1.02, 0.96, 0.86], dayAmt);
  const sunIntensity = 0.22 + dayAmt * 0.9;
  const ambient = lerp3([0.17, 0.19, 0.28], [0.46, 0.49, 0.53], dayAmt);
  return { sunDir, sunColor: sunColor.map((c) => c * sunIntensity), ambient };
}

// ---------- camera ----------
// The camera NEVER turns on its own: yaw/pitch change only when the player drags the
// mouse, and movement keys leave the view exactly where it was (an auto-follow that
// swung the horizon while walking was seasick-making). Dragging sets a TARGET and the
// live angles damp toward it every frame, so even a hard flick settles instead of snapping.
const cam = { mode: 'third', yaw: Math.PI, pitch: 0.44, yawT: Math.PI, pitchT: 0.44, dist: 11, distT: 11 };
let dragging = false;
let downAt = null;
let clickPulse = false;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a capture failure must never eat the click */ }
  // One press, one action (xin's rule): the tool swings exactly once per click.
  // Holding the button down repeats nothing; the step loop consumes the pulse.
  if (screen === 'play' && e.button === 0) clickPulse = true;
});
canvas.addEventListener('pointerup', () => {
  dragging = false;
  downAt = null;
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  cam.yawT -= e.movementX * 0.0052;
  cam.pitchT = clamp(cam.pitchT + e.movementY * 0.004, cam.mode === 'first' ? -1.2 : 0.08, cam.mode === 'first' ? 1.35 : 1.25);
});
canvas.addEventListener('wheel', (e) => { cam.distT = clamp(cam.distT + e.deltaY * 0.01, 6, 18); }, { passive: true });

function dampCamera(dt) {
  const k = Math.min(1, dt * 11);
  let dy = cam.yawT - cam.yaw;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  cam.yaw += dy * k;
  cam.pitch += (cam.pitchT - cam.pitch) * k;
  cam.dist += (cam.distT - cam.dist) * Math.min(1, dt * 8);
}

function cameraPose() {
  const p = world.player;
  const py = world.groundY(p.x, p.z) + p.airY;
  if (cam.mode === 'first') {
    const eye = [p.x, py + 1.74, p.z];
    const dir = [Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    return { eye, target: [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]] };
  }
  const cx = p.x - Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cz = p.z - Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cy = py + 1.6 + Math.sin(cam.pitch) * cam.dist;
  const groundAtCam = world.groundY(cx, cz);
  const eye = [cx, Math.max(cy, groundAtCam + 1.1), cz];
  return { eye, target: [p.x, py + 1.7, p.z] };
}

// ---------- input ----------
const keys = new Set();
const tapped = new Set();
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) tapped.add(e.code);
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
let mouseDown = false;
canvas.addEventListener('mousedown', () => { mouseDown = true; });
window.addEventListener('mouseup', () => { mouseDown = false; });

// ---------- HUD ----------
const el = (id) => document.getElementById(id);
const hud = el('hud');
const titleEl = el('title');
const overEl = el('over');
const viewBtn = el('viewBtn');
let best = 0;
try { best = Number.parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { best = 0; }

function setView(mode) {
  cam.mode = mode;
  cam.pitch = mode === 'first' ? 0.05 : 0.44;
  cam.pitchT = cam.pitch;
  viewBtn.textContent = mode === 'first' ? '👁 View: First person (V)' : '👁 View: Third person (V)';
}
viewBtn.addEventListener('click', () => setView(cam.mode === 'first' ? 'third' : 'first'));

// Pause menu and the full guide (xin: Esc pauses, and the instructions must be
// one click away, clearly laid out).
const fadeEl = el('fade');
const pauseEl = el('pause');
const howEl = el('how');
let howOpen = false;
function openHow() { howOpen = true; howEl.style.display = 'flex'; }
function closeHow() { howOpen = false; howEl.style.display = 'none'; }
function pauseGame() { screen = 'pause'; pauseEl.style.display = 'flex'; }
function resumeGame() { screen = 'play'; pauseEl.style.display = 'none'; }
// Esc again from the pause menu leaves the run and returns to the title
// screen (xin's request); the run is abandoned, a fresh island starts there.
function backToTitle() {
  screen = 'title';
  pauseEl.style.display = 'none';
  overEl.style.display = 'none';
  hud.style.display = 'none';
  titleEl.style.display = 'flex';
}
el('pauseResume').addEventListener('click', resumeGame);
el('pauseHow').addEventListener('click', openHow);
el('pauseRestart').addEventListener('click', () => { pauseEl.style.display = 'none'; startGame(); });
el('pauseHome').addEventListener('click', backToTitle);
el('overRetry').addEventListener('click', () => startGame());
el('overTitle').addEventListener('click', backToTitle);
el('howClose').addEventListener('click', closeHow);
el('titleHow').addEventListener('click', openHow);

function saveBest() {
  if (world.day > best) {
    best = world.day;
    try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* fine */ }
  }
}

function updateHud() {
  const p = world.player;
  el('healthFill').style.width = `${clamp(p.health, 0, 100)}%`;
  el('hungerFill').style.width = `${clamp(p.hunger, 0, 100)}%`;
  el('staminaFill').style.width = `${clamp(p.stamina, 0, 100)}%`;
  el('dayChip').textContent = `Day ${world.day} · ${world.phaseLabel()}`;
  el('invWood').textContent = String(world.inv.wood);
  el('invStone').textContent = String(world.inv.stone);
  el('invBerries').textContent = String(world.inv.berries);
  el('invFiber').textContent = String(world.inv.fiber);
  el('invMeat').textContent = String(world.inv.meat);
  el('invCooked').textContent = String(world.inv.cooked);
  el('invBandages').textContent = String(world.inv.bandages);
  el('invFish').textContent = String(world.inv.fish);
  el('invRelic').textContent = world.relic ? '1' : '0';
  el('relicSlot').style.opacity = world.relic ? '1' : '0.45';
  el('invCookedFish').textContent = String(world.inv.cookedFish);
  const quest = el('quest');
  if (world.questIdx < QUESTS.length) {
    quest.style.display = 'block';
    quest.textContent = `Objective: ${QUESTS[world.questIdx].text}${world.questHint()}`;
  } else quest.style.display = 'none';
  // Context prompt: whatever the world offers right here, spelled out as an action.
  // This is the difference between "a diorama" and "a game" for a first-time player.
  el('cross').style.display = cam.mode === 'first' ? 'block' : 'none';
  const promptEl = el('prompt');
  let promptHtml = '';
  const aim = p.gatherTarget || world.aimNode();
  if (aim) {
    const hits = aim.node.hp > 1 ? ` (${aim.node.hp} hits left)` : '';
    if (aim.kind === 'tree') promptHtml = `🌲 Tree — <b>click</b> to chop${p.gatherTarget ? hits : ''} → +3 wood`;
    else if (aim.kind === 'rock') promptHtml = `🪨 Rock — <b>click</b> to mine${p.gatherTarget ? hits : ''} → +2 stone`;
    else if (aim.kind === 'bush') promptHtml = `🫐 Berry bush — <b>click</b> to pick → +2 berries`;
    else if (aim.kind === 'fiber') promptHtml = `🌾 Fiber plant — <b>click</b> to pull → +2 fiber`;
  }
  if (!promptHtml) {
    const fire = world.built.find((b) => b.kind === 'campfire' && Math.hypot(p.x - b.x, p.z - b.z) < 3.4);
    if (fire && world.fireLit(fire) && world.inv.meat > 0) promptHtml = `🔥 Campfire — <b>F</b> to cook your raw meat`;
    else if (fire && !world.fireLit(fire)) promptHtml = `🔥 The fire is out — <b>F</b> to feed it wood and relight it`;
    else if (fire && fire.fuel < 30) promptHtml = `🔥 Fire burning low (${Math.ceil(fire.fuel)}s left) — <b>F</b> to feed it wood`;
    else if (world.nearestBuilt()) { const b = world.nearestBuilt(); const names = { campfire: '🔥 Campfire', wall: '🧱 Wooden wall', tent: '⛺ Tent', spikes: '🗡️ Spike trap', bed: '🛏 Bed' }; promptHtml = `${names[b.kind]} — <b>R</b> to dismantle it → ${world.refundText(b.kind)} back`; }
    else if (world.inv.bandages > 0 && p.health < 60) promptHtml = `🩹 You are hurt — <b>F</b> to bandage (+35 health)`;
    else if (world.ruins && !world.ruins.opened && Math.hypot(p.x - world.ruins.x, p.z - world.ruins.z) < 3.8) promptHtml = `🏺 The ancient chest — <b>F</b> to open it`;
    else if (world.built.some((b) => b.kind === 'bed' && Math.hypot(p.x - b.x, p.z - b.z) < 3.2) && world.darkness() > 0.3) promptHtml = `🛏 Bed — <b>F</b> to sleep until dawn`;
    else if (world.wolves.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < 6)) promptHtml = `🐺 Wolf! <b>Click</b> to fight — firelight keeps them back`;
    else if (world.boars.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < 7)) promptHtml = `🐗 Boar! It charges — <b>Click</b> to fight, worth 3 meat`;
    else if (p.fishT > 0) promptHtml = `🎣 Line in the water… ${Math.min(99, Math.round((p.fishT / 1.6) * 100))}%`;
    else if (world.tools.rod && world.shoreAhead()) promptHtml = `🎣 Fishable water — <b>click</b> to cast and fish`;
    else if (world.tools.rod && world.nearWater()) promptHtml = `🎣 Almost — face the water and step right to the edge to cast`;
    else if (world.rabbits.some((r) => Math.hypot(p.x - r.x, p.z - r.z) < 5)) promptHtml = `🐇 Rabbit — <b>Click</b> to hunt it for meat`;
    else if (world.questIdx === 0 && world.darkness() < 0.5) promptHtml = `Walk up to a tree and <b>click</b> to gather wood`;
  }
  promptEl.style.display = promptHtml ? 'block' : 'none';
  if (promptHtml) promptEl.innerHTML = promptHtml;
  const toast = el('toast');
  if (world.messageT > 0 && world.message) {
    toast.style.display = 'block';
    toast.textContent = world.message;
  } else toast.style.display = 'none';
  const can = (wood, stone, fiber = 0) => world.inv.wood >= wood && world.inv.stone >= stone && world.inv.fiber >= fiber;
  el('buildCampfire').className = 'build chip' + (can(5, 2) ? '' : ' off');
  el('buildWall').className = 'build chip' + (can(3, 0) ? '' : ' off');
  el('buildTent').className = 'build chip' + (can(6, 2) ? '' : ' off');
  el('buildSpikes').className = 'build chip' + (can(4, 2) ? '' : ' off');
  el('craftAxe').className = 'build chip' + (world.tools.axe ? ' off' : can(2, 3) ? '' : ' off');
  el('craftAxe').textContent = world.tools.axe ? '✓ Stone axe — carried' : '[5] Stone axe — 2 wood · 3 stone';
  el('craftSpear').className = 'build chip' + (world.tools.spear ? ' off' : can(4, 2, 2) ? '' : ' off');
  el('craftSpear').textContent = world.tools.spear ? '✓ Spear — carried' : '[6] Spear — 4 wood · 2 stone · 2 fiber';
  el('craftTorch').className = 'build chip' + (world.tools.torch ? ' off' : can(2, 0, 1) ? '' : ' off');
  el('craftTorch').textContent = world.tools.torch ? `🔦 Torch — ${Math.ceil(world.torchCharge)}s of light left` : '[7] Torch — 2 wood · 1 fiber';
  el('craftBandage').className = 'build chip' + (can(0, 0, 3) ? '' : ' off');
  el('buildBed').className = 'build chip' + (can(6, 0, 4) ? '' : ' off');
  el('craftRod').className = 'build chip' + (world.tools.rod ? ' off' : can(3, 0, 2) ? '' : ' off');
  el('craftRod').textContent = world.tools.rod ? '✓ Fishing rod — carried' : '[9] Fishing rod — 3 wood · 2 fiber';
}

// ---------- drawing the world ----------
const IDENTITY_UP = [0, 1, 0];
let smoothEye = null;
let smoothTarget = null;
let lastFrameT = 0;
function drawWorld(tNow) {
  const p = world.player;
  const rawPose = cameraPose();
  // Camera smoothing: the eye glides toward its mark instead of snapping, which is most of
  // the difference between "tech demo" and "game" in the first ten seconds of play.
  const dtF = Math.min(0.05, Math.max(0.001, tNow - lastFrameT));
  lastFrameT = tNow;
  if (!smoothEye) { smoothEye = [...rawPose.eye]; smoothTarget = [...rawPose.target]; }
  const k = Math.min(1, dtF * 9);
  for (let i = 0; i < 3; i += 1) {
    smoothEye[i] += (rawPose.eye[i] - smoothEye[i]) * k;
    smoothTarget[i] += (rawPose.target[i] - smoothTarget[i]) * k;
  }
  const pose = { eye: smoothEye, target: smoothTarget };
  const proj = mat4Perspective(1.05, VIEW_W / VIEW_H, 0.1, 2600);
  const view = mat4LookAt(pose.eye, pose.target, IDENTITY_UP);
  const viewProj = mat4Multiply(proj, view);
  const sky = skyAt(world.time);
  const sun = sunState(world.time);
  // Real shadows: first render the casters' depth from the sun's seat into the shadow map,
  // then the main pass darkens whatever the sun cannot see. The map follows the survivor,
  // so the shadows stay crisp where the action is.
  const shStrength = clamp((sun.sunDir[1] - 0.1) * 2.4, 0, 0.85) * (params.get('noshadow') ? 0 : 1);
  if (shStrength > 0.01) {
    // The shadow map is anchored to the ISLAND, never to the survivor (xin's final
    // word on the walking flicker: lighting must have NOTHING to do with where he
    // stands). Fixed eye, fixed target, fixed box — the shadow field is a function
    // of the world alone, so walking cannot change it by construction.
    const eyeS = [sun.sunDir[0] * 200, sun.sunDir[1] * 200 + 12, sun.sunDir[2] * 200];
    const sunVP = mat4Multiply(mat4Ortho(-230, 230, -230, 230, 20, 420), mat4LookAt(eyeS, [0, 0, 0], IDENTITY_UP));
    renderer.beginShadow(sunVP, shStrength);
    shadowPass = true;
    drawScene(tNow, sun);
    shadowPass = false;
    renderer.endShadow();
  } else {
    renderer.shadowStrength = 0;
    renderer.shadowViewProj = null;
  }
  renderer.begin(viewProj, pose.eye, sky);
  renderer.setSun(sun.sunDir, sun.sunColor, sun.ambient);
  renderer.setFog(sky, 90, 1050);
  // Fire lights: the nearest six BURNING campfires to the camera (a starved fire is dark).
  const fires = world.built.filter((b) => world.fireLit(b))
    .sort((a, b) => (Math.hypot(a.x - pose.eye[0], a.z - pose.eye[2]) - Math.hypot(b.x - pose.eye[0], b.z - pose.eye[2])))
    .slice(0, 6)
    .map((b) => ({ pos: [b.x, world.groundY(b.x, b.z) + 1.1, b.z], color: [1.0, 0.52, 0.2], range: 15 + Math.sin(b.lit * 9) * 1.2 }));
  // His torch, when he has crafted one and the dark is real, is his moving pool of safety.
  const dark = world.darkness();
  if (world.torchLit() && fires.length < 6 && !params.get('nohero')) {
    fires.push({ pos: [p.x, world.groundY(p.x, p.z) + 1.7, p.z], color: [1.05, 0.8, 0.5], range: 11 });
  }
  // The Sun Sigil (the ruins treasure) burns with its own steady gold light.
  if (world.relic && dark > 0.25 && fires.length < 6 && !params.get('nohero')) {
    fires.push({ pos: [p.x, world.groundY(p.x, p.z) + 1.9, p.z], color: [1.1, 0.85, 0.35], range: 12 });
  }
  renderer.setLights(fires);
  drawScene(tNow, sun);
}

let shadowPass = false;
// Impact particles: when a hit lands, the material answers — wood chips and leaves
// off a tree, stone chips off a rock, berries off a bush. The world reports hits on
// world.fx; the frame loop turns them into bursts here and steps the pool.
const parts = [];
function spawnBurst(kind, x, z, final) {
  const y = kind === 'splash' || kind === 'catch' ? 0.3 : world.groundY(x, z) + (kind === 'tree' ? 1.35 : 0.55);
  const sets = kind === 'tree' ? [[H.chipWood, 8], [H.chipWoodL, 4], [H.chipLeaf, 8]]
    : kind === 'rock' ? [[H.chipStone, 10], [H.chipStoneD, 5]]
    : kind === 'bush' ? [[H.chipLeaf, 8], [H.chipBerry, 5]]
    : kind === 'splash' ? [[H.chipFoam, 9], [H.chipSplash, 7]]
    : kind === 'catch' ? [[H.chipFoam, 6], [H.chipSplash, 4]]
    : [[H.chipLeafL, 9]];
  const mul = final ? 2.6 : 1;
  for (const [geo, n0] of sets) {
    const n = Math.round(n0 * mul);
    for (let i = 0; i < n; i += 1) {
      if (parts.length > 260) return;
      const ang = Math.random() * 6.283;
      const sp = 1.2 + Math.random() * 2.6;
      parts.push({
        geo, x: x + (Math.random() - 0.5) * 0.34, y: y + (Math.random() - 0.5) * 0.3, z: z + (Math.random() - 0.5) * 0.34,
        vx: Math.cos(ang) * sp, vy: 2.6 + Math.random() * 2.6, vz: Math.sin(ang) * sp,
        life: 0, max: 0.7 + Math.random() * 0.4, rot: Math.random() * 6.28, s: 1.5 + Math.random() * 1.2,
        grav: kind === 'fiber' ? -3.5 : -10,
      });
    }
  }
  // A caught fish pops clean out of the water in front of him — the feedback
  // a silent inventory +1 never gave (xin's complaint).
  if (kind === 'catch' && parts.length <= 260) {
    parts.push({ geo: H.fishB, x, y: 0.25, z, vx: 0, vy: 4.8, vz: 0, life: 0, max: 0.85, rot: 0.6, s: 0.95, grav: -11 });
  }
}

/** Every draw call for the 3D scene; runs twice a frame when the sun is up (shadow map, then screen). */
function drawScene(tNow, sun) {
  const p = world.player;
  const dark = world.darkness();
  if (!shadowPass) {
    renderer.draw(H.mountains, compose(0, 0, 0));
    renderer.draw(H.islet, compose(400, 0, -280, 0.6, 1.7));
    renderer.draw(H.islet, compose(-450, 0, 210, 2.4, 2.1));
  }
  renderer.draw(H.island, compose(0, 0, 0));
  if (!shadowPass) {
    for (const c of H.decorChunks) {
      if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 210 * 210) renderer.draw(c.h, compose(0, 0, 0));
    }
  }
  const darkNow = world.darkness();
  if (!shadowPass && darkNow > 0.45) renderer.draw(H.stars, compose(0, 0, 0), [darkNow * 1.5, darkNow * 1.5, darkNow * 1.7]);
  // Contact shadows ground everything while the sun is up: flat discs, sun-side offset.
  const showShadows = darkNow < 0.55 && !shadowPass;
  const shX = -sun.sunDir[0] * 0.5;
  const shZ = -sun.sunDir[2] * 0.5;
  const shadow = (x, z, s, sz) => {
    if (!showShadows) return;
    renderer.draw(H.shadow, compose(x + shX, world.groundY(x, z) + 0.05, z + shZ, 0, sz ? [s, 1, sz] : s));
  };
  if (!shadowPass) {
    renderer.draw(H.sea, compose(0, 0.02, 0)); // the sea is a plane: it never bobs or tilts
    const cloudShade = 1 - world.darkness() * 0.92;
    for (const c of clouds) {
      const cx = ((c.x + tNow * c.v + 150) % 300) - 150;
      renderer.draw(H.cloud, compose(cx, c.y, c.z, 0, c.s), [0.34 * cloudShade, 0.34 * cloudShade, 0.37 * cloudShade]);
    }
  }
  const far2 = (x, z, r) => (x - p.x) ** 2 + (z - p.z) ** 2 > r * r;
  for (const tr of world.trees) {
    if (tr.gone || far2(tr.x, tr.z, 150)) continue;
    shadow(tr.x, tr.z, 0.55 * tr.scale); // trunk contact only — the old canopy-sized flat disc clipped into slopes and shimmered against the real cast shadow (xin's weird flicker)
    const handle = tr.kind === 'pine' ? H.pine : tr.kind === 'pineB' ? H.pineB : tr.kind === 'birch' ? H.birch : tr.kind === 'palm' ? H.palm : H.leaf;
    // A tree being chopped shudders: a small rotational wobble while the axe is biting.
    const wob = tr.wobble > 0 ? Math.sin(tr.wobble * 34) * 0.03 * tr.wobble : 0;
    renderer.draw(handle, compose(tr.x, world.groundY(tr.x, tr.z) - 0.06, tr.z, tr.rot, tr.scale * (1 - (tr.punch || 0) * 0.085), 0, wob), [0, 0, 0], 1 + (tr.flash || 0) * 1.0);
  }
  for (const r of world.rocks) {
    if (far2(r.x, r.z, 150)) continue;
    if (r.gone) continue;
    shadow(r.x, r.z, 0.85 * r.scale);
    const wob = r.wobble > 0 ? Math.sin(r.wobble * 34) * 0.02 * r.wobble : 0;
    renderer.draw(r.snowy ? H.rockSnow : r.mossy ? H.rockMoss : H.rock, compose(r.x, world.groundY(r.x, r.z) - 0.05, r.z, r.rot, r.scale * (1 - (r.punch || 0) * 0.085), 0, wob), [0, 0, 0], 1 + (r.flash || 0) * 1.0);
  }
  for (const b of world.bushes) {
    if (far2(b.x, b.z, 140)) continue;
    shadow(b.x, b.z, 0.95);
    renderer.draw(b.berries ? H.bush : H.bushBare, compose(b.x, world.groundY(b.x, b.z) - 0.04, b.z, b.rot, 1), [0, 0, 0], 1 + (b.flash || 0) * 0.4);
  }
  for (const f of world.fibers) {
    if (far2(f.x, f.z, 140)) continue;
    if (!shadowPass) renderer.draw(H.fiber, compose(f.x, world.groundY(f.x, f.z) - 0.03, f.z, f.rot, f.ready ? 1 : 0.35), [0, 0, 0], 1 + (f.flash || 0) * 0.4);
  }
  for (const r of world.rabbits) {
    const hopY = r.hop > 0 ? Math.abs(Math.sin((0.32 - r.hop) * 9.8)) * 0.22 : 0;
    shadow(r.x, r.z, 0.43);
    renderer.draw(H.rabbit, compose(r.x, world.groundY(r.x, r.z) + hopY, r.z, r.heading, CREATURE), r.hurtT > 0 ? [0.45, 0.05, 0.05] : [0, 0, 0]);
  }
  for (const b of world.boars) {
    if (far2(b.x, b.z, 150)) continue;
    shadow(b.x, b.z, 0.94);
    renderer.draw(H.boar, compose(b.x, world.groundY(b.x, b.z) - 0.03, b.z, b.heading, CREATURE), b.hurtT > 0 ? [0.45, 0.05, 0.05] : [0, 0, 0]);
  }
  if (!shadowPass) {
    for (const f of fishes) {
      if (far2(f.cx, f.cz, 170)) continue;
      const a = f.phase + tNow * f.speed * f.dir;
      const x = f.cx + Math.cos(a) * f.r;
      const z = f.cz + Math.sin(a) * f.r;
      const heading = f.dir > 0 ? Math.atan2(-Math.sin(a), Math.cos(a)) : Math.atan2(Math.sin(a), -Math.cos(a));
      const wig = Math.sin(tNow * 7 + f.phase * 9) * 0.16;
      renderer.draw(H[f.h], compose(x, 0.03 + Math.sin(tNow * 1.3 + f.phase * 7) * 0.03, z, heading + wig, f.scale * CREATURE));
    }
  }
  if (world.ruins && !far2(world.ruins.x, world.ruins.z, 220)) {
    const ry = world.groundY(world.ruins.x, world.ruins.z) - 0.05;
    // No fake blob under the ruins (xin): the old radius-8 flat disc clipped into the
    // ground, flickered, and ironed the whole site flat. The real shadow map carries it.
    renderer.draw(H.ruins, compose(world.ruins.x, ry, world.ruins.z, 0.7, 1));
    const cx = world.ruins.x + 1.9;
    const cz = world.ruins.z + 1.3;
    // The chest stands ON the upper plaza tier, not sunk in it.
    renderer.draw(H.chest, compose(cx, world.groundY(cx, cz) + 0.6, cz, 2.2, 1), world.ruins.opened ? [0, 0, 0] : [0.10 + Math.sin(tNow * 3) * 0.04, 0.08, 0.01]);
  }
  for (const b of world.built) {
    if (far2(b.x, b.z, 180)) continue;
    const y = world.groundY(b.x, b.z) - 0.04;
    if (b.kind === 'campfire') {
      renderer.draw(H.campfire, compose(b.x, y, b.z, b.rot, 1));
      // Two log seats flank every fire: a camp is somewhere you sit.
      const sx = Math.cos(b.rot), sz = -Math.sin(b.rot);
      for (const s of [-1, 1]) {
        renderer.draw(H.logSeat, compose(b.x + sx * s * 2.1, world.groundY(b.x + sx * s * 2.1, b.z + sz * s * 2.1) - 0.03, b.z + sz * s * 2.1, b.rot + Math.PI / 2, 0.85));
      }
      const burning = world.fireLit(b);
      const flick = 1 + Math.sin(b.lit * 11) * 0.1 + Math.sin(b.lit * 23) * 0.05;
      if (!shadowPass && burning) renderer.draw(H.flame, compose(b.x, y, b.z, b.rot, [1, flick, 1]), [0.55, 0.2, 0.03]);
      // Sparks: five embers per fire, each on its own rising loop.
      for (let s = 0; s < 5 && !shadowPass && burning; s += 1) {
        const ph = (b.lit * 0.45 + s * 0.37) % 1;
        const sx = b.x + Math.sin(b.lit * 2.1 + s * 2.4) * 0.22 * (1 - ph);
        const sz = b.z + Math.cos(b.lit * 1.7 + s * 1.9) * 0.22 * (1 - ph);
        renderer.draw(H.spark, compose(sx, y + 0.9 + ph * 2.3, sz), [1.3 * (1 - ph), 0.55 * (1 - ph), 0.1]);
      }
    } else if (b.kind === 'wall') { shadow(b.x, b.z, 1.35, 0.55); renderer.draw(H.wall, compose(b.x, y, b.z, b.rot, 1)); }
    else if (b.kind === 'spikes') { shadow(b.x, b.z, 1.5, 0.8); renderer.draw(H.spikes, compose(b.x, y, b.z, b.rot, 1)); }
    else if (b.kind === 'bed') { shadow(b.x, b.z, 1.5, 0.9); renderer.draw(H.bed, compose(b.x, y, b.z, b.rot, 1)); }
    else if (b.kind === 'tent') {
      shadow(b.x, b.z, 1.6);
      renderer.draw(H.tent, compose(b.x, y, b.z, b.rot, 1));
      if (!shadowPass && darkNow > 0.35) { // lamplight in the doorway after dark
        const gx = b.x + Math.sin(b.rot) * 1.52, gz = b.z + Math.cos(b.rot) * 1.52;
        renderer.draw(H.tentGlow, compose(gx, y + 0.58, gz, b.rot), [(darkNow - 0.3) * 1.1, (darkNow - 0.3) * 0.55, (darkNow - 0.3) * 0.14]);
      }
    }
  }
  for (const w of world.wolves) {
    const y = world.groundY(w.x, w.z);
    shadow(w.x, w.z, 0.98);
    // A hurt wolf flashes hot for a beat.
    renderer.draw(H.wolf, compose(w.x, y, w.z, w.heading, CREATURE), w.hurtT > 0 ? [0.45, 0.08, 0.04] : [0, 0, 0]);
    if (dark > 0.35 && !shadowPass) {
      const fx = Math.sin(w.heading), fz = Math.cos(w.heading);
      const rx = Math.cos(w.heading), rz = -Math.sin(w.heading);
      for (const s of [-0.11, 0.11]) {
        renderer.draw(H.eye, compose(w.x + fx * 1.11 + rx * s, y + 0.95, w.z + fz * 1.11 + rz * s), [1, 0.1, 0.06]);
      }
    }
  }
  if (!shadowPass) {
    for (const pt of parts) renderer.draw(pt.geo, compose(pt.x, pt.y, pt.z, pt.rot + pt.life * 9, pt.s * (1 - (pt.life / pt.max) * 0.55)));
  }
  if (cam.mode !== 'first') {
    shadow(p.x, p.z, 0.68);
    drawSurvivor(tNow);
  }
}

/**
 * The survivor, part by part: legs swing against the arms as he walks, everything settles
 * into a breathing idle when he stands, and the axe arm rears back and chops when he swings.
 * Pivots match models.js: hips at y 0.78, shoulders at y 1.52, arms offset ±0.51.
 */
function drawSurvivor(tNow) {
  const p = world.player;
  const gy = world.groundY(p.x, p.z) + p.airY;
  const swing = p.moving ? Math.sin(p.walk) * 0.62 : 0;
  const bob = p.moving ? Math.abs(Math.cos(p.walk)) * 0.06 : Math.sin(tNow * 1.7) * 0.015;
  // Sleeping: he tips back onto the bed over the first half-second and sits up
  // again just before waking (sleepT runs 0..3 in world.step).
  const lie = p.sleeping ? (p.sleepT < 0.6 ? p.sleepT / 0.6 : p.sleepT > 2.4 ? Math.max(0, (3.0 - p.sleepT) / 0.6) : 1) : 0;
  const base = lie > 0
    ? mm(compose(p.x, gy + bob * (1 - lie) + 0.3 * lie, p.z, p.heading, CREATURE), mat4RotateX(-Math.PI / 2 * lie))
    : compose(p.x, gy + bob, p.z, p.heading, CREATURE);
  const part = (local) => mm(base, local);
  // The survivor alone is rendered brighter than the world around him — a per-mesh lift,
  // strongest by day (1.5x), gentler at night where the lantern does most of the work.
  const boost = shadowPass ? 1 : 1.5 - world.darkness() * 0.3;
  renderer.draw(H.survivor.core, base, [0, 0, 0], boost);
  renderer.draw(H.survivor.legL, part(mm(compose(-0.21, 0.78, 0), mat4RotateX(swing))), [0, 0, 0], boost);
  renderer.draw(H.survivor.legR, part(mm(compose(0.21, 0.78, 0), mat4RotateX(-swing))), [0, 0, 0], boost);
  const armSwing = p.moving ? -swing * 0.7 : Math.sin(tNow * 1.7) * 0.04;
  // Which arm is his RIGHT hand? Screen-right is world (-cos, sin) (see the wish
  // direction in the step loop), so with the camera behind him his right hand is
  // the arm at local x -0.51 — the part named armL. The tool arm lives there.
  const chop = p.swing > 0 ? -2.2 + (1 - p.swing) * 2.6 : armSwing;
  const armLMat = part(mm(compose(-0.51, 1.52, 0), mat4RotateX(chop)));
  renderer.draw(H.survivor.armL, armLMat, [0, 0, 0], boost);
  const armRMat = part(mm(compose(0.51, 1.52, 0), mat4RotateX(-armSwing)));
  renderer.draw(H.survivor.armR, armRMat, [0, 0, 0], boost);
  // Tools live in the RIGHT hand (xin's rule): the equipped weapon first, the torch
  // only when no weapon is equipped — and bare hands hold nothing at all.
  // The Sun Sigil rides above his shoulder as a little orbiting sun.
  if (world.relic && !shadowPass) {
    const orb = part(compose(Math.sin(tNow * 0.8) * 0.55, 2.25 + Math.sin(tNow * 2.1) * 0.07, -0.2));
    renderer.draw(H.relic, orb, [0.55, 0.36, 0.06], boost);
  }
  const wepName = world.weapon().name;
  if (wepName !== 'hands') {
    renderer.draw(wepName === 'spear' ? H.survivor.weaponSpear : H.survivor.weaponAxe, armLMat, [0, 0, 0], boost);
  } else if (world.tools.torch) {
    renderer.draw(H.survivor.torch, armLMat, [0, 0, 0], boost);
    if (world.torchLit() && !shadowPass) {
      const tip = part(compose(-0.44, 0.2, 0.14));
      renderer.draw(H.flame, tip, [0.5, 0.22, 0.04]);
    }
  }
}

// ---------- screens and loop ----------
let screen = 'title';
titleEl.style.display = 'flex';
if (best > 0) el('bestLine').textContent = `Best so far: survived to day ${best}`;

function startGame() {
  world.reset(seed + Math.floor(Math.random() * 100000));
  screen = 'play';
  titleEl.style.display = 'none';
  overEl.style.display = 'none';
  pauseEl.style.display = 'none';
  closeHow();
  hud.style.display = 'block';
  sound.unlock();
  sound.day();
  status.textContent = 'Day 1. Gather wood, stone and berries before dark.';
}

function gameOver() {
  screen = 'over';
  saveBest();
  el('overStats').textContent = `You survived to day ${world.day}.`;
  el('overDetail').textContent = `Gathered ${world.stats.gathered} · built ${world.stats.built} · crafted ${world.stats.crafted} · hunted ${world.stats.hunted} · cooked ${world.stats.cooked} · wolves down ${world.stats.wolvesDown} · best: day ${best}`;
  overEl.style.display = 'flex';
  sound.over();
  status.textContent = `Game over on day ${world.day}.`;
}

// A small handle for automated play-testing (and curious players in the console).
window.__emberIsle = { world, setView, cam, renderer, parts, fishes };

const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (staged.view) setView(staged.view);
  if (staged.camYaw !== undefined) cam.yaw = staged.camYaw;
  if (staged.camPitch !== undefined) cam.pitch = staged.camPitch;
  if (staged.dist !== undefined) cam.dist = staged.dist;
  titleEl.style.display = screen === 'title' ? 'flex' : 'none';
  overEl.style.display = screen === 'over' ? 'flex' : 'none';
  hud.style.display = screen === 'play' ? 'block' : 'none';
  if (screen === 'over') {
    el('overStats').textContent = `You survived to day ${world.day}.`;
    el('overDetail').textContent = `Gathered ${world.stats.gathered} · built ${world.stats.built} · crafted ${world.stats.crafted} · hunted ${world.stats.hunted} · cooked ${world.stats.cooked} · wolves down ${world.stats.wolvesDown} · best: day ${staged.best}`;
  }
  const renderShot = (now) => {
    drawWorld(now / 1000);
    if (screen === 'play') updateHud();
    requestAnimationFrame(renderShot);
  };
  requestAnimationFrame(renderShot);
} else {
  main();
}

function main() {
  // A tap is queued on keydown, so even a press shorter than one frame is never lost.
  const justPressed = (code) => {
    if (!tapped.has(code)) return false;
    tapped.delete(code);
    return true;
  };
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;

    if (justPressed('Escape')) {
      if (howOpen) closeHow();
      else if (screen === 'play') pauseGame();
      else if (screen === 'pause') resumeGame(); // xin reversed this: Esc again = back into the game; title is the menu button's job
    }
    if (screen === 'title' && (mouseDown || justPressed('Enter')) && !howOpen) { mouseDown = false; startGame(); }
    else if (screen === 'pause') { acc = 0; }
    else if (screen === 'play') {
      if (world.player.sleeping) { tapped.clear(); clickPulse = false; }
      if (justPressed('KeyV')) setView(cam.mode === 'first' ? 'third' : 'first');
      if (justPressed('KeyQ')) { if (world.eat()) sound.eat(); }
      if (justPressed('KeyF')) { if (world.use()) sound.build(); }
      if (justPressed('KeyR')) { if (world.dismantle()) sound.build(); }
      if (justPressed('Digit1')) { if (world.build('campfire')) sound.build(); }
      if (justPressed('Digit2')) { if (world.build('wall')) sound.build(); }
      if (justPressed('Digit3')) { if (world.build('tent')) sound.build(); }
      if (justPressed('Digit4')) { if (world.build('spikes')) sound.build(); }
      if (justPressed('Digit5')) { if (world.craft('axe')) sound.build(); }
      if (justPressed('Digit6')) { if (world.craft('spear')) sound.build(); }
      if (justPressed('Digit7')) { if (world.craft('torch')) sound.build(); }
      if (justPressed('Digit8')) { if (world.craft('bandage')) sound.build(); }
      if (justPressed('Digit9')) { if (world.craft('rod')) sound.build(); }
      if (justPressed('Digit0')) { if (world.build('bed')) sound.build(); }
      if (justPressed('KeyM')) sound.enabled = !sound.enabled;

      while (acc >= STEP) {
        acc -= STEP;
        // Wish direction from the camera's yaw: W walks away from the camera.
        const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const sin = Math.sin(cam.yaw), cos = Math.cos(cam.yaw);
        // Forward is (sin, cos); screen-right is (-cos, sin). A/D strafe along it —
        // an earlier build had the strafe sign flipped, so A ran right and D ran left.
        const wish = { x: sin * f - cos * s, z: cos * f + sin * s };
        const healthBefore = world.player.health;
        // Minecraft rules: the mouse works the world. Holding it — or clicking, over and
        // over — gathers whatever he faces (tree, rock, bush, fiber) and swings at
        // creatures when no node is in reach. Clicking is the only trigger (xin).
        // xin: breaking/gathering is CLICK ONLY — E and J no longer gather, attack or fish.
        const events = world.step(STEP, wish, { gather: false, attack: false, hitOnce: clickPulse, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), jump: keys.has('Space') });
        clickPulse = false;
        if (world.player.swing === 1) sound.swing();
        if (world.player.health < healthBefore - 0.01 && world.player.hurtT > 0.6) sound.hurt();
        if (events & EVENT_DAY) { sound.day(); saveBest(); }
        if (events & EVENT_OVER) { gameOver(); break; }
      }
      // Sleep fade (xin): the screen eases to black while he lies down, the
      // night swaps to dawn at the black midpoint, and it eases back up.
      const sp = world.player;
      fadeEl.style.opacity = String(sp.sleeping ? (sp.sleepT < 1.5 ? Math.min(1, sp.sleepT / 1.1) : Math.max(0, 1 - (sp.sleepT - 2.0) / 0.9)) : 0);
      // The view is the player's alone: movement keys never turn the camera. Only the
      // mouse drag (applied through dampCamera) and the view toggle may move it.
      for (const e of world.fx) { spawnBurst(e.kind, e.x, e.z, e.final); if (e.kind !== 'catch') sound.hit(e.kind, e.final); }
      world.fx.length = 0;
      for (const arr of [world.trees, world.rocks, world.bushes, world.fibers]) for (const n of arr) {
        if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 3.2);
        if (n.punch > 0) n.punch = Math.max(0, n.punch - dt * 6);
      }
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const pt = parts[i];
        pt.life += dt;
        if (pt.life >= pt.max) { parts.splice(i, 1); continue; }
        pt.vy += pt.grav * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      }
      dampCamera(dt);
      if (cam.mode === 'first') world.player.heading = cam.yaw;
      el('hurt').style.opacity = String(clamp(world.player.hurtT * 0.9, 0, 0.62));
      updateHud();
    }
    drawWorld(now / 1000);
  };
  requestAnimationFrame(frame);
}
