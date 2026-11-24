// The living room's back wall (a piece of flat_model.js): the bench and the
// TV and shelves above it, the base cupboards, the pieces that stand along
// the wall in its place (Billy, the pine cupboard, the daybed) and the
// daybed's TV.
import * as THREE from 'three';
import { MM, box } from '../kit/floor_kit.js';
import { optionOf, DOOR_GAP, PLINTH, baseDoorCount } from '../corner_cupboard.js';
import { bookcase } from '../bookcase.js';
import { BILLY_CHEST, billy, billySizes, billyChest } from '../billy.js';
import { daybed } from '../daybed.js';
import { DESK_DAYBED, deskDaybed, bedMiddle } from '../desk_daybed.js';
import { pineCupboard } from '../other_room.js';
import { ROOM_WIDTH, CEILING_HEIGHT } from '../floor.js';
import { config, cupboardSettings, drawn, inLivingRoom } from './state.js';
import { cupboard } from './cupboards.js';
import { benchMat, carcassMat, doorMat, handleMat, oakMat, screenMat, shelfMat, tvMat } from './materials.js';
import { clamp, turnPiece } from '../kit/units_kit.js';

// ---------------------------------------------------------------------------
// Above the bench, on the clear back wall from x0 to W: nothing, three
// shelves, a TV, or a TV with shelves either side. Each option's clearFrom()
// gives x0, where its cupboards above the bench end (benchFrom() is where the
// bench itself starts). Returns a sentence for
// the summary.
// ---------------------------------------------------------------------------
const SHELF_T = 25, TV_GAP = 150;
// Standard TV sizes in inches, with each TV's overall width and height in mm,
// from LG UK's size guide (lg.com/uk, "How to measure and read TV sizes").
// The slider steps through them; 75" (1680 x 960) to start with.
// The shelves above the bench (aboveBench.design.what), by their word:
// none, three right across (round the TV while it's on), or one at the top
const ABOVE_BENCH = ['nothing', 'shelves', 'topShelf'];
// The TV's a piece of its own (pieces.tv, the user's, 24 Oct 2026), so
// what's above the bench is its shelves and, while the bench and the TV are
// both there, the TV: as one word, as it was before ('tv' alone, 'tvAndShelves',
// 'tvAndTopShelf'), which the layout and the dimensions go by
export const tvOn = () => config.pieces.tv.in.livingRoom.on;
const WITH_TV = { nothing: 'tv', shelves: 'tvAndShelves', topShelf: 'tvAndTopShelf' };
export const aboveNow = () => {
  const { what } = config.pieces.aboveBench.design;
  return tvOn() && benchDrawn() ? WITH_TV[what] : what;
};
export const aboveHasTv = what => what.startsWith('tv');
export const aboveHasShelves = what => what !== 'nothing' && what !== 'tv';
const TV_SIZES = [[32, 720, 440], [40, 900, 500], [42, 930, 540], [43, 970, 570], [48, 1070, 620],
  [50, 1120, 650], [55, 1230, 710], [60, 1340, 770], [65, 1450, 830], [70, 1570, 910], [75, 1680, 960],
  [77, 1710, 980], [83, 1840, 1050], [85, 1890, 1080], [86, 1930, 1110]];
// The TV's width and height, and heights above the bench, set from the TV
// size and BENCH by benchHeights(). With
// the bench at 780 and a 65" TV: shelves at 1200, 1550, 1900; the TV from 1100
// to 1930; with the TV, a bottom shelf at 1000 under it and a top one at 2080
// over it, both right across, and a middle one at 1550 beside it. A TV over
// 65" pushes the top shelf up to keep it 150 clear, and if that leaves under
// 60 below the ceiling there's no top shelf.
let TV_W, TV_H, SHELF_TOPS, TV_BOTTOM, TV_SHELF_TOPS, TV_MIDDLE_SHELF;
function benchHeights() {
  const BENCH = benchTop();
  [, TV_W, TV_H] = TV_SIZES.find(([inches]) => inches === config.pieces.tv.design.inches);
  SHELF_TOPS = [BENCH + 420, BENCH + 770, BENCH + 1120];
  TV_BOTTOM = BENCH + 320;
  const top = Math.max(BENCH + 1300, TV_BOTTOM + TV_H + TV_GAP);
  TV_SHELF_TOPS = [BENCH + 220, ...(top <= CEILING_HEIGHT - 60 ? [top] : [])];
  TV_MIDDLE_SHELF = BENCH + 770;
}

