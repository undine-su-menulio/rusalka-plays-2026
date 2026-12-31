(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const I = window.AprilI18n, text = I.text;
  const field = document.querySelector('.game');
  const board = $('board');
  const DURATION = 60, COUNT = 32, PAIRS = COUNT / 2;
  function makeLayout(wide) {
    const result = [];
    const rows = wide ? 3 : 4, cols = wide ? 5 : 4;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) result.push({ x: col * 1.04, y: row * 1.04, row, col, z: 0 });
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols - 1; col++) result.push({ x: col * 1.04 + .52, y: row * 1.04 + .08, row, col, z: 1 });
    const upper = wide ? [[0, 0], [0, 2], [1, 3], [2, 0], [2, 2]] : [[0, 0], [0, 2], [2, 0], [2, 2]];
    for (const [row, col] of upper) result.push({ x: col * 1.04 + .52, y: row * 1.04 + .16, row, col, z: 2 });
    return result;
  }
  let wideLayout = false, layout = makeLayout(false);
  const overlaps = (a, b) => Math.min(a.x + 1, b.x + 1) - Math.max(a.x, b.x) > .02 && Math.min(a.y + 1, b.y + 1) - Math.max(a.y, b.y) > .02;
  const neighbours = (a, b) => Math.abs(layout[a].x - layout[b].x) <= 1.1 && Math.abs(layout[a].y - layout[b].y) <= 1.15;
  // Verified full-board solutions. Random labels and reflection preserve both
  // solvability and separation of all four copies, without probabilistic failure.
  const templates = [
    { faces: [0,1,2,1,3,4,5,6,1,0,2,0,3,5,4,6,7,3,0,5,6,4,7,1,3,4,6,5,2,7,2,7], path: [[28,30],[31,29],[16,22],[27,19],[21,25],[0,18],[26,20],[12,24],[7,15],[17,4],[23,1],[3,8],[5,14],[6,13],[11,9],[2,10]] },
    { faces: [0,1,2,3,4,5,6,1,1,0,2,7,4,5,6,0,7,3,5,6,4,0,3,7,3,6,4,5,2,7,2,1], path: [[30,28],[29,16],[19,25],[0,21],[4,26],[17,22],[1,8],[20,12],[5,18],[31,7],[24,3],[23,11],[27,13],[14,6],[15,9],[2,10]] },
    { faces: [0,1,0,2,3,4,5,4,2,0,2,0,6,5,1,3,6,2,6,7,3,1,1,6,7,7,3,4,5,7,4,5], path: [[28,31],[30,27],[19,25],[29,24],[20,15],[23,16],[4,26],[22,21],[11,0],[8,10],[12,18],[3,17],[14,1],[5,7],[9,2],[13,6]] },
    { faces: [0,1,2,3,4,5,0,4,1,6,3,7,7,0,4,6,6,7,1,2,4,6,3,1,2,2,7,5,3,5,5,0], path: [[30,29],[28,22],[23,18],[21,16],[31,0],[25,24],[20,7],[12,26],[11,17],[13,6],[10,3],[19,2],[27,5],[9,15],[4,14],[1,8]] },
  ];
  const wideTemplates = [
    { faces: [5,1,6,7,1,7,2,4,5,3,4,1,6,2,0,6,5,3,2,0,7,1,6,3,5,0,7,4,0,4,2,3], path: [[30,18],[29,27],[31,23],[28,19],[22,15],[4,21],[9,17],[0,24],[26,5],[20,3],[25,14],[8,16],[10,7],[6,13],[12,2],[11,1]] },
    { faces: [6,3,7,2,4,2,5,4,6,5,4,3,7,3,1,0,6,3,0,7,2,1,7,0,6,0,2,1,5,4,1,5], path: [[28,31],[27,30],[18,15],[4,29],[16,0],[1,17],[19,22],[26,5],[3,20],[21,14],[23,25],[9,6],[10,7],[24,8],[13,11],[2,12]] },
    { faces: [1,5,7,5,4,6,4,2,0,3,2,0,5,6,4,7,0,3,1,3,1,4,7,7,6,3,1,2,6,2,5,0], path: [[29,27],[22,15],[26,18],[9,19],[4,14],[0,20],[31,16],[30,1],[5,28],[17,25],[2,23],[21,6],[10,7],[13,24],[11,8],[12,3]] },
    { faces: [1,5,0,5,3,7,6,2,7,6,2,3,0,3,4,4,7,3,1,0,1,4,0,5,7,5,1,2,6,2,4,6], path: [[31,28],[29,27],[19,22],[15,21],[26,18],[20,0],[16,5],[9,6],[30,14],[23,1],[4,17],[8,24],[3,25],[7,10],[13,11],[2,12]] },
  ];
  const poseNames = ['Начало формы', 'Обнять шар', 'Белый журавль', 'Игра на пипе', 'Одиночный хлыст', 'Руки-облака', 'Оттолкнуть обезьяну', 'Золотой петух', 'Змея ползёт вниз', 'Удар пяткой', 'Шаг и толчок', 'Скрещённые руки'];
  poseNames.push('Руки перед грудью', 'Журавль на одной ноге', 'Поворот с раскрытой ладонью', 'Обнять шар в шаге', 'Толчок двумя ладонями', 'Колено вверх', 'Высокий удар ногой');
  let state = 'loading', tiles = [], selected = null, pairs = 0;
  let elapsed = 0, started = false, lastTime = 0, overtime = false;
  let hints = 0, shuffles = 0, best = 0, epoch = 0, hintUntil = 0, hintPair = [];
  let history = [], solution = [];
  // One audio element for the whole visit, never recreated or rewound per round.
  const music = new Audio('assets/Китайцы.mp3?v=4');
  music.preload = 'metadata';
  music.loop = true;
  music.volume = .55;
  let musicStarted = false, musicRequest = 0;
  function playMusic() {
    if (document.hidden || !music.paused) return;
    const request = ++musicRequest;
    music.play().then(() => {
      if (request !== musicRequest || document.hidden || !['playing', 'ended'].includes(state)) music.pause();
    }).catch(() => {
      // Playback failure must not prevent a round. A later start/resume retries.
    });
  }
  function pauseMusic() {
    musicRequest++;
    music.pause();
  }
  try { best = Number(localStorage.getItem('april-pyramid-best-time')) || 0; } catch { /* Optional storage. */ }

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function isFree(index, occupied = tiles.map(tile => !tile.removed)) {
    if (!occupied[index]) return false;
    const tile = layout[index];
    if (layout.some((other, i) => occupied[i] && other.z > tile.z && overlaps(tile, other))) return false;
    const blockedSide = direction => layout.some((other, i) => occupied[i] && other.z === tile.z && other.row === tile.row && other.col === tile.col + direction);
    return !blockedSide(-1) || !blockedSide(1);
  }

  // First find a legal geometric removal path, then assign repeated faces in
  // pairs along it. Initial solvability is guaranteed, not assumed by shuffling.
  function removalPath(indices) {
    const occupied = Array(COUNT).fill(false);
    indices.forEach(index => { occupied[index] = true; });
    const failed = new Set();
    let budget = 40000;
    function visit(left) {
      if (!left) return [];
      if (--budget < 0) return null;
      const key = occupied.map(Number).join('');
      if (failed.has(key)) return null;
      const free = shuffle(indices.filter(index => isFree(index, occupied)));
      for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
        const a = free[i], b = free[j];
        if (neighbours(a, b)) continue;
        occupied[a] = occupied[b] = false;
        const tail = visit(left - 2);
        occupied[a] = occupied[b] = true;
        if (tail) return [[a, b], ...tail];
      }
      failed.add(key);
      return null;
    }
    return visit(indices.length);
  }
  function arrange(indices, pairFaces) {
    const counts = new Map();
    pairFaces.forEach(pose => counts.set(pose, (counts.get(pose) || 0) + 1));
    const doubles = shuffle([...counts].filter(([, count]) => count === 2).map(([pose]) => pose));
    const singles = shuffle([...counts].filter(([, count]) => count === 1).map(([pose]) => pose));
    if (indices.length === COUNT && doubles.length === 8) {
      const pool = wideLayout ? wideTemplates : templates;
      const template = pool[Math.floor(Math.random() * pool.length)];
      const mirrored = !wideLayout && Math.random() < .5;
      const mapping = layout.map((tile, index) => mirrored ? layout.findIndex(other => other.z === tile.z && Math.abs(other.x - (3.12 - tile.x)) < .001 && Math.abs(other.y - tile.y) < .001) : index);
      template.faces.forEach((face, index) => { tiles[mapping[index]].pose = doubles[face]; });
      solution = template.path.map(pair => pair.map(index => mapping[index]));
      return true;
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      const path = removalPath(indices);
      if (!path) continue;
      const compatible = (a, b) => path[a].every(i => path[b].every(j => !neighbours(i, j)));
      let budget = 15000;
      function group(pending, singleCount) {
        if (pending.length < singleCount) return null;
        if (pending.length === singleCount) return pending.map(i => [i]);
        if (--budget < 0) return null;
        const ranked = pending.map(a => ({ a, options: shuffle(pending.filter(b => b !== a && compatible(a, b))) })).sort((a, b) => a.options.length - b.options.length);
        const { a, options } = ranked[0];
        for (const b of options) {
          const tail = group(pending.filter(i => i !== a && i !== b), singleCount);
          if (tail) return [[a, b], ...tail];
        }
        if (singleCount > 0) {
          const tail = group(pending.filter(i => i !== a), singleCount - 1);
          if (tail) return [[a], ...tail];
        }
        return null;
      }
      const groups = group(path.map((_, i) => i), singles.length);
      if (!groups || groups.filter(g => g.length === 2).length !== doubles.length) continue;
      const doubleFaces = [...doubles], singleFaces = [...singles];
      groups.forEach(g => {
        const pose = g.length === 2 ? doubleFaces.pop() : singleFaces.pop();
        g.forEach(pair => path[pair].forEach(index => { tiles[index].pose = pose; }));
      });
      solution = path;
      return true;
    }
    return false;
  }

  function availablePair() {
    const free = tiles.filter(tile => isFree(tile.index));
    for (let i = 0; i < free.length; i++) {
      const other = free.slice(i + 1).find(tile => tile.pose === free[i].pose);
      if (other) return [free[i].index, other.index];
    }
    return [];
  }

  function announce(source, vars) { text('announcement', source, vars); }
  function clock(seconds) {
    const value = Math.max(0, Math.floor(seconds));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  }
  function showScreen(name) {
    if (name) $('no-moves').hidden = true;
    $('overlay').hidden = !name;
    ['start', 'pause', 'end'].forEach(id => { $(`${id}-screen`).hidden = id !== name; });
    $('play-ui').hidden = !!name;
  }

  function updateHud() {
    $('pairs').textContent = `${pairs} / ${PAIRS}`;
    text('time-label', overtime ? 'ПРОШЛО' : 'ОСТАЛОСЬ');
    $('time').textContent = clock(overtime ? elapsed : Math.ceil(DURATION - elapsed));
    text('stage-message', !started ? 'Три слоя · найди путь' : overtime ? 'Теперь без спешки' : pairs >= 12 ? 'Равновесие уже близко' : 'Открывай нижние слои');
    const hasPair = !!availablePair().length;
    const showNoMoves = state === 'playing' && pairs < PAIRS && !hasPair;
    if (showNoMoves && $('no-moves').hidden) text('no-moves-message', 'Перемешай карточки или вернись на шаг назад.');
    $('no-moves').hidden = !showNoMoves;
    $('no-moves-undo').disabled = !history.length;
    $('hint').disabled = hints >= 1 && hasPair;
    I.attr('hint', 'title', !hasPair ? 'Нет доступных пар — что делать дальше?' : hints >= 1 ? 'Подсказка уже использована' : 'Одна подсказка на раунд');
    $('shuffle').disabled = !!availablePair().length;
    I.attr('shuffle', 'title', $('shuffle').disabled ? 'Доступно только когда нет ходов' : 'Перестроить оставшиеся пары');
    $('undo').disabled = !history.length;
  }

  function renderTiles() {
    tiles.forEach(tile => {
      const button = tile.button;
      const free = isFree(tile.index);
      button.classList.toggle('is-free', free);
      button.classList.toggle('is-blocked', !free && !tile.removed);
      button.classList.toggle('is-selected', selected === tile.index);
      button.classList.toggle('is-removed', tile.removed);
      button.classList.toggle('is-hinted', hintPair.includes(tile.index));
      button.setAttribute('aria-pressed', String(selected === tile.index));
      button.setAttribute('aria-disabled', String(!free));
      button.disabled = tile.removed;
      button.setAttribute('aria-label', I.t('Слой {layer}. Поза {number}: {pose}. {status}', { layer: layout[tile.index].z + 1, number: tile.pose + 1, pose: poseNames[tile.pose], status: tile.removed ? 'Пара найдена' : free ? 'Свободна' : 'Закрыта сверху или с двух сторон' }));
      const image = button.firstElementChild;
      const src = `assets/pose-${String(tile.pose + 1).padStart(2, '0')}.png`;
      if (image.getAttribute('src') !== src) image.src = src;
    });
  }

  function start() {
    if (!['ready', 'ended'].includes(state)) return;
    // Choose geometry only between rounds: resizing must never change a puzzle
    // already in progress or invalidate its undo history / solution.
    wideLayout = window.matchMedia('(min-width: 760px) and (min-aspect-ratio: 6/5)').matches;
    layout = makeLayout(wideLayout);
    if (wideLayout && Math.random() < .5) layout = layout.map(tile => ({ ...tile, x: 4.16 - tile.x, col: -tile.col }));
    board.dataset.layout = wideLayout ? 'wide' : 'portrait';
    epoch++;
    state = 'playing';
    selected = null;
    pairs = elapsed = hints = shuffles = 0;
    history = [];
    started = overtime = false;
    hintPair = [];
    hintUntil = 0;
    $('load-error').hidden = true;
    lastTime = performance.now();
    board.replaceChildren();
    tiles = Array.from({ length: COUNT }, (_, index) => {
      const button = document.createElement('button');
      button.className = 'tile';
      button.type = 'button';
      button.dataset.index = index;
      button.style.setProperty('--x', layout[index].x);
      button.style.setProperty('--y', layout[index].y);
      button.style.zIndex = layout[index].z * 10 + layout[index].row + 1;
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      button.append(image);
      board.append(button);
      return { index, pose: 0, removed: false, button };
    });
    const poses = shuffle([0, 4, 8, 11, 12, 13, 14, 15, 16, 17, 18]).slice(0, 8);
    if (!arrange(tiles.map(tile => tile.index), poses.flatMap(pose => [pose, pose]))) {
      state = 'ready';
      showScreen('start');
      $('load-error').hidden = false;
      text('load-error', 'Не удалось собрать раскладку. Нажмите кнопку ещё раз.');
      return;
    }
    text('board-tip', 'Открыта сверху и сбоку? Можно взять.');
    renderTiles();
    updateHud();
    showScreen(null);
    musicStarted = true;
    playMusic();
    tiles.find(tile => isFree(tile.index)).button.focus({ preventScroll: true });
    announce('Найдите шестнадцать пар в трёх слоях. Каждая поза встречается четырежды. Отсчёт — с первого выбора.');
  }

  function syncClock(now = performance.now()) {
    if (state === 'playing' && started) {
      elapsed += Math.max(0, (now - lastTime) / 1000);
      if (!overtime && elapsed >= DURATION) {
        overtime = true;
        text('board-tip', 'Минута прошла. Можно спокойно закончить раскладку.');
        announce('Минута прошла. Продолжайте без спешки — все пары остаются на месте.');
      }
    }
    lastTime = now;
  }

  function choose(index) {
    if (state !== 'playing' || tiles[index].removed) return;
    syncClock();
    if (!isFree(index)) {
      text('board-tip', 'Эта плитка закрыта сверху или с двух сторон.');
      announce('Эта плитка закрыта сверху или с двух сторон. Сначала освободите её.');
      return;
    }
    if (!started) { started = true; lastTime = performance.now(); }
    hintPair = [];
    if (selected === index) selected = null;
    else if (selected === null) selected = index;
    else if (tiles[selected].pose === tiles[index].pose) {
      const matched = [selected, index];
      history.push(matched);
      selected = null;
      pairs++;
      const token = epoch;
      matched.forEach(i => {
        tiles[i].removed = true;
        tiles[i].button.classList.add('is-matched');
      });
      window.setTimeout(() => {
        if (token !== epoch) return;
        matched.forEach(i => { tiles[i].button.classList.remove('is-matched'); });
        renderTiles();
      }, 350);
      announce('Пара найдена. {pairs} из {total}.', { pairs, total: PAIRS });
      if (pairs === PAIRS) { finish(); return; }
      text('board-tip', availablePair().length ? 'Выбирай пару так, чтобы открыть больше нижних плиток.' : 'Нет ходов. Перемешай плитки или верни последнюю пару.');
      const next = tiles.find(tile => !tile.removed && isFree(tile.index));
      next?.button.focus({ preventScroll: true });
    } else {
      const previous = tiles[selected].button;
      previous.classList.remove('is-mismatch');
      void previous.offsetWidth;
      previous.classList.add('is-mismatch');
      selected = index;
      announce('Разные позы. Новая плитка выбрана, найдите её пару.');
    }
    renderTiles();
    updateHud();
  }

  function rearrange(count = true) {
    if (state !== 'playing' || availablePair().length) return;
    syncClock();
    const remaining = tiles.filter(tile => !tile.removed);
    const counts = new Map();
    remaining.forEach(tile => counts.set(tile.pose, (counts.get(tile.pose) || 0) + 1));
    const faces = [...counts].flatMap(([pose, count]) => Array(count / 2).fill(pose));
    if (!arrange(remaining.map(tile => tile.index), faces)) {
      text('board-tip', 'Пирамида заблокирована. Нажми «Шаг назад», чтобы вернуть пару.');
      text('no-moves-message', 'Перемешать эту раскладку не удалось. Нажми «Шаг назад» и попробуй другой путь.');
      announce('Пирамида заблокирована. Нажми «Шаг назад», чтобы вернуть пару.');
      return;
    }
    history = [];
    selected = null;
    hintPair = [];
    if (count) shuffles++;
    renderTiles();
    updateHud();
    announce('Плитки перемешаны. Раскладка решаемая, время не сброшено.');
  }

  function hint() {
    if (state !== 'playing') return;
    syncClock();
    const pair = availablePair();
    if (!pair.length) {
      selected = null;
      hintPair = [];
      text('board-tip', 'Доступных пар больше нет. Вернись на шаг назад или перемешай карточки.');
      announce('Доступных пар больше нет. Вернись на шаг назад или перемешай карточки.');
      renderTiles();
      updateHud();
      return;
    }
    if (hints >= 1) return;
    hints++;
    selected = null;
    hintPair = pair;
    hintUntil = performance.now() + 2400;
    renderTiles();
    updateHud();
    announce('Выделена доступная одинаковая пара.');
  }

  function undo() {
    if (state !== 'playing' || !history.length) return;
    syncClock();
    epoch++;
    const restored = history.pop();
    restored.forEach(index => { tiles[index].removed = false; });
    tiles.forEach(tile => tile.button.classList.remove('is-matched'));
    pairs--;
    selected = null;
    hintPair = [];
    renderTiles();
    updateHud();
    text('board-tip', 'Пара возвращена. Попробуй другой путь.');
    announce('Пара возвращена. Попробуй другой путь.');
  }

  function pause() {
    if (state !== 'playing') return;
    syncClock();
    state = 'paused';
    pauseMusic();
    showScreen('pause');
    $('resume').focus({ preventScroll: true });
  }
  function resume() {
    if (state !== 'paused' || document.hidden) return;
    state = 'playing';
    playMusic();
    lastTime = performance.now();
    showScreen(null);
    (tiles.find(tile => !tile.removed && tile.index === selected) || tiles.find(tile => isFree(tile.index)))?.button.focus({ preventScroll: true });
  }
  function finish() {
    syncClock();
    state = 'ended';
    if (!best || elapsed < best) {
      best = elapsed;
      try { localStorage.setItem('april-pyramid-best-time', String(best)); } catch { /* Optional storage. */ }
    }
    text('end-title', elapsed <= DURATION ? 'В равновесии' : 'В своём ритме');
    text('result-message', elapsed <= DURATION ? 'Все движения нашли друг друга за минуту.' : 'У каждого свой темп. Все пары найдены.');
    $('result-time').textContent = clock(Math.ceil(elapsed));
    text('result-details', '{total} из {total} пар · Подсказок: {hints} · Перемешиваний: {shuffles}', { total: PAIRS, hints, shuffles });
    text('best', 'Твоё лучшее время: {time}', { time: clock(Math.ceil(best)) });
    updateHud();
    showScreen('end');
    $('restart').focus({ preventScroll: true });
    announce('Раскладка завершена. Время: {seconds} секунд.', { seconds: Math.ceil(elapsed) });
  }

  board.addEventListener('click', event => {
    const button = event.target.closest('.tile');
    if (button) choose(Number(button.dataset.index));
  });
  board.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!(event.key in directions)) return;
    const current = event.target.closest('.tile');
    if (!current) return;
    event.preventDefault();
    const origin = layout[Number(current.dataset.index)], [dx, dy] = directions[event.key];
    const next = tiles.filter(tile => !tile.removed && isFree(tile.index)).map(tile => {
      const target = layout[tile.index], x = target.x - origin.x, y = target.y - origin.y;
      return { tile, forward: x * dx + y * dy, distance: Math.hypot(x, y) + Math.abs(x * dy - y * dx) * 2 };
    }).filter(item => item.forward > .03).sort((a, b) => a.distance - b.distance)[0];
    next?.tile.button.focus();
  });
  $('start').addEventListener('click', start);
  $('restart').addEventListener('click', start);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('hint').addEventListener('click', hint);
  $('shuffle').addEventListener('click', () => rearrange());
  $('undo').addEventListener('click', undo);
  $('no-moves-shuffle').addEventListener('click', () => rearrange());
  $('no-moves-undo').addEventListener('click', undo);
  window.addEventListener('april-language-change', renderTiles);
  window.addEventListener('keydown', event => {
    if (!event.repeat && ['Escape', 'KeyP'].includes(event.code)) {
      if (['playing', 'paused'].includes(state)) event.preventDefault();
      if (state === 'paused') resume(); else pause();
    }
  });
  window.addEventListener('blur', () => { pause(); pauseMusic(); });
  window.addEventListener('focus', () => {
    if (musicStarted && state === 'ended') playMusic();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); pauseMusic(); }
    else if (musicStarted && state === 'ended') playMusic();
  });
  function frame(now) {
    syncClock(now);
    if (state === 'playing') {
      if (hintPair.length && now >= hintUntil) { hintPair = []; renderTiles(); }
      updateHud();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  Promise.all([
    ...Array.from({ length: 19 }, (_, i) => `assets/pose-${String(i + 1).padStart(2, '0')}.png`).concat('assets/background.png').map(src => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
       image.onerror = () => reject(new Error(src));
      image.src = src;
    })),
    document.fonts.load('600 15px Comfortaa', 'Найди равновесие'),
  ]).then(() => {
    state = 'ready';
    $('start').disabled = false;
    text('start', 'Найти равновесие →');
  }).catch(error => {
    text('load-error', 'Не удалось загрузить {file}. Проверьте папку assets и обновите страницу.', { file: error.message });
    $('load-error').hidden = false;
  });
})();
