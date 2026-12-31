(() => {
  'use strict';
  const I=window.NovemberI18n;
  const describe=word=>window.NovemberWordDisplay.describe(word,I.lang);

  const DURATION = 60;
  const JUMP_TIME = 0.9;
  const LANDING_TIME = 0.30;
  const INTRO_PAN_TIME = 28; // Seconds from one edge of the panorama to the other.
  const { words: vocabulary, languages } = window.NovemberVocabulary;
  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const field = document.querySelector('.game');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const music = new Audio('Песня для Ноября.mp3');
  music.preload = 'auto';
  music.volume = .75;
  let playbackEpoch = 0;
  const images = {};
  const sprites = new Map();
  const languageByCode = new Map(languages.map(language => [language.code, language]));
  // These are interface labels, not the vocabulary used by the flying words.
  const languageNames = {ru:'Русский',el:'Греческий',tr:'Турецкий','zh-Hans':'Китайский'};
  const languageShorts = {ru:'РУС',el:'ГРЕЧ',tr:'ТУР','zh-Hans':'КИТ'};
  const countries = ['ГРЕЦИЯ', 'ТУРЦИЯ', 'КИТАЙ', 'РОССИЯ'];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  let state = 'loading', width = 1, height = 1, lastFrame = 0;
  let elapsed = 0, score = 0, best = 0, backgroundOffset = 0;
  let jumpY = 0, velocity = 0, landing = 0, jumpBuffer = 0;
  let spawnIn = 0.6, flyingWords = [], caught = [], bag = [], sparks = [];
  let burstRemaining = 0;
  let lastCountry = '', runPhase = 0, collectionHeight = 136;
  let introElapsed = 0;

  try { best = Number(localStorage.getItem('november-best')) || 0; } catch { /* Storage is optional. */ }

  function metrics() {
    const compact = height < 340;
    const heroH = compact ? 64 : width < 600 ? clamp(height * 0.25, 108, 142) : clamp(height * 0.29, 118, 164);
    return {
      heroH,
      heroX: width < 600 ? clamp(width * 0.24, 80, 130) : clamp(width * 0.16, 80, 185),
      groundY: Math.min(height * (compact ? 0.80 : 0.69), height - collectionHeight - 20),
      jumpHeight: compact ? 48 : clamp(height * 0.18, 72, 112),
    };
  }

  function resize() {
    const oldWidth = width, oldHeight = height;
    const oldJumpHeight = metrics().jumpHeight;
    width = field.clientWidth;
    height = field.clientHeight;
    collectionHeight = parseFloat(getComputedStyle(field).getPropertyValue('--collection-height')) || 136;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;
    flyingWords.forEach(word => { word.x *= width / oldWidth; });
    sparks.forEach(spark => { spark.x *= width / oldWidth; spark.y *= height / oldHeight; });
    const jumpRatio = metrics().jumpHeight / oldJumpHeight;
    jumpY *= jumpRatio;
    velocity *= jumpRatio;
    backgroundOffset *= height / oldHeight;
  }

  function showScreen(screen) {
    field.classList.toggle('is-welcome', screen === 'start');
    $('overlay').hidden = !screen;
    ['start', 'pause', 'end'].forEach(name => { $(`${name}-screen`).hidden = name !== screen; });
    $('play-ui').hidden = !!screen;
    $('pause').disabled = state !== 'playing';
  }

  function updateHud() {
    $('score').textContent = score;
    const remaining = Math.max(0, Math.ceil(DURATION - elapsed));
    $('time').textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    $('progress').style.width = `${Math.max(0, 100 * (1 - elapsed / DURATION))}%`;
    document.querySelector('.timer').classList.toggle('urgent', remaining <= 10);
  }

  function shuffleWords() {
    bag = [...vocabulary];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }

  function start() {
    if (state === 'error') { location.reload(); return; }
    if (!['ready', 'ended'].includes(state)) return;
    elapsed = 0;
    score = 0;
    backgroundOffset = 0;
    jumpY = 0;
    velocity = 0;
    landing = 0;
    jumpBuffer = 0;
    spawnIn = 0.55;
    burstRemaining = 0;
    flyingWords = [];
    caught = [];
    sparks = [];
    runPhase = 0;
    shuffleWords();
    $('word-review').open = false;
    $('translation').hidden = true;
    $('play-tip').hidden = false;
    $('collection-cards').replaceChildren();
    $('collection-empty').hidden = false;
    $('collection-count').textContent = '0';
    $('collection-scroll').scrollLeft = 0;
    updateHud();
    playRound(true);
    I.text('announcement','Забег начался. Пробел или касание поля — прыжок. Ловите все слова.');
  }

  function pause() {
    if (!['playing', 'starting'].includes(state)) return;
    state = 'paused';
    playbackEpoch++;
    music.pause();
    jumpBuffer = 0;
    showScreen('pause');
    $('resume').focus({ preventScroll: true });
  }

  function resume() {
    if (state !== 'paused' || document.hidden) return;
    playRound();
  }

  async function playRound(fromStart = false) {
    const epoch = ++playbackEpoch;
    state = 'starting';
    $('audio-error').hidden = true;
    try {
      if (fromStart) music.currentTime = 0;
      // Native media playback, started directly by the user's button gesture.
      await music.play();
      if (epoch !== playbackEpoch) return;
      state = 'playing';
      lastFrame = 0;
      showScreen(null);
      field.focus({ preventScroll: true });
      if (document.hidden) pause();
    } catch (error) {
      if (epoch !== playbackEpoch) return;
      state = 'paused';
      music.pause();
      showScreen('pause');
      I.text('audio-error','Не удалось включить песню ({error}). Проверьте звук вкладки и файл «Песня для Ноября.mp3», затем нажмите «Продолжить».',{error:error.name});
      $('audio-error').hidden = false;
    }
  }

  function requestJump() {
    if (state !== 'playing') return;
    jumpBuffer = Math.max(0.15, landing + 0.08);
    if (jumpY === 0 && landing <= 0) launch();
  }

  function launch() {
    const gravity = 8 * metrics().jumpHeight / JUMP_TIME ** 2;
    velocity = gravity * JUMP_TIME / 2;
    jumpY = 0.01;
    jumpBuffer = 0;
    landing = 0;
  }

  function makeWordSprite(word) {
    const surface = document.createElement('canvas');
    const textCtx = surface.getContext('2d');
    textCtx.font = '16px Unifont';
    surface.width = Math.ceil(textCtx.measureText(word.text).width);
    surface.height = 18;
    textCtx.font = '16px Unifont';
    textCtx.fillStyle = '#2b203b';
    textCtx.textBaseline = 'alphabetic';
    textCtx.fillText(word.text, 0, 14);
    textCtx.font = '16px Unifont';
    const readingWidth = word.reading ? textCtx.measureText(word.reading).width + 24 : 0;
    return { image: surface, width: Math.ceil(Math.max(76, surface.width * 2 + 24, readingWidth)), height: word.reading ? 84 : 64 };
  }

  function makeReading(word, className) {
    const reading = document.createElement('span');
    reading.className = className;
    bindReading(reading,word);
    return reading;
  }

  function bindReading(element,word) {
    I.bind(element,()=>{
      const info=describe(word);
      element.lang=info.readingLanguage;
      element.hidden=!info.reading;
      return info.reading;
    });
  }

  function wordDescription(word) {
    const info=describe(word);
    return `${word.text}${info.reading ? ` (${info.reading})` : ''}${info.meaning ? ` — ${info.meaning}` : ''}`;
  }

  function makeFlag(language) {
    const flag = document.createElement('img');
    flag.className = 'language-flag';
    flag.src = `assets/flag-${language.flag}.svg`;
    flag.alt = '';
    flag.width = 18;
    flag.height = 12;
    return flag;
  }

  function prependFlag(element, language) {
    element.prepend(makeFlag(language), document.createTextNode('\u00a0'));
  }

  function addToCollection(word) {
    $('collection-cards').lastElementChild?.classList.remove('is-latest');
    const item = document.createElement('li');
    item.className = 'collected-card is-latest';
    item.dataset.wordId=word.id;
    item.setAttribute('translate','no');
    item.style.setProperty('--card-accent', languageByCode.get(word.language).color);
    const text = document.createElement('strong');
    text.className = 'collected-text';
    text.lang = word.language;
    text.textContent = word.text;
    prependFlag(text, languageByCode.get(word.language));
    const meaning = document.createElement('span');
    meaning.className = 'collected-meaning';
    I.bind(meaning,()=>{
      meaning.lang=I.lang;
      return describe(word).meaning||I.t(languageNames[word.language]);
    });
    I.attr(item,'title','{word} · {language}',()=>({word:wordDescription(word),language:I.t(languageNames[word.language])}));
    item.append(text, makeReading(word, 'collected-reading'), meaning);
    $('collection-cards').append(item);
    $('collection-count').textContent = caught.length;
    $('collection-empty').hidden = true;
    const scroller = $('collection-scroll');
    scroller.scrollLeft = scroller.scrollWidth;
  }

  function wordSpeed() {
    const { heroX } = metrics();
    // Similar reaction time across screens; a threefold ramp adds late-round pressure.
    const progress = clamp(elapsed / DURATION, 0, 1);
    return Math.max(135, (width - heroX) / 1.7) * (1 + 2 * progress ** 1.25);
  }

  function spawnWord() {
    if (!bag.length) shuffleWords();
    const data = bag.pop();
    const sprite = sprites.get(data.id);
    const previous = flyingWords.at(-1);
    let x = width + sprite.width / 2 + 12;
    if (previous) x = Math.max(x, previous.x + previous.sprite.width / 2 + sprite.width / 2 + 28);
    flyingWords.push({ data, sprite, x });
  }

  function collect(word) {
    score++;
    caught.push(word.data);
    const language = languageByCode.get(word.data.language);
    const label=document.createElement('span');
    I.bind(label,()=>`${I.t(languageNames[language.code]).toLocaleUpperCase(I.lang)} · +1`);
    $('translation-language').replaceChildren(makeFlag(language),document.createTextNode('\u00a0'),label);
    $('translation-word').textContent = word.data.text;
    $('translation').dataset.wordId=word.data.id;
    for(const id of ['translation-word','translation-reading','translation-meaning'])$(id).setAttribute('translate','no');
    $('translation-word').lang = word.data.language;
    bindReading($('translation-reading'),word.data);
    I.bind($('translation-meaning'),()=>{
      $('translation-meaning').lang=I.lang;
      return describe(word.data).meaning;
    });
    $('translation').hidden = false;
    $('play-tip').hidden = true;
    addToCollection(word.data);
    if (!reducedMotion) {
      const { groundY, heroH } = metrics();
      for (let i = 0; i < 8; i++) sparks.push({
        x: word.x, y: groundY - heroH - 30,
        vx: Math.cos(i * Math.PI / 4) * 58, vy: Math.sin(i * Math.PI / 4) * 58, age: 0,
      });
    }
    const scoreAtCatch=score;
    I.text('announcement','{word}. Поймано слов: {score}.',()=>({word:wordDescription(word.data),score:scoreAtCatch}));
  }

  function finish() {
    state = 'ended';
    playbackEpoch++;
    music.pause();
    elapsed = DURATION;
    jumpBuffer = 0;
    jumpY = 0;
    velocity = 0;
    landing = 0;
    best = Math.max(best, score);
    try { localStorage.setItem('november-best', String(best)); } catch { /* Game works without storage. */ }
    $('result-score').textContent = score;
    const last = score % 10, lastTwo = score % 100;
    I.bind($('result-label'),()=>I.t(I.lang==='ru'
      ? lastTwo >= 11 && lastTwo <= 14 ? 'пойманных слов' : last === 1 ? 'пойманное слово' : last >= 2 && last <= 4 ? 'пойманных слова' : 'пойманных слов'
      : score===1 ? 'пойманное слово' : 'пойманных слов'));
    I.text('best','Твой лучший результат: {best}',{best});
    $('language-totals').replaceChildren(...languages.map(language => {
      const tile = document.createElement('div');
      const label=document.createElement('span');
      I.text(label,languageShorts[language.code]);
      tile.append(makeFlag(language),document.createTextNode('\u00a0'),label);
      I.attr(tile,'title',languageNames[language.code]);
      const total = document.createElement('strong');
      total.textContent = caught.filter(word => word.language === language.code).length;
      tile.append(total);
      I.attr(tile,'aria-label','{language}: {total}',()=>({language:I.t(languageNames[language.code]),total:total.textContent}));
      return tile;
    }));
    $('review-count').textContent = `(${caught.length})`;
    $('word-review').hidden = caught.length === 0;
    $('caught-words').replaceChildren(...caught.map(word => {
      const item = document.createElement('li');
      item.dataset.wordId=word.id;
      item.setAttribute('translate','no');
      const text = document.createElement('span');
      text.className = 'word-text';
      text.lang = word.language;
      text.textContent = word.text;
      const meaning = document.createElement('span');
      meaning.className='word-meaning';
      I.bind(meaning,()=>{
        meaning.lang=I.lang;
        const value=describe(word).meaning;
        return value?`— ${value}`:'';
      });
      const language = document.createElement('span');
      language.className = 'word-language';
      const label=document.createElement('span');
      I.text(label,languageNames[word.language]);
      language.append(makeFlag(languageByCode.get(word.language)),document.createTextNode('\u00a0'),label);
      item.append(text, makeReading(word, 'word-reading'), meaning, language);
      return item;
    }));
    updateHud();
    showScreen('end');
    I.text('announcement','Забег завершён. Поймано слов: {score}.',{score});
    $('restart').focus({ preventScroll: true });
  }

  function update(dt) {
    if (state !== 'playing') return;
    const step = Math.min(dt, DURATION - elapsed);
    elapsed += step;
    const { heroX, heroH, jumpHeight } = metrics();
    const gravity = 8 * jumpHeight / JUMP_TIME ** 2;
    landing = Math.max(0, landing - step);
    jumpBuffer = Math.max(0, jumpBuffer - step);
    if (jumpY > 0 || velocity > 0) {
      jumpY += velocity * step - gravity * step * step / 2;
      velocity -= gravity * step;
      if (jumpY <= 0) {
        jumpY = 0;
        velocity = 0;
        landing = LANDING_TIME;
        if (jumpBuffer > 0) jumpBuffer = LANDING_TIME + 0.08;
      }
    }
    if (jumpY === 0 && landing <= 0 && jumpBuffer > 0) launch();
    runPhase += (3.2 + elapsed / DURATION) * step;
    // A single moving picture, not parallax layers.
    backgroundOffset += (55 + 110 * (elapsed / DURATION) ** 1.25) * step;
    spawnIn -= step;
    if (spawnIn <= 0) {
      spawnWord();
      if (burstRemaining > 0) {
        burstRemaining--;
        spawnIn += burstRemaining > 0 ? 0.58 : 2.25;
      } else if (elapsed >= 36) {
        // Late waves: doubles, then triples. A breather separates each group.
        burstRemaining = elapsed >= 48 ? 2 : 1;
        spawnIn += 0.58;
      } else {
        spawnIn += 2.35 - 0.9 * (elapsed / DURATION) ** 1.1;
      }
    }
    const speed = wordSpeed();
    flyingWords = flyingWords.filter(word => {
      word.x -= speed * step;
      const horizontal = Math.abs(word.x - heroX) < word.sprite.width / 2 + heroH * 0.17;
      // Labels sit above a standing heroine: a jump is always required.
      const vertical = jumpY > 18 && jumpY < heroH + 72;
      if (horizontal && vertical) { collect(word); return false; }
      return word.x + word.sprite.width / 2 >= -12;
    });
    sparks.forEach(spark => {
      spark.age += step;
      spark.x += spark.vx * step;
      spark.y += spark.vy * step;
      spark.vy += 60 * step;
    });
    sparks = sparks.filter(spark => spark.age < 0.55);
    if (elapsed >= DURATION) finish();
  }

  function drawBackground() {
    if (['loading', 'ready', 'error'].includes(state)) {
      if (!images.intro) return;
      const scale = Math.max(width / images.intro.width, height / images.intro.height);
      const w = images.intro.width * scale, h = images.intro.height * scale;
      // Visit both edges, easing into a return trip instead of jumping to the start.
      const progress = (1 - Math.cos(Math.PI * introElapsed / INTRO_PAN_TIME)) / 2;
      ctx.drawImage(images.intro, Math.round((width - w) * progress), Math.round((height - h) / 2), Math.ceil(w), Math.ceil(h));
      return;
    }
    if (!images.background) return;
    const { groundY, heroX, heroH } = metrics();
    // The supplied bridge walkway is 62% down the source image.
    const scale = groundY / (images.background.height * 0.62);
    const tileWidth = Math.ceil(images.background.width * scale);
    const tileHeight = Math.ceil(images.background.height * scale);
    const offset = Math.floor(backgroundOffset) % tileWidth;
    for (let x = -offset; x < width; x += tileWidth) {
      ctx.drawImage(images.background, x, 0, tileWidth, tileHeight);
    }
    // Track the leading foot, not the body anchor: the label changes on entering
    // the next scenery section. Keep this point stable across animation poses.
    const routeX = (offset + heroX + heroH * 0.32) % tileWidth;
    const country = countries[Math.floor(routeX / tileWidth * countries.length)];
    if (lastCountry !== country) { I.text('country',country); lastCountry = country; }
  }

  function drawWord(word) {
    const { groundY, heroH } = metrics();
    const x = Math.round(word.x - word.sprite.width / 2);
    const top = Math.round(groundY - heroH - 8 - word.sprite.height);
    const language = languageByCode.get(word.data.language);
    ctx.fillStyle = '#1a102a99';
    ctx.fillRect(x + 4, top + 4, word.sprite.width, word.sprite.height);
    ctx.fillStyle = '#fff7df';
    ctx.fillRect(x, top, word.sprite.width, word.sprite.height);
    ctx.fillStyle = language.color;
    ctx.fillRect(x, top, word.sprite.width, 4);
    ctx.strokeStyle = '#332142';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, top, word.sprite.width, word.sprite.height);
    ctx.font = '700 9px Comfortaa, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = language.color;
    ctx.drawImage(images[`flag-${language.flag}`], x + 8, top + 8, 16, 11);
    ctx.fillText(`\u00a0${language.short}`, x + 27, top + 8);
    const image = word.sprite.image;
    ctx.drawImage(image, Math.round(word.x - image.width), top + 23, image.width * 2, image.height * 2);
    if (word.data.reading) {
      ctx.font = '16px Unifont, monospace';
      ctx.fillStyle = '#4e3b55';
      ctx.textAlign = 'center';
      ctx.fillText(word.data.reading, Math.round(word.x), top + 63);
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    if (['loading', 'ready', 'error'].includes(state)) return;
    if (!images.side) return;
    const { heroX, heroH, groundY } = metrics();
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, 0.35 - jumpY / 450);
    ctx.fillStyle = '#160d2a';
    ctx.beginPath();
    ctx.ellipse(heroX, groundY + 2, heroH * 0.27, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    let image = images.side;
    if (state === 'playing' || state === 'paused') {
      image = jumpY > 0 ? images.jump : landing > 0 ? images.land : Math.floor(runPhase) % 2 ? images.runA : images.runB;
    } else if (state === 'ended') image = images.front;
    const spriteScale = heroH / 144;
    ctx.drawImage(image, Math.round(heroX - 96 * spriteScale), Math.round(groundY - 180 * spriteScale - jumpY), Math.round(192 * spriteScale), Math.round(192 * spriteScale));
    flyingWords.forEach(drawWord);
    sparks.forEach(spark => {
      ctx.globalAlpha = 1 - spark.age / 0.55;
      ctx.fillStyle = '#ffe4a1';
      ctx.fillRect(Math.round(spark.x), Math.round(spark.y), 4, 4);
    });
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min((now - (lastFrame || now)) / 1000, 0.1);
    lastFrame = now;
    if (['loading', 'ready', 'error'].includes(state) && !document.hidden) introElapsed += dt;
    // Small physics steps avoid missed collisions during slower frames.
    if (state === 'playing') {
      let remaining = dt;
      while (remaining > 0.00001 && state === 'playing') {
        const step = Math.min(remaining, 1 / 120);
        update(step);
        remaining -= step;
      }
      updateHud();
    }
    render();
    requestAnimationFrame(frame);
  }

  $('start').addEventListener('click', start);
  $('restart').addEventListener('click', start);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  music.addEventListener('pause', () => { if (state === 'playing') pause(); });
  music.addEventListener('error', () => {
    if (!['playing', 'starting'].includes(state)) return;
    pause();
    I.text('audio-error','Не удалось прочитать песню. Проверьте файл «Песня для Ноября.mp3» и нажмите «Продолжить».');
    $('audio-error').hidden = false;
  });
  $('jump').addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    requestJump();
  });
  $('jump').addEventListener('click', event => { if (event.detail === 0) requestJump(); });
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    requestJump();
  });
  window.addEventListener('keydown', event => {
    const controlFocused = ['BUTTON', 'A', 'SUMMARY'].includes(document.activeElement.tagName);
    if (event.code === 'Space' && state === 'playing' && !controlFocused) {
      event.preventDefault();
      if (!event.repeat) requestJump();
    }
    if (!event.repeat && (event.code === 'Escape' || event.code === 'KeyP')) {
      if (state === 'playing' || state === 'paused') event.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(resize).observe(field);
  resize();
  requestAnimationFrame(frame);

  const imageFiles = { background: 'background.png', intro: 'intro-background.png', front: 'front.png', side: 'side.png', runA: 'run-a.png', runB: 'run-b.png', jump: 'jump.png', land: 'land.png' };
  languages.forEach(language => { imageFiles[`flag-${language.flag}`] = `flag-${language.flag}.svg`; });
  document.querySelectorAll('.language-stamps > span').forEach(stamp => {
    const language = languageByCode.get(stamp.lang || 'ru');
    prependFlag(stamp, language);
  });
  Promise.all([
    ...Object.entries(imageFiles).map(([key, file]) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { images[key] = image; resolve(); };
      image.onerror = () => reject(Object.assign(new Error('Не удалось загрузить {file}'),{file}));
      image.src = `assets/${file}`;
    })),
    document.fonts.load('16px Unifont', vocabulary.map(word => word.text).join('')),
    document.fonts.load('600 14px Comfortaa', 'Поймай город'),
    document.fonts.load('700 14px Comfortaa', 'Поймай город'),
  ]).then(() => {
    if (!document.fonts.check('16px Unifont')) throw new Error('Не удалось загрузить пиксельный шрифт');
    vocabulary.forEach(word => sprites.set(word.id, makeWordSprite(word)));
    state = 'ready';
    $('start').disabled = false;
    I.text('start','Навстречу городам →');
  }).catch(error => {
    state = 'error';
    $('load-error').hidden = false;
    I.text('load-error','{error}. Проверьте подключение и целостность папки assets. Затем обновите страницу.',()=>({error:I.t(error.message,{file:error.file})}));
    I.text('start','Попробовать снова');
    $('start').disabled = false;
  });
})();
