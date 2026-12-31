import { P } from './palette.js';

// A hand-built 96x72 tile town (each tile 32px). Filled procedurally by hand so
// it feels like a real place, not a random blob.
export const TILE = 32;
export const MAP_W = 144, MAP_H = 128; // town + sect lands + new south & west lands

// Tile codes
const T = {
  ROAD: 0, ROADLINE: 1, SIDEWALK: 2, GRASS: 3, GRASS_TUFT: 4, DIRT: 5,
  WATER: 6, BUILDING: 7, DOOR: 8, TREE: 9, CRACK: 10, PLANKS: 11, RUBBLE: 12,
  FLOWER: 13, WINDOW: 14, SIGN: 15, FENCE: 16, CROSSWALK: 17, CRATE: 18,
  BARREL: 19, LAMP: 20, BUSH: 21, STALL: 22, GRAVEL: 23,
  // sect lands
  PINE: 24, PATH: 25, DARKSTONE: 26, DARKWALL: 27, CAMPFIRE: 28, TENT: 29,
  ALTAR: 30, BRIDGE: 31, DEEPTREE: 32, SHRINE: 33, VEILGATE: 34,
  // new lands
  WHEAT: 35, WELL: 36, ROCK: 37, CACTUS: 38, BONES: 39, HUT: 40,
};

export const SOLID = new Set([T.BUILDING, T.TREE, T.WATER, T.FENCE, T.CRATE, T.BARREL, T.STALL, T.LAMP,
  T.PINE, T.DARKWALL, T.TENT, T.ALTAR, T.VEILGATE, T.DEEPTREE, T.WELL, T.ROCK, T.CACTUS, T.HUT]);

// Buildings drawn as colored rectangles over the tile grid.
export const buildings = [
  // [x, y, w, h, wallColor, roofColor, label, doorTileOffset]
  { x: 10, y: 8,  w: 7, h: 5, wall: P.plaster,  roof: P.roofBlue,  label: 'DUSTY LOAF BAKERY',    door: [13, 12] },
  { x: 24, y: 6,  w: 8, h: 6, wall: P.brick,    roof: P.roof,      label: 'IRONHIDE GARAGE',      door: [28, 11] },
  { x: 40, y: 9,  w: 6, h: 4, wall: P.plaster,  roof: P.roof,      label: 'RUSTHAVEN CLINIC',     door: [43, 12] },
  { x: 55, y: 7,  w: 9, h: 6, wall: P.plaster,  roof: P.roofBlue,  label: 'MAYOR HALL',           door: [59, 12] },
  { x: 70, y: 6,  w: 7, h: 5, wall: P.brick,    roof: P.roof,      label: 'COPPER CUP DINER',     door: [73, 10] },
  { x: 12, y: 22, w: 8, h: 7, wall: P.brick,    roof: P.roof,      label: 'THE RUSTY NAIL BAR',   door: [16, 28] },
  { x: 28, y: 24, w: 7, h: 5, wall: P.plaster,  roof: P.roofBlue,  label: 'GENERAL STORE',        door: [31, 28] },
  { x: 42, y: 22, w: 9, h: 8, wall: P.brick,    roof: P.roof,      label: 'OLD MINING MUSEUM',    door: [46, 29] },
  { x: 60, y: 24, w: 7, h: 5, wall: P.plaster,  roof: P.roofBlue,  label: 'MOTEL VELVET',         door: [63, 28] },
  { x: 74, y: 22, w: 8, h: 6, wall: P.brick,    roof: P.roof,      label: 'SHERIFF OFFICE',       door: [77, 27] },
  { x: 10, y: 40, w: 7, h: 5, wall: P.plaster,  roof: P.roofBlue,  label: 'WASH HOUSE',           door: [13, 44] },
  { x: 26, y: 42, w: 8, h: 6, wall: P.brick,    roof: P.roof,      label: 'PAWN SHOP',            door: [30, 47] },
  { x: 42, y: 40, w: 7, h: 6, wall: P.plaster,  roof: P.roof,      label: 'TOP T\'S FLAT',            door: [45, 45] },
  { x: 58, y: 42, w: 9, h: 5, wall: P.brick,    roof: P.roofBlue,  label: 'WAREHOUSE 9',          door: [62, 46] },
  { x: 74, y: 40, w: 8, h: 7, wall: P.plaster,  roof: P.roof,      label: 'CITY GATE CHAPEL',     door: [78, 46] },
  { x: 18, y: 56, w: 8, h: 5, wall: P.brick,    roof: P.roof,      label: 'BLACKSMITH',           door: [22, 60] },
  { x: 35, y: 55, w: 9, h: 6, wall: P.plaster,  roof: P.roofBlue,  label: 'TOWN SQUARE STALLS',   door: [39, 60] },
  { x: 54, y: 56, w: 7, h: 5, wall: P.plaster,  roof: P.roof,      label: 'GREEN HOUSE',          door: [57, 60] },
  { x: 68, y: 57, w: 8, h: 5, wall: P.brick,    roof: P.roofBlue,  label: 'RAILWAY DEPOT',        door: [72, 61] },
];