function shelves(x0, x1, g, tops = SHELF_TOPS) {
  for (const top of tops) box({ from: [x0, 0, top - SHELF_T], to: [x1, config.pieces.aboveBench.design.shelfDepth, top] }, shelfMat, g);
}


// The TV on the back wall, its middle at x along it and its bottom that
// high: its case 50 deep and its screen, 15 in from its edges; drawn.tvAt there
// The TV drawn in a group of its own (drawn.tv), so it can be picked out:
// its middle `middle` along the back wall, its bottom `bottom` off the floor
function drawTv(middle, bottom, g) {
  const tx = middle - TV_W / 2, tv = new THREE.Group();
  drawn.tvAt = [middle, 0, bottom + TV_H / 2];
  box({ from: [tx, 0, bottom], to: [tx + TV_W, 50, bottom + TV_H] }, tvMat, tv);
  box({ from: [tx + 15, 50, bottom + 15], to: [tx + TV_W - 15, 52, bottom + TV_H - 15] }, screenMat, tv, false);
  g.add(tv);
  drawn.tv = tv;
}
// "a 75"" or "an 85"", for the summary
const tvWords = inches => `${String(inches).startsWith('8') ? 'an' : 'a'} ${inches}"`;

// ---------------------------------------------------------------------------
// The TV, a piece of its own: where it goes on its own, over the bench
// (centred on the clear wall, TV_BOTTOM up), else over the daybed against
// the back wall, else on the clear wall as over the bench; or where it's
// been put (along and bottom, either or both). x0: where the back wall's
// clear from. { middle, bottom, how }: how it got there, 'bench', 'daybed',
// 'wall' or 'moved'
// ---------------------------------------------------------------------------
function tvSpot(x0) {
  const onWall = { middle: (x0 + wallEnd()) / 2, bottom: TV_BOTTOM };
  // (over the fold-out console's middle while it's the bench)
  const overBench = foldOutOn() ? { ...onWall, middle: foldOutMiddleNow() } : onWall;
  const daybed = daybedTv();
  // (over the daybed only while it's on: off, its place is the wall's, as the sofa's centred on it)
  const auto = benchDrawn() ? { ...overBench, how: 'bench' } : tvOn() && 'middle' in daybed ? { ...daybed, how: 'daybed' } : { ...onWall, how: 'wall' };
  const { along, bottom } = config.pieces.tv.in.livingRoom;
  if (along === null && bottom === null) return auto;
  return { middle: along ?? auto.middle, bottom: bottom ?? auto.bottom, how: 'moved' };
}
// Where the TV is with the settings as they are now, for its sliders
export const tvSpotNow = () => tvSpot(wallClearFrom(optionOf(config.pieces.cornerCupboard.design.option)));
// The TV's over the daybed (where the speakers there go either side of it)
export const daybedTvShown = () => tvOn() && tvSpot(0).how === 'daybed';
// Drawn, if it's on, unless over the bench, where the bench's shelves are
// laid out round it and say it (benchWallItems()). Returns a sentence for
// the summary
function tvPiece(tv, x0, g) {
  if (!tvOn() || tv.how === 'bench') return '';
  drawTv(tv.middle, tv.bottom, g);
  const what = `${tvWords(config.pieces.tv.design.inches)} TV (${TV_W} × ${TV_H})`, height = `from ${tv.bottom} to ${tv.bottom + TV_H}`;
  if (tv.how === 'daybed') return ` Above the daybed: ${what}, centred on its bed, ${height}.`;
  if (tv.how === 'wall') return ` On the back wall: ${what}, centred on the ${wallEnd() - x0} of clear wall, ${height}.`;
  return ` On the back wall: ${what}, its middle ${Math.round(tv.middle)} from the left wall, ${height}.`;
}

function benchWall(x0, g, tv) {
  const { shelfDepth } = config.pieces.aboveBench.design, above = aboveNow(), { R } = config.pieces.cornerCupboard.design;
  const span = wallEnd() - x0;
  if (above === 'nothing' || span <= 0) return '';                         // nothing, or no bench (the current room)
  return benchWallItems(x0, span, g, tv) +
    (shelfDepth > R && above !== 'tv' ? ` The shelves stand ${shelfDepth - R} proud of the ${R}-deep bench.` : '');
}

