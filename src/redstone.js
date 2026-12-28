// redstone.js — wire, repeaters, torches, lamps, crafters, comparators,
// observers og enkle pistons. Dynamisk retning/tilstand ligger i world.redstoneStates,
// så blok-ID'erne kan forblive inden for chunk-formatets Uint16-område.

import {
  B, BLOCKS, repeaterDir, isRepeaterOn, repeaterId,
  isComparator, isObserver, isPiston, comparatorId, observerId, isWaterBlock,
} from './blocks.js';
import { matchRecipe } from './recipes.js';
import { toolMaxDur, getItemDef } from './items.js';
import { CHUNK, WORLD_H } from './chunk.js';

const DIRS6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => x + ',' + y + ',' + z;
const parseKey = (k) => k.split(',').map(Number);
const add = (p, d, n = 1) => [p[0] + d[0] * n, p[1] + d[1] * n, p[2] + d[2] * n];
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const clampSignal = (n) => Math.max(0, Math.min(15, Math.floor(n || 0)));

function normDir(dir, horizontal = false) {
  const d = dir && typeof dir.length === 'number' && dir.length >= 3 ? Array.from(dir).map(Number) : [0, 0, 1];
  if (horizontal || !d[1]) {
    if (Math.abs(d[0]) > Math.abs(d[2])) return [Math.sign(d[0]) || 1, 0, 0];
    return [0, 0, Math.sign(d[2]) || 1];
  }
  const ax = Math.abs(d[0]), ay = Math.abs(d[1]), az = Math.abs(d[2]);
  if (ay >= ax && ay >= az) return [0, Math.sign(d[1]) || 1, 0];
  if (ax >= az) return [Math.sign(d[0]) || 1, 0, 0];
  return [0, 0, Math.sign(d[2]) || 1];
}

// Retningen er output for comparator/observer og skubberetning for piston.
export function directionFromLook(look, horizontal = false) {
  return normDir(look || [0, 0, 1], horizontal);
}

export function isDirectionalComponent(id) {
  return isComparator(id) || isObserver(id) || isPiston(id);
}

function kindOf(id) {
  if (isComparator(id)) return 'comparator';
  if (isObserver(id)) return 'observer';
  if (isPiston(id)) return 'piston';
  if (id === B.DOOR_CLOSED || id === B.DOOR_OPEN) return 'door';
  return '';
}

function newState(id, dir) {
  const kind = kindOf(id);
  if (kind === 'door') return { kind, powered: false };
  const d = normDir(dir, kind === 'comparator');
  if (kind === 'comparator') return { kind, dir: d, subtract: id === B.COMPARATOR_SUB, output: 0 };
  if (kind === 'observer') return { kind, dir: d, pulse: 0, observed: null };
  if (kind === 'piston') return { kind, dir: d, sticky: id === B.STICKY_PISTON, extended: false, powered: false, head: null };
  return null;
}

function states(world) {
  if (!world.redstoneStates) world.redstoneStates = new Map();
  return world.redstoneStates;
}

function ensureState(world, x, y, z, id, dir) {
  const kind = kindOf(id);
  if (!kind) return null;
  const k = key(x, y, z);
  let st = states(world).get(k);
  if (!st || st.kind !== kind) {
    st = newState(id, dir || [0, 0, 1]);
    states(world).set(k, st);
  }
  if (dir) st.dir = normDir(dir, kind === 'comparator');
  // ID'et er den visuelle mode/puls-tilstand; behold analoge og mekaniske data.
  if (kind === 'comparator') st.subtract = id === B.COMPARATOR_SUB;
  if (kind === 'piston') st.sticky = id === B.STICKY_PISTON;
  return st;
}

// Kaldes før placeringen, så den første recompute allerede kender retningen.
export function prepareComponent(world, x, y, z, id, dir) {
  const st = newState(id, dir);
  if (!st) return null;
  states(world).set(key(x, y, z), st);
  if (st.kind === 'observer') {
    const front = add([x, y, z], st.dir, -1);
    st.observed = world.getBlock(front[0], front[1], front[2]);
  }
  return st;
}

