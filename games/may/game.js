/* May: input-driven walking, original supplied artwork, no automatic scrolling. */
(function () {
  'use strict';
  const E = window.MayEngine;
  const F = window.MayFinds;
  const I = window.MayI18n;
  const $ = id => document.getElementById(id);
  const canvas = $('canvas'), ctx = canvas.getContext('2d', { alpha: false });
  const backdrop = window.MayBackdrop;
  const platforms = E.level(), pictures = new Map();
  const poses = ['sit', 'stand', 'run-1', 'run-2', 'run-3', 'run-4', 'prepare',
    'jump', 'double', 'apex', 'fall', 'land', 'compress', 'brake', 'mishap'];
  const surface = [0, 47, 43, 43, 13, 38, 13, 14, 43];
  // Sitting paws end above the tail's lowest pixels. Contact is measured at
  // the paws, independently of the canvas edge and both shadow effects.
  const footAnchorY = pose => pose === 'sit' ? 306 : 312;
  let state = E.initial(), active = false, paused = false, loading = false;
  let finds = F.create(platforms), lastFound = -1;
  let keyRight = false, keyLeft = false, previous = 0, accumulator = 0;
  const touches = new Map();
  let airGesture = null;
  const touchUI = () => matchMedia('(max-width:700px),(pointer:coarse)').matches;
  let width = 1200, camera = 0, lastPlace = -1, lastFalls = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const text = I.text;
  for (let i = 0; i < E.COUNT; i++) {
    const dot = document.createElement('span'); dot.title = I.t(E.names[i]);
    $('route').append(dot);
  }
  function clearInput() {
    keyRight = false; keyLeft = false;
    state.jumpBuffer = 0;
    airGesture = null;
    const ids = [...touches.keys()]; touches.clear();
    for (const id of ids) if ($('stage').hasPointerCapture(id)) $('stage').releasePointerCapture(id);
  }
  async function preload() {
    const files = [...poses.map(p => `cat-${p}.webp`),
      ...Array.from({ length: 15 }, (_, i) => `background-${i + 1}.webp`),
      ...Array.from({ length: 8 }, (_, i) => `platform-${i + 1}.webp`),
      ...F.kinds.flatMap(kind => Array.from({ length: 6 }, (_, i) => `find-${kind}-${i + 1}.webp`))];
    let loaded = 0;
    await Promise.all(files.map(name => new Promise((resolve, reject) => {
      if (pictures.has(name)) { loaded++; resolve(); return; }
      const image = new Image();
      image.onload = () => {
        pictures.set(name, image); loaded++;
        text('load-status', 'Собираем афинские тропы… {loaded} / {total}', { loaded, total: files.length }); resolve();
      };
      image.onerror = () => reject(Error(name));
      image.src = `assets/${name}?v=4`;
    })));
  }
  function resize() {
    const box = $('stage').getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = Math.max(500, Math.min(1600, box.width / box.height * 650));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr);
    render();
  }
  new ResizeObserver(resize).observe($('stage'));
  function updateHUD() {
    const place = Math.max(0, backdrop.sceneStarts.findLastIndex(x => state.x >= x));
    if (lastPlace !== place) {
      lastPlace = place; text('place', E.names[place]);
      text('progress-label', `${place + 1} / 15`);
      text('announcement', '{place}. Место {number} из пятнадцати.', { place: E.names[place], number: place + 1 });
    }
    [...$('route').children].forEach((dot, i) => {
      dot.className = `${i < state.visited ? 'visited' : ''} ${i === place ? 'current' : ''}`;
      if (i === place) dot.setAttribute('aria-current', 'step'); else dot.removeAttribute('aria-current');
    });
    if (state.falls !== lastFalls) {
      lastFalls = state.falls; clearInput();
      text('announcement', 'Мягкая посадка! Вернулись на безопасную площадку. Можно попробовать ещё.');
    }
    if (lastFound !== finds.total) {
      lastFound = finds.total;
      for (const kind of F.kinds) text(`find-count-${kind}`, finds.counts[kind]);
      if (finds.total > 0) text('announcement', '{notice}. Всего находок: {total}.', { notice: finds.notice, total: finds.total });
    }
    const message = state.mishap > 0 ? 'Ничего страшного. Попробуем с безопасной площадки.'
      : state.won ? 'Ура, вы дома! Теперь можно отдохнуть.'
        : state.grounded && !state.moving && state.idle > 1
          ? (touchUI() ? 'Удерживайте край поля для бега. Свайп по диагонали вверх — прыжок.'
            : state.x < 300 ? 'Исследуйте Афины: управляйте кошечкой стрелочками ← и →.' : 'Вперёд или назад? Выбирайте тропу стрелочками ← и →.') : '';
    const discovery = !state.won && finds.time < finds.noticeUntil ? finds.notice : '';
    text('scene-note', discovery || message);
    $('scene-note').classList.toggle('discovery', !!discovery);
    $('stage').dataset.pose = state.pose;
    $('stage').dataset.place = String(place + 1);
    $('ending-fade').style.opacity = state.won ? Math.max(0, Math.min(1, (state.winTime - 3) / 3)) : 0;
  }
  function drawBackdrop() {
    ctx.fillStyle = '#e9e4da'; ctx.fillRect(0, 0, width, 650);
    // Tiles are exact adjacent cuts of one aligned panorama. A fixed spatial
    // camera ratio preserves artwork proportions; resting never moves it.
    const offset = camera * (backdrop.width - width) / (backdrop.worldWidth - width);
    let left = 0;
    for (let i = 0; i < 15; i++) {
      const tileWidth = backdrop.tileWidths[i];
      if (left + tileWidth >= offset && left <= offset + width) {
        const picture = pictures.get(`background-${i + 1}.webp`);
        if (picture) {
          // One extra source pixel from the neighbour prevents subpixel cracks.
          ctx.drawImage(picture, left - offset, 0, tileWidth, 710);
          if (i < 14) {
            const next = pictures.get(`background-${i + 2}.webp`);
            if (next) ctx.drawImage(next, 0, 0, 1, 710, left + tileWidth - offset, 0, 1, 710);
          }
        }
      }
      left += tileWidth;
    }
  }
  function render() {
    if (!pictures.size || !canvas.width) return;
    camera = Math.max(0, Math.min(backdrop.worldWidth - width, state.x - width * .32));
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / 650, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    drawBackdrop();
    for (const p of platforms) {
      // The home terrace already supplies its own painted floor.
      if (p.x >= E.END) continue;
      if (p.x + p.width < camera - 20 || p.x > camera + width + 20) continue;
      let art = p.art;
      // Vary the supplied modular pieces without recoloring or distorting them.
      if (p.id % 4 === 2 && p.scene % 3 === 1) art = 3;
      if (p.id % 4 === 1 && p.scene % 4 === 2) art = 6;
      const image = pictures.get(`platform-${art}.webp`);
      if (!image) continue;
      const scale = p.width / image.width;
      ctx.drawImage(image, p.x - camera, p.y - surface[art] * scale,
        p.width, image.height * scale);
    }
    drawFinds();
    // A soft contact shadow anchors paws; a subtle silhouette shadow separates
    // pale fur from the bright scenery, including during a jump.
    const support = platforms.flatMap(E.surfaces).filter(p => state.x >= p.x - 18
      && state.x <= p.x + p.width + 18 && p.y >= state.y - 2).sort((a, b) => a.y - b.y)[0];
    if (support) {
      const distance = Math.max(0, support.y - state.y);
      const radius = Math.max(14, 32 - distance * .035);
      ctx.save(); ctx.translate(state.x - camera, support.y + 3); ctx.scale(1, .24);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      shadow.addColorStop(0, `rgba(22,49,63,${.35 / (1 + distance / 140)})`);
      shadow.addColorStop(1, 'rgba(22,49,63,0)');
      ctx.fillStyle = shadow; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // Discrete original poses: no blending, tweening, inertia or camera easing.
    const image = pictures.get(`cat-${state.pose}.webp`);
    if (image) {
      const scale = .47;
      ctx.save(); ctx.translate(state.x - camera, state.y); ctx.scale(state.facing, 1);
      ctx.shadowColor = 'rgba(21,51,69,.65)'; ctx.shadowBlur = 7 * canvas.width / width;
      ctx.shadowOffsetY = 2 * canvas.height / 650;
      ctx.drawImage(image, -190 * scale, -footAnchorY(state.pose) * scale, 380 * scale, 330 * scale);
      ctx.restore();
    }
  }
  function drawFinds() {
    for (const item of finds.items) {
      const view = F.appearance(item, finds.time, reduced.matches);
      if (!view || view.x < camera - 130 || view.x > camera + width + 130) continue;
      const image = pictures.get(`find-${item.kind}-${view.frame + 1}.webp`);
      if (!image) continue;
      const scale = { pigeon: .34, butterfly: .25, feather: .25, sunlight: .3 }[item.kind];
      const anchorY = item.kind === 'pigeon' ? 280 : 162;
      ctx.save(); ctx.translate(view.x - camera, view.y); ctx.globalAlpha = view.alpha;
      if (item.kind === 'pigeon' || item.kind === 'butterfly') ctx.scale(item.kind === 'pigeon' && item.collected ? item.direction : item.facing, 1);
      if (item.kind === 'sunlight') ctx.scale(1, .5);
      ctx.drawImage(image, -176 * scale, -anchorY * scale, 352 * scale, 324 * scale);
      ctx.restore();
    }
  }
  function tick(now) {
    requestAnimationFrame(tick);
    if (!active || paused || document.hidden) { previous = now; accumulator = 0; return; }
    accumulator += Math.min((now - (previous || now)) / 1000, .06); previous = now;
    while (accumulator >= 1 / 120) {
      const direction = touchDirection();
      const falls = state.falls;
      E.update(state, { right: keyRight || direction > 0, left: keyLeft || direction < 0 }, 1 / 120, platforms);
      F.update(finds, state, 1 / 120);
      if (airGesture) {
        if (!state.grounded) airGesture.inFlight = true;
        if ((state.grounded && airGesture.inFlight) || state.falls !== falls) airGesture = null;
      }
      accumulator -= 1 / 120;
    }
    updateHUD(); render();
    if (state.won && state.winTime >= 6 && !$('finish').open) finish();
  }
  requestAnimationFrame(tick);
  async function start() {
    if (loading) return;
    window.MayMusic.start();
    loading = true; $('start').disabled = true; $('load-status').hidden = false;
    try {
      await preload(); closeDialogs();
      state = E.initial(); lastPlace = -1; lastFalls = 0; clearInput();
      finds = F.create(platforms); lastFound = -1;
      $('welcome').hidden = true; $('play').hidden = false;
      active = true; paused = false; previous = 0; accumulator = 0;
      updateHUD(); resize();
      $('game-shell').scrollIntoView({ behavior: 'instant', block: 'start' });
      $('stage').focus({ preventScroll: true });
      window.dispatchEvent(new Event('may-started'));
    } catch (error) {
      text('load-status', 'Не удалось загрузить рисунки. Проверьте папку assets и попробуйте ещё раз.');
    } finally { loading = false; $('start').disabled = false; }
  }
  function closeDialogs() {
    for (const id of ['pause-dialog', 'finish']) if ($(id).open) $(id).close();
    document.body.classList.remove('modal-open');
  }
  function pause() {
    if (!active || paused || $('finish').open) return;
    paused = true; clearInput(); $('pause-dialog').showModal();
    document.body.classList.add('modal-open'); $('resume').focus();
  }
  function resume() {
    closeDialogs(); paused = false; previous = 0; accumulator = 0;
    $('stage').focus({ preventScroll: true });
  }
  function home() {
    active = false; paused = false; clearInput(); closeDialogs();
    $('play').hidden = true; $('welcome').hidden = false;
    $('load-status').hidden = true; $('start').focus({ preventScroll: true });
    $('game-shell').scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  function finish() {
    text('finish-finds', finds.total ? 'Воспоминания о прогулке: {total}. Голуби — {pigeon}, бабочки — {butterfly}, пёрышки — {feather}, солнечные зайчики — {sunlight}.' : 'У каждого исследования свой маршрут — и свои маленькие открытия.', { total: finds.total, ...finds.counts });
    paused = true; clearInput(); $('finish').showModal();
    document.body.classList.add('modal-open');
    $('finish-title').focus({ preventScroll: true });
  }
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('home').addEventListener('click', home);
  $('finish-home').addEventListener('click', home);
  $('pause-dialog').addEventListener('cancel', event => { event.preventDefault(); resume(); });
  $('finish').addEventListener('cancel', event => event.preventDefault());
  function canControl() { return active && !paused && !state.won; }
  document.addEventListener('keydown', event => {
    if (!active || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (event.repeat || $('finish').open) return;
      event.preventDefault(); if (paused) resume(); else pause(); return;
    }
    if (!canControl()) return;
    if (event.code === 'ArrowRight') { event.preventDefault(); keyRight = true; }
    if (event.code === 'ArrowLeft') { event.preventDefault(); keyLeft = true; }
    if (event.code === 'Space') {
      if (event.target.closest('button')) return;
      event.preventDefault(); if (!event.repeat) E.requestJump(state);
    }
  });
  document.addEventListener('keyup', event => {
    if (event.code === 'ArrowRight') { keyRight = false; if (active) event.preventDefault(); }
    if (event.code === 'ArrowLeft') { keyLeft = false; if (active) event.preventDefault(); }
  });
  function touchDirection() {
    let left = false, right = false, held = false;
    for (const touch of touches.values()) {
      // Brief recognition window keeps a diagonal swipe from first running
      // toward the edge where the finger started. This is not movement easing.
      if (!touch.swiped && touch.edge && !touch.dragged && state.time - touch.started >= .1) {
        held = true; left ||= touch.edge < 0; right ||= touch.edge > 0;
      }
    }
    return held ? Number(right) - Number(left) : airGesture?.direction || 0;
  }
  function recognizeSwipe(event, touch) {
    if (touch.swiped || !canControl()) return;
    const dx = event.clientX - touch.x, dy = event.clientY - touch.y;
    if (Math.hypot(dx, dy) > 16) touch.dragged = true;
    const minimum = touch.threshold;
    if (state.time - touch.started > .7 || -dy < minimum || Math.abs(dx) < minimum
      || Math.abs(dx) < -dy * .25 || Math.abs(dx) > -dy * 3) return;
    touch.swiped = true; // Exactly one jump per physical contact.
    if (state.jumpBuffer > 0 || (!state.grounded && state.coyote <= 0 && state.jumps >= 2)) return;
    airGesture = { direction: Math.sign(dx), inFlight: false, owner: event.pointerId };
    E.requestJump(state);
  }
  $('stage').addEventListener('pointerdown', event => {
    $('stage').focus({ preventScroll: true });
    if (!canControl() || !['touch', 'pen'].includes(event.pointerType)) return;
    event.preventDefault();
    const box = $('stage').getBoundingClientRect(), x = event.clientX - box.left;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY, started: state.time,
      threshold: Math.max(20, Math.min(34, box.width * .06)),
      edge: x <= box.width * .22 ? -1 : x >= box.width * .78 ? 1 : 0,
      swiped: false, dragged: false });
    $('stage').setPointerCapture(event.pointerId);
  });
  $('stage').addEventListener('pointermove', event => {
    const touch = touches.get(event.pointerId);
    if (!touch) return;
    event.preventDefault(); recognizeSwipe(event, touch);
  });
  $('stage').addEventListener('pointerup', event => {
    const touch = touches.get(event.pointerId);
    if (!touch) return;
    event.preventDefault(); recognizeSwipe(event, touch);
    touches.delete(event.pointerId);
    if ($('stage').hasPointerCapture(event.pointerId)) $('stage').releasePointerCapture(event.pointerId);
    // A completed swipe carries only until landing, never into automatic run.
  });
  for (const type of ['pointercancel', 'lostpointercapture']) $('stage').addEventListener(type, event => {
    if (!touches.delete(event.pointerId)) return;
    if (airGesture?.owner === event.pointerId) { airGesture = null; state.jumpBuffer = 0; }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', pause);
  window.addEventListener('pagehide', clearInput);
  window.addEventListener('may-language-change', () => {
    [...$('route').children].forEach((dot, i) => { dot.title = I.t(E.names[i]); });
  });
  // Read-only diagnostics, also useful for offline regression tests.
  window.MayGame = Object.freeze({
    snapshot: () => ({ ...state, camera, width, active, paused, loaded: pictures.size,
      foundTotal: finds.total, foundCounts: { ...finds.counts } }),
    ready: () => !loading && pictures.size === 62,
    reducedMotion: () => reduced.matches
  });
  window.dispatchEvent(new Event('may-ready'));
})();