// Above the bench: its shelves, and the TV while it's on, the shelves laid
// out round it. Over the bench by itself, the TV's drawn here, centred on
// the clear wall if it fits; put somewhere else, it's drawn as a piece
// (tvPiece()) and the shelves beside it still keep TV_GAP clear of it
function benchWallItems(x0, span, g, tv) {
  const { shelfDepth } = config.pieces.aboveBench.design, above = aboveNow(), inches = config.pieces.tv.design.inches;
  if (above === 'shelves') {
    shelves(x0, wallEnd(), g);
    return ` Above the bench: three ${shelfDepth}-deep shelves, ${span} long, at ${SHELF_TOPS.join(', ')}.`;
  }
  const [below, over] = TV_SHELF_TOPS;
  if (above === 'topShelf') {
    if (!over) return ` Above the bench: no room for a top shelf: it would be within 60 of the ceiling.`;
    shelves(x0, wallEnd(), g, [over]);
    return ` Above the bench: a ${shelfDepth}-deep shelf right across, ${span} long, at ${over}.`;
  }
  const own = tv.how === 'bench';
  if (own && span < TV_W + 20) {                                 // the TV doesn't fit beside the cupboards
    const none = ` Above the bench: no room for the ${inches}" TV, ${TV_W} wide, only ${span} of clear wall.`;
    if (above === 'tv') return none;
    const tops = above === 'tvAndTopShelf' ? TV_SHELF_TOPS.slice(1) : TV_SHELF_TOPS;
    if (!tops.length) return none;
    shelves(x0, wallEnd(), g, tops);
    return none + ` ${shelfDepth}-deep shelves right across, ${span} long, at ${tops.join(' and ')}.`;
  }
  if (own) drawTv(tv.middle, tv.bottom, g);                      // centred on the clear wall
  const centred = foldOutOn() ? 'centred over the fold-out console' : `centred on the ${span} of clear wall`;
  const tvText = own ? ` Above the bench: ${tvWords(inches)} TV (${TV_W} × ${TV_H}), ${centred}, from ${TV_BOTTOM} to ${TV_BOTTOM + TV_H}.` : '';
  const shelvesText = own ? '' : ' Above the bench:';
  const noTop = ` No room for a shelf above it: it would be within 60 of the ceiling.`;
  if (above === 'tv') return tvText;
  if (above === 'tvAndTopShelf') {
    if (!over) return tvText + noTop;
    shelves(x0, wallEnd(), g, [over]);
    return tvText + `${shelvesText} A ${shelfDepth}-deep shelf right across above it, ${span} long, at ${over}.`;
  }
  shelves(x0, wallEnd(), g, TV_SHELF_TOPS);
  const shelfText = over
    ? `${shelvesText} ${shelfDepth}-deep shelves right across, ${span} long, below it at ${below} and above it at ${over}.`
    : `${shelvesText} A ${shelfDepth}-deep shelf right across below it, ${span} long, at ${below}.` + noTop;
  // A middle shelf each side of the TV, TV_GAP clear of it, where there's room
  const left = Math.floor(tv.middle - TV_W / 2 - TV_GAP - x0), right = Math.floor(wallEnd() - (tv.middle + TV_W / 2 + TV_GAP));
  if (left < 200 && right < 200) return tvText + shelfText + ` No room for a middle shelf beside it: only ${Math.max(Math.min(left, right), 0)} each side.`;
  if (left >= 200) shelves(x0, x0 + left, g, [TV_MIDDLE_SHELF]);
  if (right >= 200) shelves(wallEnd() - right, wallEnd(), g, [TV_MIDDLE_SHELF]);
  if (left === right) return tvText + shelfText + ` A middle shelf at ${TV_MIDDLE_SHELF} either side, ${left} long, ${TV_GAP} clear of the TV.`;
  const sides = [left >= 200 ? `${left} long on its left` : '', right >= 200 ? `${right} long on its right` : ''].filter(Boolean).join(' and ');
  return tvText + shelfText + ` A middle shelf at ${TV_MIDDLE_SHELF}, ${sides}, ${TV_GAP} clear of the TV.`;
}


// ---------------------------------------------------------------------------
// The bench's base cupboards (option 9's), drawn by drawBench()
// ---------------------------------------------------------------------------
const TOP_T = 30;                                               // the bench top's thickness (chosen)

const PLINTH_SET_BACK = 60;                                     // the plinth's set back under the doors (chosen)

