// recipes.js — crafting-opskrifter (shaped mønstre + shapeless) og matching

import { B } from './blocks.js';
import { I, BOAT_TYPES } from './items.js';

// Shaped: pattern = rækker af strenge; key mapper tegn -> item-id. '.' / ' ' = tom.
// Shapeless: ingredients = liste af item-ids (duplikater = flere af samme).
export const RECIPES = [];
function shaped(pattern, key, result, count = 1) {
  RECIPES.push({ type: 'shaped', pattern, key, result, count });
}
function shapeless(ingredients, result, count = 1) {
  RECIPES.push({ type: 'shapeless', ingredients, result, count });
}

// ---- Basis ----
shapeless([B.LOG], B.PLANKS, 4);
shaped(['X', 'X'], { X: B.PLANKS }, I.STICK, 4);
shaped(['XX', 'XX'], { X: B.PLANKS }, B.CRAFTING_TABLE);
shaped(['C', 'S'], { C: I.COAL, S: I.STICK }, B.TORCH, 4);
shapeless([I.IRON_INGOT, I.FLINT], I.FLINT_STEEL);
shapeless([B.GRAVEL], I.FLINT); // nødopskrift hvis man ikke har fundet flint
shaped(['XXX', 'X.X', 'XXX'], { X: B.COBBLE }, B.FURNACE);
shaped(['XX', 'XX', 'XX'], { X: B.PLANKS }, B.DOOR_CLOSED, 3);
shaped(['GSG', 'SGS', 'GSG'], { G: I.GUNPOWDER, S: B.SAND }, B.TNT);

// ---- Værktøj (4 materialer x 5 typer) ----
const MATERIALS = [
  ['wood', B.PLANKS],
  ['stone', B.COBBLE],
  ['iron', I.IRON_INGOT],
  ['diamond', I.DIAMOND],
];
const TOOL_IDS = {
  wood: { pickaxe: I.WOOD_PICKAXE, axe: I.WOOD_AXE, shovel: I.WOOD_SHOVEL, sword: I.WOOD_SWORD, hoe: I.WOOD_HOE },
  stone: { pickaxe: I.STONE_PICKAXE, axe: I.STONE_AXE, shovel: I.STONE_SHOVEL, sword: I.STONE_SWORD, hoe: I.STONE_HOE },
  iron: { pickaxe: I.IRON_PICKAXE, axe: I.IRON_AXE, shovel: I.IRON_SHOVEL, sword: I.IRON_SWORD, hoe: I.IRON_HOE },
  diamond: { pickaxe: I.DIAMOND_PICKAXE, axe: I.DIAMOND_AXE, shovel: I.DIAMOND_SHOVEL, sword: I.DIAMOND_SWORD, hoe: I.DIAMOND_HOE },
};
for (const [tier, mat] of MATERIALS) {
  const M = 'M', S = 'S';
  shaped(['MMM', '.S.', '.S.'], { M: mat, S: I.STICK }, TOOL_IDS[tier].pickaxe);
  shaped(['MM', 'MS', '.S'], { M: mat, S: I.STICK }, TOOL_IDS[tier].axe);
  shaped(['M', 'S', 'S'], { M: mat, S: I.STICK }, TOOL_IDS[tier].shovel);
  shaped(['M', 'M', 'S'], { M: mat, S: I.STICK }, TOOL_IDS[tier].sword);
  shaped(['MM', '.S', '.S'], { M: mat, S: I.STICK }, TOOL_IDS[tier].hoe);
}

// ---- Landbrug ----
shaped(['WWW'], { W: I.WHEAT }, I.BREAD);

// ---- Brygning og ingredienser ----
shaped(['.B.', 'CCC'], { B: I.BLAZE_ROD, C: B.COBBLE }, B.BREWING_STAND);
shaped(['G.G', '.G.'], { G: B.GLASS }, I.GLASS_BOTTLE, 3);
shapeless([I.BLAZE_ROD], I.BLAZE_POWDER, 2);
shapeless([B.SUGAR_CANE], I.SUGAR, 1);
shaped(['NNN', 'NMN', 'NNN'], { N: I.GOLD_NUGGET, M: I.MELON_SLICE }, I.GLISTERING_MELON);
shaped(['MMM', 'MMM', 'MMM'], { M: I.MELON_SLICE }, B.MELON);

