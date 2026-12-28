// items.js — item-registry i det fælles blok/item-ID-rum.
// Blokke og items deler ID-namespace; getItemDef slår begge registre op.
// Samt procedurelle item-ikoner til inventory/hotbar.

import { B, BLOCKS } from './blocks.js';

export const I = {
  STICK: 100, COAL: 101, IRON_INGOT: 102, GOLD_INGOT: 103, DIAMOND: 104,
  FLINT: 105, ENDER_PEARL: 106, EYE_OF_ENDER: 107, FLINT_STEEL: 108, REDSTONE_DUST: 109,
  WOOD_PICKAXE: 110, STONE_PICKAXE: 111, IRON_PICKAXE: 112, DIAMOND_PICKAXE: 113,
  WOOD_AXE: 114, STONE_AXE: 115, IRON_AXE: 116, DIAMOND_AXE: 117,
  WOOD_SHOVEL: 118, STONE_SHOVEL: 119, IRON_SHOVEL: 120, DIAMOND_SHOVEL: 121,
  WOOD_SWORD: 122, STONE_SWORD: 123, IRON_SWORD: 124, DIAMOND_SWORD: 125,
  RAW_BEEF: 126, COOKED_BEEF: 127, RAW_PORKCHOP: 128, COOKED_PORKCHOP: 129,
  RAW_CHICKEN: 130, COOKED_CHICKEN: 131, RAW_MUTTON: 132, COOKED_MUTTON: 133,
  APPLE: 134, ROTTEN_FLESH: 135, MAGMA_CREAM: 136,
  STRING: 137, FEATHER: 138, LEATHER: 139, ARROW: 140, BOW: 141,
  GOLDEN_APPLE: 142, SNOWBALL: 143, CLOCK: 144, COMPASS: 145, SHEARS: 146,
  BONE: 164, SLIMEBALL: 165,
  BLAZE_ROD: 183, GHAST_TEAR: 184, GOLD_NUGGET: 185, WHEAT: 186,
  QUARTZ: 187, CLAY_BALL: 188, BRICK: 189, NETHER_BRICK: 190, HONEYCOMB: 191,
  PRISMARINE_SHARD: 192, PRISMARINE_CRYSTAL: 193, PAPER: 194, BOOK: 195,
  WHEAT_SEEDS: 222, WOOD_HOE: 223, STONE_HOE: 224, IRON_HOE: 225, DIAMOND_HOE: 226,
  BREAD: 227, CARROT: 228, POTATO: 229, BAKED_POTATO: 230,
  GLASS_BOTTLE: 256, WATER_BOTTLE: 257, BLAZE_POWDER: 258, NETHER_WART: 259,
  AWKWARD_POTION: 260, POTION_HEALING: 261, POTION_SWIFTNESS: 262,
  POTION_FIRE_RESISTANCE: 263, POTION_POISON: 264, POTION_REGENERATION: 265,
  SUGAR: 266, MELON_SLICE: 267, GLISTERING_MELON: 268, SPIDER_EYE: 269,
  LAPIS_LAZULI: 270, ENCHANTED_BOOK: 271,
  LEATHER_HELMET: 272, LEATHER_CHESTPLATE: 273, LEATHER_LEGGINGS: 274, LEATHER_BOOTS: 275,
  GUNPOWDER: 276,
  IRON_HELMET: 277, IRON_CHESTPLATE: 278, IRON_LEGGINGS: 279, IRON_BOOTS: 280,
  GOLD_HELMET: 281, GOLD_CHESTPLATE: 282, GOLD_LEGGINGS: 283, GOLD_BOOTS: 284,
  DIAMOND_HELMET: 285, DIAMOND_CHESTPLATE: 286, DIAMOND_LEGGINGS: 287, DIAMOND_BOOTS: 288,
  CHAINMAIL_HELMET: 289, CHAINMAIL_CHESTPLATE: 290, CHAINMAIL_LEGGINGS: 291, CHAINMAIL_BOOTS: 292,
  BEETROOT_SEEDS: 317, BEETROOT: 318, BEETROOT_SOUP: 319,
  MELON_SEEDS: 320, PUMPKIN_SEEDS: 321, PUMPKIN_PIE: 322,
  POISONOUS_POTATO: 323, BOWL: 324, EGG: 325, GLOWSTONE_DUST: 326,
  POTION_SWIFTNESS_EXTENDED: 327, POTION_FIRE_RESISTANCE_EXTENDED: 328,
  POTION_POISON_EXTENDED: 329, POTION_REGENERATION_EXTENDED: 330,
  POTION_HEALING_ENHANCED: 331, POTION_SWIFTNESS_ENHANCED: 332,
  POTION_POISON_ENHANCED: 333, POTION_REGENERATION_ENHANCED: 334,
  FISHING_ROD: 335, RAW_COD: 336, COOKED_COD: 337, RAW_SALMON: 338, COOKED_SALMON: 339,
  TROPICAL_FISH: 340, PUFFERFISH: 341, INK_SAC: 342, SADDLE: 343, NAME_TAG: 344, EMERALD: 345,
  RAW_COPPER: 367, COPPER_INGOT: 368,
  SPLASH_POTION_HEALING: 369, SPLASH_POTION_SWIFTNESS: 370,
  SPLASH_POTION_FIRE_RESISTANCE: 371, SPLASH_POTION_POISON: 372, SPLASH_POTION_REGENERATION: 373,
  SPLASH_POTION_SWIFTNESS_EXTENDED: 374, SPLASH_POTION_FIRE_RESISTANCE_EXTENDED: 375,
  SPLASH_POTION_POISON_EXTENDED: 376, SPLASH_POTION_REGENERATION_EXTENDED: 377,
  SPLASH_POTION_HEALING_ENHANCED: 378, SPLASH_POTION_SWIFTNESS_ENHANCED: 379,
  SPLASH_POTION_POISON_ENHANCED: 380, SPLASH_POTION_REGENERATION_ENHANCED: 381,
  OAK_BOAT: 382, JUNGLE_BOAT: 383, SPRUCE_BOAT: 384, ACACIA_BOAT: 385, SWAMP_BOAT: 386,
  NETHERITE_SCRAP: 388, NETHERITE_INGOT: 389, NETHERITE_UPGRADE: 392,
  NETHERITE_PICKAXE: 393, NETHERITE_AXE: 394, NETHERITE_SHOVEL: 395,
  NETHERITE_SWORD: 396, NETHERITE_HOE: 397,
  NETHERITE_HELMET: 398, NETHERITE_CHESTPLATE: 399,
  NETHERITE_LEGGINGS: 400, NETHERITE_BOOTS: 401,
  SHIELD: 405, MINECART: 408,
};

export const TIERS = {
  wood: { speed: 2, damage: 2, durability: 60, color: '#a5824a', name: 'Træ' },
  stone: { speed: 4, damage: 3, durability: 132, color: '#8a8a8a', name: 'Sten' },
  iron: { speed: 6, damage: 4, durability: 250, color: '#d8d8d8', name: 'Jern' },
  diamond: { speed: 8, damage: 5, durability: 1561, color: '#5de0d0', name: 'Diamant' },
  netherite: { speed: 9, damage: 6, durability: 2031, color: '#4a3b45', name: 'Netherite' },
};
export const TIER_ORDER = { wood: 0, stone: 1, iron: 2, diamond: 3, netherite: 4 };

export const ITEMS = {};
function def(id, name, o) {
  ITEMS[id] = Object.assign({ id, name, isBlock: false, stack: 64, icon: 'generic' }, o);
}