// Base cupboards along the back wall from x0 to x1, `depth` deep, their oak
// top at `top`: a recessed plinth and doors about 450 wide hinged in
// pairs. Option 9's along the whole bench (R deep, BENCH high), and the
// fold-out console's either side of it. Returns how many doors.
function baseCupboards(x0, x1, depth, top, g) {
  const { BOARD } = config.pieces.cornerCupboard.design, under = top - TOP_T;
  box({ from: [x0, 0, PLINTH], to: [x1, depth - BOARD, under] }, carcassMat, g);   // carcass behind the doors
  box({ from: [x0, 0, 0], to: [x1, depth - PLINTH_SET_BACK, PLINTH] }, carcassMat, g);
  box({ from: [x0, 0, under], to: [x1, depth, top] }, oakMat, g);
  const span = x1 - x0;
  const n = baseDoorCount(span);
  const w = (span - DOOR_GAP * (n + 1)) / n;
  for (let k = 0; k < n; k++) {
    const d0 = x0 + DOOR_GAP + k * (w + DOOR_GAP);
    box({ from: [d0, depth - BOARD, PLINTH + DOOR_GAP], to: [d0 + w, depth, under - DOOR_GAP] }, doorMat, g);
    // Doors open in pairs, so handles sit by the edges that meet
    const hx = k % 2 === 0 ? d0 + w - 40 : d0 + 20;
    box({ from: [hx, depth, under - 180], to: [hx + 20, depth + 22, under - 40] }, handleMat, g, false);
  }
  return n;
}

// ---------------------------------------------------------------------------
// The fold-out console (the user's, 24 Nov 2026, from a reel of a TV bench
// whose top swings out into a table): a bench `length` long and `depth`
// deep whose top, two layers of timber hinged like a book, lies folded on
// it. Opened, the top pivots a quarter turn on the bench's middle and
// slides out into the room, its near end at the pivot, and unfolds to
// twice the depth: a table `length` long and 2 × `depth` wide, at
// FOLD_OUT_TABLE_TOP, on two legs that fold down at its far end. Base
// cupboards fill the bench's run either side of it, level with its folded
// top, on each side where they're switched on.
// ---------------------------------------------------------------------------
const BENCH_KINDS = ['plain', 'foldOut'];
// The table's top when open, for eating at and working at: dining tables
// and desks are 720 to 760 (chosen, 24 Nov 2026). The bench under it is
// that less the timber, so thicker timber makes a lower bench
const FOLD_OUT_TABLE_TOP = 750;
const FOLD_OUT_LEG = 40;                                         // the folding legs' section, square (chosen)
const FOLD_OUT_LEG_IN = 30;                                      // and how far in from the table's corners (chosen)
// Less than this either side of the console and there's no cupboard there (chosen: under a 200 door)
const BASE_CUPBOARD_LEAST = 200;

export const foldOutOn = () => config.pieces.bench.design.kind === 'foldOut';
// The bench's top, folded: the timber's two layers on the bench under it
const foldOutFolded = () => FOLD_OUT_TABLE_TOP + config.pieces.bench.design.foldOut.timber;
// The bench's top and its depth from the back wall, whichever kind it is:
// what stands on it and in front of it, and the TV over it, go by these
export const benchTop = () => (foldOutOn() ? foldOutFolded() : config.pieces.bench.design.height);
export const benchFront = () => (foldOutOn() ? config.pieces.bench.design.foldOut.depth : config.pieces.cornerCupboard.design.R);

// Where the console's middle is: where it's been slid to, else centred on
// the bench's run from `from`; held within the run (its left end wins if
// the run's shorter than it)
function foldOutMiddle(from) {
  const { length } = config.pieces.bench.design.foldOut, set = config.pieces.bench.in.livingRoom.foldOutAt;
  const middle = set ?? (from + wallEnd()) / 2;
  return clamp(middle, from + length / 2, wallEnd() - length / 2);
}
// The same with the settings as they are now, for its slider
export const foldOutMiddleNow = () => foldOutMiddle(benchStart(optionOf(config.pieces.cornerCupboard.design.option)));
// The range its middle can slide over, for its slider
export function foldOutSlideRange() {
  const from = benchStart(optionOf(config.pieces.cornerCupboard.design.option)), half = config.pieces.bench.design.foldOut.length / 2;
  return [Math.ceil(from + half), Math.max(Math.ceil(from + half), Math.floor(wallEnd() - half))];
}

