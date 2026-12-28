// blocks.js — blok-registry. Teksturer refereres ved navn og opløses i textures.js

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, LOG: 6, LEAVES: 7,
  WATER: 8, PLANKS: 9, COAL_ORE: 10, IRON_ORE: 11, GOLD_ORE: 12, DIAMOND_ORE: 13,
  BEDROCK: 14, SNOW_GRASS: 15, SNOW: 16, CACTUS: 17, GLASS: 18, BRICKS: 19,
  SANDSTONE: 20, GRAVEL: 21, GLOWSTONE: 22,
  CRAFTING_TABLE: 23, TORCH: 24, REDSTONE_ORE: 25, REDSTONE_WIRE: 26,
  REDSTONE_TORCH_ON: 27, REDSTONE_TORCH_OFF: 28, LEVER_ON: 29, LEVER_OFF: 30,
  BUTTON: 31, BUTTON_PRESSED: 32, REDSTONE_LAMP: 33, REDSTONE_LAMP_LIT: 34,
  REDSTONE_BLOCK: 35, OBSIDIAN: 36, PORTAL: 37, END_PORTAL: 38,
  NETHERRACK: 39, SOUL_SAND: 40, LAVA: 41, END_STONE: 42, DRAGON_EGG: 43,
  FURNACE: 44, FURNACE_LIT: 45, DOOR_CLOSED: 46, DOOR_OPEN: 47, TNT: 48, TNT_LIT: 49,
  CHEST: 50, LADDER: 51, FENCE: 52, TRAPDOOR_CLOSED: 53, TRAPDOOR_OPEN: 54,
  STONE_BRICKS: 55, WOOL: 56, BED: 57,
  REPEATER: 58, REPEATER_N_OFF: 59, REPEATER_E_OFF: 60, REPEATER_S_OFF: 61, REPEATER_W_OFF: 62,
  REPEATER_N_ON: 63, REPEATER_E_ON: 64, REPEATER_S_ON: 65, REPEATER_W_ON: 66,
  CRAFTER: 67, HOPPER: 68,
  SMOOTH_STONE: 69, ANDESITE: 70, DIORITE: 71, GRANITE: 72, DEEPSLATE: 73,
  TUFF: 74, CALCITE: 75, CLAY: 76, TERRACOTTA: 77, CONCRETE: 78,
  QUARTZ_ORE: 79, QUARTZ_BLOCK: 80, NETHER_BRICKS: 81, RED_NETHER_BRICKS: 82,
  PURPUR_BLOCK: 83, PRISMARINE: 84, SEA_LANTERN: 85, BOOKSHELF: 86,
  BONE_BLOCK: 87, HAY_BALE: 88, SLIME_BLOCK: 89, HONEY_BLOCK: 90,
  NOTE_BLOCK: 91, MAGMA_BLOCK: 92, BEE_NEST: 93, BEE_NEST_EMPTY: 94,
  PODZOL: 147, MYCELIUM: 148,
  JUNGLE_LOG: 149, JUNGLE_LEAVES: 150, SPRUCE_LOG: 151, SPRUCE_LEAVES: 152,
  ACACIA_LOG: 153, ACACIA_LEAVES: 154, SWAMP_LOG: 155, SWAMP_LEAVES: 156,
  ORANGE_TERRACOTTA: 157, RED_TERRACOTTA: 158, YELLOW_TERRACOTTA: 159,
  MOSSY_COBBLE: 160, COARSE_DIRT: 161,
  // Fælles blok/item-namespace: publicerede items slutter ved 195.
  // Nye blokke starter derfor ved 196; getItemDef slår registry op før ID-interval.
  FARMLAND: 196, FARMLAND_WET: 197,
  WHEAT_CROP_0: 198, WHEAT_CROP_1: 199, WHEAT_CROP_2: 200, WHEAT_CROP_3: 201,
  WHEAT_CROP_4: 202, WHEAT_CROP_5: 203, WHEAT_CROP_6: 204, WHEAT_CROP_7: 205,
  CARROT_CROP_0: 206, CARROT_CROP_1: 207, CARROT_CROP_2: 208, CARROT_CROP_3: 209,
  CARROT_CROP_4: 210, CARROT_CROP_5: 211, CARROT_CROP_6: 212, CARROT_CROP_7: 213,
  POTATO_CROP_0: 214, POTATO_CROP_1: 215, POTATO_CROP_2: 216, POTATO_CROP_3: 217,
  POTATO_CROP_4: 218, POTATO_CROP_5: 219, POTATO_CROP_6: 220, POTATO_CROP_7: 221,
  BREWING_STAND: 231, SUGAR_CANE: 232, MELON: 233, NETHER_WART: 234,
  ENCHANTING_TABLE: 235, ANVIL: 236, LAPIS_ORE: 237, LAPIS_BLOCK: 238, IRON_BLOCK: 239,
  // Redstone-batch: retning og analog/dynamisk tilstand ligger i world.redstoneStates.
  COMPARATOR: 240, COMPARATOR_SUB: 241, OBSERVER: 242, OBSERVER_ON: 243,
  PISTON: 244, STICKY_PISTON: 245, PISTON_HEAD: 246,
  END_PORTAL_FRAME: 247, END_PORTAL_FRAME_FILLED: 248, END_CRYSTAL: 249,
  BEETROOT_CROP_0: 293, BEETROOT_CROP_1: 294, BEETROOT_CROP_2: 295, BEETROOT_CROP_3: 296,
  NETHER_WART_CROP_0: 297, NETHER_WART_CROP_1: 298, NETHER_WART_CROP_2: 299,
  MELON_STEM_CROP_0: 300, MELON_STEM_CROP_1: 301, MELON_STEM_CROP_2: 302, MELON_STEM_CROP_3: 303,
  MELON_STEM_CROP_4: 304, MELON_STEM_CROP_5: 305, MELON_STEM_CROP_6: 306, MELON_STEM_CROP_7: 307,
  PUMPKIN_STEM_CROP_0: 308, PUMPKIN_STEM_CROP_1: 309, PUMPKIN_STEM_CROP_2: 310, PUMPKIN_STEM_CROP_3: 311,
  PUMPKIN_STEM_CROP_4: 312, PUMPKIN_STEM_CROP_5: 313, PUMPKIN_STEM_CROP_6: 314, PUMPKIN_STEM_CROP_7: 315,
  PUMPKIN: 316,
  EMERALD_ORE: 250, EMERALD_BLOCK: 251,
  FARMLAND_MOISTURE_1: 351, FARMLAND_MOISTURE_2: 352, FARMLAND_MOISTURE_3: 353,
  FARMLAND_MOISTURE_4: 354, FARMLAND_MOISTURE_5: 355, FARMLAND_MOISTURE_6: 356,
  COPPER_ORE: 357, DEEPSLATE_COPPER_ORE: 358, COPPER_BLOCK: 359,
  EXPOSED_COPPER: 360, WEATHERED_COPPER: 361, OXIDIZED_COPPER: 362,
  WAXED_COPPER_BLOCK: 363, WAXED_EXPOSED_COPPER: 364,
  WAXED_WEATHERED_COPPER: 365, WAXED_OXIDIZED_COPPER: 366,
  ANCIENT_DEBRIS: 387, NETHERITE_BLOCK: 390, SMITHING_TABLE: 391,
  ICE: 402, PACKED_ICE: 403, BLUE_ICE: 404,
  RAIL_X: 406, RAIL_Z: 407, FROSTED_ICE: 409,
  FLOWING_WATER_1: 410, FLOWING_WATER_2: 411, FLOWING_WATER_3: 412,
  FLOWING_WATER_4: 413, FLOWING_WATER_5: 414, FLOWING_WATER_6: 415,
  FLOWING_WATER_7: 416, FALLING_WATER: 417, FALLING_WATER_1: 418,
  FALLING_WATER_2: 419, FALLING_WATER_3: 420, FALLING_WATER_4: 421,
  FALLING_WATER_5: 422, FALLING_WATER_6: 423, FALLING_WATER_7: 424,
};