// ---- Enchanting, anvil og armor ----
shaped(['LLL', 'LLL', 'LLL'], { L: I.LAPIS_LAZULI }, B.LAPIS_BLOCK);
shapeless([B.LAPIS_BLOCK], I.LAPIS_LAZULI, 9);
shaped(['III', 'III', 'III'], { I: I.IRON_INGOT }, B.IRON_BLOCK);
shapeless([B.IRON_BLOCK], I.IRON_INGOT, 9);
shaped(['.B.', 'DOD', 'OOO'], { B: I.BOOK, D: I.DIAMOND, O: B.OBSIDIAN }, B.ENCHANTING_TABLE);
shaped(['BBB', '.I.', 'III'], { B: B.IRON_BLOCK, I: I.IRON_INGOT }, B.ANVIL);
shaped(['LLL', 'L.L'], { L: I.LEATHER }, I.LEATHER_HELMET);
shaped(['L.L', 'LLL', 'LLL'], { L: I.LEATHER }, I.LEATHER_CHESTPLATE);
shaped(['LLL', 'L.L', 'L.L'], { L: I.LEATHER }, I.LEATHER_LEGGINGS);
shaped(['L.L', 'L.L'], { L: I.LEATHER }, I.LEATHER_BOOTS);

// ---- Redstone ----
shaped(['D', 'S'], { D: I.REDSTONE_DUST, S: I.STICK }, B.REDSTONE_TORCH_ON);
shaped(['S', 'C'], { S: I.STICK, C: B.COBBLE }, B.LEVER_OFF);
shapeless([B.STONE], B.BUTTON);
shapeless([B.GLOWSTONE, I.REDSTONE_DUST, I.REDSTONE_DUST, I.REDSTONE_DUST, I.REDSTONE_DUST], B.REDSTONE_LAMP);
shaped(['DDD', 'DDD', 'DDD'], { D: I.REDSTONE_DUST }, B.REDSTONE_BLOCK);
shapeless([B.REDSTONE_BLOCK], I.REDSTONE_DUST, 9);

// ---- End ----
shapeless([I.ENDER_PEARL, I.REDSTONE_DUST], I.EYE_OF_ENDER);

// ---- Byggeblokke & decoration (nye) ----
shaped(['SS', 'SS'], { S: B.SAND }, B.SANDSTONE);
shaped(['SS', 'SS'], { S: B.STONE }, B.STONE_BRICKS, 4);
shapeless([B.SNOW], I.SNOWBALL, 4);
shaped(['SS', 'SS'], { S: I.SNOWBALL }, B.SNOW);
shaped(['PPP', 'P.P', 'PPP'], { P: B.PLANKS }, B.CHEST);
shaped(['S.S', 'SSS', 'S.S'], { S: I.STICK }, B.LADDER, 3);
shaped(['PSP', 'PSP'], { P: B.PLANKS, S: I.STICK }, B.FENCE, 3);
shaped(['PPP', 'PPP'], { P: B.PLANKS }, B.TRAPDOOR_CLOSED, 2);
shapeless([I.STRING, I.STRING, I.STRING, I.STRING], B.WOOL);
shaped(['WWW', 'PPP'], { W: B.WOOL, P: B.PLANKS }, B.BED);

// ---- Combat & værktøj (nye) ----
shaped(['.S$', 'S.$', '.S$'], { S: I.STICK, $: I.STRING }, I.BOW);
shaped(['F', 'S', 'E'], { F: I.FLINT, S: I.STICK, E: I.FEATHER }, I.ARROW, 4);
shaped(['.I.', 'IRI', '.I.'], { I: I.IRON_INGOT, R: I.REDSTONE_DUST }, I.COMPASS);
shaped(['.G.', 'GRG', '.G.'], { G: I.GOLD_INGOT, R: I.REDSTONE_DUST }, I.CLOCK);
shaped(['GGG', 'GAG', 'GGG'], { G: I.GOLD_INGOT, A: I.APPLE }, I.GOLDEN_APPLE);
shaped(['.I', 'I.'], { I: I.IRON_INGOT }, I.SHEARS);