// Drawn from `from` (where the bench starts) to the end of the wall, into
// the bench's group. Returns a sentence for the summary
function drawFoldOut(from, g) {
  const { length, depth, timber } = config.pieces.bench.design.foldOut, { open } = config.pieces.bench.in.livingRoom;
  const middle = foldOutMiddle(from), x0 = middle - length / 2, x1 = middle + length / 2, under = FOLD_OUT_TABLE_TOP - timber;
  box({ from: [x0, 0, 0], to: [x1, depth, under] }, benchMat, g);
  const left = x0 - from, right = wallEnd() - x1;
  if (cupboardsOn('Left', left)) baseCupboards(from, x0, depth, foldOutFolded(), g);
  if (cupboardsOn('Right', right)) baseCupboards(x1, wallEnd(), depth, foldOutFolded(), g);
  if (open) drawFoldOutTable(middle, g);
  else {
    box({ from: [x0, 0, under], to: [x1, depth, FOLD_OUT_TABLE_TOP] }, oakMat, g);                 // the top's lower layer
    box({ from: [x0, 0, FOLD_OUT_TABLE_TOP], to: [x1, depth, foldOutFolded()] }, oakMat, g);        // and its upper, folded over it
  }
  return foldOutText({ middle, left, right, under });
}
// Base cupboards on the console's 'Left' or 'Right', with `span` of the run
// there: while they're switched on and there's room
const cupboardsOn = (side, span) => config.pieces.bench.design.foldOut[`cupboards${side}`] && span >= BASE_CUPBOARD_LEAST;
// Opened: pivoted on the bench's middle, slid out and unfolded, on its legs
function drawFoldOutTable(middle, g) {
  const { length, depth, timber } = config.pieces.bench.design.foldOut, under = FOLD_OUT_TABLE_TOP - timber;
  const near = depth / 2, far = near + length;                    // its ends, out from the back wall
  box({ from: [middle - depth, near, under], to: [middle + depth, far, FOLD_OUT_TABLE_TOP] }, oakMat, g);
  for (const side of [-1, 1]) {
    const x = middle + side * (depth - FOLD_OUT_LEG_IN - FOLD_OUT_LEG / 2);
    const y = far - FOLD_OUT_LEG_IN - FOLD_OUT_LEG;
    box({ from: [x - FOLD_OUT_LEG / 2, y, 0], to: [x + FOLD_OUT_LEG / 2, y + FOLD_OUT_LEG, under] }, oakMat, g);
  }
}
function foldOutText({ middle, left, right, under }) {
  const { length, depth, timber } = config.pieces.bench.design.foldOut, { open } = config.pieces.bench.in.livingRoom;
  const sides = [cupboardsOn('Left', left) ? `${Math.round(left)} on its left` : '', cupboardsOn('Right', right) ? `${Math.round(right)} on its right` : ''].filter(Boolean);
  const cupboards = sides.length ? ` Base cupboards ${depth} deep, level with its folded top, fill the bench's run: ${sides.join(' and ')}.` : ' No base cupboards beside it.';
  const how = open
    ? `Opened: its top pivoted on the bench's middle and slid out into the room, unfolded to a table ${length} long and ${2 * depth} wide at ${FOLD_OUT_TABLE_TOP}, reaching ${depth / 2 + length} out from the back wall, on two folding legs at its far end.`
    : `Folded: its top's two ${timber} layers on the bench, up to ${foldOutFolded()}; opened, a table ${length} × ${2 * depth} at ${FOLD_OUT_TABLE_TOP}.`;
  return ` A fold-out console on the back wall, ${length} long, ${depth} deep and ${under} high under its top, its middle ${Math.round(middle)} from the left wall. ${how}${cupboards}`;
}

