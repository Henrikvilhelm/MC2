// brewing.js — ren brewing stand-logik uden DOM/WebGL.

import { B } from './blocks.js';
import { I, SPLASH_POTION_BY_BASE } from './items.js';

export const BREW_TIME = 20; // sekunder pr. operation (400 game ticks i vanilla)
export const BREWING_FUEL_BATCHES = 20;
export const BREWING_SLOTS = { INGREDIENT: 0, FUEL: 1, BOTTLES: [2, 3, 4] };

const RECIPES = [
  { ingredient: I.NETHER_WART, from: I.WATER_BOTTLE, to: I.AWKWARD_POTION },
  { ingredient: I.GLISTERING_MELON, from: I.AWKWARD_POTION, to: I.POTION_HEALING },
  { ingredient: I.SUGAR, from: I.AWKWARD_POTION, to: I.POTION_SWIFTNESS },
  { ingredient: I.MAGMA_CREAM, from: I.AWKWARD_POTION, to: I.POTION_FIRE_RESISTANCE },
  { ingredient: I.SPIDER_EYE, from: I.AWKWARD_POTION, to: I.POTION_POISON },
  { ingredient: I.GHAST_TEAR, from: I.AWKWARD_POTION, to: I.POTION_REGENERATION },
  { ingredient: I.REDSTONE_DUST, from: I.POTION_SWIFTNESS, to: I.POTION_SWIFTNESS_EXTENDED },
  { ingredient: I.REDSTONE_DUST, from: I.POTION_FIRE_RESISTANCE, to: I.POTION_FIRE_RESISTANCE_EXTENDED },
  { ingredient: I.REDSTONE_DUST, from: I.POTION_POISON, to: I.POTION_POISON_EXTENDED },
  { ingredient: I.REDSTONE_DUST, from: I.POTION_REGENERATION, to: I.POTION_REGENERATION_EXTENDED },
  { ingredient: I.GLOWSTONE_DUST, from: I.POTION_HEALING, to: I.POTION_HEALING_ENHANCED },
  { ingredient: I.GLOWSTONE_DUST, from: I.POTION_SWIFTNESS, to: I.POTION_SWIFTNESS_ENHANCED },
  { ingredient: I.GLOWSTONE_DUST, from: I.POTION_POISON, to: I.POTION_POISON_ENHANCED },
  { ingredient: I.GLOWSTONE_DUST, from: I.POTION_REGENERATION, to: I.POTION_REGENERATION_ENHANCED },
];

for (const [from, to] of Object.entries(SPLASH_POTION_BY_BASE)) {
  RECIPES.push({ ingredient: I.GUNPOWDER, from: Number(from), to });
}
for (const [ingredient, from, to] of [
  [I.REDSTONE_DUST, I.SPLASH_POTION_SWIFTNESS, I.SPLASH_POTION_SWIFTNESS_EXTENDED],
  [I.REDSTONE_DUST, I.SPLASH_POTION_FIRE_RESISTANCE, I.SPLASH_POTION_FIRE_RESISTANCE_EXTENDED],
  [I.REDSTONE_DUST, I.SPLASH_POTION_POISON, I.SPLASH_POTION_POISON_EXTENDED],
  [I.REDSTONE_DUST, I.SPLASH_POTION_REGENERATION, I.SPLASH_POTION_REGENERATION_EXTENDED],
  [I.GLOWSTONE_DUST, I.SPLASH_POTION_HEALING, I.SPLASH_POTION_HEALING_ENHANCED],
  [I.GLOWSTONE_DUST, I.SPLASH_POTION_SWIFTNESS, I.SPLASH_POTION_SWIFTNESS_ENHANCED],
  [I.GLOWSTONE_DUST, I.SPLASH_POTION_POISON, I.SPLASH_POTION_POISON_ENHANCED],
  [I.GLOWSTONE_DUST, I.SPLASH_POTION_REGENERATION, I.SPLASH_POTION_REGENERATION_ENHANCED],
]) RECIPES.push({ ingredient, from, to });

export function brewedPotion(ingredientId, bottleId) {
  const recipe = RECIPES.find(r => r.ingredient === ingredientId && r.from === bottleId);
  return recipe ? recipe.to : null;
}

export function isBrewingIngredient(id) { return RECIPES.some(r => r.ingredient === id); }
export function isBrewingFuel(id) { return id === I.BLAZE_POWDER; }
export function isBrewingBottle(id) { return RECIPES.some(r => r.from === id); }

export function createBrewingState() {
  return {
    kind: 'brewing', blockId: B.BREWING_STAND,
    slots: new Array(5).fill(null), // ingredient, fuel, tre bottle-slots
    fuel: 0, brewTime: 0, brewKey: '',
  };
}

// Ingredient + samtlige bottle-slots (inkl. tomme) identificerer operationen.
// Fuel og stak-antal indgår ikke: de må ikke nulstille en igangværende brygning.
export function brewingRecipeKey(st) {
  const slots = [st.slots[BREWING_SLOTS.INGREDIENT],
    ...BREWING_SLOTS.BOTTLES.map(i => st.slots[i])];
  return slots.map(s => s ? s.id : 0).join(',');
}

// Ét tick. En ingredient brygger alle gyldige flasker på én gang og forbruges
// først når operationen er færdig. Blaze powder startes kun ved gyldigt arbejde.
export function tickBrewing(st, dt) {
  let changed = false, completed = false, fuelStarted = false;
  const recipeKey = brewingRecipeKey(st);
  if (st.brewKey !== recipeKey) {
    st.brewKey = recipeKey;
    if (st.brewTime !== 0) { st.brewTime = 0; changed = true; }
  }
  const ingredient = st.slots[BREWING_SLOTS.INGREDIENT];
  const bottles = BREWING_SLOTS.BOTTLES.map(i => st.slots[i]);
  const outputs = bottles.map(s => s && ingredient ? brewedPotion(ingredient.id, s.id) : null);
  const hasWork = !!ingredient && outputs.some(Boolean);
  if (!hasWork) {
    if (st.brewTime !== 0) { st.brewTime = 0; changed = true; }
    return { changed, completed, fuelStarted };
  }

  if (st.fuel <= 0) {
    const fuel = st.slots[BREWING_SLOTS.FUEL];
    if (fuel && fuel.id === I.BLAZE_POWDER && fuel.count > 0) {
      fuel.count--;
      if (fuel.count <= 0) st.slots[BREWING_SLOTS.FUEL] = null;
      st.fuel = BREWING_FUEL_BATCHES;
      changed = true;
      fuelStarted = true;
    }
  }
  if (st.fuel <= 0) {
    if (st.brewTime !== 0) { st.brewTime = 0; changed = true; }
    return { changed, completed, fuelStarted };
  }

  st.brewTime += Math.max(0, dt);
  changed = true;
  if (st.brewTime >= BREW_TIME) {
    st.brewTime = 0;
    bottles.forEach((s, i) => { if (s && outputs[i]) s.id = outputs[i]; });
    ingredient.count--;
    if (ingredient.count <= 0) st.slots[BREWING_SLOTS.INGREDIENT] = null;
    st.fuel = Math.max(0, st.fuel - 1);
    st.brewKey = brewingRecipeKey(st);
    completed = true;
  }
  return { changed, completed, fuelStarted };
}