// ---- Redstone-automatisering (nye) ----
shaped(['TDT', 'SSS'], { T: B.REDSTONE_TORCH_ON, D: I.REDSTONE_DUST, S: B.STONE }, B.REPEATER);
shaped(['ISI', 'RCR', 'ISI'], { I: I.IRON_INGOT, S: B.STONE, R: I.REDSTONE_DUST, C: B.CRAFTING_TABLE }, B.CRAFTER);
shaped(['I.I', 'ICI', '.I.'], { I: I.IRON_INGOT, C: B.CHEST }, B.HOPPER);
shaped([' T ', 'TQT', 'SSS'], { T: B.REDSTONE_TORCH_ON, Q: I.QUARTZ, S: B.STONE }, B.COMPARATOR);
shaped(['CCC', 'RQR', 'CCC'], { C: B.COBBLE, R: I.REDSTONE_DUST, Q: I.QUARTZ }, B.OBSERVER);
shaped(['PPP', 'CIC', 'CRC'], { P: B.PLANKS, C: B.COBBLE, I: I.IRON_INGOT, R: I.REDSTONE_DUST }, B.PISTON);
shapeless([B.PISTON, I.SLIMEBALL], B.STICKY_PISTON);

// ---- Udvidede blokke og deres materialer ----
shapeless([B.COBBLE, I.QUARTZ], B.DIORITE, 2);
shapeless([B.DIORITE, B.COBBLE], B.ANDESITE);
shapeless([B.DIORITE, I.QUARTZ], B.GRANITE);
shapeless([B.SAND, B.SAND, B.SAND, B.SAND, B.GRAVEL, B.GRAVEL, B.GRAVEL, B.GRAVEL, B.WOOL], B.CONCRETE, 8);
shaped(['XX', 'XX'], { X: I.CLAY_BALL }, B.CLAY);
shapeless([B.CLAY], I.CLAY_BALL, 4);
shaped(['XX', 'XX'], { X: I.BRICK }, B.BRICKS);
shaped(['XX', 'XX'], { X: I.QUARTZ }, B.QUARTZ_BLOCK);
shaped(['XX', 'XX'], { X: I.NETHER_BRICK }, B.NETHER_BRICKS);
shapeless([B.NETHER_BRICKS, I.REDSTONE_DUST], B.RED_NETHER_BRICKS, 2);
shapeless([B.END_STONE, I.ENDER_PEARL], B.PURPUR_BLOCK, 4);
shaped(['XX', 'XX'], { X: I.PRISMARINE_SHARD }, B.PRISMARINE);
shaped(['SSS', 'SCS', 'SSS'], { S: I.PRISMARINE_SHARD, C: I.PRISMARINE_CRYSTAL }, B.SEA_LANTERN);
shaped(['PPP', 'BBB', 'PPP'], { P: B.PLANKS, B: I.BOOK }, B.BOOKSHELF);
shapeless([I.WHEAT, I.WHEAT, I.WHEAT], I.PAPER, 3);
shapeless([I.PAPER, I.PAPER, I.PAPER, I.LEATHER], I.BOOK);
shaped(['BBB', 'BBB', 'BBB'], { B: I.BONE }, B.BONE_BLOCK);
shapeless([B.BONE_BLOCK], I.BONE, 9);
shaped(['WWW', 'WWW', 'WWW'], { W: I.WHEAT }, B.HAY_BALE);
shapeless([B.HAY_BALE], I.WHEAT, 9);
shaped(['SS', 'SS'], { S: I.SLIMEBALL }, B.SLIME_BLOCK);
shapeless([B.SLIME_BLOCK], I.SLIMEBALL, 4);
shaped(['HH', 'HH'], { H: I.HONEYCOMB }, B.HONEY_BLOCK);
shapeless([B.HONEY_BLOCK], I.HONEYCOMB, 4);
shaped(['PPP', 'PRP', 'PPP'], { P: B.PLANKS, R: I.REDSTONE_DUST }, B.NOTE_BLOCK);
shaped(['MM', 'MM'], { M: I.MAGMA_CREAM }, B.MAGMA_BLOCK);
shapeless([B.MAGMA_BLOCK], I.MAGMA_CREAM, 4);

