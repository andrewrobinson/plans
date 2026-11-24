// The fold-out console (model/bench_wall.js's drawFoldOut()): the bench's
// other kind, whose top folds out into a table, base cupboards either side
// of it, and the TV over its middle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFlat, DEFAULT_CONFIGURATION } from '../../flat_model.js';

// The default configuration with the bench on as the fold-out, the TV on,
// and `edit` made to it
function withFoldOut(edit = () => {}) {
  const configuration = structuredClone(DEFAULT_CONFIGURATION);
  configuration.pieces.billy.in.livingRoom.on = false;
  configuration.pieces.bench.in.livingRoom.on = true;
  configuration.pieces.bench.design.kind = 'foldOut';
  configuration.pieces.tv.in.livingRoom.on = true;
  edit(configuration);
  return buildFlat(configuration);
}

test('folded, it starts 1500 long and 375 deep, its top up to 775 with 25 timber', () => {
  const { description } = withFoldOut();
  assert.match(description, /A fold-out console on the back wall, 1500 long, 375 deep and 725 high under its top/);
  assert.match(description, /Folded: its top's two 25 layers on the bench, up to 775; opened, a table 1500 × 750 at 750\./);
});

test('opened, it reaches out into the room as a table at 750', () => {
  const { description } = withFoldOut(c => { c.pieces.bench.in.livingRoom.open = true; });
  assert.match(description, /unfolded to a table 1500 long and 750 wide at 750, reaching 1687.5 out from the back wall/);
});

test('thicker timber lowers the bench, so the table stays at 750', () => {
  const { description } = withFoldOut(c => { c.pieces.bench.design.foldOut.timber = 40; });
  assert.match(description, /375 deep and 710 high under its top/);
  assert.match(description, /up to 790; opened, a table 1500 × 750 at 750/);
});

test('the TV goes over its middle, wherever it\'s slid to', () => {
  const { description } = withFoldOut(c => { c.pieces.bench.in.livingRoom.foldOutAt = 2000; });
  assert.match(description, /its middle 2000 from the left wall/);
  assert.match(description, /TV \(1680 × 960\), centred over the fold-out console/);
});

test('base cupboards fill the run either side, none where it\'s under 200', () => {
  const both = withFoldOut().description;
  assert.match(both, /Base cupboards 375 deep, level with its folded top, fill the bench's run: \d+ on its left and \d+ on its right\./);
  const slidRight = withFoldOut(c => { c.pieces.bench.in.livingRoom.foldOutAt = 3838; }).description;   // as far right as it goes
  assert.match(slidRight, /fill the bench's run: \d+ on its left\./);
});

test('either side\'s cupboards can be left out', () => {
  const noLeft = withFoldOut(c => { c.pieces.bench.design.foldOut.cupboardsLeft = false; }).description;
  assert.match(noLeft, /fill the bench's run: \d+ on its right\./);
  const neither = withFoldOut(c => Object.assign(c.pieces.bench.design.foldOut, { cupboardsLeft: false, cupboardsRight: false })).description;
  assert.match(neither, /No base cupboards beside it\./);
});

test('the plain bench is as it was', () => {
  const configuration = structuredClone(DEFAULT_CONFIGURATION);
  configuration.pieces.billy.in.livingRoom.on = false;
  configuration.pieces.bench.in.livingRoom.on = true;
  assert.doesNotMatch(buildFlat(configuration).description, /fold-out/);
});