// solid: kollision · opaque: culler nabo-flader & blokerer lys · liquid: væske-pass
// pass: render-buffer ('opaque'|'water'|'glass'|'lava'|'portal'|'endportal')
// renderType: 'cube'|'cross' (fakkel m.m.) | 'wire' (redstone-støv)
// lightEmit: blok-lys 0-15 · toolKind: værktøj der giver hastighedsbonus
// toolRequired/toolTier: krævet værktøj for at droppe noget
// drop: item-id (kan være >=100 for items) · interactive: højreklik-handling
export const BLOCKS = [];
function def(id, name, o) {
  BLOCKS[id] = Object.assign({
    id, name,
    tiles: { top: null, bottom: null, side: null },
    solid: true, opaque: true, liquid: false, aoSolid: true,
    lightAtten: 0, hardness: 1, drop: id, dropCount: 1, dropAlt: null,
    emissive: false, lightEmit: 0,
    targetable: true, placeable: true,
    pass: 'opaque', renderType: 'cube',
    toolKind: null, toolRequired: null, toolTier: 'wood',
    interactive: null, needsSupport: false,
  }, o);
  if (!BLOCKS[id].tiles.side) BLOCKS[id].tiles.side = BLOCKS[id].tiles.top;
  if (!BLOCKS[id].tiles.bottom) BLOCKS[id].tiles.bottom = BLOCKS[id].tiles.top;
  if (BLOCKS[id].liquid && BLOCKS[id].pass === 'opaque') BLOCKS[id].pass = 'water';
  if (BLOCKS[id].emissive && BLOCKS[id].lightEmit === 0) BLOCKS[id].lightEmit = 15;
}

