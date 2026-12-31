(() => {
  'use strict';
  const E = window.AugustEngine, artworks = window.AugustArt;
  const $ = id => document.getElementById(id);
  const ui = window.AugustI18n, t = ui.t;
  const text = (id, source, vars) => ui.text(id, source, vars);
  const KEY = 'august-maiolica-v1';
  let saves = {}, state = null, art = null, selected = null, drag = null, suppressClick = false;
  const selection = new Set();
  let multiSelect = false, placingSelection = false;
  let storageOK = true;
  const timers = new Set();
  const glows = new Map();
  let finishTimer = null, finishPending = false;
  function resetFinish() {
    clearTimeout(finishTimer); finishPending = false;
    $('workshop').classList.remove('is-finishing'); $('workshop').inert = false;
  }
  const sessionKey = (id, mode) => `${id}:${mode}`;

  function announce(source, vars) { text('live', source, vars); }
  function storageWarning() {
    storageOK = false;
    text('save-status', 'Сохранение недоступно — не закрывай эту вкладку');
    text('notice', 'Браузер не разрешает сохранять прогресс. Можно играть в этой вкладке; после её закрытия новые изменения могут потеряться.');
    $('notice').hidden = false;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saves = parsed;
  } catch { storageWarning(); }
  function persist() {
    if (!state) return;
    saves[sessionKey(art.id, state.mode)] = state;
    try {
      localStorage.setItem(KEY, JSON.stringify(saves));
      storageOK = true;
      text('save-status', 'Прогресс сохраняется на этом устройстве');
      $('notice').hidden = true;
    } catch { storageWarning(); }
  }
  function saved(id, mode) {
    const value = saves[sessionKey(id, mode)];
    return E.valid(value, id, mode, artworks.find(item => item.id === id)?.portrait) ? value : null;
  }
  function gallery() {
    cancelDrag();
    document.documentElement.classList.remove('welcome-mode', 'workshop-mode');
    resetFinish();
    $('welcome-screen').hidden = true;
    $('workshop').hidden = true;
    $('gallery').hidden = false;
    selected = null; selection.clear(); multiSelect = false; placingSelection = false;
    const cards = artworks.map((item, index) => {
      const card = document.createElement('article');
      card.className = 'art-card';
      const cover = document.createElement('div');
      cover.className = 'cover';
      const img = document.createElement('img');
      img.src = item.base + '/cover.webp';
      ui.attr(img, 'alt', '{title}', () => ({title:ui.title(item)}));
      img.width = item.portrait ? 450 : 600; img.height = item.portrait ? 600 : 450;
      if (item.portrait) img.style.objectFit = 'contain';
      if (index > 1) img.loading = 'lazy';
      cover.append(img);
      const meta = document.createElement('div');
      meta.className = 'art-meta';
      const number = document.createElement('span');
      number.className = 'art-number'; number.textContent = String(item.id).padStart(2, '0') + ' /';
      const title = document.createElement('h3'); ui.bind(title, () => ui.title(item));
      meta.append(number, title);
      const actions = document.createElement('div'); actions.className = 'mode-actions';
      for (const mode of Object.keys(E.MODES)) {
        const [cols, rows] = E.dimensions(mode, item.portrait);
        const prior = saved(item.id, mode), count = prior ? E.count(prior) : 0, total = cols * rows;
        const button = document.createElement('button');
        button.className = 'mode-button' + (count === total ? ' completed' : '');
        button.dataset.art = item.id; button.dataset.mode = mode;
        const heading = document.createElement('strong');
        text(heading, '{cols} × {rows} · {total} плиток', {cols,rows,total});
        const status = document.createElement('span');
        text(status, count === total ? '✓ Панно собрано' : prior ? 'Продолжить · {count} из {total}' : {simple: 'Крупные плитки →', easy: 'Начать сборку →', detailed: 'Для любителей деталей →'}[mode], {count,total});
        button.append(heading, status);
        ui.attr(button, 'aria-label', '{title}, {heading}, {status}', () => ({title:ui.title(item),heading:heading.textContent,status:status.textContent}));
        button.addEventListener('click', () => open(item, mode));
        actions.append(button);
      }
      card.append(cover, meta, actions);
      return card;
    });
    $('artworks').replaceChildren(...cards);
  }
  function open(item, mode, fresh = false) {
    cancelDrag();
    document.documentElement.classList.remove('welcome-mode');
    document.documentElement.classList.add('workshop-mode');
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    glows.clear();
    resetFinish();
    art = item;
    state = (!fresh && saved(item.id, mode)) || E.create(item.id, mode, item.portrait);
    selected = null; selection.clear(); multiSelect = false; placingSelection = false;
    $('welcome-screen').hidden = true;
    $('gallery').hidden = true;
    $('workshop').hidden = false;
    ui.bind($('art-title'), () => ui.title(item));
    ui.attr('art-title', 'title', '{title}', () => ({title:ui.title(item)}));
    $('workshop').style.setProperty('--art-ratio', state.cols / state.rows);
    $('reference-peek').hidden = false;
    text('reference-open', 'Скрыть картинку');
    $('reference-open').setAttribute('aria-expanded', 'true');
    $('peek-image').src = item.base + '/full.webp';
    text('grid-label', '{cols} × {rows} · КЕРАМИЧЕСКОЕ ПАННО', {cols:state.cols,rows:state.rows});
    $('board').style.setProperty('--cols', state.cols);
    $('board').style.setProperty('--rows', state.rows);
    $('board').classList.toggle('detailed', mode === 'detailed');
    $('board').parentElement.classList.toggle('portrait', item.portrait);
    persist(); render();
    $('art-title').focus({preventScroll: true});
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function face(id) {
    const tile = state.tiles[id], wrap = document.createElement('span'), img = document.createElement('img');
    wrap.className = 'tile-face';
    img.className = 'tile-art';
    img.src = `${art.base}/${state.cols}x${state.rows}/${id}.webp`;
    img.alt = ''; img.draggable = false;
    img.style.transform = `rotate(${tile.rotation * 90}deg) scaleX(${tile.flipped ? -1 : 1})`;
    wrap.append(img);
    return wrap;
  }
  function tileButton(id) {
    const button = document.createElement('button');
    button.className = 'tray-tile' + (selection.has(id) ? ' selected' : '');
    button.dataset.tile = id;
    button.style.setProperty('--tilt', `${((id * 7) % 9) - 4}deg`);
    const position = state.tray.indexOf(id) + 1;
    ui.attr(button, 'aria-label', 'Плитка в россыпи {position}', {position});
    button.setAttribute('aria-pressed', String(selection.has(id)));
    button.append(face(id));
    return button;
  }
  function render() {
    const focused = document.activeElement;
    const focusTile = focused?.dataset.tile, focusCell = focused?.dataset.cell;
    const cells = state.board.map((id, index) => {
      const button = document.createElement('button');
      button.className = 'cell'; button.dataset.cell = index;
      const row = Math.floor(index / state.cols) + 1, col = index % state.cols + 1;
      let suffix;
      if (id !== null) {
        button.dataset.tile = id;
        const locked = state.tiles[id].locked;
        button.classList.toggle('locked', locked);
        if ((glows.get(id) || 0) > Date.now()) button.classList.add('correct');
        button.classList.toggle('selected', selection.has(id));
        button.setAttribute('aria-disabled', String(locked));
        button.setAttribute('aria-pressed', String(selection.has(id)));
        suffix = locked ? ', плитка закреплена' : ', плитка не закреплена';
        button.append(face(id));
      } else suffix = ', пусто';
      ui.attr(button, 'aria-label', '{location}{suffix}', () => ({location:t('Ряд {row}, столбец {col}',{row,col}),suffix:t(suffix)}));
      return button;
    });
    $('board').replaceChildren(...cells);
    $('tray').replaceChildren(...state.tray.map(tileButton));
    $('tray').classList.toggle('empty', !state.tray.length);
    if (!state.tray.length) {
      const message = document.createElement('span');
      text(message, E.count(state) === state.tiles.length ? 'Все плитки нашли своё место ✧' : 'Все плитки на холсте. Можно менять их местами.');
      $('tray').append(message);
    }
    const count = E.count(state), total = state.tiles.length, complete = count === total;
    $('export-open').hidden = !complete; $('export-open').disabled = !complete;
    $('result-actions').hidden = !complete;
    $('admire-next').hidden = !complete || artworks.length < 2;
    $('finish-download').disabled = !complete;
    text('progress-label', '{count} из {total} на месте', {count,total});
    text('tray-count', '{count} шт.', {count:state.tray.length});
    $('progress-fill').style.width = `${count / total * 100}%`;
    text('board-caption', complete ? 'Панно собрано. Можно просто полюбоваться.' : 'Верная плитка засветится зелёным и останется на месте.');
    $('completion').hidden = !complete;
    $('next-art').hidden = artworks.length < 2;
    $('pause').disabled = complete;
    $('shuffle').disabled = state.tray.length < 2;
    renderTools();
    // Preserve keyboard focus when replacing the board/tray after an operation.
    const restore = focusCell !== undefined ? $('board').querySelector(`[data-cell="${focusCell}"]`) : focusTile !== undefined ? document.querySelector(`[data-tile="${focusTile}"]`) : null;
    restore?.focus({preventScroll: true});
  }
  function renderTools() {
    const active = selection.size > 0, single = selection.size === 1;
    const movable = active && Array.from(selection).every(id => !state.tiles[id].locked);
    $('preview').replaceChildren();
    $('preview').classList.toggle('group-preview', selection.size > 1);
    if (active) {
      for (const id of Array.from(selection).slice(0, 4)) $('preview').append(face(id));
    }
    else { const mark = document.createElement('span'); mark.textContent = '✧'; $('preview').append(mark); }
    text('selection-label', !active ? 'Выбери плитку' : single ? 'ВЫБРАННАЯ ПЛИТКА' : 'ВЫБРАНО ПЛИТОК: {count}', {count:selection.size});
    $('rotate').disabled = !single || !movable; $('flip').disabled = !single || !movable;
    $('return').disabled = !movable || !Array.from(selection).every(id => state.board.includes(id));
    const returnLabel = single ? 'Вернуть в россыпь ↓' : 'Вернуть группу в россыпь ↓';
    text('return', returnLabel);
    ui.attr('return', 'aria-label', returnLabel);
    ui.attr('return', 'title', returnLabel);
    $('multi-select').setAttribute('aria-pressed', String(multiSelect));
    text('multi-select', multiSelect ? '✓ Выбор нескольких' : 'Выбрать несколько');
    $('selection-move').disabled = !movable;
    $('selection-move').setAttribute('aria-pressed', String(placingSelection));
    text('selection-move', placingSelection ? 'Отменить перенос' : 'Перенести выбранное');
    $('selection-clear').disabled = !active;
    $('board').classList.toggle('placing-selection', placingSelection);
    text('selection-hint', placingSelection ? 'Нажми на клетку для первой выбранной плитки. Для группы с поля расположение сохранится.' : selection.size > 1 ? 'Перетащи группу или нажми «Перенести выбранное». Повернуть и отзеркалить можно по одной плитке.' : multiSelect ? 'Нажимай на плитки, чтобы добавить или убрать их из группы. Плитки с поля и из россыпи выбираются отдельно.' : 'Для группы: Shift/Ctrl + клик или «Выбрать несколько».');
  }
  function paintSelection() {
    document.querySelectorAll('#board [data-tile],#tray [data-tile]').forEach(node => {
      const active = selection.has(Number(node.dataset.tile));
      node.classList.toggle('selected', active);
      node.setAttribute('aria-pressed', String(active));
    });
    renderTools();
  }
  function clearSelection(speak = false) {
    selection.clear(); selected = null; placingSelection = false;
    paintSelection();
    if (speak) announce('Выбор снят.');
  }
  function select(id, append = false) {
    if (state.tiles[id].locked) {
      if (append && selection.has(id)) {
        selection.delete(id); selected = selection.values().next().value ?? null; placingSelection = false; paintSelection();
        announce('Плитка исключена из выделения.');
      } else announce('Эта плитка уже на месте и закреплена.');
      return;
    }
    const sameSource = selected === null || state.board.includes(selected) === state.board.includes(id);
    if (!append || !sameSource) selection.clear();
    if (append && selection.has(id)) selection.delete(id); else selection.add(id);
    selected = selection.values().next().value ?? null;
    placingSelection = false;
    paintSelection();
    announce(!selection.size ? 'Выбор снят.' : selection.size > 1 ? 'Выбрано плиток: {count}. Перетащи группу или нажми «Перенести выбранное».' : 'Плитка выбрана. Поверни, отзеркаль или перетащи её.', {count:selection.size});
  }
  function apply(result) {
    if (!result.changed) {
      const messages = {bounds: 'Группа выходит за край поля. Выбери другое место.', locked: 'В этом месте есть закреплённая плитка. Выбери свободный участок.', same: 'Плитки уже находятся здесь.', mixed: 'Выбери плитки только с поля или только из россыпи.'};
      announce(messages[result.error] || 'Плитки не перемещены. Выбери другое место.'); return;
    }
    for (const id of result.locked || []) glows.set(id, Date.now() + 2000);
    persist(); render();
    for (const id of result.locked || []) {
      const cell = $('board').querySelector(`[data-cell="${id}"]`);
      cell?.classList.add('correct');
      const timer = setTimeout(() => {
        glows.delete(id);
        $('board').querySelector(`[data-cell="${id}"]`)?.classList.remove('correct');
        timers.delete(timer);
      }, 2000);
      timers.add(timer);
    }
    if (E.count(state) === state.tiles.length) {
      announce('Панно собрано! Все плитки на своих местах.');
      clearTimeout(finishTimer);
      finishTimer = setTimeout(() => { finishPending = true; showFinish(); }, 2500);
    }
    else if (result.locked?.length) announce('Плитка на своём месте! Она закреплена.');
    else announce('Готово. Продолжай подбирать место и ракурс.');
  }
  $('board').addEventListener('click', event => {
    if (suppressClick) return;
    const cell = event.target.closest('[data-cell]'); if (!cell) return;
    const index = Number(cell.dataset.cell), id = state.board[index];
    if (placingSelection && selection.size) { moveSelection(index); return; }
    if (id === null) {
      if (selected !== null && state.tray.includes(selected)) moveSelection(index);
      else clearSelection(true);
      return;
    }
    const append = multiSelect || event.shiftKey || event.ctrlKey || event.metaKey;
    if (state.tiles[id].locked) { select(id, append); return; }
    if (!append && selected !== null && state.tray.includes(selected)) moveSelection(index);
    else select(id, append);
  });
  $('tray').addEventListener('click', event => {
    if (suppressClick) return;
    const tile = event.target.closest('[data-tile]');
    if (tile) select(Number(tile.dataset.tile), multiSelect || event.shiftKey || event.ctrlKey || event.metaKey);
  });
  function moveSelection(cell, anchor = selected) {
    const result = E.placeGroup(state, Array.from(selection), cell, anchor);
    if (result.changed) placingSelection = false;
    apply(result);
  }
  function returnSelection() {
    const result = E.returnGroup(state, Array.from(selection));
    if (result.changed) placingSelection = false;
    apply(result);
  }
  $('rotate').addEventListener('click', () => { if (selection.size === 1) apply(E.orient(state, selected, 'rotate')); });
  $('flip').addEventListener('click', () => { if (selection.size === 1) apply(E.orient(state, selected, 'flip')); });
  $('return').addEventListener('click', returnSelection);
  $('multi-select').addEventListener('click', () => { multiSelect = !multiSelect; renderTools(); });
  $('selection-clear').addEventListener('click', () => clearSelection(true));
  $('selection-move').addEventListener('click', () => { placingSelection = !placingSelection; renderTools(); ui.bind($('live'), () => $('selection-hint').textContent); });
  document.addEventListener('click', event => {
    // Rendering replaces cell nodes during the click. Its original event path still
    // contains the board, so an internal click must not be mistaken for an outside one.
    if ($('workshop').hidden || suppressClick || event.composedPath().some(node => node.matches?.('#board,#tray,#workshop-controls,dialog,.languages'))) return;
    if (selection.size) clearSelection(true);
  });
  $('shuffle').addEventListener('click', () => { state.tray = E.shuffle(state.tray); persist(); render(); announce('Плитки в россыпи перемешаны.'); });

  // Pointer events support mouse, pen, and touch. Tap selection is always available.
  function beginDrag(event) {
    if (event.button !== 0 || drag) return;
    const tile = event.target.closest('[data-tile]');
    if (!tile || state.tiles[Number(tile.dataset.tile)].locked) return;
    const box = tile.getBoundingClientRect();
    drag = {id: Number(tile.dataset.tile), pointer: event.pointerId, x: event.clientX, y: event.clientY,
      source: tile, width: box.width, started: false, ghost: null, target: null};
    tile.setPointerCapture?.(event.pointerId);
  }
  function dropTarget(x, y) {
    const node = document.elementFromPoint(x, y);
    const cell = node?.closest('#board [data-cell]');
    if (cell) return cell;
    if (node?.closest('#tray')) return $('tray');
    return null;
  }
  function clearHighlight() { document.querySelectorAll('.drop-target,.drop-invalid').forEach(node => node.classList.remove('drop-target', 'drop-invalid')); }
  function moveDrag(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.started && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 7) {
      drag.started = true;
      if (!selection.has(drag.id)) select(drag.id, event.shiftKey || event.ctrlKey || event.metaKey);
      drag.ids = Array.from(selection);
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'drag-ghost';
      const size = Math.max(56, Math.min(drag.width, 110));
      drag.ghost.style.width = drag.ghost.style.height = `${size}px`;
      drag.ghost.append(face(drag.id));
      if (drag.ids.length > 1) {
        const badge = document.createElement('span'); badge.className = 'drag-count'; badge.textContent = `×${drag.ids.length}`; drag.ghost.append(badge);
      }
      document.body.append(drag.ghost);
      for (const id of drag.ids) document.querySelector(`[data-tile="${id}"]`)?.classList.add('drag-source');
      document.body.classList.add('dragging');
    }
    if (!drag.started) return;
    event.preventDefault();
    drag.ghost.style.left = `${event.clientX - parseFloat(drag.ghost.style.width) / 2}px`;
    drag.ghost.style.top = `${event.clientY - parseFloat(drag.ghost.style.height) / 2}px`;
    clearHighlight();
    drag.target = dropTarget(event.clientX, event.clientY);
    if (drag.target?.dataset.cell !== undefined) {
      const plan = E.planGroup(state, drag.ids, Number(drag.target.dataset.cell), drag.id);
      if (plan.error) drag.target.classList.add('drop-invalid');
      else for (const index of plan.cells) $('board').querySelector(`[data-cell="${index}"]`)?.classList.add('drop-target');
    } else drag.target?.classList.add('drop-target');
    const trayBox = $('tray').getBoundingClientRect();
    if (event.clientY >= trayBox.top && event.clientY <= trayBox.bottom) {
      if (event.clientX < trayBox.left + 32) $('tray').scrollLeft -= 16;
      else if (event.clientX > trayBox.right - 32) $('tray').scrollLeft += 16;
    }
  }
  function cancelDrag() {
    if (!drag) return;
    drag.ghost?.remove(); document.querySelectorAll('.drag-source').forEach(node => node.classList.remove('drag-source'));
    if (drag.source.hasPointerCapture?.(drag.pointer)) drag.source.releasePointerCapture(drag.pointer);
    clearHighlight(); document.body.classList.remove('dragging'); drag = null;
  }
  function endDrag(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    const {started, id} = drag, target = dropTarget(event.clientX, event.clientY);
    cancelDrag();
    if (!started) return;
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    if (target?.dataset.cell !== undefined) moveSelection(Number(target.dataset.cell), id);
    else if (target === $('tray') && selection.size && state.board.includes(selected)) returnSelection();
  }
  for (const id of ['board', 'tray']) $(id).addEventListener('pointerdown', beginDrag);
  document.addEventListener('pointermove', moveDrag, {passive: false});
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', cancelDrag);
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('keydown', event => {
    if ($('workshop').hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    if (['p', 'з'].includes(event.key.toLowerCase()) && !event.repeat) {
      if ($('pause-dialog').open) { event.preventDefault(); $('pause-dialog').close(); return; }
      if (!document.querySelector('dialog[open]')) { event.preventDefault(); pause(); return; }
    }
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') {
      if (selected === null) pause();
      else { cancelDrag(); clearSelection(true); }
      return;
    }
    if (selected === null || event.repeat) return;
    const key = event.key.toLowerCase();
    if (selection.size === 1 && !state.tiles[selected].locked && (key === 'r' || key === 'к')) { event.preventDefault(); apply(E.orient(state, selected, 'rotate')); }
    if (selection.size === 1 && !state.tiles[selected].locked && (key === 'f' || key === 'а')) { event.preventDefault(); apply(E.orient(state, selected, 'flip')); }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); if (state.board.includes(selected)) returnSelection(); }
  });
  function dialog(id) { cancelDrag(); $(id).showModal(); }
  function pause() {
    if (!state || $('workshop').hidden || E.count(state) === state.tiles.length) return;
    persist(); dialog('pause-dialog');
  }
  function home() {
    cancelDrag(); resetFinish();
    for (const modal of document.querySelectorAll('dialog[open]')) modal.close();
    $('welcome-screen').hidden = false; $('gallery').hidden = true; $('workshop').hidden = true;
    document.documentElement.classList.remove('workshop-mode');
    document.documentElement.classList.add('welcome-mode');
    $('welcome-start').focus({preventScroll: true});
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function showFinish() {
    if (!finishPending || $('workshop').hidden || E.count(state) !== state.tiles.length || document.querySelector('dialog[open]')) return;
    finishPending = false;
    ui.bind($('finish-art'), () => '«' + ui.title(art) + '»');
    const preview = $('finish-preview');
    preview.style.setProperty('--art-ratio', state.cols / state.rows);
    preview.src = art.base + '/full.webp';
    ui.attr(preview, 'alt', 'Готовое панно «{title}» целиком', () => ({title:ui.title(art)}));
    $('finish-tiles').textContent = state.tiles.length;
    $('finish-next').hidden = artworks.length < 2;
    $('workshop').classList.add('is-finishing'); $('workshop').inert = true;
    finishTimer = setTimeout(() => { dialog('finish-dialog'); }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700);
  }
  $('welcome-start').addEventListener('click', () => { gallery(); $('title').setAttribute('tabindex', '-1'); $('title').focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); });
  $('gallery-home').addEventListener('click', home);
  $('pause').addEventListener('click', pause);
  $('pause-home').addEventListener('click', home);
  document.querySelectorAll('dialog').forEach(modal => modal.addEventListener('close', () => {
    if (modal.id === 'finish-dialog') {
      resetFinish();
      if (!$('workshop').hidden) {
        clearSelection();
        $('art-title').focus({preventScroll: true});
      }
    }
    if (finishPending) showFinish();
  }));
  $('rules-open').addEventListener('click', () => dialog('rules-dialog'));
  $('game-rules').addEventListener('click', () => dialog('rules-dialog'));
  $('reference-open').addEventListener('click', () => {
    const show = $('reference-peek').hidden;
    $('reference-peek').hidden = !show;
    text('reference-open', show ? 'Скрыть картинку' : 'Подсмотреть картинку');
    $('reference-open').setAttribute('aria-expanded', String(show));
    if (show) $('peek-image').src = art.base + '/full.webp';
  });
  $('reference-large').addEventListener('click', () => {
    ui.bind($('reference-title'), () => ui.title(art));
    $('reference-image').src = art.base + '/full.webp';
    dialog('reference-dialog');
  });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  $('restart').addEventListener('click', () => dialog('restart-dialog'));
  $('reset-open').addEventListener('click', () => dialog('restart-dialog'));
  function openExport() {
    if (!state || E.count(state) !== state.tiles.length) return;
    dialog('export-dialog'); window.AugustExport.open(art, state);
  }
  $('export-open').addEventListener('click', openExport);
  $('finish-download').addEventListener('click', openExport);
  $('restart-confirm').addEventListener('click', () => { $('restart-dialog').close(); open(art, state.mode, true); });
  function goGallery() { gallery(); $('title').setAttribute('tabindex', '-1'); $('title').focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }
  $('back').addEventListener('click', goGallery);
  $('complete-gallery').addEventListener('click', goGallery);
  $('finish-gallery').addEventListener('click', () => { $('finish-dialog').close(); goGallery(); });
  $('finish-next').addEventListener('click', () => { $('finish-dialog').close(); $('next-art').click(); });
  $('next-art').addEventListener('click', () => {
    const index = artworks.findIndex(item => item.id === art.id), mode = state.mode;
    const next = artworks.slice(index + 1).concat(artworks.slice(0, index + 1)).find(item => {
      const prior = saved(item.id, mode); return !prior || E.count(prior) < prior.tiles.length;
    });
    if (next && next.id !== art.id) open(next, mode);
    else goGallery();
  });
  $('admire-next').addEventListener('click', () => { if (state && E.count(state) === state.tiles.length) $('next-art').click(); });
  // Avoid overwriting a round from an old tab after another tab has progressed.
  window.addEventListener('storage', event => {
    if (event.key !== KEY) return;
    try {
      const updated = JSON.parse(event.newValue || '{}');
      if (!updated || typeof updated !== 'object' || Array.isArray(updated)) return;
      saves = updated;
      if (state) {
        const latest = saved(art.id, state.mode);
        if (latest) { cancelDrag(); state = latest; selected = null; selection.clear(); placingSelection = false; render(); announce('Прогресс обновлён из другой вкладки.'); }
      } else if (!$('gallery').hidden) gallery();
    } catch { /* Ignore malformed data from another tab. */ }
  });
  document.addEventListener('error', event => {
    if (event.target.tagName !== 'IMG') return;
    $('notice').hidden = false;
    text('notice', 'Не удалось загрузить изображение. Проверь, что папка assets находится рядом с index.html и все подготовленные плитки на месте.');
  }, true);
  if (!artworks?.length) {
    $('notice').hidden = false; text('notice', 'Пока нет подготовленных панно. Запусти prepare_assets.py после добавления изображений.');
    return;
  }
  gallery();
  $('gallery').hidden = true; $('welcome-screen').hidden = false;
  document.documentElement.classList.add('welcome-mode');
})();
