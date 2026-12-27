// furnace.js — ren ovn-logik (ingen DOM/WebGL): tilstand + tick. Testbar i isolation.

import { SMELTING, FUELS, COOK_TIME } from './recipes.js';
import { getItemDef } from './items.js';
import { stackToSave, stackFromSave } from './save.js';

// Tilstand: { input, fuel, output } = stack ({id,count}) eller null
//           burn = resterende brændetid (s) · burnMax = total · cook = fremskridt (s)
export function createFurnaceState() {
  return { input: null, fuel: null, output: null, burn: 0, burnMax: 0, cook: 0 };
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

export function serializeFurnace(st) {
  return { input: stackToSave(st.input), fuel: stackToSave(st.fuel), output: stackToSave(st.output), burn: st.burn, burnMax: st.burnMax, cook: st.cook };
}

export function deserializeFurnace(o) {
  const st = createFurnaceState();
  if (!o) return st;
  st.input = stackFromSave(o.input); st.fuel = stackFromSave(o.fuel); st.output = stackFromSave(o.output);
  st.burn = o.burn || 0; st.burnMax = o.burnMax || 0; st.cook = o.cook || 0;
  return st;
}