def(I.STICK, 'Pind', { icon: 'stick' });
def(I.COAL, 'Kul', { icon: 'coal' });
def(I.GUNPOWDER, 'Krudt', { icon: 'gunpowder' });
def(I.IRON_INGOT, 'Jernbarre', { icon: 'ingot', color: '#d8d8d8' });
def(I.GOLD_INGOT, 'Guldbarre', { icon: 'ingot', color: '#f5d040' });
def(I.RAW_COPPER, 'Rå kobber', { icon: 'raw_metal', color: '#d87a4a' });
def(I.COPPER_INGOT, 'Kobberbarre', { icon: 'ingot', color: '#d87a4a' });
def(I.NETHERITE_SCRAP, 'Netherite scrap', { icon: 'netherite_scrap', color: '#6f5b50' });
def(I.NETHERITE_INGOT, 'Netherite-barre', { icon: 'ingot', color: '#4a3b45' });
def(I.NETHERITE_UPGRADE, 'Netherite Upgrade-skabelon', { icon: 'smithing_template', color: '#4a3b45' });
def(I.DIAMOND, 'Diamant', { icon: 'diamond' });
def(I.EMERALD, 'Smaragd', { icon: 'emerald' });
def(I.FLINT, 'Flint', { icon: 'flint' });
def(I.ENDER_PEARL, 'Ender-perle', { icon: 'pearl' });
def(I.EYE_OF_ENDER, 'Eye of Ender', { icon: 'eye' });
def(I.FLINT_STEEL, 'Flint & stål', { icon: 'flintsteel', stack: 1, repairItem: I.IRON_INGOT });
def(I.REDSTONE_DUST, 'Redstone-støv', { icon: 'dust' });
def(I.GLOWSTONE_DUST, 'Glowstone-støv', { icon: 'glowstone_dust' });

// ---- Mad (food.hunger = hvor meget sult der genoprettes, 0-20) ----
def(I.RAW_BEEF, 'Rå oksekød', { icon: 'meat', color: '#d96a6a', food: { hunger: 3 } });
def(I.COOKED_BEEF, 'Stegt oksekød', { icon: 'meat', color: '#a05a2c', food: { hunger: 8 } });
def(I.RAW_PORKCHOP, 'Rå svinekotelet', { icon: 'meat', color: '#e08a8a', food: { hunger: 3 } });
def(I.COOKED_PORKCHOP, 'Stegt svinekotelet', { icon: 'meat', color: '#b06a30', food: { hunger: 8 } });
def(I.RAW_CHICKEN, 'Rå kylling', { icon: 'meat', color: '#e8a0a0', food: { hunger: 2 } });
def(I.COOKED_CHICKEN, 'Stegt kylling', { icon: 'meat', color: '#c08040', food: { hunger: 6 } });
def(I.RAW_MUTTON, 'Rå fårekød', { icon: 'meat', color: '#d97a7a', food: { hunger: 2 } });
def(I.COOKED_MUTTON, 'Stegt fårekød', { icon: 'meat', color: '#a86a38', food: { hunger: 6 } });
def(I.APPLE, 'Æble', { icon: 'apple', food: { hunger: 4 } });
def(I.ROTTEN_FLESH, 'Rådnende kød', { icon: 'flesh', food: { hunger: 2 } });
def(I.MAGMA_CREAM, 'Magma-creme', { icon: 'magma' });