export function toggleComparator(world, x, y, z) {
  const id = world.getBlock(x, y, z);
  if (!isComparator(id)) return false;
  const st = ensureState(world, x, y, z, id);
  st.subtract = !st.subtract;
  const next = comparatorId(st.subtract);
  world.setBlockRaw(x, y, z, next, true);
  recomputeRedstone(world);
  return true;
}

// Vanilla-lignende container-signal: 0 for tom, ellers 1–15 efter fullness.
export function containerSignal(world, x, y, z) {
  const k = key(x, y, z);
  let slots = null;
  const c = world.containers && world.containers.get(k);
  if (c && Array.isArray(c.slots)) slots = c.slots;
  else {
    const f = world.furnaces && world.furnaces.get(k);
    if (f) slots = [f.input, f.fuel, f.output];
  }
  if (!slots || !slots.length) return 0;
  let fullness = 0, occupied = 0;
  for (const s of slots) {
    if (!s || !(s.count > 0)) continue;
    occupied++;
    const max = getItemDef(s.id).stack || 64;
    fullness += Math.min(1, (s.count === Infinity ? max : s.count) / max);
  }
  if (!occupied) return 0;
  return clampSignal(Math.floor((fullness / slots.length) * 14) + 1);
}

// Signal fra én kildeblok mod et bestemt mål. Retningsbestemte komponenter
// må kun levere strøm til deres output-side.
function signalFrom(world, sx, sy, sz, target, signals, includeTorch = true) {
  const id = world.getBlock(sx, sy, sz);
  if (!id) return 0;
  const source = [sx, sy, sz];
  if (id === B.REDSTONE_WIRE) return signals.get(key(sx, sy, sz)) || 0;
  if (id === B.LEVER_ON || id === B.BUTTON_PRESSED || id === B.REDSTONE_BLOCK) return 15;
  if (id === B.REDSTONE_TORCH_ON) return includeTorch ? 15 : 0;
  if (isRepeaterOn(id)) {
    const d = repeaterDir(id);
    return d && same(add(source, [d[0], 0, d[1]]), target) ? 15 : 0;
  }
  if (isComparator(id)) {
    const st = ensureState(world, sx, sy, sz, id);
    return st.output > 0 && same(add(source, st.dir), target) ? st.output : 0;
  }
  if (isObserver(id)) {
    const st = ensureState(world, sx, sy, sz, id);
    return st.pulse > 0 && same(add(source, st.dir), target) ? 15 : 0;
  }
  return 0;
}

function blockPowered(world, x, y, z, signals, includeTorch = true) {
  const target = [x, y, z];
  for (const d of DIRS6) {
    const p = add(target, d);
    if (signalFrom(world, p[0], p[1], p[2], target, signals, includeTorch) > 0) return true;
  }
  return false;
}

function raw(world, x, y, z, id, record = false) {
  // Den ekstra record-parameter er valgfri for ældre test-mocks.
  return world.setBlockRaw(x, y, z, id, record);
}

function queueUpdate(world, x, y, z, oldId, newId) {
  if (typeof world.queueBlockUpdate === 'function') world.queueBlockUpdate(x, y, z, oldId, newId);
  else {
    if (!world.blockUpdates) world.blockUpdates = [];
    world.blockUpdates.push({ x, y, z, oldId, newId });
  }
}

function emitEvent(world, event) {
  if (!world.redstoneEvents) world.redstoneEvents = [];
  world.redstoneEvents.push(event);
}

function processBlockUpdates(world) {
  if (!world.blockUpdates || !world.blockUpdates.length) return false;
  const updates = world.blockUpdates.splice(0);
  let changed = false;
  for (const u of updates) {
    if (!loaded(world, [u.x, u.y, u.z])) continue;
    for (const [k, id] of world.redstoneComponents) {
      if (!isObserver(id)) continue;
      const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
      const st = ensureState(world, x, y, z, id);
      const watched = add([x, y, z], st.dir, -1);
      if (!same(watched, [u.x, u.y, u.z])) continue;
      if (st.observed == null) {
        st.observed = u.newId;
        continue;
      }
      if (st.observed === u.newId) continue;
      st.observed = u.newId;
      st.pulse = 0.1; // to game ticks ved 20 tps
      raw(world, x, y, z, observerId(true), true);
      changed = true;
    }
  }
  return changed;
}