// The pieces that can stand in the living room in place of the bench (the
// back wall's Bookshelf, Pine cupboard, Billy and BillyChest switches), the
// bedroom's at their bedroom sizes, Billy (standing or lying) and BillyChest
// at their own: its settings are inLivingRoom(key).on and .move,
// its controls `${key}On`, `${key}X` and so on. Where one stands: the middle
// of its back, room x and y, and how far it's turned, in quarter turns (as
// in the bedroom), which way it faces given in FACING. Each starts with its
// back to the back wall (`home`, from x0, where the clear wall starts): the
// bookcase centred on the clear wall, as the TV is, or against the
// cupboards if it's wider than that wall; the pine cupboard in the corner
// by the right-hand wall (chosen, 15 Oct 2026), the bookcase then centred
// on what's left, so the two can stand together; Billy and BillyChest
// against the cupboards, where the bench starts (asked for, 18 Oct 2026). Their
// sliders move them from there.
const BACK_WALL_PIECES = {
  bookshelf: {
    sizes: () => config.pieces.bookcase.design, draw: bookcase, name: "A bookcase like the bedroom's", short: 'the bookcase',
    home: (x0, w) => ({ x: Math.max(x0 + w / 2, (x0 + clearTo()) / 2), y: 0, turn: 0 }),
    homeText(x0, w) {
      const span = clearTo() - x0, beside = pineInCorner() ? ' beside the pine cupboard' : '';
      return w <= span ? `centred on the ${span} of clear wall${beside}` : `against the cupboards, ${w - span} wider than the ${span} of clear wall${beside}`;
    },
  },
  pine: {
    sizes: () => config.pieces.pineCupboard.design, draw: pineCupboard, name: "The bedroom's pine cupboard", short: 'the pine cupboard',
    home: (x0, w) => ({ x: wallEnd() - w / 2, y: 0, turn: 0 }),
    homeText: () => (rightCupboardOn() ? 'against the right-hand cupboard' : 'in the corner by the right-hand wall'),
  },
  billy: {
    sizes: () => billySizes(config.pieces.billy.in.livingRoom.lying), draw: () => billy(config.pieces.billy.in.livingRoom.lying), short: 'Billy',
    get name() { return config.pieces.billy.in.livingRoom.lying ? 'Billy, from the garage, lying on its long side' : 'Billy, from the garage'; },
    home: (x0, w) => ({ x: x0 + w / 2, y: 0, turn: 0 }),
    homeText: () => 'against the cupboards, where the bench starts',
  },
  billyChest: {
    sizes: () => BILLY_CHEST, draw: billyChest, name: 'BillyChest, from the garage', short: 'BillyChest',
    home: (x0, w) => ({ x: x0 + w / 2, y: 0, turn: 0 }),
    homeText: () => 'against the cupboards, where the bench starts',
  },
  deskDaybed: {
    sizes: () => DESK_DAYBED, draw: () => deskDaybed(config.pieces.deskDaybed.design.deskAt), short: 'the daybed',
    get name() { return `The daybed with a desk and bookcase, its desk at the ${config.pieces.deskDaybed.design.deskAt} end`; },
    home: (x0, w) => ({ x: x0 + w / 2, y: 0, turn: 0 }),
    homeText: () => 'against the cupboards, where the bench starts',
  },
};
// Where the bookcase's clear wall ends: at the right-hand wall, or at the
// pine cupboard while it's in the corner there, where it starts
const pineInCorner = () => config.pieces.pineCupboard.in.livingRoom.on && !config.pieces.pineCupboard.in.livingRoom.move;
const clearTo = () => (pineInCorner() ? wallEnd() - config.pieces.pineCupboard.design.w : wallEnd());
const BACK_WALL_KEYS = Object.keys(BACK_WALL_PIECES);
const FACING = { 0: 'the front wall', 90: 'the left wall', 180: 'the back wall', 270: 'the right wall' };
const onBackWall = () => BACK_WALL_KEYS.filter(key => inLivingRoom(key).on);
// The pine cupboard in the corner by the door, standing in for the corner
// cupboard there (route b in notes/PERMUTATIONS.md, 22 Oct 2026): moved, its back
// to the left wall (facing the right wall), no further from it than
// PINE_BY_DOOR_X. There it isn't in the bench's place: the bench, and what's
// above it, start past it
const PINE_BY_DOOR_X = 100;          // its back's furthest from the left wall, to count as against it (chosen: it stands 60 off)
const FACING_RIGHT_WALL = 270;
function pineByTheDoor() {
  const { on, move } = inLivingRoom('pine');
  return on && Boolean(move) && move.turn === FACING_RIGHT_WALL && move.x <= PINE_BY_DOOR_X;
}
// The back wall's pieces standing where the bench would be: in front of
// it while it's there, in its place while it isn't
const benchStandIns = () => onBackWall().filter(key => key !== 'pine' || !pineByTheDoor());
// Where the bench and the back wall above it end: at the right-hand wall,
// or at the right-hand cupboard while it's there, which takes the option's
// run along the back wall from that corner (asked for, 26 Oct 2026)
const rightCupboardOn = () => config.pieces.rightCupboard.in.livingRoom.on;
const wallEnd = () => ROOM_WIDTH - (rightCupboardOn() ? optionOf(config.pieces.cornerCupboard.design.option).clearFrom(cupboardSettings()) : 0);
// Past the pine cupboard by the door, if it's there
const pastPine = x => (pineByTheDoor() ? Math.max(x, inLivingRoom('pine').move.x + config.pieces.pineCupboard.design.d) : x);
// Where the bench starts, and where the back wall above it is clear from,
// for the option: past its cupboards, and past the pine cupboard by the door
const benchStart = option => pastPine(option.benchFrom(cupboardSettings()));
const wallClearFrom = option => pastPine(option.clearFrom(cupboardSettings()));
// The bench is drawn whenever it's on: it matters more than the pieces
// that once stood in its place and hid it (the user's, 24 Oct 2026)
const benchDrawn = () => config.pieces.bench.in.livingRoom.on;
// Where a piece stands: where it's been moved to, else its home against
// the back wall, or just in front of the bench while that's there (the
// bench is the cupboards' depth from the wall, R)
function spotOf(key) {
  const { move } = inLivingRoom(key);
  if (move) return move;
  const home = BACK_WALL_PIECES[key].home(optionOf(config.pieces.cornerCupboard.design.option).clearFrom(cupboardSettings()), BACK_WALL_PIECES[key].sizes().w);
  return benchDrawn() ? { ...home, y: home.y + benchFront() } : home;
}
// Draw one, clear of the bench wall from x0. Returns a sentence for the summary.
function pieceOnBenchWall(key, x0, g) {
  const { sizes, draw, name, homeText } = BACK_WALL_PIECES[key], { w, d, h } = sizes();
  const moved = inLivingRoom(key).move, { x, y, turn } = spotOf(key);
  const piece = draw({ w, d, h });                              // drawn with its back's middle at its origin, facing out
  piece.position.set(x * MM, 0, y * MM);
  turnPiece(piece, turn);
  g.add(piece);
  drawn.backWall[key] = piece;
  const named = `${name} (${w} wide, ${d} deep, ${h} high)`;
  if (key === 'pine' && pineByTheDoor()) return ` ${named} in the corner by the door, standing in for a corner cupboard: the middle of its back at x ${x}, y ${y}, facing ${FACING[turn]}.`;
  if (moved) return ` ${named}${benchDrawn() ? '' : ' in place of the bench'}, moved: the middle of its back at x ${x}, y ${y}, facing ${FACING[turn]}.`;
  return ` ${named} ${benchDrawn() ? 'in front of the bench' : 'on the back wall'}, ${homeText(x0, w)}.`;
}