// ---- Nye items (crafting-udvidelse) ----
def(I.STRING, 'Snor', { icon: 'string' });
def(I.FEATHER, 'Fjer', { icon: 'feather' });
def(I.LEATHER, 'Læder', { icon: 'leather' });
def(I.ARROW, 'Pil', { icon: 'arrow' });
def(I.BOW, 'Bue', { icon: 'bow', stack: 1, repairItem: B.PLANKS, tool: { kind: 'bow', durability: 384 } });
def(I.GOLDEN_APPLE, 'Gyldent æble', { icon: 'apple', color: '#f5d040', food: { hunger: 6, heal: 4 } });
def(I.SNOWBALL, 'Snebold', { icon: 'snowball', stack: 16 });
def(I.CLOCK, 'Ur', { icon: 'clock' });
def(I.COMPASS, 'Kompas', { icon: 'compass' });
def(I.SHEARS, 'Saks', { icon: 'shears', stack: 1, repairItem: I.IRON_INGOT, tool: { kind: 'shears', durability: 238 } });
def(I.SHIELD, 'Skjold', { icon: 'shield', stack: 1, repairItem: B.PLANKS, tool: { kind: 'shield', durability: 336 } });
def(I.MINECART, 'Minecart', { icon: 'minecart', stack: 1, minecart: true });
def(I.BONE, 'Ben', { icon: 'bone' });
def(I.SLIMEBALL, 'Slimeball', { icon: 'slimeball' });
// ---- Nether-materialer ----
def(I.BLAZE_ROD, 'Blaze-stang', { icon: 'blazerod' });
def(I.GHAST_TEAR, 'Ghast-tåre', { icon: 'ghasttear' });
def(I.GOLD_NUGGET, 'Guldklump', { icon: 'nugget' });
def(I.WHEAT, 'Hvede', { icon: 'wheat' });
// ---- Materialer til de udvidede blokke ----
def(I.QUARTZ, 'Kvarts', { icon: 'quartz' });
def(I.CLAY_BALL, 'Lerkugle', { icon: 'clayball' });
def(I.BRICK, 'Mursten', { icon: 'brick' });
def(I.NETHER_BRICK, 'Nether-mursten', { icon: 'netherbrick' });
def(I.HONEYCOMB, 'Honeycomb', { icon: 'honeycomb' });
def(I.PRISMARINE_SHARD, 'Prismarine-skår', { icon: 'prismarine_shard' });
def(I.PRISMARINE_CRYSTAL, 'Prismarine-krystal', { icon: 'prismarine_crystal' });
def(I.PAPER, 'Papir', { icon: 'paper' });
def(I.BOOK, 'Bog', { icon: 'book' });
// ---- Landbrug ----
def(I.WHEAT_SEEDS, 'Hvedefrø', { icon: 'seeds', crop: 'wheat' });
def(I.BREAD, 'Brød', { icon: 'bread', food: { hunger: 5 } });
def(I.CARROT, 'Gulerod', { icon: 'carrot', food: { hunger: 3 }, crop: 'carrot' });
def(I.POTATO, 'Kartoffel', { icon: 'potato', food: { hunger: 1 }, crop: 'potato' });
def(I.BAKED_POTATO, 'Bagt kartoffel', { icon: 'baked_potato', food: { hunger: 5 } });
def(I.BEETROOT_SEEDS, 'Rødbedefrø', { icon: 'seeds', crop: 'beetroot' });
def(I.BEETROOT, 'Rødbede', { icon: 'beetroot', food: { hunger: 1 } });
def(I.BEETROOT_SOUP, 'Rødbedesuppe', { icon: 'soup', stack: 1, food: { hunger: 6, containerItem: I.BOWL } });
def(I.MELON_SEEDS, 'Melonfrø', { icon: 'seeds', crop: 'melon' });
def(I.PUMPKIN_SEEDS, 'Græskarfrø', { icon: 'seeds', crop: 'pumpkin' });
def(I.PUMPKIN_PIE, 'Græskartærte', { icon: 'pie', food: { hunger: 8 } });
def(I.POISONOUS_POTATO, 'Giftig kartoffel', { icon: 'poisonous_potato', food: { hunger: 2, poisonChance: 0.6 } });
def(I.BOWL, 'Skål', { icon: 'bowl' });
def(I.EGG, 'Æg', { icon: 'egg', stack: 16 });
def(I.FISHING_ROD, 'Fiskestang', { icon: 'fishing_rod', stack: 1, repairItem: I.STICK, tool: { kind: 'fishing_rod', durability: 64 } });
def(I.RAW_COD, 'Rå torsk', { icon: 'fish', color: '#c8a86a', food: { hunger: 2 } });
def(I.COOKED_COD, 'Stegt torsk', { icon: 'fish', color: '#e8d8b0', food: { hunger: 5 } });
def(I.RAW_SALMON, 'Rå laks', { icon: 'fish', color: '#d87a6a', food: { hunger: 2 } });
def(I.COOKED_SALMON, 'Stegt laks', { icon: 'fish', color: '#e8a080', food: { hunger: 6 } });
def(I.TROPICAL_FISH, 'Tropisk fisk', { icon: 'tropical_fish', food: { hunger: 1 } });
def(I.PUFFERFISH, 'Kuglefisk', { icon: 'pufferfish', food: { hunger: 1, poisonChance: 1, poisonDuration: 240 } });
def(I.INK_SAC, 'Blæksæk', { icon: 'ink_sac' });
def(I.SADDLE, 'Sadel', { icon: 'saddle', stack: 1 });
def(I.NAME_TAG, 'Navneskilt', { icon: 'name_tag', stack: 1 });
// ---- Brygning ----
def(I.GLASS_BOTTLE, 'Glasflaske', { icon: 'glass_bottle' });
def(I.WATER_BOTTLE, 'Vandflaske', { icon: 'potion', color: '#3a6fd8', stack: 1 });
def(I.BLAZE_POWDER, 'Blaze-pulver', { icon: 'blaze_powder' });
def(I.NETHER_WART, 'Nether vorte', { icon: 'nether_wart', crop: 'nether_wart' });
def(I.AWKWARD_POTION, 'Akavet bryg', { icon: 'potion', color: '#8a5aa8', stack: 1 });
def(I.POTION_HEALING, 'Bryg af helbredelse', {
  icon: 'potion', color: '#ff5a7a', stack: 1, potion: { instantHeal: 4 },
});
def(I.POTION_SWIFTNESS, 'Bryg af hurtighed', {
  icon: 'potion', color: '#7df0e4', stack: 1, potion: { effect: 'speed', duration: 180, amplifier: 0 },
});
def(I.POTION_FIRE_RESISTANCE, 'Bryg af brandmodstand', {
  icon: 'potion', color: '#ffb040', stack: 1, potion: { effect: 'fire_resistance', duration: 180, amplifier: 0 },
});
def(I.POTION_POISON, 'Bryg af gift', {
  icon: 'potion', color: '#a45ad8', stack: 1, potion: { effect: 'poison', duration: 45, amplifier: 0 },
});
def(I.POTION_REGENERATION, 'Bryg af regenerering', {
  icon: 'potion', color: '#ff6a8a', stack: 1, potion: { effect: 'regeneration', duration: 45, amplifier: 0 },
});
def(I.POTION_SWIFTNESS_EXTENDED, 'Forlænget bryg af hurtighed', {
  icon: 'potion', color: '#7df0e4', stack: 1, potion: { effect: 'speed', duration: 480, amplifier: 0 },
});
def(I.POTION_FIRE_RESISTANCE_EXTENDED, 'Forlænget bryg af brandmodstand', {
  icon: 'potion', color: '#ffb040', stack: 1, potion: { effect: 'fire_resistance', duration: 480, amplifier: 0 },
});
def(I.POTION_POISON_EXTENDED, 'Forlænget bryg af gift', {
  icon: 'potion', color: '#a45ad8', stack: 1, potion: { effect: 'poison', duration: 90, amplifier: 0 },
});
def(I.POTION_REGENERATION_EXTENDED, 'Forlænget bryg af regenerering', {
  icon: 'potion', color: '#ff6a8a', stack: 1, potion: { effect: 'regeneration', duration: 90, amplifier: 0 },
});
def(I.POTION_HEALING_ENHANCED, 'Bryg af helbredelse II', {
  icon: 'potion', color: '#ff5a7a', stack: 1, potion: { instantHeal: 8 },
});
def(I.POTION_SWIFTNESS_ENHANCED, 'Bryg af hurtighed II', {
  icon: 'potion', color: '#7df0e4', stack: 1, potion: { effect: 'speed', duration: 90, amplifier: 1 },
});
def(I.POTION_POISON_ENHANCED, 'Bryg af gift II', {
  icon: 'potion', color: '#a45ad8', stack: 1, potion: { effect: 'poison', duration: 22.5, amplifier: 1 },
});
def(I.POTION_REGENERATION_ENHANCED, 'Bryg af regenerering II', {
  icon: 'potion', color: '#ff6a8a', stack: 1, potion: { effect: 'regeneration', duration: 22.5, amplifier: 1 },
});
export const SPLASH_POTION_BY_BASE = {};
export const SPLASH_POTION_ITEMS = [];
for (const [splashId, baseId] of [
  [I.SPLASH_POTION_HEALING, I.POTION_HEALING],
  [I.SPLASH_POTION_SWIFTNESS, I.POTION_SWIFTNESS],
  [I.SPLASH_POTION_FIRE_RESISTANCE, I.POTION_FIRE_RESISTANCE],
  [I.SPLASH_POTION_POISON, I.POTION_POISON],
  [I.SPLASH_POTION_REGENERATION, I.POTION_REGENERATION],
  [I.SPLASH_POTION_SWIFTNESS_EXTENDED, I.POTION_SWIFTNESS_EXTENDED],
  [I.SPLASH_POTION_FIRE_RESISTANCE_EXTENDED, I.POTION_FIRE_RESISTANCE_EXTENDED],
  [I.SPLASH_POTION_POISON_EXTENDED, I.POTION_POISON_EXTENDED],
  [I.SPLASH_POTION_REGENERATION_EXTENDED, I.POTION_REGENERATION_EXTENDED],
  [I.SPLASH_POTION_HEALING_ENHANCED, I.POTION_HEALING_ENHANCED],
  [I.SPLASH_POTION_SWIFTNESS_ENHANCED, I.POTION_SWIFTNESS_ENHANCED],
  [I.SPLASH_POTION_POISON_ENHANCED, I.POTION_POISON_ENHANCED],
  [I.SPLASH_POTION_REGENERATION_ENHANCED, I.POTION_REGENERATION_ENHANCED],
]) {
  const base = ITEMS[baseId];
  def(splashId, base.name.replace(/bryg/i, 'Splash-bryg'), {
    icon: 'splash_potion', color: base.color, stack: 1,
    splashPotion: { ...base.potion }, basePotion: baseId,
  });
  SPLASH_POTION_BY_BASE[baseId] = splashId;
  SPLASH_POTION_ITEMS.push(splashId);
}
def(I.SUGAR, 'Sukker', { icon: 'sugar' });
def(I.MELON_SLICE, 'Melonskive', { icon: 'melon_slice', food: { hunger: 2 } });
def(I.GLISTERING_MELON, 'Glimrende melon', { icon: 'glistering_melon' });
def(I.SPIDER_EYE, 'Edderkoppeøje', { icon: 'spider_eye' });
// ---- Enchanting og armor ----
def(I.LAPIS_LAZULI, 'Lapis lazuli', { icon: 'lapis' });
def(I.ENCHANTED_BOOK, 'Fortryllet bog', { icon: 'book', stack: 1 });
const ARMOR_ITEMS = [
  [I.LEATHER_HELMET, 'Læderhue', 'helmet', 1, 55, I.LEATHER, '#a86a3a'],
  [I.LEATHER_CHESTPLATE, 'Læderrustning', 'chestplate', 3, 80, I.LEATHER, '#a86a3a'],
  [I.LEATHER_LEGGINGS, 'Læderbukser', 'leggings', 2, 75, I.LEATHER, '#a86a3a'],
  [I.LEATHER_BOOTS, 'Læderstøvler', 'boots', 1, 65, I.LEATHER, '#a86a3a'],
  [I.GOLD_HELMET, 'Guldhjelm', 'helmet', 2, 77, I.GOLD_INGOT, '#f5d040'],
  [I.GOLD_CHESTPLATE, 'Guldrustning', 'chestplate', 5, 112, I.GOLD_INGOT, '#f5d040'],
  [I.GOLD_LEGGINGS, 'Guldbukser', 'leggings', 3, 105, I.GOLD_INGOT, '#f5d040'],
  [I.GOLD_BOOTS, 'Guldstøvler', 'boots', 1, 91, I.GOLD_INGOT, '#f5d040'],
  [I.CHAINMAIL_HELMET, 'Ringbrynjehjelm', 'helmet', 2, 165, I.IRON_INGOT, '#8a8a8a'],
  [I.CHAINMAIL_CHESTPLATE, 'Ringbrynje', 'chestplate', 5, 240, I.IRON_INGOT, '#8a8a8a'],
  [I.CHAINMAIL_LEGGINGS, 'Ringbrynjebukser', 'leggings', 4, 225, I.IRON_INGOT, '#8a8a8a'],
  [I.CHAINMAIL_BOOTS, 'Ringbrynjestøvler', 'boots', 1, 195, I.IRON_INGOT, '#8a8a8a'],
  [I.IRON_HELMET, 'Jernhjelm', 'helmet', 2, 165, I.IRON_INGOT, '#d8d8d8'],
  [I.IRON_CHESTPLATE, 'Jernrustning', 'chestplate', 6, 240, I.IRON_INGOT, '#d8d8d8'],
  [I.IRON_LEGGINGS, 'Jernbukser', 'leggings', 5, 225, I.IRON_INGOT, '#d8d8d8'],
  [I.IRON_BOOTS, 'Jernstøvler', 'boots', 2, 195, I.IRON_INGOT, '#d8d8d8'],
  [I.DIAMOND_HELMET, 'Diamanthjelm', 'helmet', 3, 363, I.DIAMOND, '#5de0d0', 2, 0],
  [I.DIAMOND_CHESTPLATE, 'Diantrustning', 'chestplate', 8, 528, I.DIAMOND, '#5de0d0', 2, 0],
  [I.DIAMOND_LEGGINGS, 'Diamantbukser', 'leggings', 6, 495, I.DIAMOND, '#5de0d0', 2, 0],
  [I.DIAMOND_BOOTS, 'Diamantstøvler', 'boots', 3, 429, I.DIAMOND, '#5de0d0', 2, 0],
  [I.NETHERITE_HELMET, 'Netherite-hjelm', 'helmet', 3, 407, I.NETHERITE_INGOT, '#4a3b45', 3, 0.1],
  [I.NETHERITE_CHESTPLATE, 'Netherite-rustning', 'chestplate', 8, 592, I.NETHERITE_INGOT, '#4a3b45', 3, 0.1],
  [I.NETHERITE_LEGGINGS, 'Netherite-bukser', 'leggings', 6, 555, I.NETHERITE_INGOT, '#4a3b45', 3, 0.1],
  [I.NETHERITE_BOOTS, 'Netherite-støvler', 'boots', 3, 481, I.NETHERITE_INGOT, '#4a3b45', 3, 0.1],
];
for (const [id, name, slot, points, durability, repairItem, color, toughness = 0, knockbackResistance = 0] of ARMOR_ITEMS) {
  def(id, name, {
    icon: 'armor', color, stack: 1, repairItem,
    armor: { slot, points, durability, toughness, knockbackResistance },
  });
}
export const ARMOR_ITEM_IDS = ARMOR_ITEMS.map(item => item[0]);

