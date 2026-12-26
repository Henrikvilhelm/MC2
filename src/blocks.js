// blocks.js — blok-registry. Teksturer refereres ved navn og opløses i textures.js

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, LOG: 6, LEAVES: 7,
  WATER: 8, PLANKS: 9, COAL_ORE: 10, IRON_ORE: 11, GOLD_ORE: 12, DIAMOND_ORE: 13,
  BEDROCK: 14, SNOW_GRASS: 15, SNOW: 16, CACTUS: 17, GLASS: 18, BRICKS: 19,
  SANDSTONE: 20, GRAVEL: 21, GLOWSTONE: 22,
};

// solid: kollision · opaque: culler nabo-flader & blokerer lys · liquid: vand-pass
// aoSolid: tæller med i ambient occlusion · lightAtten: lys-dæmpning pr. blok (kolonne-algoritme)
// hardness: sekunder at ødelægge i survival (Infinity = uødelæggelig)
export const BLOCKS = [];
function def(id, name, o) {
  BLOCKS[id] = Object.assign({
    id, name,
    tiles: { top: null, bottom: null, side: null },
    solid: true, opaque: true, liquid: false, aoSolid: true,
    lightAtten: 0, hardness: 1, drop: id, emissive: false,
    targetable: true, placeable: true,
  }, o);
  if (!BLOCKS[id].tiles.side) BLOCKS[id].tiles.side = BLOCKS[id].tiles.top;
  if (!BLOCKS[id].tiles.bottom) BLOCKS[id].tiles.bottom = BLOCKS[id].tiles.top;
}

def(B.AIR, 'air', { solid: false, opaque: false, aoSolid: false, targetable: false, placeable: false, drop: 0, hardness: 0 });
def(B.GRASS, 'Græs', { tiles: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, hardness: 0.6, drop: B.DIRT });
def(B.DIRT, 'Jord', { tiles: { top: 'dirt' }, hardness: 0.5 });
def(B.STONE, 'Sten', { tiles: { top: 'stone' }, hardness: 2.2, drop: B.COBBLE });
def(B.COBBLE, 'Brosten', { tiles: { top: 'cobblestone' }, hardness: 2.2 });
def(B.SAND, 'Sand', { tiles: { top: 'sand' }, hardness: 0.5 });
def(B.LOG, 'Eg træstamme', { tiles: { top: 'log_top', side: 'log_side', bottom: 'log_top' }, hardness: 1.8 });
def(B.LEAVES, 'Blade', {
  tiles: { top: 'leaves' }, hardness: 0.25, drop: 0,
  opaque: false, lightAtten: 2,
});
def(B.WATER, 'Vand', {
  tiles: { top: 'water' }, solid: false, opaque: false, aoSolid: false, liquid: true,
  lightAtten: 3, hardness: Infinity, drop: 0, targetable: false, placeable: false,
});
def(B.PLANKS, 'Planker', { tiles: { top: 'planks' }, hardness: 1.8 });
def(B.COAL_ORE, 'Kulmalm', { tiles: { top: 'coal_ore' }, hardness: 3 });
def(B.IRON_ORE, 'Jernmalm', { tiles: { top: 'iron_ore' }, hardness: 3 });
def(B.GOLD_ORE, 'Guldmalm', { tiles: { top: 'gold_ore' }, hardness: 3 });
def(B.DIAMOND_ORE, 'Diamantmalm', { tiles: { top: 'diamond_ore' }, hardness: 3.5 });
def(B.BEDROCK, 'Grundfjeld', { tiles: { top: 'bedrock' }, hardness: Infinity, drop: 0 });
def(B.SNOW_GRASS, 'Snegræs', { tiles: { top: 'snow', side: 'snow_side', bottom: 'dirt' }, hardness: 0.6, drop: B.DIRT });
def(B.SNOW, 'Sne', { tiles: { top: 'snow' }, hardness: 0.4 });
def(B.CACTUS, 'Kaktus', { tiles: { top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_top' }, hardness: 0.4 });
def(B.GLASS, 'Glas', { tiles: { top: 'glass' }, hardness: 0.4, opaque: false, lightAtten: 0, transparent: true, aoSolid: false });
def(B.BRICKS, 'Mursten', { tiles: { top: 'bricks' }, hardness: 2.5 });
def(B.SANDSTONE, 'Sandsten', { tiles: { top: 'sandstone_top', side: 'sandstone_side', bottom: 'sandstone_top' }, hardness: 2 });
def(B.GRAVEL, 'Grus', { tiles: { top: 'gravel' }, hardness: 0.6 });
def(B.GLOWSTONE, 'Glowstone', { tiles: { top: 'glowstone' }, hardness: 0.5, emissive: true, lightAtten: 0 });

export const MAX_BLOCK_ID = BLOCKS.length - 1;

// Alle blokke der kan ligge i kreativ-inventory (sorteret pænt)
export const CREATIVE_BLOCKS = [
  B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.SAND, B.SANDSTONE, B.GRAVEL, B.LOG, B.PLANKS,
  B.LEAVES, B.GLASS, B.BRICKS, B.SNOW, B.SNOW_GRASS, B.CACTUS, B.GLOWSTONE,
  B.COAL_ORE, B.IRON_ORE, B.GOLD_ORE, B.DIAMOND_ORE, B.BEDROCK, B.WATER,
];

export function isOpaque(id) { return id !== 0 && BLOCKS[id].opaque; }
export function isSolid(id) { return id !== 0 && BLOCKS[id].solid; }
