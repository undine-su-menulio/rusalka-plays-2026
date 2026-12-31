/* Local PNG: actual tiled board or whole original. No game-save writes. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ui = window.AugustI18n;
  const text = (id, source, vars) => ui.text(id, source, vars);
  const pending = new Map();
  let fontReady, cjkReady, current = null, generation = 0, downloading = false;

  function asset(id) {
    if (pending.has(id)) return pending.get(id).promise;
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    pending.set(id, {promise, resolve});
    const script = document.createElement('script');
    script.src = `assets/export/${id}.js?v=4`;
    script.onload = () => { script.remove(); };
    script.onerror = () => { script.remove(); pending.delete(id); reject(new Error('asset')); };
    document.head.append(script);
    return promise;
  }
  function receive(id, data) {
    pending.get(id)?.resolve(data);
    // Keep only the active artwork's tile data, not the entire gallery.
    if (id !== 'font') pending.delete(id);
  }
  function font() {
    if (!fontReady) fontReady = asset('font').then(async data => {
      const bytes = Uint8Array.from(atob(data.split(',')[1]), char => char.charCodeAt(0));
      const face = new FontFace('AugustSignature', bytes, {weight: '400'});
      await face.load();
      document.fonts.add(face);
    }).catch(error => { fontReady = null; throw error; });
    return fontReady;
  }
  function cjkFont() {
    if (!cjkReady) cjkReady = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      // Reuse the site's existing, licensed unmodified font data; works on file:.
      script.src = '../february/export-cjk-font.js?v=1';
      script.onload = () => { script.remove(); resolve(window.FEBRUARY_EXPORT_CJK?.font); };
      script.onerror = () => { script.remove(); reject(new Error('CJK font')); };
      document.head.append(script);
    }).then(async data => {
      if (!data) throw new Error('CJK font missing');
      const face = await new FontFace('AugustSignatureCJK', `url(${data})`).load();
      document.fonts.add(face);
    }).catch(error => { cjkReady = null; throw error; });
    return cjkReady;
  }
  function dateLabel() {
    text('export-date', 'Дата подписи: {date} · Шрифт {font}', {date:localDate(),font:'Comfortaa + Unifont'});
  }
  function localDate(now = new Date()) {
    return [now.getDate(), now.getMonth() + 1, now.getFullYear()].map((n, i) => i < 2 ? String(n).padStart(2, '0') : n).join('.');
  }
  function image(data) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img); img.onerror = reject; img.src = data;
    });
  }
  function layout(state) {
    const size = {simple: 360, easy: 180, detailed: 120}[state.mode], gap = size / 30, frame = 16;
    return {size, gap, frame, width: state.cols * size + (state.cols - 1) * gap + frame * 2,
      height: state.rows * size + (state.rows - 1) * gap + frame * 2};
  }
  function ceramic(ctx, img, tile, x, y, size) {
    ctx.save();
    ctx.shadowColor = '#26342766'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#8b7955'; ctx.beginPath(); ctx.roundRect(x, y, size, size, 4); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    ctx.save(); ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(tile.rotation * Math.PI / 2); ctx.scale(tile.flipped ? -1 : 1, 1);
    ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore();
    // Match the field's diagonal glaze, top sheen, and raised light/dark edges.
    const glaze = ctx.createLinearGradient(x, y, x + size, y + size);
    for (const [stop, color] of [[0, '#ffffff6b'], [.23, '#ffffff00'], [.72, '#392c2400'], [1, '#392c2426']]) glaze.addColorStop(stop, color);
    ctx.fillStyle = glaze; ctx.fillRect(x, y, size, size);
    const sheen = ctx.createRadialGradient(x + size * .32, y - size * .25, 0, x + size * .32, y - size * .25, size * .9);
    sheen.addColorStop(0, '#ffffff45'); sheen.addColorStop(1, '#ffffff00');
    ctx.fillStyle = sheen; ctx.fillRect(x, y, size, size);
    const edges = [
      [x, y, x, y + 6, '#ffffff99', '#ffffff00', x, y, size, 6],
      [x, y, x + 5, y, '#ffffff88', '#ffffff00', x, y, 5, size],
      [x, y + size - 7, x, y + size, '#23342b00', '#23342b66', x, y + size - 7, size, 7],
      [x + size - 5, y, x + size, y, '#23342b00', '#23342b55', x + size - 5, y, 5, size]
    ];
    for (const [x0, y0, x1, y1, start, end, left, top, w, h] of edges) {
      const bevel = ctx.createLinearGradient(x0, y0, x1, y1);
      bevel.addColorStop(0, start); bevel.addColorStop(1, end);
      ctx.fillStyle = bevel; ctx.fillRect(left, top, w, h);
    }
    ctx.strokeStyle = '#fcf4d688'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + .5, y + .5, size - 1, size - 1, 4); ctx.stroke();
    ctx.restore();
  }
  function draw() {
    if (!current) return;
    const canvas = $('export-canvas'), state = current.state;
    const whole = $('export-whole').checked;
    const {size, gap, frame} = layout(state);
    const {width, height} = whole ? {width: current.whole.naturalWidth, height: current.whole.naturalHeight} : layout(state);
    const strip = 150, pad = 48, available = width - pad * 2;
    canvas.width = width; canvas.height = height + strip;
    const ctx = canvas.getContext('2d');
    if (whole) ctx.drawImage(current.whole, 0, 0);
    else {
      ctx.fillStyle = '#b9ac8e'; ctx.fillRect(0, 0, width, height);
      state.board.forEach((id, index) => {
      const x = frame + index % state.cols * (size + gap), y = frame + Math.floor(index / state.cols) * (size + gap);
      if (id === null) {
        ctx.fillStyle = '#ddd4c0'; ctx.fillRect(x, y, size, size);
        ctx.strokeStyle = '#a99c80'; ctx.strokeRect(x + .5, y + .5, size - 1, size - 1);
      } else ceramic(ctx, current.images.get(id), state.tiles[id], x, y, size);
      });
    }
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, height, width, strip);
    ctx.strokeStyle = '#d7cbb3'; ctx.beginPath(); ctx.moveTo(pad, height + 1); ctx.lineTo(width - pad, height + 1); ctx.stroke();
    ctx.fillStyle = '#244e8a'; ctx.textBaseline = 'middle';
    const name = $('export-name').value.replace(/\s+/g, ' ').trim();
    function line(text, y, initial) {
      let fontSize = initial;
      ctx.font = `${fontSize}px AugustSignature, AugustSignatureCJK`;
      while (fontSize > 12 && ctx.measureText(text).width > available) ctx.font = `${--fontSize}px AugustSignature, AugustSignatureCJK`;
      ctx.fillText(text, pad, y, available);
    }
    line(current.title, height + 50, 32);
    ctx.fillStyle = '#626c63';
    line(name ? `${name.replace(/[.\s]+$/, '')}. ${localDate()}` : localDate(), height + 108, 25);
    dateLabel();
    canvas.hidden = false;
  }
  async function open(art, boardState) {
    const token = ++generation;
    // Freeze caption language/title before any asynchronous asset or font load.
    const language = ui.lang, title = ui.title(art, language), translate = ui.translator(language);
    $('export-tiled').checked = true;
    $('export-options').disabled = true;
    text('export-description', 'Текущее расположение плиток со швами и глазурью, включая незаполненные клетки.');
    $('export-download').disabled = true; $('export-canvas').hidden = true;
    text('export-status', 'Готовим плиточное панно…');
    dateLabel();
    try {
      // Snapshot before awaiting assets: later gameplay must not alter the exported board.
      const state = JSON.parse(JSON.stringify(boardState));
      if (!window.AugustEngine.valid(state, art.id, state.mode, art.portrait)) throw new Error('state');
      const [data] = await Promise.all([current?.id === art.id ? current.data : asset(art.id), font(), cjkFont()]);
      const grid = data[`${state.cols}x${state.rows}`];
      const images = new Map(await Promise.all(state.board.filter(id => id !== null).map(async id => [id, await image(grid[id])])));
      if (token !== generation) return;
      current = {id: art.id, title, language, translate, state, data, images, whole: current?.id === art.id ? current.whole : null};
      $('export-canvas').lang = language;
      draw(); $('export-download').disabled = false;
      $('export-options').disabled = false;
      text('export-status', 'Имя можно оставить пустым — дата сохранится автоматически.');
    } catch {
      if (token !== generation) return;
      current = null;
      text('export-status', 'Не удалось подготовить PNG. Проверь папку assets/export и открой это окно снова.');
    }
  }
  async function changeVersion() {
    if (!current) return;
    const token = ++generation, chosen = current;
    $('export-download').disabled = true; $('export-canvas').hidden = true;
    text('export-status', 'Готовим выбранную версию…');
    try {
      if ($('export-whole').checked && !chosen.whole) chosen.whole = await asset(`full-${chosen.id}`).then(image);
      if (token !== generation || chosen !== current) return;
      draw(); $('export-download').disabled = false;
      text('export-description', $('export-whole').checked ? 'Цельная исходная картинка без швов и глазури, независимо от хода сборки.' : 'Текущее расположение плиток со швами и глазурью, включая незаполненные клетки.');
      text('export-status', 'Имя можно оставить пустым — дата сохранится автоматически.');
    } catch {
      if (token !== generation) return;
      text('export-status', 'Не удалось загрузить выбранную версию. Выбери другую или попробуй снова.');
    }
  }
  for (const id of ['export-tiled', 'export-whole']) $(id).addEventListener('change', changeVersion);
  $('export-name').addEventListener('input', () => { if (!$('export-download').disabled) draw(); });
  $('export-download').addEventListener('click', async () => {
    if (!current || downloading) return;
    downloading = true; $('export-download').disabled = true;
    $('export-options').disabled = true;
    try {
      draw(); // Refresh the local date, including when the dialog stayed open overnight.
      const blob = await new Promise(resolve => $('export-canvas').toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG');
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = current.translate('Расписной август — панно {id} — {version} — {date}.png', {id:current.id,version:current.translate($('export-whole').checked ? 'цельное' : 'плиточное'),date:localDate()});
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      text('export-status', 'PNG готов. Если браузер спросит, разреши сохранение файла.');
    } catch {
      text('export-status', 'Не удалось сохранить PNG. Попробуй скачать ещё раз.');
    } finally { downloading = false; $('export-download').disabled = false; $('export-options').disabled = false; }
  });
  window.AugustExport = {open, receive};
})();