def(B.AIR, 'air', { solid: false, opaque: false, aoSolid: false, targetable: false, placeable: false, drop: 0, hardness: 0 });
def(B.GRASS, 'Græs', { tiles: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, hardness: 0.6, drop: B.DIRT, toolKind: 'shovel' });
def(B.DIRT, 'Jord', { tiles: { top: 'dirt' }, hardness: 0.5, toolKind: 'shovel' });
def(B.STONE, 'Sten', { tiles: { top: 'stone' }, hardness: 2.2, drop: B.COBBLE, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.COBBLE, 'Brosten', { tiles: { top: 'cobblestone' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.SAND, 'Sand', { tiles: { top: 'sand' }, hardness: 0.5, toolKind: 'shovel' });
def(B.LOG, 'Eg træstamme', { tiles: { top: 'log_top', side: 'log_side', bottom: 'log_top' }, hardness: 1.8, toolKind: 'axe' });
def(B.LEAVES, 'Blade', { tiles: { top: 'leaves' }, hardness: 0.25, drop: 0, opaque: false, lightAtten: 2, leaves: true, dropAlt: { id: 134, chance: 0.08 }, dropAlts: [{ id: 137, chance: 0.12 }] });
function defWater(id, name, level, falling = false, source = false) {
  def(id, name, {
    tiles: { top: 'water' }, solid: false, opaque: false, aoSolid: false, liquid: true, pass: 'water',
    renderType: 'water', lightAtten: 3, hardness: Infinity, drop: 0, targetable: false, placeable: source,
    water: true, waterLevel: level, waterFalling: falling, waterSource: source,
  });
}
defWater(B.WATER, 'Vand', 0, false, true);
for (let level = 1; level <= 7; level++) {
  defWater(B[`FLOWING_WATER_${level}`], `Flydende vand (${level})`, level);
  defWater(B[`FALLING_WATER_${level}`], `Faldende vand (${level})`, level, true);
}
defWater(B.FALLING_WATER, 'Faldende vand', 0, true);
def(B.PLANKS, 'Planker', { tiles: { top: 'planks' }, hardness: 1.8, toolKind: 'axe' });
def(B.COAL_ORE, 'Kulmalm', { tiles: { top: 'coal_ore' }, hardness: 3, drop: 101, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.IRON_ORE, 'Jernmalm', { tiles: { top: 'iron_ore' }, hardness: 3, drop: B.IRON_ORE, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone' });
def(B.GOLD_ORE, 'Guldmalm', { tiles: { top: 'gold_ore' }, hardness: 3, drop: B.GOLD_ORE, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'iron' });
def(B.DIAMOND_ORE, 'Diamantmalm', { tiles: { top: 'diamond_ore' }, hardness: 3.5, drop: 104, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'iron' });
def(B.BEDROCK, 'Grundfjeld', { tiles: { top: 'bedrock' }, hardness: Infinity, drop: 0 });
def(B.SNOW_GRASS, 'Snegræs', { tiles: { top: 'snow', side: 'snow_side', bottom: 'dirt' }, hardness: 0.6, drop: B.DIRT, toolKind: 'shovel' });
def(B.SNOW, 'Sne', { tiles: { top: 'snow' }, hardness: 0.4, toolKind: 'shovel' });
def(B.CACTUS, 'Kaktus', { tiles: { top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_top' }, hardness: 0.4 });
def(B.GLASS, 'Glas', { tiles: { top: 'glass' }, hardness: 0.4, opaque: false, lightAtten: 0, transparent: true, aoSolid: false, pass: 'glass' });
def(B.BRICKS, 'Mursten', { tiles: { top: 'bricks' }, hardness: 2.5, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.SANDSTONE, 'Sandsten', { tiles: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.GRAVEL, 'Grus', { tiles: { top: 'gravel' }, hardness: 0.6, toolKind: 'shovel', dropAlt: { id: 105, chance: 0.5 } });
def(B.GLOWSTONE, 'Glowstone', { tiles: { top: 'glowstone' }, hardness: 0.5, emissive: true, lightEmit: 15, toolKind: 'pickaxe', drop: 326, dropCount: 4 });

// ---- Crafting & items-blokke ----
def(B.CRAFTING_TABLE, 'Crafting-bord', {
  tiles: { top: 'crafting_table_top', side: 'crafting_table_side', bottom: 'planks' },
  hardness: 2.5, toolKind: 'axe', interactive: 'table',
});
def(B.TORCH, 'Fakkel', {
  tiles: { top: 'torch_post' }, hardness: 0.1, solid: false, opaque: false, aoSolid: false,
  renderType: 'post', lightEmit: 14, emissive: true, needsSupport: true, drop: B.TORCH,
});

// ---- Redstone ----
def(B.REDSTONE_ORE, 'Redstone-malm', { tiles: { top: 'redstone_ore' }, hardness: 3, drop: 109, dropCount: 4, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'iron' });
def(B.REDSTONE_WIRE, 'Redstone-støv', {
  tiles: { top: 'redstone_wire' }, hardness: 0.1, solid: false, opaque: false, aoSolid: false,
  renderType: 'wire', drop: 109, needsSupport: true,
});
def(B.REDSTONE_TORCH_ON, 'Redstone-fakkel (tændt)', {
  tiles: { top: 'redstone_torch_on_post' }, hardness: 0.1, solid: false, opaque: false, aoSolid: false,
  renderType: 'post', lightEmit: 7, emissive: true, needsSupport: true, drop: B.REDSTONE_TORCH_ON,
});
def(B.REDSTONE_TORCH_OFF, 'Redstone-fakkel (slukket)', {
  tiles: { top: 'redstone_torch_off_post' }, hardness: 0.1, solid: false, opaque: false, aoSolid: false,
  renderType: 'post', needsSupport: true, drop: B.REDSTONE_TORCH_ON,
});
def(B.LEVER_ON, 'Håndtag (tændt)', {
  tiles: { top: 'lever_on' }, hardness: 0.3, solid: false, opaque: false, aoSolid: false,
  renderType: 'cross', needsSupport: true, interactive: 'lever', drop: B.LEVER_OFF,
});
def(B.LEVER_OFF, 'Håndtag (slukket)', {
  tiles: { top: 'lever_off' }, hardness: 0.3, solid: false, opaque: false, aoSolid: false,
  renderType: 'cross', needsSupport: true, interactive: 'lever', drop: B.LEVER_OFF,
});
def(B.BUTTON, 'Knap', {
  tiles: { top: 'button' }, hardness: 0.3, solid: false, opaque: false, aoSolid: false,
  renderType: 'cross', needsSupport: true, interactive: 'button', drop: B.BUTTON,
});
def(B.BUTTON_PRESSED, 'Knap (trykket)', {
  tiles: { top: 'button_pressed' }, hardness: 0.3, solid: false, opaque: false, aoSolid: false,
  renderType: 'cross', needsSupport: true, interactive: 'button', drop: B.BUTTON,
});
def(B.REDSTONE_LAMP, 'Redstone-lampe', {
  tiles: { top: 'lamp_off' }, hardness: 1.5, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.REDSTONE_LAMP,
});
def(B.REDSTONE_LAMP_LIT, 'Redstone-lampe (tændt)', {
  tiles: { top: 'lamp_lit' }, hardness: 1.5, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  drop: B.REDSTONE_LAMP, emissive: true, lightEmit: 15,
});
def(B.REDSTONE_BLOCK, 'Redstone-blok', {
  tiles: { top: 'redstone_block' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.REDSTONE_BLOCK,
});

// ---- Nether / End ----
def(B.OBSIDIAN, 'Obsidian', { tiles: { top: 'obsidian' }, hardness: 6, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'iron', interactive: 'obsidian' });
def(B.PORTAL, 'Nether-portal', {
  tiles: { top: 'portal' }, solid: false, opaque: false, aoSolid: false, transparent: true,
  pass: 'portal', emissive: true, lightEmit: 11, hardness: Infinity, drop: 0,
  targetable: false, placeable: false,
});
def(B.END_PORTAL, 'End-portal', {
  tiles: { top: 'end_portal' }, solid: false, opaque: false, aoSolid: false, transparent: true,
  pass: 'endportal', emissive: true, lightEmit: 11, hardness: Infinity, drop: 0,
  targetable: false, placeable: false,
});
def(B.NETHERRACK, 'Netherrack', { tiles: { top: 'netherrack' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.SOUL_SAND, 'Soul sand', { tiles: { top: 'soul_sand' }, hardness: 0.6, toolKind: 'shovel' });
def(B.LAVA, 'Lava', {
  tiles: { top: 'lava' }, solid: false, opaque: false, aoSolid: false, liquid: true, pass: 'lava',
  emissive: true, lightEmit: 15, lightAtten: 3, hardness: Infinity, drop: 0, targetable: false,
});
def(B.END_STONE, 'End-sten', { tiles: { top: 'end_stone' }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.DRAGON_EGG, 'Drage-æg', { tiles: { top: 'dragon_egg' }, hardness: 2, toolKind: 'pickaxe', drop: B.DRAGON_EGG, interactive: 'egg' });

// ---- Ovn (smelting) ----
def(B.FURNACE, 'Ovn', {
  tiles: { top: 'furnace_top', side: 'furnace_side', bottom: 'furnace_top' },
  hardness: 3.5, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.FURNACE, interactive: 'furnace',
});
def(B.FURNACE_LIT, 'Ovn (tændt)', {
  tiles: { top: 'furnace_top', side: 'furnace_lit', bottom: 'furnace_top' },
  hardness: 3.5, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.FURNACE, interactive: 'furnace',
  emissive: true, lightEmit: 13, placeable: false,
});

// ---- Dør ----
def(B.DOOR_CLOSED, 'Dør', {
  tiles: { top: 'door_closed' }, hardness: 2, toolKind: 'axe',
  drop: B.DOOR_CLOSED, interactive: 'door',
});
def(B.DOOR_OPEN, 'Dør (åben)', {
  tiles: { top: 'door_open' }, hardness: 2, toolKind: 'axe',
  drop: B.DOOR_CLOSED, interactive: 'door',
  solid: false, opaque: false, aoSolid: false, placeable: false,
});

// ---- TNT ----
def(B.TNT, 'TNT', {
  tiles: { top: 'tnt_top', side: 'tnt_side', bottom: 'tnt_top' },
  hardness: 0.5, drop: B.TNT, interactive: 'tnt',
});
def(B.TNT_LIT, 'TNT (antændt)', {
  tiles: { top: 'tnt_top', side: 'tnt_lit', bottom: 'tnt_top' },
  hardness: 0.5, drop: B.TNT, interactive: 'tnt',
  emissive: true, lightEmit: 8, placeable: false,
});

// ---- Nye blokke (crafting-udvidelse) ----
def(B.CHEST, 'Kiste', {
  tiles: { top: 'chest_top', side: 'chest_side', bottom: 'chest_top' },
  hardness: 2.5, toolKind: 'axe', interactive: 'chest', drop: B.CHEST,
});
def(B.LADDER, 'Stige', {
  tiles: { top: 'ladder' }, hardness: 0.4, solid: false, opaque: false, aoSolid: false,
  renderType: 'post', needsSupport: true, toolKind: 'axe', drop: B.LADDER, climbable: true,
});
def(B.FENCE, 'Hegn', {
  tiles: { top: 'fence' }, hardness: 2, toolKind: 'axe', renderType: 'post', drop: B.FENCE,
});
def(B.TRAPDOOR_CLOSED, 'Lemm', {
  tiles: { top: 'trapdoor' }, hardness: 3, toolKind: 'axe', interactive: 'trapdoor', drop: B.TRAPDOOR_CLOSED,
});
def(B.TRAPDOOR_OPEN, 'Lemm (åben)', {
  tiles: { top: 'trapdoor' }, hardness: 3, toolKind: 'axe', interactive: 'trapdoor',
  drop: B.TRAPDOOR_CLOSED, solid: false, opaque: false, aoSolid: false, placeable: false,
});
def(B.STONE_BRICKS, 'Sten-mursten', {
  tiles: { top: 'stone_bricks' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.STONE_BRICKS,
});
def(B.WOOL, 'Uld', { tiles: { top: 'wool' }, hardness: 0.8, drop: B.WOOL });
def(B.BED, 'Seng', {
  tiles: { top: 'bed_top', side: 'bed_side', bottom: 'planks' },
  hardness: 1, toolKind: 'axe', interactive: 'bed', drop: B.BED,
});

// ---- Repeater (retningsbestemt; 58 er item-id, 59-66 er verdens-varianter) ----
const REPEATER_DIRS = {
  [B.REPEATER_N_OFF]: [0, -1], [B.REPEATER_E_OFF]: [1, 0], [B.REPEATER_S_OFF]: [0, 1], [B.REPEATER_W_OFF]: [-1, 0],
  [B.REPEATER_N_ON]: [0, -1], [B.REPEATER_E_ON]: [1, 0], [B.REPEATER_S_ON]: [0, 1], [B.REPEATER_W_ON]: [-1, 0],
};
export function repeaterDir(id) { return REPEATER_DIRS[id] || null; }
export function isRepeater(id) { return id === B.REPEATER || !!REPEATER_DIRS[id]; }
export function isRepeaterOn(id) {
  return id === B.REPEATER_N_ON || id === B.REPEATER_E_ON || id === B.REPEATER_S_ON || id === B.REPEATER_W_ON;
}
export function repeaterId(dir, on) {
  const [dx, dz] = dir;
  const base = dx === 1 ? B.REPEATER_E_OFF : dx === -1 ? B.REPEATER_W_OFF : dz === 1 ? B.REPEATER_S_OFF : B.REPEATER_N_OFF;
  return on ? base + 4 : base;
}
for (const id of [B.REPEATER, ...Object.keys(REPEATER_DIRS).map(Number)]) {
  const on = isRepeaterOn(id);
  def(id, on ? 'Repeater (tændt)' : 'Repeater', {
    tiles: { top: on ? 'repeater_on' : 'repeater_off', side: 'stone', bottom: 'stone' },
    hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.REPEATER,
  });
}
def(B.CRAFTER, 'Crafter', {
  tiles: { top: 'crafter_top', side: 'crafter_side', bottom: 'crafter_top' },
  hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.CRAFTER, interactive: 'crafter',
});
def(B.HOPPER, 'Hopper', {
  tiles: { top: 'hopper_top', side: 'hopper_side', bottom: 'hopper_top' },
  hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.HOPPER, interactive: 'hopper',
});

// ---- Udvidede natur- og byggeblokke (ID 69-94) ----
def(B.SMOOTH_STONE, 'Glatt sten', { tiles: { top: 'smooth_stone' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.ANDESITE, 'Andesit', { tiles: { top: 'andesite' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.DIORITE, 'Diorit', { tiles: { top: 'diorite' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.GRANITE, 'Granit', { tiles: { top: 'granite' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.DEEPSLATE, 'Dyb skifer', { tiles: { top: 'deepslate' }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.TUFF, 'Tuf', { tiles: { top: 'tuff' }, hardness: 1.8, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.CALCITE, 'Calcit', { tiles: { top: 'calcite' }, hardness: 1.8, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.CLAY, 'Ler', { tiles: { top: 'clay' }, hardness: 0.6, toolKind: 'shovel', drop: 188, dropCount: 4 }); // clay balls
def(B.TERRACOTTA, 'Terracotta', { tiles: { top: 'terracotta' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.CONCRETE, 'Beton', { tiles: { top: 'concrete' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.QUARTZ_ORE, 'Kvartsmalm', { tiles: { top: 'quartz_ore' }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: 187 }); // quartz
def(B.QUARTZ_BLOCK, 'Kvartsblok', { tiles: { top: 'quartz_block' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.NETHER_BRICKS, 'Nether-mursten', { tiles: { top: 'nether_bricks' }, hardness: 2.5, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.RED_NETHER_BRICKS, 'Røde Nether-mursten', { tiles: { top: 'red_nether_bricks' }, hardness: 2.5, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.PURPUR_BLOCK, 'Purpurblok', { tiles: { top: 'purpur_block' }, hardness: 2.5, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
def(B.PRISMARINE, 'Prismarine', { tiles: { top: 'prismarine' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: 192, dropCount: 2 }); // prismarine shards
def(B.SEA_LANTERN, 'Havlampe', {
  tiles: { top: 'sea_lantern' }, hardness: 1.5, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  drop: 193, dropCount: 2, emissive: true, lightEmit: 15, // prismarine crystals
});
def(B.BOOKSHELF, 'Bogreol', {
  tiles: { top: 'bookshelf_top', side: 'bookshelf_side', bottom: 'bookshelf_top' },
  hardness: 1.5, toolKind: 'axe',
});
def(B.BONE_BLOCK, 'Benblok', {
  tiles: { top: 'bone_block_top', side: 'bone_block_side', bottom: 'bone_block_top' },
  hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe',
});
def(B.HAY_BALE, 'Høballe', {
  tiles: { top: 'hay_bale_top', side: 'hay_bale_side', bottom: 'hay_bale_top' },
  hardness: 0.5, toolKind: 'axe',
});
def(B.SLIME_BLOCK, 'Slime-blok', {
  tiles: { top: 'slime_block' }, hardness: 0.5, opaque: false, aoSolid: false,
  transparent: true, pass: 'glass', lightAtten: 0, slime: true,
});
def(B.HONEY_BLOCK, 'Honningblok', {
  tiles: { top: 'honey_block' }, hardness: 0.5, opaque: false, aoSolid: false,
  transparent: true, pass: 'glass', lightAtten: 0, honey: true,
});
def(B.NOTE_BLOCK, 'Nodeblok', {
  tiles: { top: 'note_block_top', side: 'note_block_side', bottom: 'note_block_top' },
  hardness: 1.2, toolKind: 'axe', interactive: 'note',
});
def(B.MAGMA_BLOCK, 'Magma-blok', {
  tiles: { top: 'magma_block' }, hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  emissive: true, lightEmit: 3, magma: true,
});
def(B.BEE_NEST, 'Bistade', {
  tiles: { top: 'bee_nest_top', side: 'bee_nest_side', bottom: 'bee_nest_top' },
  hardness: 0.6, toolKind: 'axe', interactive: 'bee_nest',
});
def(B.BEE_NEST_EMPTY, 'Bistade (tom)', {
  tiles: { top: 'bee_nest_empty_top', side: 'bee_nest_empty_side', bottom: 'bee_nest_empty_top' },
  hardness: 0.6, toolKind: 'axe', interactive: 'bee_nest_empty', drop: B.BEE_NEST, placeable: false,
});

def(B.PODZOL, 'Podzol', { tiles: { top: 'podzol_top', side: 'podzol_side', bottom: 'dirt' }, hardness: 0.5, toolKind: 'shovel', drop: B.DIRT });
def(B.MYCELIUM, 'Mycelium', { tiles: { top: 'mycelium_top', side: 'mycelium_side', bottom: 'dirt' }, hardness: 0.5, toolKind: 'shovel', drop: B.DIRT });
def(B.COARSE_DIRT, 'Grov jord', { tiles: { top: 'coarse_dirt' }, hardness: 0.5, toolKind: 'shovel' });
def(B.MOSSY_COBBLE, 'Mosset brosten', { tiles: { top: 'mossy_cobble' }, hardness: 2.2, toolKind: 'pickaxe', toolRequired: 'pickaxe' });
for (const [key, name] of [['JUNGLE', 'Jungle'], ['SPRUCE', 'Gran'], ['ACACIA', 'Akacie'], ['SWAMP', 'Sumpe']]) {
  const log = B[`${key}_LOG`], leaves = B[`${key}_LEAVES`], tile = key.toLowerCase();
  def(log, `${name}-stamme`, {
    tiles: { top: `${tile}_log_top`, side: `${tile}_log_side`, bottom: `${tile}_log_top` },
    hardness: 1.8, toolKind: 'axe',
  });
  def(leaves, `${name}-blade`, {
    tiles: { top: `${tile}_leaves` }, hardness: 0.25, drop: 0, opaque: false,
    lightAtten: 2, leaves: true, dropAlt: { id: 100, chance: 0.02 },
  });
}
for (const [key, name, tile] of [['ORANGE', 'Orange', 'orange_terracotta'], ['RED', 'Rød', 'red_terracotta'], ['YELLOW', 'Gul', 'yellow_terracotta']]) {
  def(B[`${key}_TERRACOTTA`], `${name} terracotta`, {
    tiles: { top: tile }, hardness: 2.5, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  });
}
export const BIOME_BLOCK_IDS = [
  B.PODZOL, B.MYCELIUM, B.COARSE_DIRT, B.MOSSY_COBBLE,
  B.JUNGLE_LOG, B.JUNGLE_LEAVES, B.SPRUCE_LOG, B.SPRUCE_LEAVES,
  B.ACACIA_LOG, B.ACACIA_LEAVES, B.SWAMP_LOG, B.SWAMP_LEAVES,
  B.ORANGE_TERRACOTTA, B.RED_TERRACOTTA, B.YELLOW_TERRACOTTA,
];

// ---- Landbrug (ID 196-221 samt fugtighed 351-356) ----
// Farmland er en fuld kollisionsblok i MC2; fugtighed 0–7 er separate ID'er,
// så både hydration og crop-stadier overlever almindelig save/load af edits.
def(B.FARMLAND, 'Agerjord', {
  tiles: { top: 'farmland', side: 'dirt', bottom: 'dirt' },
  hardness: 0.6, toolKind: 'shovel', drop: B.DIRT, farmland: true, moisture: 0,
});
def(B.FARMLAND_WET, 'Agerjord (våd)', {
  tiles: { top: 'farmland_wet', side: 'dirt', bottom: 'dirt' },
  hardness: 0.6, toolKind: 'shovel', drop: B.DIRT, farmland: true, placeable: false, moisture: 7,
});
for (let level = 1; level <= 6; level++) {
  def(B[`FARMLAND_MOISTURE_${level}`], `Agerjord (fugtighed ${level})`, {
    tiles: { top: 'farmland', side: 'dirt', bottom: 'dirt' },
    hardness: 0.6, toolKind: 'shovel', drop: B.DIRT, farmland: true, placeable: false, moisture: level,
  });
}

const CROP_BLOCK_TYPES = [
  ['WHEAT', 'wheat', 'Hvede', 8],
  ['CARROT', 'carrot', 'Gulerod', 8],
  ['POTATO', 'potato', 'Kartoffel', 8],
  ['BEETROOT', 'beetroot', 'Rødbede', 4],
  ['MELON_STEM', 'melon_stem', 'Melonstængel', 8],
  ['PUMPKIN_STEM', 'pumpkin_stem', 'Græskarstængel', 8],
];
for (const [key, type, name, stages] of CROP_BLOCK_TYPES) {
  for (let stage = 0; stage < stages; stage++) {
    const id = B[`${key}_CROP_${stage}`];
    def(id, `${name} (${stage === stages - 1 ? 'moden' : 'vækst ' + stage})`, {
      tiles: { top: `${type}_crop_${stage}` },
      solid: false, opaque: false, aoSolid: false, renderType: 'crop',
      hardness: 0.1, drop: 0, needsSupport: true, placeable: false,
      cropType: type, cropStage: stage, cropHeight: 0.3 + stage * (0.7 / (stages - 1)),
    });
  }
}
for (let stage = 0; stage < 3; stage++) {
  def(B[`NETHER_WART_CROP_${stage}`], `Nether vorte (vækst ${stage})`, {
    tiles: { top: `nether_wart_crop_${stage}` }, solid: false, opaque: false, aoSolid: false,
    renderType: 'crop', hardness: 0.1, drop: 0, needsSupport: true, placeable: false,
    cropType: 'nether_wart', cropStage: stage, cropHeight: 0.3 + stage * 0.3,
  });
}
def(B.PUMPKIN, 'Græskar', {
  tiles: { top: 'pumpkin_top', side: 'pumpkin_side', bottom: 'pumpkin_top' },
  hardness: 1, toolKind: 'axe',
});
def(B.EMERALD_ORE, 'Smaragdmalm', {
  tiles: { top: 'emerald_ore' }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'iron', drop: 345,
});
def(B.EMERALD_BLOCK, 'Smaragdblok', {
  tiles: { top: 'emerald_block' }, hardness: 5, toolKind: 'pickaxe', toolRequired: 'pickaxe',
});
def(B.COPPER_ORE, 'Kobbermalm', {
  tiles: { top: 'copper_ore' }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
  drop: 367, dropMin: 2, dropMax: 5,
});
def(B.DEEPSLATE_COPPER_ORE, 'Dyb skifer-kobbermalm', {
  tiles: { top: 'deepslate_copper_ore' }, hardness: 4.5, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
  drop: 367, dropMin: 2, dropMax: 5,
});
for (const [id, name, tile] of [
  [B.COPPER_BLOCK, 'Kobberblok', 'copper_block'],
  [B.EXPOSED_COPPER, 'Eksponeret kobber', 'exposed_copper'],
  [B.WEATHERED_COPPER, 'Forvitret kobber', 'weathered_copper'],
  [B.OXIDIZED_COPPER, 'Oxideret kobber', 'oxidized_copper'],
  [B.WAXED_COPPER_BLOCK, 'Vokset kobberblok', 'copper_block'],
  [B.WAXED_EXPOSED_COPPER, 'Vokset eksponeret kobber', 'exposed_copper'],
  [B.WAXED_WEATHERED_COPPER, 'Vokset forvitret kobber', 'weathered_copper'],
  [B.WAXED_OXIDIZED_COPPER, 'Vokset oxideret kobber', 'oxidized_copper'],
]) {
  def(id, name, {
    tiles: { top: tile }, hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
  });
}

// ---- Brygning og ingredienser (ID 231-234) ----
def(B.BREWING_STAND, 'Bryggestand', {
  tiles: { top: 'brewing_stand_top', side: 'brewing_stand_side', bottom: 'brewing_stand_top' },
  hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', interactive: 'brewing',
});
def(B.SUGAR_CANE, 'Sukkerrør', {
  tiles: { top: 'sugar_cane' }, solid: false, opaque: false, aoSolid: false,
  renderType: 'cross', hardness: 0.1, needsSupport: true, drop: B.SUGAR_CANE,
});
def(B.MELON, 'Melon', {
  tiles: { top: 'melon_top', side: 'melon_side', bottom: 'melon_top' },
  hardness: 1, toolKind: 'axe', drop: 267, dropMin: 3, dropMax: 7, // melon slices
});
def(B.NETHER_WART, 'Nether vorte (moden)', {
  tiles: { top: 'nether_wart' }, solid: false, opaque: false, aoSolid: false,
  renderType: 'crop', hardness: 0.1, needsSupport: true, placeable: false,
  cropType: 'nether_wart', cropStage: 3, cropHeight: 1,
  drop: 259, dropMin: 1, dropMax: 4,
});

// ---- Enchanting, anvil og lapis (ID 235-239) ----
def(B.ENCHANTING_TABLE, 'Fortryllelsesbord', {
  tiles: { top: 'enchanting_table_top', side: 'enchanting_table_side', bottom: 'obsidian' },
  hardness: 5, toolKind: 'pickaxe', toolRequired: 'pickaxe', interactive: 'enchanting',
});
def(B.ANVIL, 'Ambolt', {
  tiles: { top: 'anvil_top', side: 'anvil_side', bottom: 'anvil_top' },
  hardness: 5, toolKind: 'pickaxe', toolRequired: 'pickaxe', interactive: 'anvil',
});
def(B.LAPIS_ORE, 'Lapis-malm', {
  tiles: { top: 'lapis_ore', side: 'lapis_ore', bottom: 'lapis_ore' },
  hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
  drop: 270, dropMin: 4, dropMax: 8,
});
def(B.LAPIS_BLOCK, 'Lapis-blok', {
  tiles: { top: 'lapis_block', side: 'lapis_block', bottom: 'lapis_block' },
  hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
});
def(B.IRON_BLOCK, 'Jernblok', {
  tiles: { top: 'iron_block', side: 'iron_block', bottom: 'iron_block' },
  hardness: 5, toolKind: 'pickaxe', toolRequired: 'pickaxe', toolTier: 'stone',
});

// ---- Comparator, observer og pistons (ID 240–246) ----
for (const id of [B.COMPARATOR, B.COMPARATOR_SUB]) {
  const sub = id === B.COMPARATOR_SUB;
  def(id, sub ? 'Comparator (subtraction)' : 'Comparator', {
    tiles: { top: sub ? 'comparator_sub' : 'comparator', side: 'stone', bottom: 'stone' },
    hardness: 2, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.COMPARATOR,
    interactive: 'comparator', placeable: !sub,
  });
}
for (const id of [B.OBSERVER, B.OBSERVER_ON]) {
  const on = id === B.OBSERVER_ON;
  def(id, on ? 'Observer (puls)' : 'Observer', {
    tiles: { top: on ? 'observer_on' : 'observer', side: 'observer_side', bottom: 'observer_side' },
    hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.OBSERVER,
    placeable: !on, emissive: on, lightEmit: on ? 2 : 0,
  });
}
for (const id of [B.PISTON, B.STICKY_PISTON]) {
  const sticky = id === B.STICKY_PISTON;
  def(id, sticky ? 'Sticky piston' : 'Piston', {
    tiles: { top: sticky ? 'piston_sticky_top' : 'piston_top', side: 'piston_side', bottom: 'piston_bottom' },
    hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: id,
  });
}
def(B.PISTON_HEAD, 'Piston-hoved', {
  tiles: { top: 'piston_head', side: 'piston_head', bottom: 'piston_head' },
  hardness: Infinity, drop: 0, placeable: false, opaque: false, aoSolid: false,
});

// ---- Stronghold og End-krystaller (ID 247–249) ----
for (const id of [B.END_PORTAL_FRAME, B.END_PORTAL_FRAME_FILLED]) {
  const filled = id === B.END_PORTAL_FRAME_FILLED;
  def(id, filled ? 'End-portal frame (med eye)' : 'End-portal frame', {
    tiles: { top: filled ? 'end_frame_filled' : 'end_frame', side: 'end_frame_side', bottom: 'end_stone' },
    hardness: 3, toolKind: 'pickaxe', toolRequired: 'pickaxe', drop: B.END_PORTAL_FRAME,
    interactive: 'end_frame', placeable: !filled, emissive: filled, lightEmit: filled ? 2 : 0,
  });
}
def(B.END_CRYSTAL, 'End-krystal', {
  tiles: { top: 'end_crystal', side: 'end_crystal', bottom: 'end_crystal' },
  hardness: 1, drop: B.END_CRYSTAL, interactive: 'end_crystal', needsSupport: true,
  solid: false, opaque: false, aoSolid: false, transparent: true, pass: 'glass', renderType: 'cross',
  emissive: true, lightEmit: 15,
});

export function isComparator(id) { return id === B.COMPARATOR || id === B.COMPARATOR_SUB; }
export function isObserver(id) { return id === B.OBSERVER || id === B.OBSERVER_ON; }
export function isPiston(id) { return id === B.PISTON || id === B.STICKY_PISTON; }
export function comparatorId(subtract) { return subtract ? B.COMPARATOR_SUB : B.COMPARATOR; }
export function observerId(on) { return on ? B.OBSERVER_ON : B.OBSERVER; }

export const MAX_BLOCK_ID = BLOCKS.length - 1;

// Alle blokke der kan ligge i kreativ-inventory
def(B.ANCIENT_DEBRIS, 'Ancient debris', {
  tiles: { top: 'ancient_debris' }, hardness: 30, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  toolTier: 'diamond', drop: B.ANCIENT_DEBRIS, blastResistance: 1200,
});
def(B.NETHERITE_BLOCK, 'Netherite-blok', {
  tiles: { top: 'netherite_block' }, hardness: 50, toolKind: 'pickaxe', toolRequired: 'pickaxe',
  toolTier: 'diamond', blastResistance: 1200,
});
def(B.SMITHING_TABLE, 'Smithing table', {
  tiles: { top: 'smithing_table_top', side: 'smithing_table_side', bottom: 'planks' },
  hardness: 2.5, toolKind: 'axe', interactive: 'smithing',
});
def(B.ICE, 'Is', {
  tiles: { top: 'ice' }, hardness: 0.5, toolKind: 'pickaxe', blastResistance: 0.5,
  opaque: false, aoSolid: false, transparent: true, pass: 'glass', lightAtten: 1,
});
def(B.PACKED_ICE, 'Packed is', {
  tiles: { top: 'packed_ice' }, hardness: 0.5, toolKind: 'pickaxe', blastResistance: 0.5,
});
def(B.BLUE_ICE, 'Blå is', {
  tiles: { top: 'blue_ice' }, hardness: 2.8, toolKind: 'pickaxe', blastResistance: 2.8,
});
def(B.FROSTED_ICE, 'Frosted ice', {
  tiles: { top: 'frosted_ice' }, hardness: 0.5, blastResistance: 0.5, drop: 0, placeable: false,
  opaque: false, aoSolid: false, transparent: true, pass: 'glass', lightAtten: 1,
});
def(B.RAIL_X, 'Skinne X', {
  tiles: { top: 'iron_block' }, hardness: 0.7, toolKind: 'pickaxe', solid: false,
  opaque: false, aoSolid: false, renderType: 'rail', needsSupport: true,
});
def(B.RAIL_Z, 'Skinne Z', {
  tiles: { top: 'iron_block' }, hardness: 0.7, toolKind: 'pickaxe', solid: false,
  opaque: false, aoSolid: false, renderType: 'rail', needsSupport: true,
});

export const CREATIVE_BLOCKS = [
  B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.SAND, B.SANDSTONE, B.GRAVEL, B.LOG, B.PLANKS,
  B.LEAVES, B.GLASS, B.BRICKS, B.SNOW, B.SNOW_GRASS, B.CACTUS, B.GLOWSTONE,
  B.COAL_ORE, B.IRON_ORE, B.GOLD_ORE, B.DIAMOND_ORE, B.EMERALD_ORE, B.EMERALD_BLOCK,
  B.COPPER_ORE, B.DEEPSLATE_COPPER_ORE, B.COPPER_BLOCK, B.EXPOSED_COPPER, B.WEATHERED_COPPER, B.OXIDIZED_COPPER,
  B.WAXED_COPPER_BLOCK, B.WAXED_EXPOSED_COPPER, B.WAXED_WEATHERED_COPPER, B.WAXED_OXIDIZED_COPPER,
  B.REDSTONE_ORE, B.BEDROCK,
  B.CRAFTING_TABLE, B.TORCH, B.REDSTONE_TORCH_ON, B.LEVER_OFF, B.BUTTON,
  B.REDSTONE_LAMP, B.REDSTONE_BLOCK, B.OBSIDIAN, B.NETHERRACK, B.SOUL_SAND,
  B.LAVA, B.WATER, B.END_STONE, B.DRAGON_EGG, B.FURNACE, B.DOOR_CLOSED, B.TNT,
  B.CHEST, B.LADDER, B.FENCE, B.TRAPDOOR_CLOSED, B.STONE_BRICKS, B.WOOL, B.BED,
  B.REPEATER, B.CRAFTER, B.HOPPER,
  B.SMOOTH_STONE, B.ANDESITE, B.DIORITE, B.GRANITE, B.DEEPSLATE, B.TUFF, B.CALCITE,
  B.CLAY, B.TERRACOTTA, B.CONCRETE, B.QUARTZ_ORE, B.QUARTZ_BLOCK, B.NETHER_BRICKS,
  B.RED_NETHER_BRICKS, B.PURPUR_BLOCK, B.PRISMARINE, B.SEA_LANTERN, B.BOOKSHELF,
  B.BONE_BLOCK, B.HAY_BALE, B.SLIME_BLOCK, B.HONEY_BLOCK, B.NOTE_BLOCK, B.MAGMA_BLOCK, B.BEE_NEST,
  B.FARMLAND, B.BREWING_STAND, B.SUGAR_CANE, B.MELON, B.PUMPKIN,
  B.ENCHANTING_TABLE, B.ANVIL, B.LAPIS_ORE, B.LAPIS_BLOCK, B.IRON_BLOCK,
  B.COMPARATOR, B.OBSERVER, B.PISTON, B.STICKY_PISTON,
  B.END_PORTAL_FRAME, B.END_CRYSTAL, ...BIOME_BLOCK_IDS,
  B.ANCIENT_DEBRIS, B.NETHERITE_BLOCK, B.SMITHING_TABLE,
  B.ICE, B.PACKED_ICE, B.BLUE_ICE,
  B.RAIL_X, B.RAIL_Z,
];

// Redstone-komponenter (registreres i world.redstoneComponents)
export const REDSTONE_IDS = new Set([
  B.REDSTONE_WIRE, B.REDSTONE_TORCH_ON, B.REDSTONE_TORCH_OFF,
  B.LEVER_ON, B.LEVER_OFF, B.BUTTON, B.BUTTON_PRESSED,
  B.REDSTONE_LAMP, B.REDSTONE_LAMP_LIT, B.REDSTONE_BLOCK,
  B.REPEATER_N_OFF, B.REPEATER_E_OFF, B.REPEATER_S_OFF, B.REPEATER_W_OFF,
  B.REPEATER_N_ON, B.REPEATER_E_ON, B.REPEATER_S_ON, B.REPEATER_W_ON,
  B.CRAFTER, B.COMPARATOR, B.COMPARATOR_SUB, B.OBSERVER, B.OBSERVER_ON,
  B.PISTON, B.STICKY_PISTON, B.DOOR_CLOSED, B.DOOR_OPEN, B.TNT, B.TNT_LIT,
]);

export function isWaterBlock(id) { return !!BLOCKS[id]?.water; }
export function waterLevel(id) { return isWaterBlock(id) ? BLOCKS[id].waterLevel : -1; }
export function isFallingWater(id) { return isWaterBlock(id) && BLOCKS[id].waterFalling; }
export function isWaterSource(id) { return isWaterBlock(id) && BLOCKS[id].waterSource; }
export function waterBlockId(level, falling = false) {
  const value = Math.max(0, Math.min(7, Math.floor(Number.isFinite(level) ? level : 0)));
  if (falling) return value === 0 ? B.FALLING_WATER : B[`FALLING_WATER_${value}`];
  return value === 0 ? B.WATER : B[`FLOWING_WATER_${value}`];
}
export function waterSurfaceHeight(id) {
  return isWaterBlock(id) && !isFallingWater(id) ? 1 - waterLevel(id) / 8 : isWaterBlock(id) ? 1 : 0;
}

export function isOpaque(id) { return id !== 0 && BLOCKS[id].opaque; }
export function isSolid(id) { return id !== 0 && BLOCKS[id].solid; }
export function isRedstoneComponent(id) { return REDSTONE_IDS.has(id); }
