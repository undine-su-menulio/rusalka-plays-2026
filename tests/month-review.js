/* Review fixture only: real UI transitions, memory storage, no player data. */
(() => {
  'use strict';
  const frame = document.querySelector('iframe');
  const status = {stage: 'idle'};
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const painted = win => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Fixture paint timeout')), 10000);
    const raf = win.fixtureFrames?.paint || win.requestAnimationFrame.bind(win);
    raf(() => raf(() => { clearTimeout(timeout); resolve(); }));
  });
  function shown(element) {
    return new Promise((resolve, reject) => {
      const ready = () => !element.hidden && (!element.matches('dialog') || element.open);
      if (ready()) return resolve();
      const timer = setTimeout(() => { observer.disconnect(); reject(Error('Fixture state timeout: ' + element.id)); }, 15000);
      const observer = new MutationObserver(() => {
        if (ready()) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      observer.observe(element, {attributes: true});
    });
  }
  async function march(view, doc, win, options) {
    const click = id => doc.getElementById(id).click();
    if (view === 'menu') return;
    click('welcome-start');
    if (options.horse) {
      const radio = doc.querySelector(`input[name="horse"][value="${options.horse}"]`);
      radio.click();
    }
    if (view === 'setup') return;
    doc.getElementById('horse-name').value = view === 'validation' ? '✨' : 'Luna';
    doc.getElementById('name-form').requestSubmit();
    if (view === 'validation') {
      check(!doc.getElementById('name-error').hidden, 'March: name validation'); return;
    }
    const action = id => doc.querySelector(`#actions [data-action="${id}"]`).click();
    if (view === 'positive') action('sit');
    else if (view === 'negative') action('apple');
    else if (view === 'early') action('stroke');
    else if (view === 'repeat' || view === 'repeated') {
      action('sit'); action('sit'); if (view === 'repeated') action('sit');
    } else if (view === 'history' || view === 'finish') {
      // The deterministic fixture's favourite is sit and hated action is apple.
      // Real engine calls and actual buttons; no score/DOM fabrication.
      for (let i = 0; i < (view === 'finish' ? 4 : 2); i++) { action('sit'); action('carrot'); }
      if (view === 'finish') await shown(doc.getElementById('finish'));
    } else check(view === 'game', 'Unknown March view: ' + view);
    if (view === 'repeat') check(doc.querySelector('[data-reason="repeat"]'), 'March: repeat feedback');
    if (view === 'repeated') check(doc.querySelector('[data-reason="repeated"]'), 'March: repeated feedback');
    if (view === 'early') check(doc.querySelector('[data-reason="early"]'), 'March: early contact feedback');
    if (view === 'negative') check(doc.querySelector('[data-reason="hated"]'), 'March: disliked action feedback');
  }
  function aprilPaths(doc) {
    const tiles = [...doc.querySelectorAll('#board .tile')].map(button => ({button,
      x: +button.style.getPropertyValue('--x'), y: +button.style.getPropertyValue('--y'),
      z: Math.floor(+button.style.zIndex / 10), face: button.firstElementChild.getAttribute('src')}));
    const failed = new Set();
    let budget = 100000;
    function visit(occupied, deadEnd) {
      if (!occupied.size) return deadEnd ? null : [];
      const key = [...occupied].join(',');
      if (failed.has(key)) return null;
      check(--budget > 0, 'April fixture planning budget');
      const free = [...occupied].filter(i => {
        const a = tiles[i];
        const covered = [...occupied].some(j => tiles[j].z > a.z && Math.abs(tiles[j].x-a.x) < .98 && Math.abs(tiles[j].y-a.y) < .98);
        const side = sign => [...occupied].some(j => tiles[j].z === a.z && Math.abs(tiles[j].y-a.y) < .001 && Math.abs(tiles[j].x-a.x-sign*1.04) < .001);
        return !covered && (!side(-1) || !side(1));
      });
      const pairs = free.flatMap((a, i) => free.slice(i+1).filter(b => tiles[a].face === tiles[b].face).map(b => [a,b]));
      if (!pairs.length) return deadEnd ? [] : null;
      for (const pair of pairs) {
        const next = new Set([...occupied].filter(i => !pair.includes(i)));
        const tail = visit(next, deadEnd);
        if (tail) return [pair, ...tail];
      }
      failed.add(key); return null;
    }
    return deadEnd => { failed.clear(); budget = 100000; return visit(new Set(tiles.map((_,i) => i)), deadEnd); };
  }
  async function april(view, doc, win) {
    const click = id => doc.getElementById(id).click();
    check(!doc.getElementById('start').disabled, 'April: assets ready');
    if (view === 'menu') return;
    click('start');
    const tiles = [...doc.querySelectorAll('#board .tile')];
    check(tiles.length === 32, 'April: real board created');
    if (view === 'game') return;
    if (view === 'pause') { click('pause'); return; }
    if (view === 'hint') { click('hint'); check(doc.querySelectorAll('.is-hinted').length === 2, 'April: hint'); return; }
    if (view === 'blocked') { doc.querySelector('.tile.is-blocked').click(); return; }
    if (view === 'selected') { doc.querySelector('.tile.is-free').click(); return; }
    const plan = aprilPaths(doc);
    const play = pair => pair.forEach(i => {
      check(tiles[i].classList.contains('is-free'), 'April: planned tile really free'); tiles[i].click();
    });
    if (['no-moves','shuffle','undo'].includes(view)) {
      if (view === 'undo') { play(plan(false)[0]); click('undo'); check(doc.getElementById('pairs').textContent === '0 / 16', 'April: real undo'); return; }
      const path = plan(true);
      check(path && path.length, 'April: reachable dead end'); path.forEach(play);
      check(!doc.getElementById('no-moves').hidden, 'April: real no-moves prompt');
      if (view === 'shuffle') {
        click('no-moves-shuffle');
        // Some legal dead ends cannot be geometrically rebuilt. The actual
        // controller then offers undo; review that outcome rather than fake it.
        check(doc.getElementById('no-moves').hidden || doc.getElementById('no-moves-message').textContent ===
          win.AprilI18n.t('Перемешать эту раскладку не удалось. Нажми «Шаг назад» и попробуй другой путь.'), 'April: real reshuffle outcome');
      }
      return;
    }
    check(['finish','overtime','finish-overtime'].includes(view), 'Unknown April view: ' + view);
    const path = plan(false); check(path?.length === 16, 'April: full legal solution');
    play(path.shift());
    if (view !== 'finish') { win.fixtureClock.advance(61000); await painted(win); }
    if (view === 'overtime') { check(doc.getElementById('time').textContent !== '1:00', 'April: overtime clock'); return; }
    path.forEach(play);
    check(!doc.getElementById('end-screen').hidden && doc.getElementById('pairs').textContent === '16 / 16', 'April: real completed board');
    // The last pair is disabled by the controller's 350 ms match callback,
    // not by finish(). Compare languages only after that real transition.
    await new Promise((resolve, reject) => {
      const ready = () => !doc.querySelector('#board .is-matched');
      if (ready()) return resolve();
      const observer = new MutationObserver(() => {
        if (ready()) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      const timer = setTimeout(() => { observer.disconnect(); reject(Error('April match transition timeout')); }, 10000);
      observer.observe(doc.getElementById('board'), {attributes:true, subtree:true});
    });
  }
  async function may(view, doc, win, options) {
    const click = id => doc.getElementById(id).click();
    if (view === 'menu') return;
    const started = () => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('May asset/start timeout')), 30000);
      win.addEventListener('may-started', () => { clearTimeout(timer); resolve(); }, {once:true});
    });
    let ready = started(); click('start'); await ready;
    const advance = (seconds, step) => win.fixtureFrames.advance(seconds, step);
    advance(.1);
    check(win.MayGame.ready(), 'May: all 62 pictures ready');
    const snapshot = () => win.MayGame.snapshot();
    const key = (type, code) => doc.getElementById('stage').dispatchEvent(new win.KeyboardEvent(type,
      {code, bubbles:true, cancelable:true}));
    if (view === 'game') return;
    if (['pause','resume','home'].includes(view)) {
      click('pause'); check(doc.getElementById('pause-dialog').open, 'May: native pause dialog');
      if (view === 'pause') return;
      click(view === 'home' ? 'home' : 'resume');
      check(!doc.getElementById('pause-dialog').open && (view !== 'home' || !doc.getElementById('welcome').hidden), 'May: real resume/home');
      return;
    }
    if (view === 'fall') {
      key('keydown','ArrowRight');
      for (let i=0;i<100 && !snapshot().falls;i++) advance(.05,.05);
      key('keyup','ArrowRight');
      check(snapshot().falls === 1 && snapshot().mishap > 0, 'May: actual safe-platform return'); return;
    }
    check(['discovery','tour','ending','finish','replay'].includes(view), 'Unknown May view: '+view);
    const E = win.MayEngine, platforms = E.level();
    key('keydown','ArrowRight');
    for (let i=0;i<2400 && !snapshot().won;i++) {
      const state = snapshot();
      if (view === 'discovery' && state.foundTotal > 0) break;
      if (view === 'tour' && +doc.getElementById('stage').dataset.place >= (options.place || 8) && state.grounded) break;
      const platform = platforms.find(p => E.surfaces(p).some(top => state.x >= top.x-18 && state.x <= top.x+top.width+18 && Math.abs(state.y-top.y)<1));
      if (state.grounded && platform && state.x > platform.x+platform.width-45) {
        key('keyup','Space'); key('keydown','Space');
      }
      advance(.05,.05);
    }
    key('keyup','ArrowRight'); key('keyup','Space');
    if (view === 'discovery') { check(snapshot().foundTotal > 0, 'May: real discovery'); return; }
    if (view === 'tour') { check(+doc.getElementById('stage').dataset.place >= (options.place || 8), 'May: reached tour place'); return; }
    check(snapshot().won && snapshot().visited === 15, 'May: actual full-route completion');
    if (view === 'ending') { advance(2,.05); check(!doc.getElementById('finish').open, 'May: real ending rest'); return; }
    advance(6.1,.05); check(doc.getElementById('finish').open, 'May: genuine result dialog');
    if (view === 'replay') {
      ready = started(); click('again'); await ready; advance(.1);
      check(!snapshot().won && snapshot().x === 110 && snapshot().foundTotal === 0 && !doc.getElementById('finish').open, 'May: real replay reset');
    }
  }
  async function june(view, doc, win, options) {
    const $ = id => doc.getElementById(id), click = id => $(id).click();
    await new Promise((resolve, reject) => {
      const ready = () => !$('start').disabled || !$('load-error').hidden;
      if (ready()) return resolve();
      const observer = new MutationObserver(() => {
        if (ready()) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      const timer = setTimeout(() => { observer.disconnect(); reject(Error('June assets timeout')); }, 30000);
      observer.observe($('welcome'), {attributes:true, subtree:true});
    });
    check($('load-error').hidden && !$('start').disabled, 'June: actual assets ready');
    if (view === 'menu') return;
    click('start');
    const playing = level => {
      check($('overlay').hidden && +$('scene-number').textContent === level, 'June: real level '+level);
      check(doc.querySelectorAll('.object-button').length === [12,12,18,18,24][level-1], 'June: correct target count');
      check($('load-error').hidden, 'June: no placement failure');
    };
    playing(1);
    const complete = async () => {
      for (const button of doc.querySelectorAll('.object-button:not([hidden])')) button.click();
      check(doc.querySelectorAll('.item-card.found').length === 12, 'June: all types collected');
      await shown($('finish-screen'));
      check(!$('overlay').hidden, 'June: genuine result overlay');
    };
    const level = view === 'duplicate' ? 3 : view === 'finish' || view === 'replay' ? 5 : (options.level || 1);
    for (let next=2;next<=level;next++) { await complete(); click('again'); playing(next); }
    if (['game','tour'].includes(view)) return;
    if (view === 'hint') { click('hint'); check(!$('hint-area').hidden, 'June: real hint'); return; }
    if (view === 'loupe') { click('loupe-toggle'); check(!$('magnifier').hidden, 'June: real magnifier'); return; }
    if (view === 'finish' || view === 'replay' || view === 'level-finish') {
      await complete();
      if (view === 'replay') { click('again'); playing(1); check(!doc.querySelector('.item-card.found'), 'June: real replay resets finds'); }
      return;
    }
    check(['found','duplicate','pause','help','resume','restart'].includes(view), 'Unknown June view: '+view);
    if (view === 'duplicate') {
      const buttons = [...doc.querySelectorAll('.object-button')];
      const one = buttons.find(button => buttons.filter(other => other.dataset.item.replace(/-\d+$/, '') === button.dataset.item.replace(/-\d+$/, '')).length === 2);
      check(one, 'June: actual duplicate pair'); one.click();
      const card = doc.querySelector('.item-card[data-item="'+one.dataset.item.replace(/-\d+$/, '')+'"]');
      check(!card.classList.contains('found') && card.querySelector('.item-count').textContent === '1 / 2', 'June: one duplicate remains');
      return;
    }
    doc.querySelector('.object-button').click();
    check(doc.querySelectorAll('.item-card.found').length === 1, 'June: real first discovery');
    if (view === 'found') return;
    if (view === 'restart') { click('new-game'); playing(level); check(!doc.querySelector('.item-card.found'), 'June: real restart'); return; }
    click('pause'); check(!$('pause-screen').hidden, 'June: actual pause');
    if (view === 'pause') return;
    if (view === 'help') { click('help'); check(!$('help-screen').hidden, 'June: actual help'); return; }
    click('continue'); check($('overlay').hidden && doc.querySelectorAll('.item-card.found').length === 1, 'June: resume preserves find');
  }
  async function july(view, doc, win, options) {
    const $ = id => doc.getElementById(id), click = id => $(id).click();
    const snapshot = () => win.JulyGame.snapshot();
    const advance = seconds => win.fixtureFrames.advance(seconds,.05);
    if (view === 'menu') return;
    click('welcome-start');
    check(snapshot().screen === 'people' && $('roster').children.length === 17, 'July: actual roster');
    if (view === 'people') return;
    // Select real roster buttons by stable original indexes, not translated order.
    doc.querySelector('#roster [data-index="8"]').click();
    doc.querySelector('#roster [data-index="2"]').click();
    check(snapshot().player === 8 && snapshot().partner === 2, 'July: actual pair selection');
    if (view === 'pair') return;
    if (view === 'random-pair') {
      click('random-people'); check(snapshot().player !== snapshot().partner, 'July: distinct random partners'); return;
    }
    click('to-places');
    check(snapshot().screen === 'places' && $('places').children.length === 9, 'July: actual places');
    if (view === 'places') return;
    if (view === 'random-place') { click('random-place'); return; }
    doc.querySelector('#places [data-index="'+(options.place || 0)+'"]').click();
    const start = async id => {
      const ready = new Promise((resolve,reject) => {
        const timer = setTimeout(() => reject(Error('July asset/start timeout')),30000);
        win.addEventListener('july-start',()=>{clearTimeout(timer);resolve();},{once:true});
      });
      click(id); await ready; advance(.1);
      check(snapshot().state === 'playing' && snapshot().screen === 'match', 'July: original controller started');
    };
    await start('start');
    if (view === 'game') return;
    if (view === 'move') {
      $('court').dispatchEvent(new win.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
      advance(.25);
      $('court').dispatchEvent(new win.KeyboardEvent('keyup',{key:'ArrowRight',bubbles:true}));
      check(snapshot().playerX > 235, 'July: real keyboard movement'); return;
    }
    if (['pause','resume','choose'].includes(view)) {
      advance(2); click('pause'); check(snapshot().state === 'paused' && !$('pause-panel').hidden, 'July: actual pause');
      if (view === 'pause') return;
      const elapsed=snapshot().elapsed;
      click(view === 'choose' ? 'pause-choose' : 'resume');
      check(view === 'choose' ? snapshot().screen === 'people' : snapshot().state === 'playing' && snapshot().elapsed === elapsed, 'July: real choose/resume'); return;
    }
    check(['middle','fast','ending','finish','replay'].includes(view),'Unknown July view: '+view);
    if (view === 'middle' || view === 'fast') {
      advance(view === 'middle' ? 21 : 41);
      check(snapshot().state === 'playing' && snapshot().elapsed > (view === 'middle' ? 20 : 40), 'July: actual tempo change'); return;
    }
    advance(60.1);
    check(snapshot().state === 'ending' && snapshot().elapsed === 60 && $('finish-panel').hidden, 'July: actual sixty-second result and coda');
    if (view === 'ending') return;
    advance(3);
    check(snapshot().state === 'finished' && !$('finish-panel').hidden, 'July: genuine finish');
    if (view === 'replay') { await start('again'); check(snapshot().elapsed < .2 && snapshot().hits === 0 && snapshot().drops === 0, 'July: real replay reset'); }
  }
  function inspect(month, view, language, width, doc, win) {
    const api = win[month[0].toUpperCase() + month.slice(1) + 'I18n'];
    const visible = element => element.getClientRects().length && win.getComputedStyle(element).visibility !== 'hidden';
    const untranslated = [];
    // The live catch announcement deliberately includes the original word.
    // Exempt only the exact fully localized template plus current learning aid,
    // not arbitrary Cyrillic in the live region or elsewhere in the interface.
    const vocabularyAnnouncement = month === 'november' ? LateMonthAdapter.vocabularyAnnouncement(doc,win) : null;
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT); let node;
    while ((node = walker.nextNode())) {
      const element = node.parentElement;
      if (!visible(element) || element.closest('.languages,script,style,noscript,[translate="no"]')) continue;
      if (month === 'november' && element.id === 'announcement' && node.textContent === vocabularyAnnouncement) continue;
      if (language !== 'ru' && /[А-Яа-яЁё]/.test(node.textContent)) untranslated.push(node.textContent.trim());
    }
    if (language !== 'ru') for (const element of doc.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
      if (!visible(element) || element.closest('.languages,[translate="no"]')) continue;
      for (const attribute of ['aria-label','title','placeholder','alt']) {
        const value = element.getAttribute(attribute);
        if (value && /[А-Яа-яЁё]/.test(value)) untranslated.push(`${attribute}: ${value}`);
      }
    }
    const modal = doc.querySelector('dialog[open],#overlay:not([hidden]) .panel:not([hidden])');
    const surface = modal || doc.documentElement;
    const overflow = doc.documentElement.scrollWidth > width + 1 || surface.scrollWidth > surface.clientWidth + 1;
    const result = {month, view, language: doc.documentElement.lang, width,
      overflow, untranslated, missing: [...(api.missing || [])], errors: [...win.fixtureStats.errors],
      dialog: modal?.id || null, trust: doc.getElementById('trust')?.textContent};
    check(result.language === language, 'Fixture language');
    if (['october','november','december'].includes(month)) LateMonthAdapter.inspect(month,doc,win,check);
    if (month === 'july') {
      const collator = new Intl.Collator(language,{sensitivity:'base'});
      for (const id of ['roster','places']) {
        const labels = [...doc.getElementById(id).children].map(button => button.querySelector(id === 'roster' ? '.name' : 'span').textContent);
        check(labels.every((label,index) => !index || collator.compare(labels[index-1],label) <= 0), 'July: translated alphabetic order '+id);
      }
      for (const card of doc.querySelectorAll('.person,.place')) {
        if (!visible(card)) continue;
        const box = card.getBoundingClientRect();
        for (const label of card.querySelectorAll('.name,.country-name,.place > span')) {
          const range = doc.createRange(); range.selectNodeContents(label);
          check([...range.getClientRects()].every(rect => rect.left >= box.left-1 && rect.right <= box.right+1 && rect.bottom <= box.bottom+1), 'July: card text fits '+card.dataset.index);
        }
      }
      if (!doc.getElementById('match-screen').hidden) {
        const canvas = doc.getElementById('canvas').getBoundingClientRect();
        check(canvas.width > 0 && Math.abs(canvas.width/canvas.height-16/9) < .01, 'July: real canvas keeps aspect ratio');
        check(doc.documentElement.scrollHeight <= win.innerHeight+1, 'July: match fits viewport height');
      }
    }
    if (month === 'june' && language !== 'ru' && doc.getElementById('overlay').hidden) {
      for (const card of doc.querySelectorAll('.item-card:not(.found)')) {
        const box = card.getBoundingClientRect(), name = card.querySelector('.name');
        const range = doc.createRange(); range.selectNodeContents(name);
        check([...range.getClientRects()].every(rect => rect.left >= box.left-1 && rect.right <= box.right+1 && rect.top >= box.top-1 && rect.bottom <= box.bottom+1), 'June: inventory text stays inside '+card.dataset.item);
      }
    }
    check(!overflow && !untranslated.length && !result.missing.length && !result.errors.length, JSON.stringify(result));
    return result;
  }
  let stopCapturePaint = () => {};
  async function show(month = 'march', view = 'menu', language = 'en', width = 1280, options = {}) {
    stopCapturePaint();
    status.stage = 'load'; status.current = {month, view, language, width};
    frame.width = width; frame.height = width < 640 ? 844 : 900;
    const doc = await MemoryFrame.load(frame, `../games/${month}/index.html`, language,
      {randomValue: 0, randomSeed: ['june','july','october','november','december'].includes(month) ? 2026 : undefined, clock: month === 'april', silentAudio: ['april','may','june','july'].includes(month), manualMedia: ['october','november','december'].includes(month), manualFrames: ['may','july','october','november','december'].includes(month)});
    const win = frame.contentWindow;
    status.stage = 'fonts'; await doc.fonts.ready;
    status.stage = 'paint'; await painted(win);
    status.stage = 'actions';
    if (month === 'march') await march(view, doc, win, options);
    else if (month === 'april') await april(view, doc, win);
    else if (month === 'may') await may(view, doc, win, options);
    else if (month === 'june') await june(view, doc, win, options);
    else if (month === 'july') await july(view, doc, win, options);
    else if (['october','november','december'].includes(month)) await LateMonthAdapter.show(month,view,doc,win,check);
    else throw Error('Review adapter missing: ' + month);
    status.stage = 'images';
    await Promise.all([...doc.images].filter(image => image.getClientRects().length && image.getAttribute('src')).map(image => image.decode()));
    status.stage = 'paint'; await painted(win);
    // A shown dialog may still have a delayed entrance animation. Wait for
    // finite UI animations without changing their timing or hiding them.
    status.stage = 'animations';
    await Promise.all(doc.getAnimations().filter(animation =>
      Number.isFinite(animation.effect.getComputedTiming().endTime)
    ).map(animation => animation.finished.catch(() => {})));
    if (options.section && month === 'july') {
      const list = doc.getElementById(view === 'places' ? 'places' : 'roster');
      check(list && list.children[options.section], 'July: requested visible list section');
      list.children[options.section].scrollIntoView({block:'start'});
    } else if (options.bottom) {
      const surface = doc.querySelector('dialog[open],#overlay:not([hidden]) .panel:not([hidden])') || doc.scrollingElement;
      surface.scrollTop = surface.scrollHeight;
    } else if (view !== 'validation') win.scrollTo(0, 0);
    window.scrollTo(0, 0);
    const result = inspect(month, view, language, width, doc, win);
    if (options.capturePaint) {
      check(typeof win.fixtureFrames?.repaint === 'function', 'Capture: same-clock repaint available');
      // Screenshot scrollbar changes can resize/clear a canvas. Redraw through
      // the original queued controller at the SAME clock, never advancing media,
      // physics or scores. Native paint remains active in the manual-clock fixture.
      let active = true;
      stopCapturePaint = () => { active = false; };
      const repaint = () => {
        if (!active) return;
        win.fixtureFrames.repaint();
        win.fixtureFrames.paint(repaint);
      };
      win.fixtureFrames.paint(repaint);
      await painted(win);
    }
    status.stage = 'done'; status.result = result;
    return result;
  }
  let queue = Promise.resolve();
  function enqueue(...args) {
    queue = queue.catch(() => {}).then(() => show(...args)).catch(error => { status.stage = 'error'; status.error = String(error); throw error; });
    return queue;
  }
  async function run(month = 'march') {
    const results = [];
    status.matrix = {month, results, done: false, checks: 0};
    const assert = (ok, message) => { status.matrix.checks++; check(ok, message); };
    for (const width of [320, 390, 1280]) for (const language of ['ru','en','el','tr','zh']) {
      for (const view of ['october','november','december'].includes(month) ? LateMonthAdapter.views(month) : month === 'april'
        ? ['menu','game','selected','blocked','hint','undo','no-moves','shuffle','pause','finish','overtime','finish-overtime']
        : month === 'may' ? ['menu','game','discovery','fall','pause','resume','home','ending','finish','replay']
        : month === 'june' ? ['menu','game','hint','loupe','found','pause','help','resume','restart','duplicate','level-finish','finish','replay']
        : month === 'july' ? ['menu','people','pair','random-pair','places','random-place','game','move','pause','resume','choose','middle','fast','ending','finish','replay']
        : ['menu','setup','validation','game','positive','negative','early','repeat','repeated','history','finish']) {
        try {
          const result = await enqueue(month, view, language, width);
          const win = frame.contentWindow, doc = frame.contentDocument, api = win[month[0].toUpperCase() + month.slice(1) + 'I18n'];
          const snapshot = () => JSON.stringify(['october','november','december'].includes(month) ? LateMonthAdapter.snapshot(doc,win) : month === 'july' ? {
            game: {...win.JulyGame.snapshot(),lang:undefined},
            screens: [...doc.querySelectorAll('#welcome-screen,#people-screen,#places-screen,#match-screen,#overlay,#pause-panel,#finish-panel')].map(element => [element.id,element.hidden,element.inert]),
            people: [...doc.querySelectorAll('#roster > button')].map(button => [button.dataset.index,button.dataset.role,button.getAttribute('aria-pressed')]).sort(),
            places: [...doc.querySelectorAll('#places > button')].map(button => [button.dataset.index,button.getAttribute('aria-pressed')]).sort(),
            roles: ['role-player','role-partner'].map(id => doc.getElementById(id).getAttribute('aria-pressed')),
            previews: ['player-preview','partner-preview'].map(id => doc.getElementById(id).getAttribute('src')),
            results: ['time','hits','rally',...(!doc.getElementById('overlay').hidden && !doc.getElementById('finish-panel').hidden ? ['result-hits','result-best','result-drops'] : [])].map(id => doc.getElementById(id).textContent),
            music: [doc.getElementById('background-music').currentTime,doc.getElementById('background-music').volume,doc.getElementById('background-music').muted],
            memory: [...win.testMemory].filter(([key]) => !key.includes('language')),
          } : month === 'june' ? {
            level: doc.getElementById('scene-number').textContent,
            counter: doc.getElementById('counter').textContent.match(/\d+/g),
            objects: [...doc.querySelectorAll('.object-button')].map(button => [button.dataset.item,button.hidden,button.style.cssText]),
            inventory: [...doc.querySelectorAll('.item-card')].map(card => [card.dataset.item,card.className,card.querySelector('.item-count').textContent]),
            screens: [...doc.querySelectorAll('#overlay,.panel,#toolbar,#stage,#inventory,#magnifier,#zoom-tip,#hint-area')].map(element => [element.id,element.hidden,element.inert]),
            canvas: doc.getElementById('scene').toDataURL(),
            music: [doc.getElementById('background-music').currentTime,doc.getElementById('background-music').volume,doc.getElementById('background-music').muted],
            memory: [...win.testMemory].filter(([key]) => !key.includes('language')),
          } : month === 'may' ? {
            game: win.MayGame.snapshot(),
            route: [...doc.querySelectorAll('#route > span')].map(dot => [dot.className,dot.getAttribute('aria-current')]),
            screens: [...doc.querySelectorAll('#welcome,#play,dialog')].map(element => [element.id,element.hidden,element.open]),
            music: [doc.getElementById('background-music').currentTime,doc.getElementById('background-music').volume,doc.getElementById('background-music').muted],
            memory: [...win.testMemory].filter(([key]) => !key.includes('language')),
          } : month === 'april' ? {
            pairs: doc.getElementById('pairs').textContent,
            tiles: [...doc.querySelectorAll('#board .tile')].map(button => [button.dataset.index,button.className,button.disabled,button.getAttribute('aria-pressed'),button.firstElementChild.getAttribute('src')]),
            screens: [...doc.querySelectorAll('#overlay,#start-screen,#pause-screen,#end-screen,#no-moves')].map(element => [element.id,element.hidden]),
            memory: [...win.testMemory].filter(([key]) => !key.includes('language')),
          } : {trust: doc.getElementById('trust').textContent,
            steps: doc.getElementById('step').textContent.match(/\d+/g),
            history: doc.getElementById('action-history').children.length,
            name: doc.getElementById('name-above').textContent,
            horse: doc.getElementById('horse').getAttribute('src'),
            checked: doc.querySelector('input[name=horse]:checked').value,
            pressed: [...doc.querySelectorAll('#actions button')].map(button => [button.dataset.action, button.disabled, button.getAttribute('aria-pressed')]),
            memory: [...win.testMemory].filter(([key]) => !key.includes('language'))});
          const saved = snapshot(), random = win.fixtureStats.random, writes = win.fixtureStats.writes.length;
          const controls = [...doc.querySelectorAll('#actions button,.horse-option input,#horse-name,#board .tile,#canvas,#route > span,#background-music,#stage,dialog,.object-button,.item-card,#scene,#lens,#roster > button,#places > button,#court,.game button,.collected-card,#caught-words > li')];
          for (const next of ['en','el','tr','zh','ru']) {
            if (month === 'june' || month === 'july') doc.getElementById('lang-'+next).click();
            else api.setLanguage(next);
            await Promise.resolve();
            assert(snapshot() === saved, `${view}: language preserves gameplay`);
            assert(win.fixtureStats.random === random, `${view}: language does not draw randomness`);
            assert(controls.every(element => element.isConnected), `${view}: controls retained`);
            inspect(month, view, next, width, doc, win);
            if (month === 'july' && ['ending','finish'].includes(view)) {
              assert(doc.getElementById('match-announcement').textContent === api.t('finishAnnouncement', {
                hits: doc.getElementById('result-hits').textContent,
                best: doc.getElementById('result-best').textContent,
              }), `${view}: finish announcement follows language`);
            }
            if (month === 'july' && view === 'replay') assert(doc.getElementById('match-announcement').textContent === '', 'Replay: old announcement cleared');
          }
          assert(win.fixtureStats.writes.slice(writes).every(key => key.includes('language')), 'Language switch: no game storage writes');
          results.push({...result, switched: true});
        } catch (error) { results.push({month, view, language, width, error: String(error)}); }
      }
    }
    status.matrix.done = true;
    return {total: results.length, checks: status.matrix.checks, failed: results.filter(result => result.error)};
  }
  window.MonthReview = Object.freeze({status, show: enqueue, run});
})();