// Maks-holdbarhed for et værktøjs- eller armor-item (0 hvis ingen holdbarhed)
export function toolMaxDur(id) {
  const d = ITEMS[id];
  if (!d) return 0;
  if (d.tool && d.tool.durability) return d.tool.durability;
  return d.armor && d.armor.durability ? d.armor.durability : 0;
}

// Værktøj: kind = pickaxe|axe|shovel|sword|hoe
const TOOL_NAMES = { pickaxe: 'Hakke', axe: 'Økse', shovel: 'Skovl', sword: 'Sværd', hoe: 'Luge' };
for (const [tier, t] of Object.entries(TIERS)) {
  const cap = tier.toUpperCase();
  for (const kind of ['pickaxe', 'axe', 'shovel', 'sword', 'hoe']) {
    const id = I[cap + '_' + kind.toUpperCase()];
    def(id, `${t.name}${kind === 'sword' ? 'sværd' : TOOL_NAMES[kind].toLowerCase()}`, {
      icon: 'tool', tool: {
        kind, tier,
        speed: kind === 'sword' ? 1 : t.speed,
        damage: kind === 'sword' ? 2 + t.damage * 1.5 : 1 + t.damage * 0.5,
        durability: t.durability,
      },
      color: t.color, stack: 1,
      repairItem: { wood: B.PLANKS, stone: B.COBBLE, iron: I.IRON_INGOT, diamond: I.DIAMOND, netherite: I.NETHERITE_INGOT }[tier],
    });
  }
}

export const NETHERITE_TOOL_IDS = [
  I.NETHERITE_PICKAXE, I.NETHERITE_AXE, I.NETHERITE_SHOVEL, I.NETHERITE_SWORD, I.NETHERITE_HOE,
];
export const NETHERITE_ARMOR_IDS = [
  I.NETHERITE_HELMET, I.NETHERITE_CHESTPLATE, I.NETHERITE_LEGGINGS, I.NETHERITE_BOOTS,
];
export const NETHERITE_GEAR_IDS = [...NETHERITE_TOOL_IDS, ...NETHERITE_ARMOR_IDS];

// Samlet opslag: blokke og items i ét interface. ITEMS har prioritet, men nye
// blok-ID'er må også være >=100 så længe de ikke kolliderer med et item-ID.
export function getItemDef(id) {
  if (ITEMS[id]) return ITEMS[id];
  const b = BLOCKS[id];
  if (!b) return { id, name: 'Ukendt', isBlock: false, icon: 'generic' };
  return {
    id, name: b.name, isBlock: true, blockId: id,
    placeable: b.placeable, stack: 64, icon: 'block',
  };
}

export function isPlaceableBlock(id) {
  const d = getItemDef(id);
  return d.isBlock && d.placeable !== false;
}

// Alle items til kreativ-paletten
export const CREATIVE_ITEMS = [
  I.STICK, I.COAL, I.GUNPOWDER, I.IRON_INGOT, I.GOLD_INGOT, I.RAW_COPPER, I.COPPER_INGOT, I.DIAMOND, I.EMERALD, I.FLINT,
  I.FLINT_STEEL, I.ENDER_PEARL, I.EYE_OF_ENDER, I.REDSTONE_DUST, I.GLOWSTONE_DUST,
  I.WOOD_PICKAXE, I.STONE_PICKAXE, I.IRON_PICKAXE, I.DIAMOND_PICKAXE,
  I.WOOD_AXE, I.STONE_AXE, I.IRON_AXE, I.DIAMOND_AXE,
  I.WOOD_SHOVEL, I.STONE_SHOVEL, I.IRON_SHOVEL, I.DIAMOND_SHOVEL,
  I.WOOD_SWORD, I.STONE_SWORD, I.IRON_SWORD, I.DIAMOND_SWORD,
  I.RAW_BEEF, I.COOKED_BEEF, I.RAW_PORKCHOP, I.COOKED_PORKCHOP,
  I.RAW_CHICKEN, I.COOKED_CHICKEN, I.RAW_MUTTON, I.COOKED_MUTTON,
  I.APPLE, I.ROTTEN_FLESH, I.MAGMA_CREAM,
  I.STRING, I.FEATHER, I.LEATHER, I.ARROW, I.BOW, I.GOLDEN_APPLE,
  I.SNOWBALL, I.CLOCK, I.COMPASS, I.SHEARS, I.SHIELD,
  I.BONE, I.SLIMEBALL,
  I.BLAZE_ROD, I.GHAST_TEAR, I.GOLD_NUGGET, I.WHEAT,
  I.QUARTZ, I.CLAY_BALL, I.BRICK, I.NETHER_BRICK, I.HONEYCOMB,
  I.PRISMARINE_SHARD, I.PRISMARINE_CRYSTAL, I.PAPER, I.BOOK,
  I.WHEAT_SEEDS, I.WOOD_HOE, I.STONE_HOE, I.IRON_HOE, I.DIAMOND_HOE,
  I.BREAD, I.CARROT, I.POTATO, I.BAKED_POTATO,
  I.BEETROOT_SEEDS, I.BEETROOT, I.BEETROOT_SOUP, I.MELON_SEEDS, I.PUMPKIN_SEEDS,
  I.PUMPKIN_PIE, I.POISONOUS_POTATO, I.BOWL, I.EGG,
  I.FISHING_ROD, I.RAW_COD, I.COOKED_COD, I.RAW_SALMON, I.COOKED_SALMON,
  I.TROPICAL_FISH, I.PUFFERFISH, I.INK_SAC, I.SADDLE, I.NAME_TAG,
  I.GLASS_BOTTLE, I.WATER_BOTTLE, I.BLAZE_POWDER, I.NETHER_WART,
  I.AWKWARD_POTION, I.POTION_HEALING, I.POTION_SWIFTNESS, I.POTION_FIRE_RESISTANCE,
  I.POTION_POISON, I.POTION_REGENERATION,
  I.POTION_SWIFTNESS_EXTENDED, I.POTION_FIRE_RESISTANCE_EXTENDED, I.POTION_POISON_EXTENDED, I.POTION_REGENERATION_EXTENDED,
  I.POTION_HEALING_ENHANCED, I.POTION_SWIFTNESS_ENHANCED, I.POTION_POISON_ENHANCED, I.POTION_REGENERATION_ENHANCED,
  ...SPLASH_POTION_ITEMS,
  I.SUGAR, I.MELON_SLICE, I.GLISTERING_MELON, I.SPIDER_EYE,
  ...ARMOR_ITEM_IDS,
];

