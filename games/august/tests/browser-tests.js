(async () => {
  'use strict';
  const KEY = 'august-maiolica-v1', E = AugustEngine;
  const original = localStorage.getItem(KEY);
  let checks = 0, frame;
  const log = text => { document.getElementById('log').textContent += text + '\n'; };
  function check(condition, label) { checks++; if (!condition) throw new Error(label); }
  function load() {
    return new Promise((resolve, reject) => {
      if (frame) frame.remove();
      frame = document.createElement('iframe'); frame.width = 1280; frame.height = 900;
      frame.onload = () => { frame.contentDocument.getElementById('welcome-start').click(); resolve(frame.contentDocument); };
      frame.onerror = reject; frame.src = '../index.html?test=' + Date.now(); document.body.append(frame);
    });
  }
  try {
    localStorage.removeItem(KEY);
    let doc = await load();
    const get = id => doc.getElementById(id);
    const click = id => get(id).click();
    function visibleWorkshop(width, height, label) {
      check(doc.documentElement.scrollHeight <= height + 1, `No page scrolling: ${label}`);
      for (const selector of ['#workshop-controls','.workshop-heading','#board','.reference-art','.tray-panel']) {
        if (selector === '.reference-art' && get('reference-peek').hidden) continue;
        const b = doc.querySelector(selector).getBoundingClientRect();
        check(b.left >= -1 && b.top >= -1 && b.right <= width + 1 && b.bottom <= height + 1 && b.height > 0, `Visible ${selector}: ${label}`);
      }
    }
    function save() { return JSON.parse(localStorage.getItem(KEY) || '{}'); }
    function start(id = AugustArt[0].id, mode = 'easy') { doc.querySelector(`[data-art="${id}"][data-mode="${mode}"]`).click(); }
    function version(value) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { observer.disconnect(); reject(new Error('PNG version did not become ready')); }, 10000);
        const observer = new MutationObserver(() => {
          if (!get('export-download').disabled) { clearTimeout(timer); observer.disconnect(); resolve(); }
        });
        observer.observe(get('export-download'), {attributes:true, attributeFilter:['disabled']});
        get(`export-${value}`).checked = true;
        get(`export-${value}`).dispatchEvent(new frame.contentWindow.Event('change', {bubbles:true}));
      });
    }
    check(AugustEngineTests.passed, 'Engine suite completed');
    check(doc.querySelectorAll('.art-card').length === AugustArt.length, 'Gallery includes all supplied images');
    check(doc.querySelectorAll('.mode-button').length === AugustArt.length * 3, 'Three detail levels for every artwork');
    for (const width of [320,390,768,1280]) {
      frame.width = width; void doc.documentElement.offsetWidth;
      check(doc.documentElement.scrollWidth <= width + 1, `Three-level gallery has no horizontal overflow at ${width}`);
    }
    frame.width = 1280;
    start();
    check(doc.querySelectorAll('.cell').length === 48, '48-cell default');
    check(doc.querySelectorAll('.tray-tile').length === 48, '48 available tiles');
    check(get('export-open').classList.contains('primary') && !get('export-open').classList.contains('text-button'), 'Download is a prominent real button');
    check(get('flip').textContent.includes('Отзеркалить') && !doc.body.textContent.includes('Отразить'), 'Mirror wording updated');
    check(get('rotate').disabled && get('flip').disabled, 'Tools initially inactive');
    const key = `${AugustArt[0].id}:easy`, first = save()[key];
    const id = first.tray[0], tile = () => doc.querySelector(`[data-tile="${id}"]`);
    tile().click();
    check(!get('rotate').disabled, 'Click selects tile');
    const beforeRotate = save()[key].tiles[id].rotation;
    click('rotate');
    check(save()[key].tiles[id].rotation === (beforeRotate + 1) % 4, 'Rotate tool');
    const beforeKey = save()[key].tiles[id].rotation;
    doc.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', {key:'r',bubbles:true}));
    check(save()[key].tiles[id].rotation === (beforeKey + 1) % 4, 'R key rotates');
    const beforeFlip = save()[key].tiles[id];
    click('flip');
    const afterFlip = save()[key].tiles[id];
    check(afterFlip.flipped !== beforeFlip.flipped && afterFlip.rotation === (4 - beforeFlip.rotation) % 4, 'Screen horizontal mirror tool');
    const cell = (id + 1) % 48;
    doc.querySelector(`[data-cell="${cell}"]`).click();
    check(save()[key].board[cell] === id, 'Tap placement');
    check(doc.querySelector('.selected')?.dataset.tile === String(id) && !get('rotate').disabled, 'Placement retains selected tile');
    doc.querySelector(`[data-cell="${cell}"]`).click();
    click('return');
    check(save()[key].board[cell] === null && save()[key].tray.includes(id), 'Return tool');
    check(doc.querySelector('#tray .selected')?.dataset.tile === String(id), 'Return retains selection in tray');
    const exportSave = localStorage.getItem(KEY);
    check(get('export-open').hidden && get('export-open').disabled, 'Download hidden until completion');
    click('export-open');
    get('export-open').dispatchEvent(new frame.contentWindow.Event('click'));
    check(!get('export-dialog').open, 'Incomplete puzzle cannot open download');
    get('export-dialog').showModal(); // Exercise renderer independently of completed-only UI.
    await frame.contentWindow.AugustExport.open(AugustArt[0], save()[key]);
    check(!get('export-download').disabled && !get('export-canvas').hidden, 'Export ready after source and Comfortaa load');
    check(get('export-canvas').width === 1514 && get('export-canvas').height === 1292, 'Landscape square tiles plus grout, frame and signature strip');
    check(frame.contentWindow.document.fonts.check('32px AugustSignature'), 'Embedded Comfortaa loaded');
    const context = get('export-canvas').getContext('2d'), text = [], fillText = context.fillText;
    context.fillText = function (...args) { text.push({text:args[0], font:this.font, y:args[2]}); return fillText.apply(this, args); };
    for (const name of ['', 'Мария Казакова', 'ОченьДлинноеИмя'.repeat(6)]) {
      get('export-name').value = name;
      get('export-name').dispatchEvent(new frame.contentWindow.Event('input', {bubbles:true}));
      const lines = text.slice(-2);
      check(lines[0].text === AugustArt[0].title && lines[1].text === (name ? `${name}. ` : '') + get('export-date').textContent.match(/\d{2}\.\d{2}\.\d{4}/)[0] && lines.every(line => line.font.includes('AugustSignature') && line.y > 1142), 'Two levels: title, then name and date in Comfortaa below tiles');
    }
    const now = new Date(), date = [now.getDate(),now.getMonth()+1,now.getFullYear()].map((n,i)=>i<2?String(n).padStart(2,'0'):n).join('.');
    check(text.at(-1).text.endsWith(date), 'Current local calendar date');
    context.fillText = fillText;
    const png = await new Promise(resolve => get('export-canvas').toBlob(resolve, 'image/png'));
    check(png?.type === 'image/png' && png.size > 10000, 'Canvas produces nonempty untainted PNG');
    check(localStorage.getItem(KEY) === exportSave && doc.querySelector('#tray .selected')?.dataset.tile === String(id), 'Export leaves save and selection unchanged');
    await version('whole');
    check(get('export-canvas').width === 1448 && get('export-canvas').height === 1236, 'Whole landscape export uses full uncropped original');
    const fullBlob = await new Promise(resolve => get('export-canvas').toBlob(resolve, 'image/png'));
    check(fullBlob?.type === 'image/png' && fullBlob.size > 100000, 'Whole PNG is untainted and encodes successfully');
    check(localStorage.getItem(KEY) === exportSave, 'Switching PNG versions does not change puzzle progress');
    await version('tiled');
    check(get('export-canvas').width === 1514 && get('export-canvas').height === 1292, 'Switching back restores tiled board preview');
    const portraitArt = AugustArt.find(item => item.portrait), portraitState = E.create(portraitArt.id, 'easy', true);
    portraitState.tiles.forEach(tile => { tile.rotation = 0; tile.flipped = false; });
    portraitState.tiles.forEach(tile => E.place(portraitState, tile.id, tile.id));
    await frame.contentWindow.AugustExport.open(portraitArt, portraitState);
    check(get('export-canvas').width === 1142 && get('export-canvas').height === 1664, 'Portrait tile export dimensions');
    await version('whole');
    check(get('export-canvas').width === 1086 && get('export-canvas').height === 1598, 'Whole portrait export uses full uncropped original');
    await version('tiled');
    const pixels = get('export-canvas').getContext('2d');
    const rgba = (x,y) => Array.from(pixels.getImageData(x,y,1,1).data);
    check(JSON.stringify(rgba(199,106)) !== JSON.stringify(rgba(106,106)), 'Visible grout between physical tiles, not a flat original');
    const centers = Array.from({length:48}, (_,i) => [16 + i % 6 * 186 + 90, 16 + Math.floor(i / 6) * 186 + 90]);
    const frozenCenters = centers.map(([x,y]) => rgba(x,y));
    portraitState.board.fill(null); // Export must retain its own snapshot, not this caller-owned state.
    get('export-name').dispatchEvent(new frame.contentWindow.Event('input', {bubbles:true}));
    check(centers.every(([x,y],i) => rgba(x,y).every((value,c) => Math.abs(value - frozenCenters[i][c]) <= 2)), 'Snapshot remains stable after source state changes');
    const transformed = E.create(portraitArt.id, 'detailed', true);
    transformed.tiles[17].rotation = 1; transformed.tiles[17].flipped = true;
    E.place(transformed, 17, 0);
    const rotations = [], scales = [], drawCalls = [];
    const realRotate = pixels.rotate, realScale = pixels.scale, realDraw = pixels.drawImage;
    pixels.rotate = function(angle) { rotations.push(angle); return realRotate.call(this,angle); };
    pixels.scale = function(x,y) { scales.push([x,y]); return realScale.call(this,x,y); };
    pixels.drawImage = function(img,...args) { drawCalls.push(img); return realDraw.call(this,img,...args); };
    await frame.contentWindow.AugustExport.open(portraitArt, transformed);
    pixels.rotate = realRotate; pixels.scale = realScale; pixels.drawImage = realDraw;
    check(drawCalls.length === 1 && rotations[0] === Math.PI / 2 && scales[0][0] === -1, 'Actual board tile placement, rotation and reflection exported; empty cells not auto-filled');
    check(get('export-canvas').width === 1144 && get('export-canvas').height === 1666, 'Detailed portrait 108-tile geometry');
    const linkProto = frame.contentWindow.HTMLAnchorElement.prototype, realClick = linkProto.click;
    let downloadLink = null;
    linkProto.click = function () { downloadLink = {name:this.download, href:this.href}; };
    try {
      click('export-download');
      await new Promise(resolve => {
        const observer = new frame.contentWindow.MutationObserver(() => {
          if (!get('export-download').disabled) { observer.disconnect(); resolve(); }
        });
        observer.observe(get('export-download'), {attributes:true, attributeFilter:['disabled']});
      });
      check(downloadLink?.name.endsWith('.png') && downloadLink.href.startsWith('blob:'), 'Download produces PNG filename and local blob URL');
    } finally { linkProto.click = realClick; }
    check(doc.querySelectorAll('.maiolica-icon use').length === 4, 'Completion icon depicts four ceramic tiles');
    get('export-dialog').querySelector('[data-close]').click();
    log('PASS: tiled PNG, grout/glaze, both grids, actual arrangement/orientation/empty cells, snapshot, two-level Comfortaa caption, local date and unchanged saves.');
    check(!get('reference-peek').hidden && get('peek-image').getAttribute('src').endsWith('/full.webp') && get('reference-open').getAttribute('aria-expanded') === 'true', 'Reference visible by default in its original position');
    click('reference-large');
    check(get('reference-dialog').open && get('reference-image').getAttribute('src').endsWith('/full.webp'), 'Reference dialog');
    get('reference-dialog').querySelector('[data-close]').click();
    click('reference-open');
    check(get('reference-peek').hidden, 'Reference can be hidden again');
    click('reference-open');
    check(!get('reference-peek').hidden, 'Reference can be reopened');
    click('game-rules'); check(get('rules-dialog').open, 'Rules dialog'); get('rules-dialog').close();
    click('pause'); check(get('pause-dialog').open, 'Monthly pause panel'); get('pause-dialog').querySelector('[data-close]').click();
    check(!get('pause-dialog').open, 'Pause resume');
    doc.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', {key:'p',bubbles:true}));
    check(get('pause-dialog').open, 'P pauses');
    for (const [width, height] of [[320,568],[390,844],[844,390],[1280,800]]) {
      frame.width = width; frame.height = height; void doc.documentElement.offsetWidth;
      const panel = get('pause-dialog');
      check(panel.scrollWidth <= panel.clientWidth + 1, `Pause no inner overflow ${width}`);
      check(panel.getBoundingClientRect().width <= width, `Pause fits ${width}`);
    }
    doc.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', {key:'p',bubbles:true}));
    check(!get('pause-dialog').open, 'P resumes');
    frame.width = 1280; frame.height = 900;
    const prior = JSON.stringify(save()[key]);
    click('reset-open'); check(get('restart-dialog').open, 'Visible reset button confirms first'); get('restart-dialog').close();
    check(JSON.stringify(save()[key]) === prior, 'Cancel restart keeps progress');
    doc = await load();
    start();
    check(JSON.stringify(save()[key]) === prior, 'Reload preserves exact round and tray');
    // Solve one actual UI tile, then confirm lock and green feedback.
    const current = save()[key], target = current.tray[0];
    doc.querySelector(`[data-tile="${target}"]`).click();
    if (current.tiles[target].flipped) click('flip');
    for (let turn = 0; save()[key].tiles[target].rotation && turn < 4; turn++) click('rotate');
    doc.querySelector(`[data-cell="${target}"]`).click();
    check(save()[key].tiles[target].locked, 'Correct tile locks through UI');
    check(doc.querySelector(`[data-cell="${target}"]`).classList.contains('correct'), 'Green feedback');
    check(doc.querySelector(`[data-cell="${target}"]`).classList.contains('selected') && get('rotate').disabled && get('selection-move').disabled, 'Correct tile remains selected but locked');
    const locked = JSON.stringify(save()[key]);
    doc.querySelector(`[data-cell="${target}"]`).click(); click('rotate');
    check(JSON.stringify(save()[key]) === locked, 'Locked UI tile unchanged');
    log('PASS: gallery, transformations, tap placement, return, reference, rules, restart cancellation, reload, and lock feedback.');
    // Pointer-event path, including cancellation and a real drop location.
    const dragId = save()[key].tray[0];
    const source = doc.querySelector(`[data-tile="${dragId}"]`);
    let destination = (dragId + 1) % 48;
    while (save()[key].tiles[save()[key].board[destination]]?.locked) destination = (destination + 1) % 48;
    const dest = doc.querySelector(`[data-cell="${destination}"]`);
    source.scrollIntoView({block:'center'});
    const sb = source.getBoundingClientRect(), w = frame.contentWindow;
    // Synthetic pointers cannot capture, but use the same pointer handlers and hit test.
    const nativeCapture = w.Element.prototype.setPointerCapture;
    w.Element.prototype.setPointerCapture = function () {};
    source.dispatchEvent(new w.PointerEvent('pointerdown', {bubbles:true, pointerId:41, button:0, clientX:sb.x+10, clientY:sb.y+10}));
    dest.scrollIntoView({block:'center'});
    const db = dest.getBoundingClientRect();
    doc.dispatchEvent(new w.PointerEvent('pointermove', {bubbles:true, pointerId:41, clientX:db.x+db.width/2, clientY:db.y+db.height/2, cancelable:true}));
    doc.dispatchEvent(new w.PointerEvent('pointerup', {bubbles:true, pointerId:41, clientX:db.x+db.width/2, clientY:db.y+db.height/2}));
    w.Element.prototype.setPointerCapture = nativeCapture;
    check(save()[key].board[destination] === dragId, 'Pointer drag places a tile');
    check(!doc.querySelector('.drag-ghost'), 'Drag ghost cleaned');
    await new Promise(resolve => frame.contentWindow.setTimeout(resolve, 0));
    // A denied storage write leaves a fully playable in-memory round.
    const storagePrototype = frame.contentWindow.Storage.prototype;
    const nativeSet = storagePrototype.setItem;
    storagePrototype.setItem = function () { throw new Error('Quota blocked for test'); };
    const quotaId = save()[key].tray[0];
    doc.querySelector(`[data-tile="${quotaId}"]`).click();
    const transformBefore = get('preview').querySelector('img').style.transform;
    click('rotate');
    check(!get('notice').hidden && get('save-status').textContent.includes('недоступно'), 'Storage failure explained');
    check(get('preview').querySelector('img').style.transform !== transformBefore, 'Game works without storage writes');
    storagePrototype.setItem = nativeSet;
    click('rotate');
    check(get('notice').hidden, 'Storage recovers on next write');
    // Deterministic interaction fixtures for safe deselection and atomic group moves.
    const grouped = E.create(AugustArt[0].id, 'easy', AugustArt[0].portrait);
    grouped.tiles.forEach(tile => { tile.rotation = 1; tile.flipped = false; });
    E.place(grouped, 10, 0); E.place(grouped, 11, 1); E.place(grouped, 12, 8);
    grouped.tiles[47].rotation = 0; E.place(grouped, 47, 47);
    const groupStore = save(); groupStore[key] = grouped; localStorage.setItem(KEY, JSON.stringify(groupStore));
    doc = await load(); start();
    const at = index => doc.querySelector(`[data-cell="${index}"]`);
    const pick = (id, modifiers = {}) => doc.querySelector(`[data-tile="${id}"]`).dispatchEvent(new frame.contentWindow.MouseEvent('click', {bubbles:true, ...modifiers}));
    pick(10);
    const still = JSON.stringify(save()[key]);
    at(2).click();
    check(JSON.stringify(save()[key]) === still && !doc.querySelector('.selected'), 'Empty cell deselects board tile without moving');
    pick(10); doc.querySelector('.workshop-title').click();
    check(JSON.stringify(save()[key]) === still && !doc.querySelector('.selected'), 'Outside click deselects without moving');
    pick(20); at(3).click(); at(4).click();
    check(save()[key].board[3] === 20 && save()[key].board[4] === null, 'Second empty click does not move previously placed tray tile');
    pick(10); pick(11, {ctrlKey:true}); pick(12, {shiftKey:true});
    check(doc.querySelectorAll('.selected').length === 3 && get('rotate').disabled, 'Ctrl/Shift selects a board group');
    click('selection-move'); at(16).click();
    check([16,17,24].every((cell,index) => save()[key].board[cell] === [10,11,12][index]), 'Explicit group move preserves relative geometry');
    check(doc.querySelectorAll('#board .selected').length === 3, 'Group move retains all selected tiles');
    click('multi-select');
    check(doc.querySelectorAll('.selected').length === 3, 'Touch-friendly multi-select toggle');
    const groupWindow = frame.contentWindow;
    const groupSource = doc.querySelector('[data-tile="11"]');
    groupSource.scrollIntoView({block:'center'});
    const gs = groupSource.getBoundingClientRect();
    const groupCapture = groupWindow.Element.prototype.setPointerCapture;
    groupWindow.Element.prototype.setPointerCapture = function () {};
    groupSource.dispatchEvent(new groupWindow.PointerEvent('pointerdown', {bubbles:true,pointerId:42,button:0,clientX:gs.x+4,clientY:gs.y+4}));
    at(33).scrollIntoView({block:'center'}); const gt = at(33).getBoundingClientRect();
    const groupPointer = {bubbles:true,pointerId:42,clientX:gt.x+gt.width/2,clientY:gt.y+gt.height/2,cancelable:true};
    doc.dispatchEvent(new groupWindow.PointerEvent('pointermove', groupPointer));
    check(doc.querySelector('.drag-count')?.textContent === '×3' && doc.querySelectorAll('.drop-target').length === 3, 'Group ghost and destination preview');
    doc.dispatchEvent(new groupWindow.PointerEvent('pointerup', groupPointer));
    groupWindow.Element.prototype.setPointerCapture = groupCapture;
    check([32,33,40].every((cell,index) => save()[key].board[cell] === [10,11,12][index]), 'Drag moves all selected tiles using dragged tile anchor');
    await new Promise(resolve => groupWindow.setTimeout(resolve, 0));
    check(doc.querySelectorAll('#board .selected').length === 3, 'Group drag retains selection');
    click('return');
    check([10,11,12].every(id => save()[key].tray.includes(id)), 'Return whole group');
    check(doc.querySelectorAll('#tray .selected').length === 3, 'Group return retains selection');
    click('multi-select');
    check(doc.querySelectorAll('.selected').length === 3, 'Leaving multi-select mode does not deselect');
    click('multi-select'); click('selection-clear');
    pick(21); pick(22); click('selection-move'); at(6).click();
    check(save()[key].board[6] === 21 && save()[key].board[7] === 22, 'Tray group placement');
    click('selection-move');
    const beforeReject = JSON.stringify(save()[key]); at(7).click();
    check(JSON.stringify(save()[key]) === beforeReject && get('live').textContent.includes('край'), 'Out-of-bounds group fails atomically');
    at(46).click();
    check(JSON.stringify(save()[key]) === beforeReject && get('live').textContent.includes('закреплённая'), 'Locked cell blocks entire group');
    check(E.valid(save()[key], AugustArt[0].id, 'easy', AugustArt[0].portrait), 'Group UI preserves round invariants');
    log('PASS: optional reference, empty/outside deselection, Ctrl/Shift and touch multi-selection, group preview, group drag, explicit move, return and atomic rejection.');
    // Seed a nearly complete round to check completion solely through final UI placement.
    const seeded = E.create(AugustArt[0].id, 'easy', AugustArt[0].portrait);
    for (let i = 0; i < seeded.tiles.length - 1; i++) {
      seeded.tiles[i].rotation = 0; seeded.tiles[i].flipped = false; E.place(seeded, i, i);
    }
    const last = seeded.tiles.length - 1;
    seeded.tiles[last].rotation = 0; seeded.tiles[last].flipped = false;
    const store = save(); store[key] = seeded; localStorage.setItem(KEY, JSON.stringify(store));
    doc = await load(); start();
    const completedAt = performance.now(); let fadeAt = null;
    const fadeObserver = new MutationObserver(() => { if (get('workshop').classList.contains('is-finishing')) fadeAt ??= performance.now(); });
    fadeObserver.observe(get('workshop'), {attributes:true, attributeFilter:['class']});
    doc.querySelector(`[data-tile="${last}"]`).click();
    doc.querySelector(`[data-cell="${last}"]`).click();
    check(!get('completion').hidden, 'Completion visible');
    check(!get('export-open').hidden && !get('export-open').disabled, 'Download appears after last tile');
    check(get('progress-label').textContent.startsWith('48 из 48'), 'Full progress');
    check(!get('tray').querySelector('[data-tile]'), 'No remaining tray tiles');
    check(!get('workshop').classList.contains('is-finishing') && !get('finish-dialog').open, 'Completed board remains fully visible before the finishing pause');
    await new Promise((resolve, reject) => {
      if (get('finish-dialog').open) { resolve(); return; }
      const timer = setTimeout(() => { observer.disconnect(); reject(new Error('Finish panel did not open')); }, 6000);
      const observer = new MutationObserver(() => {
        if (get('finish-dialog').open) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      observer.observe(get('finish-dialog'), {attributes:true, attributeFilter:['open']});
    });
    check(get('finish-dialog').open && get('finish-tiles').textContent === '48', 'Monthly finish after green glow');
    check(get('finish-preview').tagName === 'IMG' && get('finish-preview').src.endsWith('/full.webp'), 'Finish shows whole artwork, not tiles');
    const finishImage = get('finish-preview');
    if (!finishImage.complete) await new Promise((resolve, reject) => {
      finishImage.addEventListener('load', resolve, {once:true});
      finishImage.addEventListener('error', reject, {once:true});
    });
    check(get('finish-preview').naturalWidth > 0 && !get('available') && !doc.body.textContent.includes('из 10 панно готовы'), 'Finish miniature loads and redundant gallery count removed');
    fadeObserver.disconnect();
    check(fadeAt !== null && fadeAt - completedAt >= 2400, 'Finishing fade starts only after the 2.5-second pause');
    check(get('workshop').classList.contains('is-finishing') && get('workshop').inert, 'Board fades and becomes inert before finish dialog');
    if (!frame.contentWindow.matchMedia('(prefers-reduced-motion: reduce)').matches) check(performance.now() - fadeAt >= 650, 'Finish dialog follows the gradual board fade');
    for (const [width, height] of [[320,568],[390,844],[844,390],[1280,800]]) {
      frame.width = width; frame.height = height; void doc.documentElement.offsetWidth;
      const panel = get('finish-dialog');
      check(panel.scrollWidth <= panel.clientWidth + 1 && panel.getBoundingClientRect().width <= width, `Finish fits ${width}`);
      const mini = get('finish-preview').getBoundingClientRect();
      check(mini.width > 0 && mini.height > 0 && Math.abs(mini.width / mini.height - 4 / 3) < .02, `Whole finish miniature keeps proportions at ${width}`);
    }
    frame.width = 1280; frame.height = 900;
    const finishSave = localStorage.getItem(KEY);
    check(!get('finish-download').disabled && get('finish-download').textContent === 'Скачать картинку', 'Finish screen has direct download button');
    click('finish-download');
    check(get('export-dialog').open && get('finish-dialog').open, 'Download opens signing preview directly over finish screen');
    await frame.contentWindow.AugustExport.open(AugustArt[0], save()[key]);
    check(!get('export-download').disabled && get('export-canvas').width === 1514, 'Completed tiled PNG ready directly from finish screen');
    get('export-dialog').querySelector('[data-close]').click();
    check(get('finish-dialog').open && !get('export-dialog').open, 'Closing signing preview returns to finish screen');
    check(localStorage.getItem(KEY) === finishSave, 'Finish export leaves completed progress unchanged');
    click('finish-view');
    await new Promise(resolve => get('finish-dialog').addEventListener('close', resolve, {once:true}));
    check(!get('finish-dialog').open && !get('workshop').hidden, 'View finished panel');
    check(!doc.querySelector('#board .selected') && !doc.querySelector('#board [aria-pressed="true"]'), 'Admiring finished artwork clears last-tile selection');
    check(!get('board').contains(doc.activeElement), 'Admiring artwork does not restore focus outline to last tile');
    check(localStorage.getItem(KEY) === finishSave, 'Clearing finish selection preserves completed save');
    for (const [width,height] of [[320,568],[390,844],[768,1024],[797,658],[844,390],[1280,800],[1920,1080]]) {
      frame.width = width; frame.height = height; void doc.documentElement.offsetWidth;
      visibleWorkshop(width,height,`completed ${width}x${height}`);
      const b = get('export-open').getBoundingClientRect();
      check(b.width > 0 && b.bottom <= height && b.right <= width, 'Completed download button fits');
      const next = get('admire-next').getBoundingClientRect();
      check(!get('admire-next').hidden && next.width > 0 && next.left >= 0 && next.right <= width && next.top >= 0 && next.bottom <= height, 'Next artwork is visible while admiring at every size');
    }
    click('admire-next');
    check(get('art-title').textContent !== AugustArt[0].title && !get('workshop').hidden, 'Admire-next opens another artwork directly');
    click('back');
    check(doc.querySelector(`[data-art="${AugustArt[0].id}"][data-mode="easy"]`).classList.contains('completed'), 'Gallery solved check');
    start(AugustArt[0].id, 'detailed');
    check(doc.querySelectorAll('.cell').length === 108, '108-cell detailed grid');
    check(E.count(save()[key]) === 48, 'Difficulty does not overwrite another grid');
    click('back'); start(AugustArt[0].id, 'simple');
    check(doc.querySelectorAll('.cell').length === 12 && doc.querySelectorAll('.tray-tile').length === 12, 'Restored 4x3 twelve-tile grid');
    const simpleBefore = JSON.stringify(save()[`${AugustArt[0].id}:simple`]);
    check(E.count(save()[key]) === 48 && !!save()[`${AugustArt[0].id}:detailed`], 'Three grids save independently without overwriting old progress');
    await frame.contentWindow.AugustExport.open(AugustArt[0], save()[`${AugustArt[0].id}:simple`]);
    check(get('export-canvas').width === 1508 && get('export-canvas').height === 1286, 'Twelve-tile PNG export geometry');
    log('PASS: pointer drop, completion, gallery checkmark, separate 12/48/108-piece progress and twelve-tile export.');
    // All aspect ratios and responsive sizes: no crop, square cells, no page overflow.
    for (const item of AugustArt) {
      for (const mode of ['simple','easy','detailed']) {
      click('back'); start(item.id, mode);
      for (const [width, height] of [[320,568],[390,844],[768,1024],[797,658],[844,390],[1280,800],[1920,1080]]) {
        frame.width = width; frame.height = height; void doc.documentElement.offsetWidth;
        check(doc.documentElement.scrollWidth <= width + 1, `No overflow ${item.id} at ${width}`);
        const box = doc.querySelector('.cell').getBoundingClientRect();
        check(get('board').getBoundingClientRect().height >= 70, `Board retains usable height ${item.id}/${mode} at ${width}`);
        check(Math.abs(box.width - box.height) < 1, `Square cells ${item.id} at ${width}`);
        for (const button of get('export-open').hidden ? [get('rotate'), get('flip')] : []) {
          const b = button.getBoundingClientRect();
          check(b.width >= 33 && b.height >= 33, 'Compact tools remain usable');
        }
        const field = doc.querySelector('.canvas-panel').getBoundingClientRect(), reference = get('reference-peek').getBoundingClientRect();
        const trayBox = doc.querySelector('.tray-panel').getBoundingClientRect(), tools = get('workshop-controls').getBoundingClientRect();
        check(trayBox.bottom <= field.top + 1, `Tray above both pictures ${item.id} at ${width}`);
        check(tools.bottom <= trayBox.top + 1 || tools.left >= trayBox.right - 1, `Controls above tray or in side rail ${item.id} at ${width}`);
        visibleWorkshop(width,height,`${item.id}/${mode} ${width}x${height}`);
        check(frame.contentWindow.getComputedStyle(doc.querySelector('.reference-enlarge-label')).display !== 'none' && get('reference-large').textContent.includes('Увеличить'), 'Reference enlargement has a visible text label');
        {
          check(Math.abs(field.top - reference.top) < 1 && reference.left >= field.right, `Board and original side by side on one level ${item.id} at ${width}`);
          check(Math.abs(get('board').getBoundingClientRect().top - doc.querySelector('.reference-art').getBoundingClientRect().top) < 1, `Picture tops aligned ${item.id} at ${width}`);
        }
        const available = Array.from(doc.querySelectorAll('#tray [data-tile]'));
        if (available.length > 1) {
          click('multi-select'); available[0].click(); available[1].click(); click('selection-move');
          visibleWorkshop(width,height,`group ${item.id}/${mode} ${width}x${height}`);
          click('selection-clear'); click('multi-select');
        }
        click('reference-open');
        visibleWorkshop(width,height,`hidden reference ${item.id}/${mode} ${width}x${height}`);
        click('reference-open');
        const tray = get('tray');
        if (tray.scrollWidth > tray.clientWidth) {
          tray.scrollLeft = tray.scrollWidth;
          check(tray.scrollLeft > 0, 'Tile strip scrolls internally');
          tray.scrollLeft = 0;
        }
      }
      }
      log(`PASS: panel ${item.id}, three grids, seven responsive sizes, group/hidden-reference layouts and internal tray scrolling.`);
    }
    // Both gallery layouts and confirmation reset.
    click('back');
    for (const width of [320,390,768,1280,1920]) {
      frame.width = width; void doc.documentElement.offsetWidth;
      check(doc.documentElement.scrollWidth <= width + 1, `Gallery no overflow ${width}`);
    }
    click('gallery-home');
    check(!get('welcome-screen').hidden && get('gallery').hidden, 'Monthly welcome screen');
    for (const width of [320,390,768,1280]) {
      frame.width = width; void doc.documentElement.offsetWidth;
      check(doc.documentElement.scrollWidth <= width + 1, `Welcome no overflow ${width}`);
      check(get('welcome-start').getBoundingClientRect().width <= width, 'Welcome button fits');
    }
    for (const [width, height] of [[797,658],[1000,700],[1280,720],[1366,768],[1920,1080]]) {
      frame.width = width; frame.height = height;
      frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize'));
      void doc.documentElement.offsetWidth;
      const welcome = get('welcome-screen').getBoundingClientRect();
      const panel = doc.querySelector('.welcome-panel').getBoundingClientRect();
      const footer = doc.querySelector('.page-footer').getBoundingClientRect();
      check(doc.documentElement.scrollHeight <= height + 1, `Desktop welcome fits viewport ${width}x${height}`);
      check(panel.top >= welcome.top - 1 && panel.bottom <= welcome.bottom + 1, `Welcome panel not clipped ${width}x${height}`);
      check(footer.bottom <= height + 1, `Footer visible ${width}x${height}`);
    }
    for (const [width, height, scale] of [
      [1280,720,[44,34,15,14,13,12,14]],
      [797,658,[44,34,15,14,13,12,14]],
      [390,844,[38,30,15,14,13,11,14]],
      [320,568,[32,28,14,13,12,10,13]],
      [844,390,[34,28,13,12,12,10,12]]
    ]) {
      frame.width = width; frame.height = height; void doc.documentElement.offsetWidth;
      const [title,heading,body,instruction,detail,label,button] = scale;
      const font = selector => parseFloat(frame.contentWindow.getComputedStyle(doc.querySelector(selector)).fontSize);
      for (const [selector,size] of [
        ['#welcome-title',title],['.welcome-panel .lead',body],['.welcome-panel .instructions',instruction],
        ['.welcome-panel .welcome-controls',instruction],['.welcome-controls>strong',body],
        ['.welcome-panel .eyebrow',label],['#welcome-start',button],
        ['#pause-title',heading],['#pause-dialog .lead',body],['#pause-dialog .details',detail],
        ['#pause-dialog .eyebrow',label],['#pause-dialog .primary',button],
        ['#finish-title',heading],['#finish-dialog .lead',body],['#finish-dialog .wish',body],
        ['#finish-dialog .results span',width <= 370 ? 11 : 12],['#finish-dialog .eyebrow',label],['#finish-next',12]
      ]) check(font(selector) === size, `Shared monthly font: ${selector} at ${width}x${height}`);
      check(Number(frame.contentWindow.getComputedStyle(doc.querySelector('.welcome-panel')).zoom) === 1, 'No implicit welcome font scaling');
      check(frame.contentWindow.getComputedStyle(doc.querySelector('.welcome-panel')).transform === 'none', 'No transformed font scaling');
    }
    log('PASS: shared monthly type scale on welcome, pause, and finish at five viewport sizes; no zoom.');
    check(doc.querySelector('.page-footer').textContent.includes('Мария Казакова') && doc.querySelector('.page-header .brand').textContent.includes('Русалки с Луны'), 'Shared monthly header and footer');
    click('welcome-start');
    start(); click('restart'); click('restart-confirm');
    check(E.count(save()[key]) === 0 && save()[key].board.every(id => id === null), 'Confirmed restart resets only selected grid');
    check(get('export-open').hidden && get('export-open').disabled && get('finish-download').disabled, 'Reset hides downloads again');
    check(!!save()[`${AugustArt[0].id}:detailed`], 'Other grid retained after restart');
    check(JSON.stringify(save()[`${AugustArt[0].id}:simple`]) === simpleBefore, 'Reset does not alter restored twelve-tile progress');
    click('pause'); click('pause-home');
    check(!get('welcome-screen').hidden && get('workshop').hidden, 'Pause to home retains session');
    click('welcome-start'); start();
    check(E.valid(save()[key], AugustArt[0].id, 'easy', AugustArt[0].portrait), 'Resume round after pause-home');
    // Broken round is discarded without affecting other panels.
    const corrupt = save(); corrupt[key] = {version:1}; localStorage.setItem(KEY, JSON.stringify(corrupt));
    doc = await load(); start();
    check(E.valid(save()[key], AugustArt[0].id, 'easy', AugustArt[0].portrait), 'Corrupt save recovers safely');
    log(`PASS: ${checks} browser assertions + ${AugustEngineTests.checks} engine assertions.`);
    document.getElementById('status').textContent = 'All tests passed.';
  } catch (error) {
    document.getElementById('status').textContent = 'FAILED'; log(error.stack || String(error)); console.error(error);
  } finally {
    frame?.remove();
    if (original === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, original);
  }
})();