export function buildMap() {
  const m = new Array(MAP_W * MAP_H).fill(T.ROAD);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) m[y * MAP_W + x] = t; };
  const get = (x, y) => (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) ? m[y * MAP_W + x] : T.ROAD;

  // grass base: mostly flat green, with occasional tufts/flowers (sparse!)
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const n = (x * 7 + y * 13) % 23;
    set(x, y, n === 0 ? T.GRASS_TUFT : n === 11 ? T.FLOWER : T.GRASS);
  }
  // dirt border (outskirts): solid dirt with sparse rubble — around the whole map
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const d = Math.min(x, y, MAP_W - 1 - x, MAP_H - 1 - y);
    if (d < 5) set(x, y, (x * 5 + y * 3) % 9 === 0 ? T.RUBBLE : T.DIRT);
  }

  // East sect lands: everything x>=96 defaults to grass (forest/compound added below)
  for (let y = 5; y < MAP_H - 5; y++) for (let x = 96; x < MAP_W - 5; x++) {
    set(x, y, (x * 11 + y * 7) % 9 === 0 ? T.PINE : T.GRASS);
  }

  // Town bounds (the original 96-wide town; the strip x>=96 is sect lands)
  const TOWN_X = 91, TOWN_Y = 66;
  // Roads: horizontal main streets at y=14-15 and y=36-37, y=52-53
  for (const y of [14, 15, 36, 37, 52, 53]) for (let x = 5; x < TOWN_X; x++) set(x, y, T.ROAD);
  // Vertical streets at x=22-23, x=50-51, x=70-71
  for (const x of [22, 23, 50, 51, 70, 71]) for (let y = 5; y < TOWN_Y; y++) set(x, y, T.ROAD);
  // Lane dashes
  for (const y of [14, 36, 52]) for (let x = 5; x < TOWN_X; x += 4) set(x, y, T.ROADLINE);
  for (const x of [22, 50, 70]) for (let y = 5; y < TOWN_Y; y += 4) set(x, y, T.ROADLINE);

  // crosswalks at intersections
  for (const cy of [13, 16, 35, 38, 51, 54]) {
    for (const cx of [22, 23, 50, 51, 70, 71]) if (get(cx, cy) === T.SIDEWALK) set(cx, cy, T.CROSSWALK);
  }

  // cracked pavement scattered on sidewalks & road
  for (let y = 5; y < MAP_H - 5; y++) for (let x = 5; x < MAP_W - 5; x++) {
    if ((x * 31 + y * 17) % 47 === 0) {
      const t = get(x, y);
      if (t === T.SIDEWALK || t === T.ROAD) set(x, y, T.CRACK);
    }
  }

  // market stalls in the square (around the bar/square area)
  const stalls = [[36, 57],[38, 57],[42, 57],[36, 61],[38, 61],[42, 61]];
  for (const [sx, sy] of stalls) set(sx, sy, T.STALL);

  // crates & barrels near warehouse, garage, depot
  const crates = [[61, 47],[62, 47],[61, 48],[25, 5],[26, 5],[71, 62],[72, 62],[47, 12],[30, 41]];
  for (const [cx2, cy2] of crates) set(cx2, cy2, T.CRATE);
  const barrels = [[64, 47],[24, 13],[73, 13],[43, 59],[56, 61],[12, 46]];
  for (const [bx2, by2] of barrels) set(bx2, by2, T.BARREL);

  // street lamps along sidewalks
  const lamps = [[25, 17],[49, 17],[69, 17],[25, 34],[49, 34],[69, 34],[25, 50],[49, 50],[69, 50],[31, 13],[41, 13],[59, 13],[80, 13]];
  for (const [lx, ly] of lamps) if (get(lx, ly) === T.SIDEWALK) set(lx, ly, T.LAMP);

  // bushes & extra trees for green softening
  const bushes = [[28, 17],[31, 17],[52, 17],[56, 17],[74, 17],[27, 39],[30, 39],[52, 39],[56, 39],[74, 39],
                  [15, 20],[15, 21],[16, 20],[84, 20],[84, 21],[15, 44],[16, 44],[84, 44],[33, 59],[47, 59],
                  [33, 69],[47, 69],[29, 66],[52, 63],[19, 50],[80, 53],[36, 55],[45, 55],
                  [100, 30],[104, 28],[108, 24],[118, 13],[122, 14],[100, 45],[104, 48],[108, 50]];
  for (const [bx3, by3] of bushes) if (get(bx3, by3) === T.GRASS || get(bx3, by3) === T.GRASS_TUFT) set(bx3, by3, T.BUSH);
  const trees2 = [[7, 14],[89, 14],[7, 36],[89, 36],[7, 52],[89, 52],[30, 5],[44, 5],[62, 5],[78, 5],
                  [20, 68],[40, 68],[56, 68],[76, 68],[90, 40],[6, 40],[16, 30],[80, 26]];
  for (const [tx2, ty2] of trees2) set(tx2, ty2, T.TREE);

  // Sidewalks around roads (town bounds only)
  for (const y of [13, 16, 35, 38, 51, 54]) for (let x = 5; x < TOWN_X; x++) set(x, y, T.SIDEWALK);
  for (const x of [21, 24, 49, 52, 69, 72]) for (let y = 5; y < TOWN_Y; y++) set(x, y, T.SIDEWALK);

  // Pond in the park (around x 33..47, y 60..68)
  for (let y = 61; y <= 67; y++) for (let x = 34; x <= 46; x++) {
    const dx = x - 40, dy = y - 64;
    if (dx * dx * 1.2 + dy * dy < 18) { set(x, y, T.WATER); }
  }

  // ================= EAST LANDS (x >= 96) =================
  // Dirt path from the town's east side winding to the sect compound.
  const path = [[91, 52],[92, 52],[93, 52],[94, 52],[95, 52],[96, 52],[97, 52],[97, 51],[97, 50],
                [98, 49],[98, 48],[99, 47],[99, 46],[100, 45],[100, 44],[101, 43],[101, 42],
                [102, 41],[102, 40],[103, 39],[103, 38],[104, 37],[104, 36],[105, 35],[105, 34],
                [106, 33],[106, 32],[107, 31],[107, 30],[108, 29],[108, 28],[109, 27],[109, 26],
                [110, 25],[110, 24],[111, 23],[111, 22],[112, 21],[112, 20],[113, 19],[113, 18],
                [114, 17],[114, 16],[115, 15],[115, 14],[116, 13],[116, 12],[117, 11],[117, 10],
                [118, 9],[118, 8],[119, 7],[119, 6],[120, 5],[121, 5],[122, 5],[123, 5]];
  for (const [px2, py2] of path) { set(px2, py2, T.PATH); if (px2 < MAP_W - 6) set(px2 + 1, py2, T.PATH); }

  // River crossing the east lands around y 20-21 (only x >= 96)
  for (let x = 96; x < MAP_W - 5; x++) { set(x, 20, T.WATER); set(x, 21, T.WATER); }
  // Bridges where the path crosses (x ~112-115)
  for (let x = 111; x <= 114; x++) { set(x, 20, T.BRIDGE); set(x, 21, T.BRIDGE); }
  // re-lay path over bridge rows at the crossing
  for (let x = 111; x <= 114; x++) { set(x, 20, T.BRIDGE); set(x, 21, T.BRIDGE); }

  // Hermit's shrine + Fen beside the path, before the river
  set(104, 38, T.SHRINE);

  // ================= SECT COMPOUND (north-east) =================
  const CX = 106, CY = 2;
  // outer dark walls with a gate gap facing south
  for (let x = CX; x < CX + 22; x++) { set(x, CY, T.DARKWALL); set(x, CY + 16, T.DARKWALL); }
  for (let y = CY; y < CY + 17; y++) { set(CX, y, T.DARKWALL); set(CX + 21, y, T.DARKWALL); }
  for (let x = CX + 9; x <= CX + 12; x++) set(x, CY + 16, T.DARKSTONE); // gate gap
  // interior darkstone floor
  for (let y = CY + 1; y < CY + 16; y++) for (let x = CX + 1; x < CX + 21; x++) set(x, y, T.DARKSTONE);
  // tents along the west wall
  for (const [tx3, ty3] of [[CX + 2, CY + 3],[CX + 2, CY + 7],[CX + 2, CY + 11]]) set(tx3, ty3, T.TENT);
  // campfires
  for (const [fx2, fy2] of [[CX + 6, CY + 5],[CX + 6, CY + 12],[CX + 16, CY + 7]]) set(fx2, fy2, T.CAMPFIRE);
  // central altar where Franco is kept
  for (let x = CX + 9; x <= CX + 12; x++) for (let y = CY + 6; y <= CY + 9; y++) set(x, y, T.ALTAR);
  // Veil Gate on the path before the compound (around x 114-117, y 9-10)
  for (let x = 114; x <= 117; x++) set(x, 9, T.VEILGATE);
  for (let x = 114; x <= 117; x++) set(x, 10, T.PATH);

  // ================= SECOND CULT OUTPOST (north-west of town) =================
  // A smaller ritual camp in the pines where the Veiled recruit wanderers.
  const OX = 34, OY = 4;
  for (let x = OX; x < OX + 14; x++) { set(x, OY, T.DARKWALL); set(x, OY + 12, T.DARKWALL); }
  for (let y = OY; y < OY + 13; y++) { set(OX, y, T.DARKWALL); set(OX + 13, y, T.DARKWALL); }
  for (let x = OX + 6; x <= OX + 8; x++) set(x, OY + 12, T.DARKSTONE); // gate gap
  for (let y = OY + 1; y < OY + 12; y++) for (let x = OX + 1; x < OX + 13; x++) set(x, y, T.DARKSTONE);
  for (const [tx4, ty4] of [[OX + 2, OY + 3],[OX + 2, OY + 8]]) set(tx4, ty4, T.TENT);
  for (const [fx3, fy3] of [[OX + 5, OY + 6],[OX + 10, OY + 9]]) set(fx3, fy3, T.CAMPFIRE);
  // small altar
  for (let x = OX + 6; x <= OX + 8; x++) for (let y = OY + 4; y <= OY + 6; y++) set(x, y, T.ALTAR);
  // a path from the main town up to the outpost gate
  for (let y = 17; y <= 17; y++) for (let x = OX + 6; x <= OX + 8; x++) set(x, y, T.PATH);
  for (let y = 17; y >= 16; y--) { set(OX + 7, y, T.PATH); }
  // clearing around the gate for approach
  for (let y = 16; y < 19; y++) for (let x = OX + 4; x <= OX + 10; x++) if (get(x, y) === T.PINE) set(x, y, T.GRASS);

  // ================= CULT OF THE HOLLOW DAWN (far south-east) =================
  // Sky-worshippers; they take people at dusk when shadows are longest.
  const HX = 118, HY = 96;
  for (let x = HX; x < HX + 18; x++) { set(x, HY, T.DARKWALL); set(x, HY + 14, T.DARKWALL); }
  for (let y = HY; y < HY + 15; y++) { set(HX, y, T.DARKWALL); set(HX + 17, y, T.DARKWALL); }
  for (let x = HX + 7; x <= HX + 10; x++) set(x, HY + 14, T.DARKSTONE); // gate
  for (let y = HY + 1; y < HY + 14; y++) for (let x = HX + 1; x < HX + 17; x++) set(x, y, T.DARKSTONE);
  for (const [tx5, ty5] of [[HX + 2, HY + 4],[HX + 2, HY + 9],[HX + 14, HY + 4]]) set(tx5, ty5, T.TENT);
  for (const [fx4, fy4] of [[HX + 5, HY + 7],[HX + 12, HY + 10]]) set(fx4, fy4, T.CAMPFIRE);
  for (let x = HX + 7; x <= HX + 10; x++) for (let y = HY + 5; y <= HY + 8; y++) set(x, y, T.ALTAR);
  // path from the east road down to the Hollow Dawn gate
  for (let y = 22; y < HY + 14; y++) for (let x = 118; x <= 119; x++) if (get(x, y) === T.PINE) set(x, y, T.PATH);

  // ================= CULT OF THE SILENT VEIL (far north-west mountains) =================
  // Silent monks; they take the grieving who no longer speak.
  const VX = 8, VY = 6;
  for (let x = VX; x < VX + 16; x++) { set(x, VY, T.DARKWALL); set(x, VY + 13, T.DARKWALL); }
  for (let y = VY; y < VY + 14; y++) { set(VX, y, T.DARKWALL); set(VX + 15, y, T.DARKWALL); }
  for (let x = VX + 6; x <= VX + 9; x++) set(x, VY + 13, T.DARKSTONE);
  for (let y = VY + 1; y < VY + 13; y++) for (let x = VX + 1; x < VX + 15; x++) set(x, y, T.DARKSTONE);
  for (const [tx6, ty6] of [[VX + 2, VY + 4],[VX + 12, VY + 8]]) set(tx6, ty6, T.TENT);
  for (const [fx5, fy5] of [[VX + 4, VY + 10],[VX + 11, VY + 4]]) set(fx5, fy5, T.CAMPFIRE);
  for (let x = VX + 6; x <= VX + 9; x++) for (let y = VY + 5; y <= VY + 7; y++) set(x, y, T.ALTAR);
  // path from the west badlands up to the Silent Veil gate
  for (let x = 5; x <= VX + 7; x++) if (get(x, 20) === T.PINE || get(x, 20) === T.GRASS) set(x, 20, T.PATH);

  // ================= SOUTH FARMLAND (y > 66) =================
  // Wheat fields with fence rows and a well, south of town.
  for (let y = 70; y < 108; y++) for (let x = 10; x < 80; x++) {
    const fieldRow = Math.floor((y - 70) / 5);
    const inField = (x % 12 > 2) && fieldRow % 2 === 0;
    if (inField) set(x, y, T.WHEAT);
    else if ((x * 3 + y * 5) % 11 === 0) set(x, y, T.BUSH);
  }
  // farm fence rows between fields
  for (let y = 74; y < 108; y += 5) for (let x = 12; x < 80; x += 1) if (Math.random !== undefined && (x % 14 !== 0)) set(x, y, T.FENCE);
  // farm well & path down from town
  set(40, 88, T.WELL);
  for (let y = 55; y < 88; y++) set(40, y, T.PATH);
  for (let y = 55; y < 88; y++) set(41, y, T.PATH);
  // an abandoned hut on the farm
  for (let x = 60; x <= 64; x++) for (let y = 92; y <= 95; y++) set(x, y, T.HUT);
  set(62, 95, T.DOOR);

  // ================= WEST BADLANDS (x < 5 area extension) =================
  // rocky scrub west of town, x 0..21, y 20..108
  for (let y = 20; y < 108; y++) for (let x = 5; x < 21; x++) {
    const n = (x * 17 + y * 5) % 17;
    if (n === 0) set(x, y, T.ROCK);
    else if (n === 1) set(x, y, T.BONES);
    else if (n === 2) set(x, y, T.CACTUS);
  }
  // west path from town into the badlands
  for (let x = 5; x < 22; x++) { set(x, 36, T.PATH); set(x, 37, T.PATH); }

  // Trees scattered in park & outskirts
  const trees = [[33, 59],[48, 60],[33, 68],[48, 68],[30, 63],[51, 64],[8, 20],[8, 30],[88, 20],[88, 30],
                 [8, 48],[8, 60],[88, 48],[88, 60],[18, 50],[84, 52],[26, 8],[36, 4],[64, 4],[80, 16]];
  for (const [tx, ty] of trees) set(tx, ty, T.TREE);

  // Buildings occupy their tiles + doors + windows
  for (const b of buildings) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) set(x, y, T.BUILDING);
    const [dx, dy] = b.door; set(dx, dy, T.DOOR);
    // a couple windows on the front wall
    const wy = b.y + b.h - 1;
    if (b.x + 1 !== dx) set(b.x + 1, wy, T.WINDOW);
    if (b.x + b.w - 2 !== dx) set(b.x + b.w - 2, wy, T.WINDOW);
  }
  return m;
}