// Nye opskrifter skal appendes: unlocked gemmes som listeindekser i saves.
shaped(['GGG', 'GEG', 'GTG'], { G: B.GLASS, E: I.EYE_OF_ENDER, T: I.GHAST_TEAR }, B.END_CRYSTAL);
const ARMOR_RECIPE_SETS = [
  [I.IRON_INGOT, { helmet: I.IRON_HELMET, chestplate: I.IRON_CHESTPLATE, leggings: I.IRON_LEGGINGS, boots: I.IRON_BOOTS }],
  [I.GOLD_INGOT, { helmet: I.GOLD_HELMET, chestplate: I.GOLD_CHESTPLATE, leggings: I.GOLD_LEGGINGS, boots: I.GOLD_BOOTS }],
  [I.DIAMOND, { helmet: I.DIAMOND_HELMET, chestplate: I.DIAMOND_CHESTPLATE, leggings: I.DIAMOND_LEGGINGS, boots: I.DIAMOND_BOOTS }],
];
for (const [material, ids] of ARMOR_RECIPE_SETS) {
  shaped(['MMM', 'M.M'], { M: material }, ids.helmet);
  shaped(['M.M', 'MMM', 'MMM'], { M: material }, ids.chestplate);
  shaped(['MMM', 'M.M', 'M.M'], { M: material }, ids.leggings);
  shaped(['M.M', 'M.M'], { M: material }, ids.boots);
}
for (const log of [B.JUNGLE_LOG, B.SPRUCE_LOG, B.ACACIA_LOG, B.SWAMP_LOG]) shapeless([log], B.PLANKS, 4);
shapeless([I.BEETROOT], I.BEETROOT_SEEDS, 1);
shapeless([I.MELON_SLICE], I.MELON_SEEDS, 1);
shapeless([B.PUMPKIN], I.PUMPKIN_SEEDS, 4);
shaped(['M.M', '.M.'], { M: B.PLANKS }, I.BOWL, 4);
shapeless([I.BOWL, I.BEETROOT, I.BEETROOT], I.BEETROOT_SOUP, 1);
shapeless([B.PUMPKIN, I.EGG, I.SUGAR], I.PUMPKIN_PIE, 1);
shaped(['DD', 'DD'], { D: I.GLOWSTONE_DUST }, B.GLOWSTONE);
shaped(['..S', '.SL', 'S.L'], { S: I.STICK, L: I.STRING }, I.FISHING_ROD);
shaped(['EEE', 'EEE', 'EEE'], { E: I.EMERALD }, B.EMERALD_BLOCK);
shapeless([B.EMERALD_BLOCK], I.EMERALD, 9);
shaped(['CCC', 'CCC', 'CCC'], { C: I.COPPER_INGOT }, B.COPPER_BLOCK);
shapeless([B.COPPER_BLOCK], I.COPPER_INGOT, 9);
shapeless([B.WAXED_COPPER_BLOCK], I.COPPER_INGOT, 9);
shapeless([B.COPPER_BLOCK, I.HONEYCOMB], B.WAXED_COPPER_BLOCK);
shapeless([B.EXPOSED_COPPER, I.HONEYCOMB], B.WAXED_EXPOSED_COPPER);
shapeless([B.WEATHERED_COPPER, I.HONEYCOMB], B.WAXED_WEATHERED_COPPER);
shapeless([B.OXIDIZED_COPPER, I.HONEYCOMB], B.WAXED_OXIDIZED_COPPER);
for (const type of BOAT_TYPES) shaped(['X.X', 'XXX'], { X: type.ingredient }, type.item);
shapeless([
  I.NETHERITE_SCRAP, I.NETHERITE_SCRAP, I.NETHERITE_SCRAP, I.NETHERITE_SCRAP,
  I.GOLD_INGOT, I.GOLD_INGOT, I.GOLD_INGOT, I.GOLD_INGOT,
], I.NETHERITE_INGOT);
shaped(['NNN', 'NNN', 'NNN'], { N: I.NETHERITE_INGOT }, B.NETHERITE_BLOCK);
shapeless([B.NETHERITE_BLOCK], I.NETHERITE_INGOT, 9);
shaped(['DND', 'DTD', 'DDD'], { D: I.DIAMOND, N: B.NETHERRACK, T: I.NETHERITE_UPGRADE }, I.NETHERITE_UPGRADE, 2);
shaped(['II', 'PP', 'PP'], { I: I.IRON_INGOT, P: B.PLANKS }, B.SMITHING_TABLE);
shaped(['III', 'III', 'III'], { I: B.ICE }, B.PACKED_ICE);
shaped(['III', 'III', 'III'], { I: B.PACKED_ICE }, B.BLUE_ICE);
shaped(['PIP', 'PPP', ' P '], { P: B.PLANKS, I: I.IRON_INGOT }, I.SHIELD);
shaped(['I I', 'I I', 'ISI'], { I: I.IRON_INGOT, S: I.STICK }, B.RAIL_X, 16);
shaped(['I I', 'III'], { I: I.IRON_INGOT }, I.MINECART);