function comparatorInputs(world, x, y, z, st, signals) {
  const pos = [x, y, z];
  const rear = add(pos, st.dir, -1);
  const target = pos;
  const rearSignal = signalFrom(world, rear[0], rear[1], rear[2], target, signals);
  const container = containerSignal(world, rear[0], rear[1], rear[2]);
  const rearPower = Math.max(rearSignal, container);
  // Comparator er horisontal i denne model; de to sideinputs er vinkelrette.
  const sideA = [-st.dir[2], 0, st.dir[0]];
  const sideB = [st.dir[2], 0, -st.dir[0]];
  const a = add(pos, sideA), b = add(pos, sideB);
  const side = Math.max(
    signalFrom(world, a[0], a[1], a[2], target, signals),
    signalFrom(world, b[0], b[1], b[2], target, signals),
  );
  return { rear: rearPower, side };
}

function immovable(world, x, y, z, id) {
  if (!id) return false;
  if (id === B.BEDROCK || id === B.OBSIDIAN || id === B.PISTON_HEAD ||
      id === B.PORTAL || id === B.END_PORTAL || isWaterBlock(id) || id === B.LAVA || isPiston(id)) return true;
  if (BLOCKS[id] && BLOCKS[id].hardness === Infinity) return true;
  const k = key(x, y, z);
  // Første version flytter ikke containere/ovne, så deres items ikke kan mistes.
  if ((world.containers && world.containers.has(k)) || (world.furnaces && world.furnaces.has(k))) return true;
  return false;
}

function outsideWorld(p) { return p[1] < 0 || p[1] >= WORLD_H; }

function loaded(world, p) {
  if (outsideWorld(p)) return false;
  if (typeof world.getChunk !== 'function') return true;
  const c = world.getChunk(Math.floor(p[0] / CHUNK), Math.floor(p[2] / CHUNK));
  return !!c && c.generated;
}

function moveBlock(world, from, to, dir) {
  const id = world.getBlock(from[0], from[1], from[2]);
  if (!id || world.getBlock(to[0], to[1], to[2]) !== 0 || !loaded(world, from) || !loaded(world, to)) return false;
  const fk = key(...from), tk = key(...to);
  const updateStart = world.blockUpdates ? world.blockUpdates.length : 0;
  const componentState = states(world).get(fk);
  const container = world.containers && world.containers.get(fk);
  const furnace = world.furnaces && world.furnaces.get(fk);
  // Skriv destinationen først; ved fejl er kildens registry endnu urørt.
  if (!raw(world, to[0], to[1], to[2], id, true)) {
    if (world.blockUpdates) world.blockUpdates.length = updateStart;
    return false;
  }
  if (!raw(world, from[0], from[1], from[2], 0, true)) {
    raw(world, to[0], to[1], to[2], 0, true);
    if (world.blockUpdates) world.blockUpdates.length = updateStart;
    return false;
  }
  states(world).delete(fk);
  states(world).delete(tk);
  if (componentState) states(world).set(tk, componentState);
  if (world.containers) { world.containers.delete(fk); if (container) world.containers.set(tk, container); }
  if (world.furnaces) { world.furnaces.delete(fk); if (furnace) world.furnaces.set(tk, furnace); }
  if (!world.pistonEvents) world.pistonEvents = [];
  world.pistonEvents.push({ from: [...from], to: [...to], dir: [...dir] });
  return true;
}