export function tileColor(t, x, y) {
  const n = (x * 7 + y * 13);
  switch (t) {
    case T.ROAD: return P.road;
    case T.ROADLINE: return P.road;
    case T.SIDEWALK: return P.sidewalk;
    case T.GRASS: return P.grass;
    case T.GRASS_TUFT: return P.grass;
    case T.FLOWER: return P.grass; // flowers are drawn as tiny dots on top, not a full square
    case T.DIRT: return P.dirt;
    case T.WATER: return n % 4 === 0 ? P.waterDark : P.water;
    case T.BUILDING: return P.woodDark;
    case T.DOOR: return P.wood;
    case T.TREE: return P.grassDark;
    case T.CRACK: return null; // drawn as thin lines over base tile
    case T.PLANKS: return P.wood;
    case T.RUBBLE: return P.dirt;
    case T.WINDOW: return P.glass;
    case T.SIGN: return P.neon;
    case T.FENCE: return P.woodDark;
    case T.CROSSWALK: return '#b8b0a0';
    case T.CRATE: return P.wood;
    case T.BARREL: return P.brick;
    case T.LAMP: return P.sidewalk;
    case T.BUSH: return P.grassDark;
    case T.STALL: return P.neonDark;
    case T.GRAVEL: return P.dirtDark;
    case T.PINE: return '#3d4a24';
    case T.PATH: return P.dirt;
    case T.DARKSTONE: return '#4a4448';
    case T.DARKWALL: return '#38333a';
    case T.CAMPFIRE: return 'rgba(40,30,20,0)'; // drawn as a glowing prop instead
    case T.TENT: return '#6a5a7a';
    case T.ALTAR: return '#5a4a5a';
    case T.BRIDGE: return P.wood;
    case T.DEEPTREE: return '#2d3a1a';
    case T.SHRINE: return P.sidewalk;
    case T.VEILGATE: return '#7a5aa0';
    case T.WHEAT: return '#c8a850';
    case T.WELL: return P.sidewalkDk;
    case T.ROCK: return P.sidewalkDk;
    case T.CACTUS: return '#5a7a3a';
    case T.BONES: return '#d8d0c0';
    case T.HUT: return P.woodDark;
    default: return P.dirt;
  }
}
export { T };