// ---- Smelting (ovn) ----
// SMELTING[inputId] = { result, count, xp } · FUELS[id] = brændetid i sekunder
export const SMELTING = {
  [B.ANCIENT_DEBRIS]: { result: I.NETHERITE_SCRAP, count: 1, xp: 2 },
  [B.IRON_ORE]: { result: I.IRON_INGOT, count: 1, xp: 0.7 },
  [B.GOLD_ORE]: { result: I.GOLD_INGOT, count: 1, xp: 1 },
  [B.COPPER_ORE]: { result: I.COPPER_INGOT, count: 1, xp: 0.7 },
  [B.DEEPSLATE_COPPER_ORE]: { result: I.COPPER_INGOT, count: 1, xp: 0.7 },
  [I.RAW_COPPER]: { result: I.COPPER_INGOT, count: 1, xp: 0.7 },
  [B.COAL_ORE]: { result: I.COAL, count: 1, xp: 0.1 },
  [B.DIAMOND_ORE]: { result: I.DIAMOND, count: 1, xp: 1 },
  [B.EMERALD_ORE]: { result: I.EMERALD, count: 1, xp: 1 },
  [B.REDSTONE_ORE]: { result: I.REDSTONE_DUST, count: 1, xp: 0.7 },
  [B.LAPIS_ORE]: { result: I.LAPIS_LAZULI, count: 1, xp: 0.2 },
  [B.QUARTZ_ORE]: { result: I.QUARTZ, count: 1, xp: 0.2 },
  [B.SAND]: { result: B.GLASS, count: 1, xp: 0.1 },
  [B.COBBLE]: { result: B.STONE, count: 1, xp: 0.1 },
  [B.STONE]: { result: B.SMOOTH_STONE, count: 1, xp: 0.1 },
  [I.CLAY_BALL]: { result: B.TERRACOTTA, count: 1, xp: 0.35 },
  [B.NETHERRACK]: { result: I.NETHER_BRICK, count: 1, xp: 0.1 },
  [B.LOG]: { result: I.COAL, count: 1, xp: 0.15 },    // trækul
  [I.RAW_BEEF]: { result: I.COOKED_BEEF, count: 1, xp: 0.35 },
  [I.RAW_PORKCHOP]: { result: I.COOKED_PORKCHOP, count: 1, xp: 0.35 },
  [I.RAW_CHICKEN]: { result: I.COOKED_CHICKEN, count: 1, xp: 0.35 },
  [I.RAW_MUTTON]: { result: I.COOKED_MUTTON, count: 1, xp: 0.35 },
  [I.POTATO]: { result: I.BAKED_POTATO, count: 1, xp: 0.35 },
  [I.RAW_COD]: { result: I.COOKED_COD, count: 1, xp: 0.35 },
  [I.RAW_SALMON]: { result: I.COOKED_SALMON, count: 1, xp: 0.35 },
  [I.ROTTEN_FLESH]: { result: I.LEATHER, count: 1, xp: 0.35 },
};

