(function () {
  'use strict';
  const E = typeof module !== 'undefined' && module.exports ? require('../engine.js') : globalThis.AugustEngine;
  let checks = 0;
  function assert(condition, label) { checks++; if (!condition) throw new Error(label); }
  function equal(a, b, label) { assert(JSON.stringify(a) === JSON.stringify(b), label); }
  let seed = 724;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const clone = value => JSON.parse(JSON.stringify(value));
  for (const mode of Object.keys(E.MODES)) {
    for (const portrait of [false, true]) {
      const s = E.create(1, mode, portrait, random);
      assert(E.valid(s, 1, mode, portrait), 'New state valid');
      assert(s.tiles.length === {simple:12, easy:48, detailed:108}[mode], 'Three square grid sizes');
      equal([s.cols, s.rows], E.dimensions(mode, portrait), 'Portrait dimensions');
      assert(new Set(s.tray).size === s.tiles.length, 'All tiles exactly once');
      // A 12-tile random round need not contain every orientation. Test the
      // distribution over several rounds rather than imposing a shuffle quota.
      const samples = Array.from({length:16}, () => E.create(1, mode, portrait, random)).flatMap(round => round.tiles);
      assert(new Set(samples.map(t => t.rotation)).size === 4, 'Four random rotations across rounds');
      assert(new Set(samples.map(t => t.flipped)).size === 2, 'Both mirror orientations across rounds');
      for (let turn = 0; turn < 1600; turn++) {
        const id = Math.floor(random() * s.tiles.length), cell = Math.floor(random() * s.tiles.length);
        const before = clone(s), action = Math.floor(random() * 4);
        if (action === 0) E.place(s, id, cell);
        if (action === 1) E.orient(s, id, 'rotate');
        if (action === 2) E.orient(s, id, 'flip');
        if (action === 3) E.returnTile(s, id);
        assert(E.valid(s, 1, mode, portrait), 'Random operation preserves invariants');
        before.tiles.forEach((tile, index) => {
          if (tile.locked) equal([s.tiles[index], s.board[index]], [tile, index], 'Locked tiles immutable');
        });
      }
      // Solve every tile via the public API, including orientation corrections on the board.
      for (let id = 0; id < s.tiles.length; id++) {
        if (s.tiles[id].locked) continue;
        E.place(s, id, id);
        if (s.tiles[id].flipped) E.orient(s, id, 'flip');
        for (let i = 0; s.tiles[id].rotation && i < 4; i++) E.orient(s, id, 'rotate');
        assert(s.tiles[id].locked, 'Exact location and orientation locks');
        assert(E.valid(s, 1, mode, portrait), 'Valid during complete solve');
      }
      equal(E.count(s), s.tiles.length, 'Completion');
      equal(s.tray, [], 'No tray tiles after completion');
      assert(E.valid(clone(s), 1, mode, portrait), 'Save round trip');
      const frozen = clone(s);
      E.place(s, 0, 1); E.orient(s, 0, 'rotate'); E.orient(s, 0, 'flip'); E.returnTile(s, 0);
      equal(s, frozen, 'No operation changes solved game');
    }
  }
  // D4 transformations: reflection must be horizontal in screen coordinates.
  function point(tile, x, y) {
    if (tile.flipped) x = -x;
    for (let i = 0; i < tile.rotation; i++) [x, y] = [-y, x];
    return [x || 0, y || 0];
  }
  for (let rotation = 0; rotation < 4; rotation++) {
    for (const flipped of [false, true]) {
      const s = E.create(1, 'easy', false, random), tile = s.tiles[0];
      tile.rotation = rotation; tile.flipped = flipped;
      const original = clone(tile), p = point(tile, 2, 3);
      E.orient(s, 0, 'flip');
      equal(point(tile, 2, 3), [-p[0], p[1]], 'Screen horizontal reflection at every rotation');
      E.orient(s, 0, 'flip'); equal(tile, original, 'Two mirrors restore');
      for (let i = 0; i < 4; i++) E.orient(s, 0, 'rotate');
      equal(tile, original, 'Four turns restore');
    }
  }
  const s = E.create(1, 'easy', false, random);
  s.tiles.forEach(t => { t.rotation = 1; t.flipped = false; });
  E.place(s, 0, 1); E.place(s, 1, 2); E.place(s, 0, 2);
  equal([s.board[1], s.board[2]], [1, 0], 'Board swap');
  E.place(s, 2, 2);
  assert(s.tray.includes(0) && !s.tray.includes(2), 'Tray displacement');
  assert(E.returnTile(s, 2).changed && s.tray.includes(2), 'Return from board');
  const dual = E.create(1, 'easy', false, random);
  for (const id of [0, 1]) { dual.tiles[id].rotation = 0; dual.tiles[id].flipped = false; }
  E.place(dual, 0, 1); E.place(dual, 1, 0);
  equal(E.place(dual, 0, 0).locked.sort(), [0, 1], 'Swap can lock both tiles');
  for (const invalid of [null, {}, [], {...s, moves: -1}, {...s, moves: Infinity}, {...s, board: [null]}, {...s, tray: [0, 0]}, {...s, cols: 4}, {...s, art: 9}, {...s, mode: 'unknown'}]) {
    assert(!E.valid(invalid, 1, 'easy'), 'Invalid save rejected');
  }
  const bad = clone(s); bad.tiles[0].locked = true;
  assert(!E.valid(bad, 1, 'easy'), 'Forged lock rejected');
  const original = clone(s);
  for (const id of [-1, 500, .5, null, undefined]) E.place(s, id, 0);
  for (const cell of [-1, 500, .5, null, undefined]) E.place(s, 0, cell);
  equal(s, original, 'Invalid actions harmless');
  function groupState() {
    const state = E.create(1, 'easy', false, random);
    state.tiles.forEach(tile => { tile.rotation = 1; tile.flipped = false; });
    return state;
  }
  const group = groupState();
  E.place(group, 10, 0); E.place(group, 11, 1); E.place(group, 20, 2);
  const rotations = [group.tiles[10].rotation, group.tiles[11].rotation];
  assert(E.placeGroup(group, [10, 11], 1).changed, 'Move board group with overlap');
  equal(group.board.slice(0, 3), [null, 10, 11], 'Relative positions preserved');
  assert(group.tray.includes(20), 'Group displacement goes to tray');
  equal([group.tiles[10].rotation, group.tiles[11].rotation], rotations, 'Group does not change orientation');
  assert(E.valid(group, 1, 'easy'), 'Group overlap state valid');
  const beforeEdge = clone(group);
  assert(E.placeGroup(group, [10, 11], 7).error === 'bounds', 'No row wrapping for board group');
  equal(group, beforeEdge, 'Out-of-bounds group is atomic');
  E.placeGroup(group, [10, 11], 17, 11);
  equal([group.board[16], group.board[17]], [10, 11], 'Arbitrary dragged tile is group anchor');
  assert(E.returnGroup(group, [10, 11]).changed && group.tray.includes(10) && group.tray.includes(11), 'Return board group');
  const trayGroup = groupState();
  assert(E.placeGroup(trayGroup, [10, 11, 12], 7).changed, 'Tray group placed in chosen order, row by row');
  equal(trayGroup.board.slice(7, 10), [10, 11, 12], 'Tray order preserved');
  const block = groupState();
  block.tiles[0].rotation = 0; E.place(block, 0, 0);
  const frozenBlock = clone(block);
  assert(E.placeGroup(block, [10, 11], 0).error === 'locked', 'Locked destination blocks whole group');
  equal(block, frozenBlock, 'Locked destination does not partially move group');
  const solvedGroup = groupState();
  for (const id of [0, 1]) solvedGroup.tiles[id].rotation = 0;
  equal(E.placeGroup(solvedGroup, [0, 1], 0).locked, [0, 1], 'Several correct tiles lock together');
  const frozenSolved = clone(solvedGroup);
  assert(!E.returnGroup(solvedGroup, [0, 1]).changed, 'Locked group cannot return');
  equal(solvedGroup, frozenSolved, 'Locked group unchanged');
  for (const ids of [[], [2,2], [-1,4], null, undefined]) {
    assert(!E.placeGroup(group, ids, 0).changed, 'Invalid group rejected safely');
  }
  for (let turn = 0; turn < 2000; turn++) {
    const picks = E.shuffle(trayGroup.tray, random).slice(0, 1 + Math.floor(random() * 5));
    E.placeGroup(trayGroup, picks, Math.floor(random() * trayGroup.board.length));
    const boardIds = E.shuffle(trayGroup.board.filter(id => id !== null && !trayGroup.tiles[id].locked), random).slice(0, 4);
    if (random() < .5) E.returnGroup(trayGroup, boardIds);
    else E.placeGroup(trayGroup, boardIds, Math.floor(random() * trayGroup.board.length));
    assert(E.valid(trayGroup, 1, 'easy'), 'Random group operations preserve uniqueness and locks');
  }
  globalThis.AugustEngineTests = {passed: true, checks};
  if (typeof console !== 'undefined') console.log(`PASS: ${checks} engine assertions; 6,400 random operations and four full solves.`);
})();