// ---- Spawn-æg (creative): højreklik spawner mobben ----
const EGG_TYPES = [
  ['PIG', 'pig', 'Gris', '#a05a3a', '#d88a5a'],
  ['SHEEP', 'sheep', 'Får', '#e8e8e8', '#b0b0b0'],
  ['COW', 'cow', 'Ko', '#5a3a22', '#e8e0d0'],
  ['CHICKEN', 'chicken', 'Kylling', '#f0f0f0', '#d83030'],
  ['ZOMBIE', 'zombie', 'Zombie', '#3a6a3a', '#2a4a6a'],
  ['ENDERMAN', 'enderman', 'Enderman', '#1a1a2a', '#3a2a4a'],
  ['MAGMA', 'magma', 'Magma-kube', '#3a1410', '#f08020'],
  ['CREEPER', 'creeper', 'Creeper', '#5aa85a', '#2a3a2a'],
  ['SPIDER', 'spider', 'Edderkop', '#483830', '#d82828'],
  ['WOLF', 'wolf', 'Ulv', '#8c8c94', '#e0e0e8'],
  ['RABBIT', 'rabbit', 'Kanin', '#a88460', '#f0e0d0'],
  ['BAT', 'bat', 'Flagermus', '#483858', '#2a2038'],
  ['SLIME', 'slime', 'Slime', '#7ec850', '#3a7a2a'],
  ['SKELETON', 'skeleton', 'Skelet', '#c8c8c8', '#4a4a4a'],
  ['BLAZE', 'blaze', 'Blaze', '#e8a020', '#603010'],
  ['GHAST', 'ghast', 'Ghast', '#e8e8e8', '#786878'],
  ['ZOMBIFIED_PIGLIN', 'zombified_piglin', 'Zombificeret grisemand', '#dc8c8c', '#5a3c6e'],
];
let nextEggId = 166;
for (const [key, type, name, col, spot] of EGG_TYPES) {
  const id = nextEggId++;
  I['SPAWN_EGG_' + key] = id;
  def(id, 'Spawn-æg: ' + name, { icon: 'egg', color: col, spot, spawnMob: type });
  CREATIVE_ITEMS.push(id);
}
let nextExtraEggId = 346;
for (const [key, type, name, col, spot] of [
  ['VILLAGER', 'villager', 'Landsbyboer', '#a86a3a', '#e0b088'],
  ['FOX', 'fox', 'Ræv', '#d86a2a', '#f0e0d0'],
  ['OCELOT', 'ocelot', 'Ozelot', '#d8b84a', '#3a2a1a'],
  ['PANDA', 'panda', 'Panda', '#e8e8e8', '#2a2a2a'],
  ['TURTLE', 'turtle', 'Havskildpadde', '#4a8a4a', '#d8c86a'],
]) {
  const id = nextExtraEggId++;
  I['SPAWN_EGG_' + key] = id;
  def(id, 'Spawn-æg: ' + name, { icon: 'egg', color: col, spot, spawnMob: type });
  CREATIVE_ITEMS.push(id);
}

export const BOAT_TYPES = [
  { key: 'oak', item: I.OAK_BOAT, ingredient: B.PLANKS, tile: 'planks', name: 'Eg båd', color: '#b58a50' },
  { key: 'jungle', item: I.JUNGLE_BOAT, ingredient: B.JUNGLE_LOG, tile: 'jungle_log_side', name: 'Jungle-båd', color: '#9a6a3a' },
  { key: 'spruce', item: I.SPRUCE_BOAT, ingredient: B.SPRUCE_LOG, tile: 'spruce_log_side', name: 'Gran-båd', color: '#6f4f32' },
  { key: 'acacia', item: I.ACACIA_BOAT, ingredient: B.ACACIA_LOG, tile: 'acacia_log_side', name: 'Akacie-båd', color: '#c46f38' },
  { key: 'swamp', item: I.SWAMP_BOAT, ingredient: B.SWAMP_LOG, tile: 'swamp_log_side', name: 'Sumpe-båd', color: '#657044' },
];
export const BOAT_ITEMS = BOAT_TYPES.map(type => type.item);
export const BOAT_BY_ITEM = Object.fromEntries(BOAT_TYPES.map(type => [type.item, type]));
for (const type of BOAT_TYPES) {
  def(type.item, type.name, { icon: 'boat', stack: 1, boat: type.key, tile: type.tile, color: type.color });
  CREATIVE_ITEMS.push(type.item);
}
CREATIVE_ITEMS.push(I.NETHERITE_SCRAP, I.NETHERITE_INGOT, I.NETHERITE_UPGRADE, ...NETHERITE_GEAR_IDS);
CREATIVE_ITEMS.push(I.MINECART);

