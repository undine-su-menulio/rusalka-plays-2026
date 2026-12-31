(function (root) {
  'use strict';
  const MODES = {simple: [4, 3], easy: [8, 6], detailed: [12, 9]};
  const mod = n => ((n % 4) + 4) % 4;
  function shuffle(list, random = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function dimensions(mode, portrait = false) {
    const pair = MODES[mode];
    return pair && (portrait ? pair.slice().reverse() : pair.slice());
  }
  function create(art, mode, portrait = false, random = Math.random) {
    if (!MODES[mode]) throw new Error('Unknown grid');
    const [cols, rows] = dimensions(mode, portrait), count = cols * rows;
    return {version: 1, art, mode, cols, rows, moves: 0,
      tiles: Array.from({length: count}, (_, id) => ({id, rotation: Math.floor(random() * 4), flipped: random() < .5, locked: false})),
      board: Array(count).fill(null), tray: shuffle(Array.from({length: count}, (_, i) => i), random)};
  }
  function valid(state, art, mode, portrait = false) {
    if (!state || !MODES[mode] || state.version !== 1 || state.art !== art || state.mode !== mode) return false;
    const [cols, rows] = dimensions(mode, portrait), n = cols * rows;
    if (state.cols !== cols || state.rows !== rows || !Number.isSafeInteger(state.moves) || state.moves < 0) return false;
    if (!Array.isArray(state.tiles) || state.tiles.length !== n || !Array.isArray(state.board) || state.board.length !== n || !Array.isArray(state.tray)) return false;
    const ids = state.board.filter(id => id !== null).concat(state.tray);
    if (ids.length !== n || new Set(ids).size !== n || ids.some(id => !Number.isInteger(id) || id < 0 || id >= n)) return false;
    return state.tiles.every((tile, id) => tile && tile.id === id && Number.isInteger(tile.rotation) && tile.rotation >= 0 && tile.rotation < 4 && typeof tile.flipped === 'boolean' && typeof tile.locked === 'boolean' &&
      tile.locked === (state.board[id] === id && tile.rotation === 0 && !tile.flipped));
  }
  function lock(state, id) {
    const tile = state.tiles[id];
    if (state.board[id] === id && tile.rotation === 0 && !tile.flipped && !tile.locked) {
      tile.locked = true;
      return id;
    }
    return null;
  }
  function place(state, id, cell) {
    if (!Number.isInteger(id) || !state.tiles[id] || state.tiles[id].locked || !Number.isInteger(cell) || cell < 0 || cell >= state.board.length) return {changed: false};
    const displaced = state.board[cell];
    if (displaced !== null && state.tiles[displaced].locked) return {changed: false};
    const oldCell = state.board.indexOf(id), trayIndex = state.tray.indexOf(id);
    if (oldCell === cell) return {changed: false};
    if (oldCell >= 0) state.board[oldCell] = displaced;
    else if (trayIndex >= 0) {
      if (displaced === null) state.tray.splice(trayIndex, 1);
      else state.tray[trayIndex] = displaced;
    } else return {changed: false};
    state.board[cell] = id;
    state.moves++;
    const locked = [lock(state, id)];
    if (displaced !== null) locked.push(lock(state, displaced));
    return {changed: true, locked: locked.filter(id => id !== null)};
  }
  function orient(state, id, action) {
    const tile = state.tiles[id];
    if (!tile || tile.locked || !['rotate', 'flip'].includes(action)) return {changed: false};
    if (action === 'rotate') tile.rotation = mod(tile.rotation + 1);
    else {
      // Horizontal reflection in screen coordinates: F R^r = R^-r F.
      tile.rotation = mod(-tile.rotation);
      tile.flipped = !tile.flipped;
    }
    state.moves++;
    const locked = lock(state, id);
    return {changed: true, locked: locked === null ? [] : [locked]};
  }
  function returnTile(state, id) {
    const tile = state.tiles[id], cell = state.board.indexOf(id);
    if (!tile || tile.locked || cell < 0) return {changed: false};
    state.board[cell] = null;
    state.tray.push(id);
    state.moves++;
    return {changed: true, locked: []};
  }
  function planGroup(state, ids, cell, anchor = ids?.[0]) {
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length || !ids.includes(anchor) ||
        ids.some(id => !Number.isInteger(id) || !state.tiles[id] || state.tiles[id].locked)) return {error: 'selection'};
    if (!Number.isInteger(cell) || cell < 0 || cell >= state.board.length) return {error: 'bounds'};
    const origins = ids.map(id => state.board.indexOf(id));
    const onBoard = origins.every(index => index >= 0);
    if (!onBoard && origins.some(index => index >= 0)) return {error: 'mixed'};
    if (!onBoard && ids.some(id => !state.tray.includes(id))) return {error: 'selection'};
    const ordered = onBoard ? ids.slice() : [anchor, ...ids.filter(id => id !== anchor)];
    const origin = state.board.indexOf(anchor), row = Math.floor(cell / state.cols), col = cell % state.cols;
    const cells = ordered.map((id, index) => {
      if (!onBoard) return cell + index < state.board.length ? cell + index : -1;
      const old = state.board.indexOf(id);
      const nextRow = row + Math.floor(old / state.cols) - Math.floor(origin / state.cols);
      const nextCol = col + old % state.cols - origin % state.cols;
      return nextRow < 0 || nextRow >= state.rows || nextCol < 0 || nextCol >= state.cols ? -1 : nextRow * state.cols + nextCol;
    });
    if (cells.includes(-1)) return {error: 'bounds'};
    if (cells.some(index => state.board[index] !== null && state.tiles[state.board[index]].locked)) return {error: 'locked'};
    return {ids: ordered, cells, onBoard};
  }
  function placeGroup(state, ids, cell, anchor = ids?.[0]) {
    const plan = planGroup(state, ids, cell, anchor);
    if (plan.error) return {changed: false, error: plan.error};
    if (ids.length === 1) return place(state, ids[0], cell);
    if (plan.ids.every((id, index) => state.board[plan.cells[index]] === id)) return {changed: false, error: 'same'};
    const selected = new Set(ids);
    const displaced = plan.cells.map(index => state.board[index]).filter(id => id !== null && !selected.has(id));
    // Plan first, then commit once: a blocked or out-of-bounds group never moves partially.
    state.board = state.board.map(id => selected.has(id) ? null : id);
    state.tray = state.tray.filter(id => !selected.has(id));
    plan.ids.forEach((id, index) => { state.board[plan.cells[index]] = id; });
    state.tray.push(...displaced);
    state.moves++;
    return {changed: true, locked: ids.map(id => lock(state, id)).filter(id => id !== null)};
  }
  function returnGroup(state, ids) {
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
        ids.some(id => !state.tiles[id] || state.tiles[id].locked || !state.board.includes(id))) return {changed: false, error: 'selection'};
    const selected = new Set(ids);
    state.board = state.board.map(id => selected.has(id) ? null : id);
    state.tray.push(...ids);
    state.moves++;
    return {changed: true, locked: []};
  }
  const count = state => state.tiles.filter(tile => tile.locked).length;
  const api = {MODES, dimensions, create, valid, place, orient, returnTile, planGroup, placeGroup, returnGroup, shuffle, count};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AugustEngine = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
