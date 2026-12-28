// furnace.js — ren ovn-logik (ingen DOM/WebGL): tilstand + tick. Testbar i isolation.

import { SMELTING, FUELS, COOK_TIME } from './recipes.js';
import { getItemDef } from './items.js';
import { stackToSave, stackFromSave } from './save.js';

// Tilstand: { input, fuel, output } = stack ({id,count}) eller null
//           burn/burnMax/cook = brændetid og fremskridt · xp/outputXp = samlet og output-bundet smelting-XP
export function createFurnaceState() {
  return { input: null, fuel: null, output: null, burn: 0, burnMax: 0, cook: 0, xp: 0, outputXp: 0 };
}

export function isSmeltable(id) { return !!SMELTING[id]; }
export function isFuel(id) { return !!FUELS[id]; }

// Kan ovnen smelte lige nu? (input har opskrift + output-plads)
export function canSmelt(st) {
  if (!st.input || !SMELTING[st.input.id]) return false;
  const r = SMELTING[st.input.id];
  if (!st.output) return true;
  const maxStack = getItemDef(r.result).stack || 64;
  return st.output.id === r.result && st.output.count + r.count <= maxStack;
}

// Ét tick. Returnerer { litChanged, finished } så kalderen kan opdatere blok/UI.
// lit = om ovnen brænder lige nu (før tick).
export function tickFurnace(st, dt) {
  const wasLit = st.burn > 0;
  let finished = false;

  if (st.burn > 0) {
    st.burn = Math.max(0, st.burn - dt);
  }

  if (canSmelt(st)) {
    if (st.burn <= 0 && st.fuel && FUELS[st.fuel.id]) {
      // Tænd op med nyt brændsel
      st.burn = st.burnMax = FUELS[st.fuel.id];
      st.fuel.count--;
      if (st.fuel.count <= 0) st.fuel = null;
    }
    if (st.burn > 0) {
      st.cook += dt;
      if (st.cook >= COOK_TIME) {
        st.cook = 0;
        const r = SMELTING[st.input.id];
        if (st.output) st.output.count += r.count;
        else st.output = { id: r.result, count: r.count };
        const xp = Number.isFinite(r.xp) ? r.xp : 0;
        st.xp = (Number.isFinite(st.xp) ? st.xp : 0) + xp;
        st.outputXp = (Number.isFinite(st.outputXp) ? st.outputXp : 0) + xp;
        st.input.count--;
        if (st.input.count <= 0) st.input = null;
        finished = true;
      }
    } else {
      st.cook = Math.max(0, st.cook - dt * 2);
    }
  } else {
    st.cook = Math.max(0, st.cook - dt * 2);
  }

  const lit = st.burn > 0;
  return { litChanged: lit !== wasLit, lit, finished };
}

export function randomizedFurnaceXp(value, rng = Math.random) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const whole = Math.floor(value);
  return whole + (rng() < value - whole ? 1 : 0);
}

export function takeFurnaceOutput(st, count = 1, manual = false, rng = Math.random) {
  if (!st.output || st.output.count <= 0 || !Number.isFinite(count) || count <= 0) return null;
  if (!Number.isFinite(st.xp)) st.xp = 0;
  if (!Number.isFinite(st.outputXp)) st.outputXp = 0;
  const amount = Math.min(st.output.count, Math.floor(count));
  if (amount <= 0) return null;
  const total = st.output.count;
  const stack = {
    ...st.output, count: amount,
    ...(st.output.ench ? { ench: { ...st.output.ench } } : {}),
  };
  const remainingCount = total - amount;
  const remainingOutputXp = remainingCount > 0 ? st.outputXp * remainingCount / total : 0;
  let xp = 0;
  if (manual) {
    const exact = Math.max(0, st.xp - remainingOutputXp);
    xp = randomizedFurnaceXp(exact, rng);
    st.xp -= xp;
  }
  st.outputXp = remainingOutputXp;
  st.output.count -= amount;
  if (st.output.count <= 0) st.output = null;
  return { stack, xp };
}

export function drainFurnaceXp(st, rng = Math.random) {
  const xp = randomizedFurnaceXp(Number.isFinite(st.xp) ? st.xp : 0, rng);
  st.xp = 0;
  st.outputXp = 0;
  return xp;
}

export function serializeFurnace(st) {
  return {
    input: stackToSave(st.input), fuel: stackToSave(st.fuel), output: stackToSave(st.output),
    burn: st.burn, burnMax: st.burnMax, cook: st.cook,
    xp: Number.isFinite(st.xp) ? st.xp : 0,
    outputXp: Number.isFinite(st.outputXp) ? st.outputXp : 0,
  };
}

export function deserializeFurnace(o) {
  const st = createFurnaceState();
  if (!o) return st;
  st.input = stackFromSave(o.input); st.fuel = stackFromSave(o.fuel); st.output = stackFromSave(o.output);
  st.burn = o.burn || 0; st.burnMax = o.burnMax || 0; st.cook = o.cook || 0;
  st.xp = Number.isFinite(o.xp) ? o.xp : 0;
  st.outputXp = Math.max(0, Number.isFinite(o.outputXp) ? o.outputXp : 0);
  return st;
}