// Over the daybed (asked for, 22 Oct 2026), where the TV goes on its own
// while the daybed stands with its back to the back wall and there's no
// bench: centred on its bed, its bottom TV_GAP clear of the daybed's top.
// { middle, bottom } along the back wall, or { missing } when it can't
function daybedTv() {
  const place = config.pieces.deskDaybed.in.livingRoom;
  if (!place.on) return { missing: 'no daybed' };
  const { x, y, turn } = spotOf('deskDaybed'), bottom = DESK_DAYBED.h + TV_GAP;
  if (y !== 0 || turn !== 0) return { missing: 'not against the back wall' };
  if (bottom + TV_H > CEILING_HEIGHT) return { missing: 'past the ceiling' };
  return { middle: x + bedMiddle(config.pieces.deskDaybed.design.deskAt), bottom };
}

// What the other pieces of the model use
export {
  ABOVE_BENCH, BACK_WALL_KEYS, BENCH_KINDS, FOLD_OUT_TABLE_TOP, drawFoldOut, BACK_WALL_PIECES, FACING, SHELF_T, SHELF_TOPS, TOP_T, TV_BOTTOM, TV_GAP, TV_H, 
  TV_MIDDLE_SHELF, TV_SHELF_TOPS, TV_SIZES, TV_W, baseCupboards, benchDrawn, benchHeights, benchStandIns, 
  benchStart, benchWall, onBackWall, pieceOnBenchWall, rightCupboardOn, shelves, spotOf, tvPiece, tvSpot, wallClearFrom, wallEnd
};