export function extendPiston(world, x, y, z, st) {
  if (st.extended) return true;
  const pos = [x, y, z], d = st.dir;
  const front = add(pos, d);
  const moving = [];
  let cursor = front;
  for (let i = 0; i < 12; i++) {
    const id = world.getBlock(cursor[0], cursor[1], cursor[2]);
    if (!id) break;
    if (immovable(world, cursor[0], cursor[1], cursor[2], id)) return false;
    moving.push([...cursor]);
    cursor = add(cursor, d);
  }
  // Der skal være luft efter hele rækken, og maks. 12 blokke må flyttes.
  if (world.getBlock(cursor[0], cursor[1], cursor[2]) !== 0) return false;
  // Preflight alle skrivninger, så verdensgrænsen ikke giver halve flyt.
  if (!loaded(world, front) || !loaded(world, cursor)) return false;
  for (const p of moving) if (!loaded(world, p) || !loaded(world, add(p, d))) return false;
  const eventStart = world.pistonEvents ? world.pistonEvents.length : 0;
  const updateStart = world.blockUpdates ? world.blockUpdates.length : 0;
  const moved = [];
  const rollback = () => {
    for (let i = moved.length - 1; i >= 0; i--) {
      const m = moved[i];
      moveBlock(world, m.to, m.from, [-d[0], -d[1], -d[2]]);
    }
    if (world.pistonEvents) world.pistonEvents.length = eventStart;
    if (world.blockUpdates) world.blockUpdates.length = updateStart;
  };
  for (let i = moving.length - 1; i >= 0; i--) {
    const to = add(moving[i], d);
    if (!moveBlock(world, moving[i], to, d)) { rollback(); return false; }
    moved.push({ from: moving[i], to });
  }
  if (!raw(world, front[0], front[1], front[2], B.PISTON_HEAD, true)) { rollback(); return false; }
  if (!moving.length) {
    if (!world.pistonEvents) world.pistonEvents = [];
    world.pistonEvents.push({ from: [...front], to: add(front, d), dir: [...d] });
  }
  st.extended = true;
  st.head = key(...front);
  return true;
}

export function retractPiston(world, x, y, z, st) {
  if (!st.extended) return true;
  const pos = [x, y, z], d = st.dir;
  const front = add(pos, d);
  // Laden base er ikke nok: hovedet (og sticky-kilden) kan ligge i en
  // unloaded nabochunk. Udsæt kun i det tilfælde; uden for WORLD_H er pladsen
  // derimod kendt tom og må ikke låse retraction permanent.
  const frontOutside = outsideWorld(front);
  if (!frontOutside && !loaded(world, front)) return false;
  const pull = add(front, d);
  const pullOutside = outsideWorld(pull);
  if (st.sticky && !pullOutside && !loaded(world, pull)) return false;
  if (!frontOutside && world.getBlock(front[0], front[1], front[2]) === B.PISTON_HEAD) {
    raw(world, front[0], front[1], front[2], 0, true);
  }
  if (st.sticky && !pullOutside) {
    const id = world.getBlock(pull[0], pull[1], pull[2]);
    if (id && world.getBlock(front[0], front[1], front[2]) === 0 &&
        !immovable(world, pull[0], pull[1], pull[2], id)) moveBlock(world, pull, front, [-d[0], -d[1], -d[2]]);
  }
  st.extended = false;
  st.head = null;
  return true;
}

// Fulde spiller-/eksplosionsændringer skal ikke efterlade mekaniske rester.
export function cleanupPistonBlock(world, x, y, z, oldId) {
  const k = key(x, y, z);
  if (isPiston(oldId)) {
    const st = states(world).get(k);
    // Hvis hovedet ligger i en unloaded chunk må base-break ikke efterlade
    // et forældreløst hoved. Afbryd i stedet den fulde setBlock-operationen.
    if (st && !retractPiston(world, x, y, z, st)) return false;
    states(world).delete(k);
  } else if (oldId === B.PISTON_HEAD) {
    for (const [pk, st] of states(world)) {
      if (st.kind === 'piston' && st.head === k) { st.extended = false; st.head = null; }
    }
    states(world).delete(k);
  }
  return true;
}