export const FUELS = {
  [I.COAL]: 80,
  [B.PLANKS]: 15,
  [B.LOG]: 15,
  [I.STICK]: 5,
  [B.CRAFTING_TABLE]: 15,
  [B.LADDER]: 15, [B.FENCE]: 15, [B.TRAPDOOR_CLOSED]: 15, [B.DOOR_CLOSED]: 10,
  [B.WOOL]: 3, [B.BED]: 10, [I.BOW]: 10,
  [B.BOOKSHELF]: 15, [B.NOTE_BLOCK]: 15, [B.BEE_NEST]: 15, [B.HAY_BALE]: 20,
  [I.WOOD_PICKAXE]: 10, [I.WOOD_AXE]: 10, [I.WOOD_SHOVEL]: 10, [I.WOOD_SWORD]: 10,
};
for (const type of BOAT_TYPES) FUELS[type.item] = 60;
FUELS[B.SMITHING_TABLE] = 15;

export const COOK_TIME = 6; // sekunder pr. item

// ---- Matching ----
// grid: array af stacks (null | {id, count}), width: 2 eller 3
function gridCells(grid, width) {
  const height = Math.ceil(grid.length / width);
  const cells = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const s = grid[y * width + x];
      row.push(s ? s.id : 0);
    }
    cells.push(row);
  }
  return cells;
}

function trimCells(cells) {
  let minY = cells.length, maxY = -1, minX = cells[0].length, maxX = -1;
  for (let y = 0; y < cells.length; y++)
    for (let x = 0; x < cells[y].length; x++)
      if (cells[y][x]) {
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
      }
  if (maxY < 0) return null;
  const out = [];
  for (let y = minY; y <= maxY; y++) out.push(cells[y].slice(minX, maxX + 1));
  return out;
}

export function patternCells(recipe) {
  const rows = recipe.pattern;
  const w = Math.max(...rows.map(r => r.length));
  const cells = rows.map(r => {
    const row = [];
    for (let x = 0; x < w; x++) {
      const ch = r[x] || '.';
      row.push(ch === '.' || ch === ' ' ? 0 : recipe.key[ch]);
    }
    return row;
  });
  return trimCells(cells);
}

// Returnerer recipe eller null
export function matchRecipe(grid, width) {
  const cells = trimCells(gridCells(grid, width));
  if (!cells) return null;
  const h = cells.length, w = cells[0].length;
  for (const r of RECIPES) {
    if (r.type === 'shaped') {
      const pc = patternCells(r);
      if (!pc || pc.length !== h || pc[0].length !== w) continue;
      // Shaped recipes må spejles horisontalt (som i MC) — prøv begge varianter
      const mirrored = pc.map(row => [...row].reverse());
      for (const variant of [pc, mirrored]) {
        let ok = true;
        for (let y = 0; y < h && ok; y++)
          for (let x = 0; x < w && ok; x++)
            if (cells[y][x] !== variant[y][x]) ok = false;
        if (ok) return r;
      }
    } else {
      // shapeless: multiset-sammenligning
      const have = [];
      for (const row of cells) for (const id of row) if (id) have.push(id);
      if (have.length !== r.ingredients.length) continue;
      const a = [...have].sort((x, y) => x - y);
      const b = [...r.ingredients].sort((x, y) => x - y);
      if (a.every((v, i) => v === b[i])) return r;
    }
  }
  return null;
}

// Forbrug ét item pr. brugt slot (efter succesfuldt craft)
export function consumeGrid(grid) {
  for (let i = 0; i < grid.length; i++) {
    const s = grid[i];
    if (!s) continue;
    s.count--;
    if (s.count <= 0) grid[i] = null;
  }
}
