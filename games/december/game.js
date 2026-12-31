(() => {
  'use strict';
  const I=window.DecemberI18n;

  const DURATION = 69;
  const music = new Audio('assets/Книга снов.mp3');
  music.preload = 'auto';
  music.volume = .75;
  const TRACK_DURATION = 202.919184;
  let roundStart = 0, roundDuration = DURATION, playbackEpoch = 0;
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const field = document.querySelector('.game');
  const overlay = document.getElementById('overlay');
  const screens = ['start', 'pause', 'end'];
  const scoreEl = document.getElementById('score');
  const timeEl = document.getElementById('time');
  const pauseButton = document.getElementById('pause');
  const startButton = document.getElementById('start');
  const hint = document.getElementById('play-hint');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const images = {};
  const keys = new Set();
  let state = 'loading';
  let width = 1, height = 1, elapsed = 0, score = 0, lastTime = 0;
  let spawnIn = 0.5, hearts = [], effects = [], snow = [];
  let playerX = 0.5, pointerId = null;
  let best = 0;
  try { best = Number(localStorage.getItem('december-best')) || 0; } catch { /* Storage is optional. */ }

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);
  const metrics = () => {
    const avatarH = clamp(height * 0.33, 115, 225);
    const avatarW = avatarH * images.avatar.width / images.avatar.height;
    const bottom = height - (height < 430 ? 20 : 35);
    return { avatarH, avatarW, bottom, catchY: bottom - avatarH * 0.57, heartSize: clamp(width * 0.065, 32, 49) };
  };

  function resize() {
    const rect = field.getBoundingClientRect();
    const oldWidth = width, oldHeight = height;
    width = field.clientWidth;
    height = field.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hearts.forEach(heart => { heart.x *= width / oldWidth; heart.y *= height / oldHeight; });
    effects.forEach(effect => { effect.x *= width / oldWidth; effect.y *= height / oldHeight; });
    snow = Array.from({ length: reducedMotion ? 16 : Math.round(clamp(rect.width / 10, 32, 85)) }, () => ({
      x: random(0, width), y: random(0, height), radius: random(0.8, 2.5), speed: random(12, 36), phase: random(0, Math.PI * 2),
    }));
  }

  function showScreen(name) {
    overlay.hidden = !name;
    screens.forEach(screen => { document.getElementById(`${screen}-screen`).hidden = screen !== name; });
    hint.hidden = !!name;
    pauseButton.disabled = state !== 'playing';
  }

  function updateHud() {
    scoreEl.textContent = score;
    const remaining = Math.max(0, Math.ceil(roundDuration - elapsed));
    timeEl.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    document.getElementById('time-progress').style.width = `${100 * (1 - elapsed / roundDuration)}%`;
    document.querySelector('.timer-stat').classList.toggle('urgent', remaining <= 10);
  }

  function start(continueSong = false) {
    if (!images.avatar || !['ready', 'ended'].includes(state)) return;
    roundStart = continueSong ? roundStart + roundDuration : 0;
    const trackDuration = Number.isFinite(music.duration) ? music.duration : TRACK_DURATION;
    roundDuration = Math.min(DURATION, trackDuration - roundStart);
    elapsed = 0;
    score = 0;
    hearts = [];
    effects = [];
    playerX = 0.5;
    spawnIn = 0.35;
    keys.clear();
    updateHud();
    playRound();
    I.text('announcement','Игра началась. {seconds} секунд, чтобы согреть сердца.',{seconds:Math.ceil(roundDuration)});
  }

  function pause() {
    if (!['playing', 'starting'].includes(state)) return;
    state = 'paused';
    playbackEpoch++;
    music.pause();
    keys.clear();
    pointerId = null;
    showScreen('pause');
    document.getElementById('resume').focus({ preventScroll: true });
  }

  function resume() {
    if (state !== 'paused' || document.hidden) return;
    playRound();
  }

  async function playRound() {
    const epoch = ++playbackEpoch;
    state = 'starting';
    document.getElementById('audio-error').hidden = true;
    try {
      music.currentTime = roundStart + elapsed;
      await music.play();
      if (epoch !== playbackEpoch) return;
      state = 'playing';
      lastTime = 0;
      showScreen(null);
      field.focus({ preventScroll: true });
      if (document.hidden) pause();
    } catch (error) {
      if (epoch !== playbackEpoch) return;
      state = 'paused';
      music.pause();
      showScreen('pause');
      I.text('audio-error','Не удалось включить песню ({error}). Проверьте звук вкладки и файл {file}, затем нажмите «Продолжить».',{error:error.name,file:'assets/Книга снов.mp3'});
      document.getElementById('audio-error').hidden = false;
    }
  }

  function finish() {
    state = 'ended';
    playbackEpoch++;
    music.pause();
    keys.clear();
    pointerId = null;
    elapsed = roundDuration;
    const nextStart = roundStart + roundDuration;
    const trackDuration = Number.isFinite(music.duration) ? music.duration : TRACK_DURATION;
    const hasNext = nextStart < trackDuration - .1;
    const nextButton = document.getElementById('continue-song');
    nextButton.hidden = !hasNext;
    I.text(nextButton,'Следующий раунд · с {time} →',{time:`${Math.floor(nextStart / 60)}:${String(Math.floor(nextStart % 60)).padStart(2,'0')}`});
    I.text('song-progress',hasNext
      ? 'Песня продолжится. Следующий раунд — {seconds} сек.'
      : 'Песня завершилась. Можно начать сначала.',{seconds:Math.ceil(Math.min(DURATION,trackDuration-nextStart))});
    best = Math.max(best, score);
    try { localStorage.setItem('december-best', String(best)); } catch { /* Private mode may block storage. */ }
    document.getElementById('result-score').textContent = score;
    const resultScore=score;
    I.bind(document.getElementById('result-label'),()=>{
      const category=new Intl.PluralRules(I.lang).select(resultScore);
      return I.t(category==='one' ? 'согретое сердце' : category==='few' ? 'согретых сердца' : 'согретых сердец');
    });
    I.text('best','Твой лучший результат: {best}',{best});
    I.text('announcement','Время вышло. Твой результат: {score}.',{score});
    updateHud();
    showScreen('end');
    document.getElementById(hasNext ? 'continue-song' : 'restart').focus({ preventScroll: true });
  }

  function moveTo(x) {
    const { avatarW } = metrics();
    playerX = clamp(x / width, avatarW * 0.43 / width, 1 - avatarW * 0.43 / width);
  }

  function spawnHeart() {
    const { heartSize, catchY } = metrics();
    // Travel time is based on field height, so phones and desktops have equal difficulty.
    const progress = elapsed / roundDuration;
    hearts.push({ x: random(heartSize, width - heartSize), y: -heartSize,
      speed: (catchY + heartSize) / (3.9 - progress * 2.05), size: heartSize,
      angle: random(-0.15, 0.15), phase: random(0, Math.PI * 2) });
  }

  function update(dt) {
    if (state !== 'playing') return;
    const activeDt = Math.min(dt, roundDuration - elapsed);
    elapsed += activeDt;
    const direction = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    if (direction) moveTo(playerX * width + direction * width * 0.95 * activeDt);
    const { avatarW, catchY } = metrics();
    spawnIn -= activeDt;
    if (spawnIn <= 0) {
      spawnHeart();
      spawnIn += 0.95 - (elapsed / roundDuration) * 0.57;
    }
    hearts = hearts.filter(heart => {
      const previousY = heart.y;
      heart.y += heart.speed * activeDt;
      if (previousY <= catchY + heart.size * 0.3 && heart.y >= catchY - heart.size * 0.3 &&
          Math.abs(heart.x - playerX * width) < avatarW * 0.32 + heart.size * 0.33) {
        score++;
        effects.push({ x: heart.x, y: catchY, age: 0, size: heart.size });
        return false;
      }
      return heart.y < height + heart.size;
    });
    effects.forEach(effect => { effect.age += activeDt; });
    effects = effects.filter(effect => effect.age < 0.85);
    updateHud();
    if (elapsed >= roundDuration - .000001) finish();
  }

  function drawHeart(image, x, y, size, angle = 0, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, -size / 2, -size / 2, size, size * image.height / image.width);
    ctx.restore();
  }

  function render(dt, now) {
    ctx.clearRect(0, 0, width, height);
    // Snow is decoration only; it is never part of collision checks.
    const snowDt = state === 'paused' ? 0 : dt;
    ctx.fillStyle = '#fffdf3';
    snow.forEach(flake => {
      flake.y += flake.speed * snowDt;
      flake.x += Math.sin(now * 0.0005 + flake.phase) * snowDt * 9;
      if (flake.y > height + 5) { flake.y = -5; flake.x = random(0, width); }
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!images.avatar) return;
    const { avatarW, avatarH, bottom } = metrics();
    ctx.fillStyle = '#3d505124';
    ctx.beginPath();
    ctx.ellipse(playerX * width, bottom - 3, avatarW * 0.3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(images.avatar, playerX * width - avatarW / 2, bottom - avatarH, avatarW, avatarH);
    hearts.forEach(heart => drawHeart(images.ice, heart.x, heart.y, heart.size, heart.angle));
    effects.forEach(effect => {
      const t = effect.age / 0.85;
      const y = effect.y - t * 65;
      const size = effect.size * (1 + Math.sin(Math.PI * t) * 0.25);
      // The ice fades away while the warm heart appears in exactly the same place.
      if (t < 0.32) drawHeart(images.ice, effect.x, y, size, 0, 1 - t / 0.32);
      drawHeart(images.warm, effect.x, y, size, 0, Math.min(1, t / 0.22) * (1 - Math.max(0, (t - 0.55) / 0.45)));
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = '#a64f3e';
      ctx.font = '600 17px Comfortaa, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+1', effect.x + effect.size * 0.7, y - 7);
      if (!reducedMotion) {
        ctx.fillStyle = '#fff7d9';
        for (let i = 0; i < 6; i++) {
          const angle = i * Math.PI / 3;
          ctx.beginPath();
          ctx.arc(effect.x + Math.cos(angle) * t * 47, y + Math.sin(angle) * t * 35, 2 * (1 - t) + 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  function frame(now) {
    const dt = Math.min((now - (lastTime || now)) / 1000, 0.1);
    lastTime = now;
    // Audio is the round clock: buffering freezes play, pause keeps position.
    if (state === 'playing') {
      const target = clamp(music.currentTime - roundStart, 0, roundDuration);
      let remaining = Math.max(0, target - elapsed);
      while (remaining > .000001 && state === 'playing') {
        const step = Math.min(remaining, 1 / 120);
        update(step);
        remaining -= step;
      }
    }
    render(dt, now);
    requestAnimationFrame(frame);
  }

  field.tabIndex = -1;
  startButton.addEventListener('click', () => start());
  document.getElementById('restart').addEventListener('click', () => start());
  document.getElementById('continue-song').addEventListener('click', () => start(true));
  pauseButton.addEventListener('click', pause);
  document.getElementById('resume').addEventListener('click', resume);
  music.addEventListener('pause', () => { if (state === 'playing') pause(); });
  music.addEventListener('ended', () => {
    if (['playing', 'paused'].includes(state) && music.currentTime >= roundStart + roundDuration - .15) finish();
  });
  music.addEventListener('error', () => {
    if (!['playing', 'starting'].includes(state)) return;
    pause();
    I.text('audio-error','Не удалось прочитать {file}. Проверьте файл и нажмите «Продолжить».',{file:'assets/Книга снов.mp3'});
    document.getElementById('audio-error').hidden = false;
  });
  window.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(event.code) && state === 'playing') {
      event.preventDefault();
      keys.add(event.code);
    }
    if (!event.repeat && (event.code === 'Escape' || (event.code === 'Space' &&
        !['BUTTON', 'A'].includes(document.activeElement.tagName)))) {
      if (state === 'playing' || state === 'paused') event.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  canvas.addEventListener('pointerdown', event => {
    if (state !== 'playing' || pointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    pointerId = event.pointerId;
    canvas.setPointerCapture(pointerId);
    moveTo(event.clientX - canvas.getBoundingClientRect().left);
  });
  canvas.addEventListener('pointermove', event => {
    if (state === 'playing' && event.pointerId === pointerId) moveTo(event.clientX - canvas.getBoundingClientRect().left);
  });
  const releasePointer = event => { if (event.pointerId === pointerId) pointerId = null; };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', releasePointer);
  new ResizeObserver(resize).observe(field);
  resize();
  requestAnimationFrame(frame);

  Promise.all(Object.entries({ avatar: 'avatar.png', ice: 'heart-ice.png', warm: 'heart-warm.png', background: 'background.png' }).map(([key, file]) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { images[key] = image; resolve(); };
      image.onerror = () => reject(new Error(file));
      image.src = `assets/${file}`;
    })
  )).then(() => {
    state = 'ready';
    startButton.disabled = false;
    startButton.innerHTML = '<span></span> <span aria-hidden="true">→</span>';
    I.text(startButton.firstElementChild,'Поделиться теплом');
  }).catch(() => {
    I.text(startButton,'Не удалось загрузить изображения');
    I.text(document.querySelector('.rules'),'Проверьте папку assets и обновите страницу. Для загрузки нужны все четыре изображения.');
  });
})();