export function recomputeRedstone(world) {
  if (world._inRedstone) return;
  if (!world.redstoneComponents) world.redstoneComponents = new Map();
  if (!world.redstoneSignals) world.redstoneSignals = new Map();
  world._inRedstone = true;
  try {
    let updateChanged = processBlockUpdates(world);
    for (let iter = 0; iter < 5; iter++) {
      const signals = new Map();
      const queue = [];
      const getId = (x, y, z) => world.getBlock(x, y, z);
      const comps = world.redstoneComponents;
      const prevSignals = world.redstoneSignals || new Map();
      let changed = updateChanged;
      updateChanged = false;

      // Comparator aflæser bag- og sideinput samt container bagved.
      for (const [k, id] of comps) {
        if (!isComparator(id)) continue;
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        const st = ensureState(world, x, y, z, id);
        const inputs = comparatorInputs(world, x, y, z, st, prevSignals);
        const output = clampSignal(st.subtract ? inputs.rear - inputs.side : inputs.rear);
        if (output !== st.output) { st.output = output; changed = true; }
        const visualId = comparatorId(st.subtract);
        if (id !== visualId) { raw(world, x, y, z, visualId, true); changed = true; }
      }

      // Repeaters bruger forrige iteration, som den gamle motor.
      for (const [k, id] of comps) {
        const dir = repeaterDir(id);
        if (!dir) continue;
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        const ix = x - dir[0], iz = z - dir[1];
        const input = signalFrom(world, ix, y, iz, [x, y, z], prevSignals);
        const shouldBeOn = input > 0;
        if (shouldBeOn !== isRepeaterOn(id)) {
          raw(world, x, y, z, repeaterId(dir, shouldBeOn));
          changed = true;
        }
      }

      // Kilder → tilstødende wire. Comparator/observer har kun én output-side.
      for (const [k, id] of comps) {
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        let src = 0, onlyDir = null;
        if (id === B.LEVER_ON || id === B.BUTTON_PRESSED || id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH_ON) src = 15;
        if (isRepeaterOn(id)) { src = 15; const d = repeaterDir(id); onlyDir = [d[0], 0, d[1]]; }
        if (isComparator(id)) {
          const st = ensureState(world, x, y, z, id);
          src = st.output; onlyDir = st.dir;
        }
        if (isObserver(id)) {
          const st = ensureState(world, x, y, z, id);
          src = st.pulse > 0 ? 15 : 0; onlyDir = st.dir;
        }
        if (src <= 0) continue;
        for (const d of DIRS6) {
          if (onlyDir && !same(d, onlyDir)) continue;
          const p = add([x, y, z], d);
          if (getId(p[0], p[1], p[2]) !== B.REDSTONE_WIRE) continue;
          const nk = key(...p);
          if ((signals.get(nk) || 0) < src) { signals.set(nk, src); queue.push([...p, src]); }
        }
      }

      // BFS gennem wire (signal -1 pr. blok).
      let guard = 0;
      while (queue.length && guard++ < 20000) {
        const [x, y, z, l] = queue.pop();
        if (l <= 1) continue;
        for (const d of DIRS6) {
          const p = add([x, y, z], d);
          if (getId(p[0], p[1], p[2]) !== B.REDSTONE_WIRE) continue;
          const nk = key(...p), nl = l - 1;
          if ((signals.get(nk) || 0) < nl) { signals.set(nk, nl); queue.push([...p, nl]); }
        }
      }
      world.redstoneSignals = signals;

      // Fakler: inverter på blokken under.
      for (const [k, id] of comps) {
        if (id !== B.REDSTONE_TORCH_ON && id !== B.REDSTONE_TORCH_OFF) continue;
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        const shouldBeOn = !blockPowered(world, x, y - 1, z, signals, false);
        if (shouldBeOn !== (id === B.REDSTONE_TORCH_ON)) {
          raw(world, x, y, z, shouldBeOn ? B.REDSTONE_TORCH_ON : B.REDSTONE_TORCH_OFF);
          changed = true;
        }
      }

      // Lamper og craftere.
      for (const [k, id] of comps) {
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        if (id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_LIT) {
          const shouldBeLit = blockPowered(world, x, y, z, signals, true);
          if (shouldBeLit !== (id === B.REDSTONE_LAMP_LIT)) {
            raw(world, x, y, z, shouldBeLit ? B.REDSTONE_LAMP_LIT : B.REDSTONE_LAMP);
            changed = true;
          }
        } else if (id === B.CRAFTER) {
          const c = world.containers && world.containers.get(k);
          if (!c) continue;
          const now = blockPowered(world, x, y, z, signals, true);
          if (now && !c.powered) tryCraftCrafter(c);
          c.powered = now;
        } else if (id === B.DOOR_CLOSED || id === B.DOOR_OPEN) {
          const st = ensureState(world, x, y, z, id);
          const now = blockPowered(world, x, y, z, signals, true);
          if (now !== st.powered) {
            const next = now ? B.DOOR_OPEN : B.DOOR_CLOSED;
            if (id !== next) {
              if (!raw(world, x, y, z, next, true)) continue;
              emitEvent(world, { type: 'door', x, y, z, open: now });
              changed = true;
            }
            st.powered = now;
          }
        } else if (id === B.TNT && blockPowered(world, x, y, z, signals, true)) {
          if (!raw(world, x, y, z, B.TNT_LIT, true)) continue;
          emitEvent(world, { type: 'tnt', x, y, z });
          changed = true;
        }
      }

      // Pistons reagerer på stigende/faldende flanke.
      for (const [k, id] of comps) {
        if (!isPiston(id)) continue;
        const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
        const st = ensureState(world, x, y, z, id);
        const now = blockPowered(world, x, y, z, signals, true);
        if (now !== st.powered) {
          const ok = now ? extendPiston(world, x, y, z, st) : retractPiston(world, x, y, z, st);
          // Ved unloaded/fejlet transition beholdes den gamle latch, så den
          // prøves igen når chunken er tilbage. Ellers lås den nye power-tilstand.
          if (ok) { st.powered = now; changed = true; }
        }
      }

      if (!changed) break;
    }
  } finally {
    world._inRedstone = false;
  }
}