// ---- Ikon-tegning (48x48 canvas, pixel-art stil) ----
export function drawItemIcon(canvas, itemDef) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width / 16; // designet på 16x16 grid
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const R = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * S, y * S, w * S, h * S);
  };
  const d = itemDef;
  switch (d.icon) {
    case 'stick':
      for (let i = 0; i < 10; i++) R(3 + i * 0.9, 12 - i * 0.9, 1.6, 1.6, i % 2 ? '#8a6236' : '#a5824a');
      break;
    case 'coal':
      R(5, 5, 6, 6, '#1c1c1c'); R(4, 7, 8, 3, '#1c1c1c'); R(6, 4, 3, 2, '#3a3a3a'); R(7, 6, 2, 2, '#4a4a4a');
      break;
    case 'raw_metal': {
      const col = d.color || '#d87a4a';
      R(4, 5, 7, 7, col); R(3, 7, 9, 4, col); R(6, 3, 4, 3, shade(col, 20));
      R(5, 6, 2, 2, shade(col, 35)); R(9, 9, 2, 2, shade(col, -30)); R(4, 11, 6, 2, shade(col, -20));
      break;
    }
    case 'ingot':
      R(3, 6, 10, 5, d.color || '#ccc'); R(4, 5, 8, 1, '#ffffff55'); R(3, 10, 10, 1, '#00000055');
      R(5, 7, 2, 2, '#ffffff66');
      break;
    case 'diamond':
      R(6, 3, 4, 2, '#7df0e4'); R(4, 5, 8, 3, '#5de0d0'); R(5, 8, 6, 3, '#3fc8bc');
      R(6, 11, 4, 2, '#2aa89e'); R(6, 5, 2, 2, '#c8fff8');
      break;
    case 'emerald':
      R(6, 3, 4, 2, '#7df0a0'); R(4, 5, 8, 3, '#3fc86a'); R(5, 8, 6, 3, '#2aa84e');
      R(6, 11, 4, 2, '#18783a'); R(6, 5, 2, 2, '#c8ffd8');
      break;
    case 'flint':
      R(5, 4, 6, 8, '#4a4a52'); R(4, 6, 8, 4, '#3a3a42'); R(6, 5, 2, 3, '#6a6a72');
      break;
    case 'pearl':
      R(5, 5, 6, 6, '#2a8a5a'); R(4, 6, 8, 4, '#2a8a5a'); R(6, 4, 4, 8, '#2a8a5a');
      R(6, 6, 2, 2, '#7de0a8'); R(9, 9, 1, 1, '#1a5a3a');
      break;
    case 'eye':
      R(5, 5, 6, 6, '#3aa86a'); R(4, 6, 8, 4, '#3aa86a'); R(6, 7, 4, 2, '#1a3a2a');
      R(7, 6, 2, 4, '#c8a8ff'); R(6, 4, 1, 1, '#7de0a8');
      break;
    case 'flintsteel':
      R(3, 8, 7, 4, '#4a4a52'); R(4, 7, 5, 2, '#6a6a72');           // flint
      R(9, 4, 3, 9, '#c8c8c8'); R(10, 3, 2, 2, '#e8e8e8');          // stål
      R(11, 5, 2, 2, '#ffb040'); R(12, 4, 1, 1, '#ffe080');         // gnist
      break;
    case 'dust':
      R(4, 9, 8, 3, '#c82020'); R(5, 7, 6, 2, '#e03030'); R(6, 5, 4, 2, '#ff5050');
      R(6, 8, 1, 1, '#ff8080'); R(9, 10, 1, 1, '#901010');
      break;
    case 'gunpowder':
      R(4, 9, 8, 3, '#555560'); R(5, 7, 6, 2, '#777782'); R(6, 5, 4, 2, '#9a9aa4');
      R(6, 8, 1, 1, '#c8c8d0'); R(9, 10, 1, 1, '#30303a'); R(11, 7, 1, 1, '#b0b0b8');
      break;
    case 'glowstone_dust':
      R(4, 9, 8, 3, '#c89038'); R(5, 7, 6, 2, '#e8b84a'); R(6, 5, 4, 2, '#ffe080');
      R(6, 8, 1, 1, '#fff0b0'); R(9, 10, 1, 1, '#a86a28'); R(11, 7, 1, 1, '#ffe8a0');
      break;
    case 'meat': {
      const col = d.color || '#d96a6a';
      R(4, 5, 8, 7, col); R(5, 4, 6, 1, col); R(5, 12, 6, 1, shade(col, -30));
      R(6, 6, 2, 2, shade(col, 40)); R(9, 9, 2, 1, shade(col, -40));
      R(10, 4, 2, 2, '#f0e8d8'); // ben
      break;
    }
    case 'apple': {
      const col = d.color || '#d83030';
      R(5, 5, 6, 7, col); R(6, 4, 4, 1, shade(col, 20)); R(6, 6, 2, 2, shade(col, 60));
      R(8, 2, 1, 3, '#6a4a26'); R(9, 2, 2, 1, '#3a8a3a'); // stilk + blad
      break;
    }
    case 'flesh':
      R(4, 6, 8, 6, '#9a5a4a'); R(5, 5, 6, 1, '#8a4a3a'); R(6, 7, 2, 2, '#c87a6a');
      R(9, 10, 2, 1, '#6a3a2a'); R(5, 11, 2, 1, '#6a3a2a');
      break;
    case 'magma':
      R(4, 4, 8, 8, '#3a1410'); R(5, 5, 6, 6, '#c04818'); R(6, 6, 4, 4, '#f08020');
      R(7, 7, 2, 2, '#ffd060'); R(4, 9, 2, 1, '#f08020'); R(10, 4, 1, 2, '#f08020');
      break;
    case 'tool': {
      const col = d.color || '#aaa';
      const dark = shade(col, -40);
      const kind = d.tool ? d.tool.kind : 'pickaxe';
      // skaft (diagonal)
      for (let i = 0; i < 8; i++) R(4 + i * 0.85, 12 - i * 0.85, 1.5, 1.5, i % 2 ? '#8a6236' : '#a5824a');
      if (kind === 'pickaxe') {
        R(8, 2, 6, 2, col); R(7, 3, 2, 2, col); R(12, 3, 2, 2, dark); R(9, 4, 4, 1, dark);
      } else if (kind === 'axe') {
        R(8, 2, 4, 5, col); R(11, 3, 2, 3, col); R(8, 2, 4, 1, '#ffffff55'); R(9, 6, 3, 1, dark);
      } else if (kind === 'shovel') {
        R(8, 2, 4, 4, col); R(9, 5, 3, 2, dark); R(8, 2, 4, 1, '#ffffff55');
      } else if (kind === 'hoe') {
        R(7, 2, 7, 2, col); R(12, 3, 2, 3, col); R(7, 2, 7, 1, '#ffffff55'); R(12, 5, 2, 1, dark);
      } else { // sword
        R(9, 1, 2, 8, col); R(10, 1, 1, 8, '#ffffff66'); R(7, 8, 6, 1, '#8a6236'); R(9, 9, 2, 3, '#6a4a26');
      }
      break;
    }
    case 'egg': {
      const col = d.color || '#888', spot = d.spot || '#ccc';
      R(4, 3, 8, 10, col); R(5, 2, 6, 1, col); R(5, 13, 6, 1, col);
      R(3, 5, 1, 6, col); R(12, 5, 1, 6, col);
      R(5, 5, 2, 2, spot); R(9, 8, 2, 2, spot); R(6, 10, 2, 1, spot); R(9, 4, 1, 1, spot);
      break;
    }
    case 'bone':
      R(3, 10, 10, 2, '#e8e4d8'); R(2, 9, 2, 2, '#f0ece0'); R(2, 12, 2, 2, '#f0ece0');
      R(12, 9, 2, 2, '#f0ece0'); R(12, 12, 2, 2, '#f0ece0'); R(4, 9, 8, 1, '#d8d4c8');
      break;
    case 'slimeball':
      R(5, 5, 6, 6, '#7ec850'); R(4, 6, 8, 4, '#7ec850'); R(6, 4, 4, 8, '#7ec850');
      R(6, 6, 2, 2, '#a8e870'); R(9, 9, 2, 1, '#5aa838');
      break;
    case 'string':
      for (let i = 0; i < 9; i++) R(3 + i, 12 - i, 1.4, 1.4, i % 2 ? '#e8e8e8' : '#c8c8c8');
      R(11, 3, 2, 2, '#f0f0f0');
      break;
    case 'feather':
      R(7, 2, 3, 9, '#f0f0f0'); R(6, 4, 2, 5, '#e0e0e0'); R(9, 3, 2, 6, '#ffffff');
      R(8, 11, 1, 3, '#8a6236'); R(7, 5, 1, 4, '#c8c8c8');
      break;
    case 'leather':
      R(4, 4, 8, 8, '#a5702e'); R(5, 3, 6, 1, '#b87e3a'); R(5, 12, 6, 1, '#8a5a22');
      R(6, 6, 2, 2, '#c89050'); R(9, 9, 2, 1, '#8a5a22');
      break;
    case 'arrow':
      for (let i = 0; i < 9; i++) R(4 + i * 0.9, 12 - i * 0.9, 1.3, 1.3, '#a5824a');
      R(11, 2, 3, 2, '#c8c8c8'); R(12, 1, 2, 2, '#e8e8e8');
      R(3, 11, 3, 1, '#f0f0f0'); R(4, 13, 3, 1, '#f0f0f0');
      break;
    case 'bow':
      for (let a = 0; a < 20; a++) {
        const ang = -Math.PI / 2 + a / 19 * Math.PI;
        R(8 + Math.cos(ang) * 5, 8 + Math.sin(ang) * 6, 1.4, 1.4, '#a5824a');
      }
      R(12, 2, 1, 12, '#e8e8e8');
      break;
    case 'snowball':
      R(5, 5, 6, 6, '#f4f8ff'); R(4, 6, 8, 4, '#f4f8ff'); R(6, 4, 4, 8, '#f4f8ff');
      R(6, 6, 2, 2, '#ffffff'); R(9, 9, 2, 1, '#d8e4f0');
      break;
    case 'clock':
      R(4, 4, 8, 8, '#f5d040'); R(5, 3, 6, 1, '#f5d040'); R(5, 12, 6, 1, '#f5d040');
      R(3, 5, 1, 6, '#f5d040'); R(12, 5, 1, 6, '#f5d040');
      R(5, 5, 6, 6, '#3a3a4a'); R(7, 6, 1, 3, '#f0f0f0'); R(7, 8, 3, 1, '#f0f0f0');
      break;
    case 'compass':
      R(4, 4, 8, 8, '#8a8a8a'); R(5, 3, 6, 1, '#9a9a9a'); R(5, 12, 6, 1, '#6a6a6a');
      R(3, 5, 1, 6, '#9a9a9a'); R(12, 5, 1, 6, '#6a6a6a');
      R(5, 5, 6, 6, '#e8e8e8'); R(7, 5, 2, 4, '#d83030'); R(7, 9, 2, 2, '#f0f0f0');
      break;
    case 'shears':
      R(4, 3, 2, 8, '#c8c8c8'); R(10, 3, 2, 8, '#c8c8c8');
      R(5, 10, 2, 3, '#8a8a8a'); R(9, 10, 2, 3, '#8a8a8a');
      R(6, 12, 4, 2, '#a5824a'); R(7, 5, 2, 2, '#e8e8e8');
      break;
    case 'blazerod':
      for (let i = 0; i < 10; i++) R(4 + i * 0.7, 12 - i * 0.9, 2, 2, i % 2 ? '#e8a020' : '#f5c040');
      R(3, 11, 3, 3, '#ffd860'); R(11, 2, 3, 3, '#ffd860');
      R(5, 9, 1, 1, '#fff0a0'); R(9, 4, 1, 1, '#fff0a0');
      break;
    case 'ghasttear':
      R(6, 3, 4, 3, '#f0f0f0'); R(4, 6, 8, 5, '#e8e8e8'); R(5, 11, 6, 3, '#d8d8d8');
      R(6, 12, 4, 2, '#c8c8c8'); R(6, 5, 2, 2, '#ffffff'); R(8, 8, 2, 1, '#c0c0c0');
      break;
    case 'nugget':
      R(5, 5, 6, 5, '#f5d040'); R(6, 4, 4, 1, '#f5d040'); R(6, 10, 4, 1, '#d8b030');
      R(6, 6, 2, 2, '#fff0a0'); R(9, 8, 1, 1, '#c8a020');
      break;
    case 'wheat':
      for (let i = 0; i < 3; i++) {
        const x = 4 + i * 3;
        R(x, 3, 1.4, 10, i % 2 ? '#d8b040' : '#c8a030');
        R(x - 1, 4, 1.4, 2, '#e8c860'); R(x + 1.4, 6, 1.4, 2, '#e8c860');
        R(x - 1, 8, 1.4, 2, '#e8c860'); R(x + 1.4, 10, 1.4, 2, '#e8c860');
        R(x, 2, 1.4, 2, '#f0d878');
      }
      break;
    case 'quartz':
      R(6, 2, 4, 3, '#f4f4f0'); R(4, 5, 8, 5, '#e8e8e4'); R(6, 10, 4, 4, '#d8d8d4');
      R(6, 4, 2, 3, '#ffffff'); R(10, 7, 2, 2, '#c8c8c4');
      break;
    case 'clayball':
      R(5, 5, 6, 6, '#a0a8b0'); R(4, 6, 8, 4, '#a0a8b0'); R(6, 4, 4, 8, '#a0a8b0');
      R(6, 6, 2, 2, '#c8d0d8'); R(9, 9, 2, 1, '#788890');
      break;
    case 'brick':
      R(3, 5, 10, 6, '#a84832'); R(4, 4, 8, 1, '#c86042'); R(4, 11, 8, 1, '#783020');
      R(5, 6, 2, 1, '#d87850'); R(9, 8, 2, 1, '#783020');
      break;
    case 'netherbrick':
      R(3, 5, 10, 6, '#602828'); R(4, 4, 8, 1, '#884040'); R(4, 11, 8, 1, '#401818');
      R(5, 6, 2, 1, '#a05050'); R(9, 8, 2, 1, '#401818');
      break;
    case 'honeycomb':
      R(6, 2, 4, 2, '#e8a828'); R(4, 4, 8, 3, '#f0b838'); R(3, 7, 10, 3, '#e8a828');
      R(4, 10, 8, 3, '#f0b838'); R(6, 13, 4, 2, '#e8a828');
      R(6, 5, 2, 2, '#ffe080'); R(9, 8, 2, 2, '#ffe080'); R(6, 11, 2, 1, '#ffe080');
      break;
    case 'prismarine_shard':
      R(7, 2, 3, 4, '#70c8b8'); R(5, 6, 6, 5, '#58b8a8'); R(7, 11, 3, 3, '#389888');
      R(7, 4, 1, 3, '#b8f0e0');
      break;
    case 'prismarine_crystal':
      R(7, 2, 2, 3, '#d8fff4'); R(5, 5, 6, 4, '#a8f0e0'); R(6, 9, 4, 4, '#70d8c8');
      R(7, 11, 2, 3, '#48b8a8'); R(7, 5, 1, 2, '#ffffff');
      break;
    case 'paper':
      R(4, 3, 8, 10, '#f0f0e8'); R(5, 4, 6, 1, '#d8d8d0'); R(5, 7, 6, 1, '#d8d8d0');
      R(5, 10, 6, 1, '#d8d8d0'); R(11, 3, 1, 10, '#c8c8c0');
      break;
    case 'lapis':
      R(6, 3, 4, 2, '#70a0ff'); R(4, 5, 8, 3, '#3a6fd8'); R(5, 8, 6, 3, '#284fa8');
      R(6, 11, 4, 2, '#1d3c80'); R(6, 5, 2, 2, '#b8d0ff'); R(10, 8, 1, 1, '#80b0ff');
      break;
    case 'armor': {
      const col = d.color || '#a86a3a', dark = shade(col, -35), slot = d.armor ? d.armor.slot : 'chestplate';
      if (slot === 'helmet') {
        R(4, 4, 8, 3, col); R(3, 6, 10, 4, col); R(5, 10, 2, 3, dark); R(9, 10, 2, 3, dark); R(5, 5, 6, 1, shade(col, 35));
      } else if (slot === 'chestplate') {
        R(3, 4, 3, 5, col); R(10, 4, 3, 5, col); R(6, 4, 4, 9, col); R(4, 7, 8, 6, col); R(6, 5, 4, 1, shade(col, 35));
      } else if (slot === 'leggings') {
        R(4, 3, 8, 4, col); R(4, 7, 3, 7, col); R(9, 7, 3, 7, col); R(5, 4, 6, 1, shade(col, 35));
      } else {
        R(3, 7, 5, 5, col); R(8, 7, 5, 5, col); R(2, 11, 6, 2, dark); R(8, 11, 6, 2, dark);
      }
      break;
    }
    case 'book':
      R(3, 3, 10, 10, '#805028'); R(4, 4, 8, 8, '#f0e8d0'); R(3, 3, 2, 10, '#a86838');
      R(6, 5, 5, 1, '#c8b898'); R(6, 8, 5, 1, '#c8b898'); R(11, 4, 2, 8, '#603818');
      break;
    case 'seeds':
      R(4, 9, 2, 3, '#a8883a'); R(8, 6, 2, 3, '#c8a84a'); R(11, 10, 2, 3, '#8a6a2a');
      R(6, 11, 2, 2, '#d8b85a'); R(9, 3, 2, 2, '#b89840'); R(5, 5, 1, 2, '#6a9a3a');
      break;
    case 'bread':
      R(3, 5, 10, 7, '#b87932'); R(4, 4, 8, 1, '#d89a4a'); R(4, 12, 8, 1, '#8a5222');
      R(6, 5, 1, 5, '#e8b860'); R(9, 5, 1, 5, '#e8b860'); R(12, 5, 1, 5, '#e8b860');
      break;
    case 'carrot':
      R(6, 6, 5, 3, '#e88428'); R(7, 9, 4, 3, '#d86a18'); R(9, 12, 2, 2, '#b84e10');
      R(5, 3, 2, 4, '#4a9a3a'); R(8, 2, 2, 5, '#5ab84a'); R(11, 3, 2, 4, '#3a7a2a');
      R(7, 7, 2, 1, '#ffb050');
      break;
    case 'potato':
    case 'baked_potato':
    case 'poisonous_potato': {
      const col = d.icon === 'baked_potato' ? '#a86a32' : d.icon === 'poisonous_potato' ? '#7a9a4a' : '#c8a45a';
      R(5, 4, 7, 9, col); R(4, 6, 9, 5, col); R(6, 3, 5, 1, shade(col, 20));
      R(6, 6, 2, 2, shade(col, -35)); R(10, 9, 2, 2, shade(col, -35)); R(7, 11, 1, 1, shade(col, 35));
      break;
    }
    case 'beetroot':
      R(5, 7, 6, 6, '#a83a5a'); R(6, 6, 4, 2, '#d85a7a'); R(7, 12, 2, 2, '#7a2a42');
      R(5, 2, 2, 5, '#4a9a3a'); R(9, 1, 2, 6, '#5ab84a'); R(7, 3, 2, 4, '#3a7a2a');
      break;
    case 'soup':
    case 'bowl': {
      R(3, 7, 10, 5, '#b88a52'); R(4, 12, 8, 2, '#8a5a32'); R(2, 6, 12, 2, '#d8b87a');
      if (d.icon === 'soup') { R(4, 5, 8, 2, '#a83a4a'); R(6, 4, 2, 1, '#d85a6a'); R(10, 4, 1, 1, '#e8a0a0'); }
      else R(5, 6, 6, 1, '#6a4428');
      break;
    }
    case 'pie':
      R(3, 6, 10, 7, '#d8a84e'); R(4, 5, 8, 2, '#f0c86a'); R(5, 8, 6, 3, '#e88a30');
      for (let x = 4; x < 13; x += 3) R(x, 6, 1, 6, '#f0d080');
      break;
    case 'egg':
      R(6, 3, 4, 2, '#f0f0e8'); R(4, 5, 8, 7, '#f8f8f0'); R(5, 12, 6, 2, '#d8d8d0'); R(6, 5, 2, 3, '#ffffff');
      break;
    case 'fishing_rod':
      for (let i = 0; i < 10; i++) R(3 + i * 0.9, 13 - i, 1.4, 1.4, '#8a6236');
      R(12, 2, 1, 8, '#d8d8d0'); R(12, 9, 2, 2, '#c83a3a'); R(13, 11, 1, 2, '#e8e8e8');
      break;
    case 'fish': {
      const col = d.color || '#c8a86a';
      R(3, 6, 9, 5, col); R(11, 4, 3, 3, shade(col, -20)); R(11, 10, 3, 3, shade(col, -20));
      R(2, 8, 2, 2, shade(col, 25)); R(5, 7, 1, 1, '#202020'); R(6, 10, 5, 1, shade(col, -30));
      break;
    }
    case 'tropical_fish':
      R(3, 5, 9, 7, '#e8c84a'); R(11, 3, 3, 4, '#e86a3a'); R(11, 10, 3, 4, '#3a8ad8');
      R(5, 4, 2, 9, '#f0f0e8'); R(8, 5, 2, 7, '#e85a7a'); R(5, 7, 1, 1, '#202020');
      break;
    case 'pufferfish':
      R(5, 4, 6, 9, '#c8b85a'); R(3, 6, 10, 5, '#d8c86a'); R(6, 2, 2, 2, '#8a7a3a'); R(10, 2, 2, 2, '#8a7a3a');
      R(3, 4, 2, 2, '#8a7a3a'); R(12, 11, 2, 2, '#8a7a3a'); R(6, 6, 1, 1, '#202020'); R(10, 6, 1, 1, '#202020');
      break;
    case 'ink_sac':
      R(5, 4, 6, 9, '#282838'); R(4, 6, 8, 5, '#383848'); R(6, 3, 4, 2, '#505060'); R(7, 12, 2, 2, '#181820');
      break;
    case 'saddle':
      R(4, 4, 8, 4, '#8a4a2a'); R(3, 7, 3, 6, '#6a341e'); R(10, 7, 3, 6, '#6a341e'); R(6, 7, 4, 3, '#b86a3a'); R(5, 12, 2, 2, '#d8d8d0'); R(10, 12, 2, 2, '#d8d8d0');
      break;
    case 'name_tag':
      R(3, 5, 10, 7, '#e8e0c8'); R(4, 6, 8, 1, '#f8f8f0'); R(5, 8, 6, 1, '#8a8a8a'); R(5, 10, 4, 1, '#8a8a8a'); R(11, 3, 2, 3, '#c8c8c8');
      break;
    case 'glass_bottle':
      R(6, 2, 4, 2, '#c8c8c8'); R(5, 4, 6, 2, '#e8f4ff');
      R(4, 6, 8, 7, '#e8f4ff55'); R(4, 6, 1, 7, '#f4f8ff'); R(11, 6, 1, 7, '#f4f8ff');
      R(5, 13, 6, 1, '#f4f8ff'); R(6, 5, 1, 6, '#ffffff');
      break;
    case 'splash_potion':
    case 'potion': {
      const col = d.color || '#8a5aa8';
      R(6, 1, 4, 2, '#8a6236'); R(5, 3, 6, 2, '#e8f4ff'); R(4, 5, 8, 8, '#e8f4ff55');
      R(5, 7, 6, 5, col); R(4, 9, 8, 3, col); R(4, 5, 1, 8, '#f4f8ff');
      R(11, 5, 1, 8, '#f4f8ff'); R(5, 13, 6, 1, '#f4f8ff'); R(6, 4, 1, 7, '#ffffff');
      R(6, 8, 2, 1, shade(col, 45));
      if (d.icon === 'splash_potion') {
        R(2, 3, 3, 3, '#d85aff'); R(11, 2, 3, 3, '#7df0a0'); R(2, 11, 2, 2, '#d85aff');
      }
      break;
    }
    case 'blaze_powder':
      R(4, 9, 8, 4, '#e8a020'); R(5, 6, 6, 3, '#f5c040'); R(6, 4, 4, 2, '#ffe080');
      R(3, 11, 2, 2, '#c87818'); R(11, 10, 2, 2, '#ffe080'); R(7, 7, 2, 2, '#fff0a0');
      break;
    case 'nether_wart':
      R(7, 6, 2, 9, '#5a2a3a'); R(4, 4, 3, 5, '#a83a4a'); R(9, 3, 3, 6, '#c84a5a');
      R(5, 8, 3, 4, '#7a2a3a'); R(9, 8, 3, 4, '#a83a4a'); R(6, 3, 2, 2, '#e86a70');
      break;
    case 'sugar':
      R(4, 10, 8, 3, '#f0f0e8'); R(5, 7, 6, 3, '#ffffff'); R(7, 5, 3, 2, '#f8f8f0');
      R(3, 12, 2, 1, '#d8d8d0'); R(11, 11, 2, 1, '#d8d8d0'); R(6, 8, 1, 1, '#ffffff');
      break;
    case 'melon_slice':
    case 'glistering_melon': {
      const gold = d.icon === 'glistering_melon';
      const rind = gold ? '#e8c840' : '#3a8a3a', flesh = gold ? '#fff0a0' : '#e86a4a';
      R(3, 5, 10, 8, rind); R(4, 6, 8, 6, flesh); R(5, 7, 2, 2, gold ? '#ffffff' : '#ffd0a0');
      R(9, 9, 2, 2, gold ? '#fff8d0' : '#ffd0a0'); R(4, 12, 8, 1, shade(rind, -25));
      break;
    }
    case 'spider_eye':
      R(5, 4, 6, 8, '#c83a3a'); R(4, 6, 8, 4, '#c83a3a'); R(6, 3, 4, 1, '#e86a5a');
      R(7, 6, 3, 3, '#3a1a1a'); R(6, 5, 1, 1, '#ffb0a0');
      break;
    case 'netherite_scrap': {
      const col = d.color || '#6f5b50';
      R(4, 4, 8, 8, shade(col, -25)); R(5, 5, 6, 6, col); R(6, 6, 4, 4, shade(col, 30));
      R(3, 7, 2, 3, shade(col, 15)); R(11, 6, 2, 4, shade(col, -10));
      break;
    }
    case 'smithing_template': {
      const col = d.color || '#4a3b45';
      R(3, 2, 10, 12, shade(col, -20)); R(4, 3, 8, 10, '#d8d0c0');
      R(5, 5, 6, 2, col); R(5, 9, 6, 2, col); R(7, 4, 2, 8, shade(col, 25));
      break;
    }
    case 'shield': {
      R(3, 2, 10, 3, '#8a5a32'); R(2, 4, 12, 6, '#b98a52'); R(3, 10, 10, 3, '#a8783f');
      R(5, 13, 6, 2, '#8a5a32'); R(7, 14, 2, 2, '#6f451f');
      R(7, 4, 2, 9, '#d8d8d8'); R(4, 7, 8, 2, '#d8d8d8'); R(6, 6, 4, 4, '#f0f0f0');
      break;
    }
    case 'minecart': {
      R(3, 5, 10, 3, '#d8d8d8'); R(2, 3, 2, 6, '#a8a8a8'); R(12, 3, 2, 6, '#a8a8a8');
      R(4, 8, 8, 2, '#777'); R(3, 11, 3, 3, '#333'); R(10, 11, 3, 3, '#333');
      R(5, 4, 6, 2, '#f0f0f0');
      break;
    }
    case 'boat': {
      const col = d.color || '#b58a50', dark = shade(col, -35);
      R(2, 7, 12, 3, dark); R(3, 10, 10, 2, col); R(4, 12, 8, 1, dark);
      R(3, 5, 2, 3, col); R(11, 5, 2, 3, col); R(7, 3, 2, 5, shade(col, 25));
      R(4, 8, 8, 1, shade(col, 35));
      break;
    }
    default:
      R(5, 5, 6, 6, '#999');
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 0xff) + amt, b = (n & 0xff) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