// Tidsafhængige observer-pulser og periodisk opdatering af container-signaler.
export function tickRedstone(world, dt) {
  let pulseActive = false;
  for (const [k, st] of states(world)) {
    if (st.kind !== 'observer' || !(st.pulse > 0)) continue;
    const [x, y, z] = parseKey(k);
      if (!loaded(world, [x, y, z])) continue;
    if (!isObserver(world.getBlock(x, y, z))) { states(world).delete(k); continue; }
    st.pulse = Math.max(0, st.pulse - dt);
    pulseActive = true;
    if (st.pulse === 0) raw(world, x, y, z, observerId(false), true);
  }
  world._redstoneFastTimer = (world._redstoneFastTimer == null ? 0 : world._redstoneFastTimer) - dt;
  const updates = world.blockUpdates && world.blockUpdates.length;
  if (updates || pulseActive || world._redstoneFastTimer <= 0) {
    world._redstoneFastTimer = 0.1;
    recomputeRedstone(world);
  }
}

// Crafter: match 3x3 gitter (slot 0-8), forbrug 1 pr. slot, resultat til output-slot (idx 9).
function tryCraftCrafter(c) {
  const r = matchRecipe(c.slots.slice(0, 9), 3);
  if (!r) return false;
  const out = c.slots[9];
  const maxStack = getItemDef(r.result).stack || 64;
  if (out && (out.id !== r.result || out.count + r.count > maxStack)) return false;
  for (let i = 0; i < 9; i++) {
    const s = c.slots[i];
    if (!s) continue;
    s.count--;
    if (s.count <= 0) c.slots[i] = null;
  }
  if (out) out.count += r.count;
  else c.slots[9] = { id: r.result, count: r.count };
  const dur = toolMaxDur(r.result);
  if (dur > 0 && c.slots[9].dur == null) c.slots[9].dur = dur;
  return true;
}
