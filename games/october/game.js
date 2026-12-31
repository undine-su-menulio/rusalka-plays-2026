(() => {
  'use strict';
  const I=window.OctoberI18n;

  const DURATION = 82;
  const $ = id => document.getElementById(id);
  const field = document.querySelector('.game');
  const canvas = $('scene');
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = window.OctoberTrack;
  const music = new Audio(track.file);
  music.preload = 'auto';
  music.volume = .75;
  let muted = false, musicStarting = false, transportEpoch = 0;
  let roundStart = 0, roundDuration = DURATION;
  const moves = [null,
    { symbol: '→', name: 'Вправо', code: 'ArrowRight' },
    { symbol: '↑', name: 'Вверх', code: 'ArrowUp' },
    { symbol: '↓', name: 'Вниз', code: 'ArrowDown' },
    { symbol: '←', name: 'Влево', code: 'ArrowLeft' },
    { symbol: '✧', name: 'Звёздный прыжок', code: 'Space' },
  ];
  const buttons = [...document.querySelectorAll('[data-move]')];
  const images = {};
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  let state = 'loading', resumeState = 'playing';
  let width = 1, height = 1, lastFrame = 0, ambient = 0;
  let elapsed = 0, score = 0, combo = 0, bestCombo = 0, hits = 0, perfects = 0, misses = 0, wrong = 0, best = 0;
  let countdown = 3, notes = [], robotPose = 0, girlPose = 0, girlUntil = 0, robotChangedAt = 0;
  let girlChangedAt = 0;
  let sharedUntil = 0;
  let particles = [], rings = [], linkUntil = 0, feedbackUntil = 0, pressUntil = 0;
  let feedbackText = '', lastAnnouncement = '', activeMove = 0;

  try { best = Number(localStorage.getItem('october-best')) || 0; } catch { /* Optional storage. */ }

  function geometry() {
    const compact = height < 340;
    const controlsHeight = parseFloat(getComputedStyle(field).getPropertyValue('--controls-height')) || 112;
    const platformWidth = Math.min(width * (compact ? .51 : .96), compact ? 400 : 900);
    const platformHeight = images.platform ? platformWidth * images.platform.height / images.platform.width : platformWidth * .26;
    const groundY = height - controlsHeight - (compact ? 34 : 49);
    const platformY = groundY - platformHeight * .36;
    const cueBottom = document.querySelector('.cues').offsetTop + document.querySelector('.cues').offsetHeight;
    // The highest opaque pixel is y=54 in the 320px sprite, with feet at 300.
    // Keep raised hands clear of the cards without reserving transparent padding.
    const available = groundY - (compact ? 50 : cueBottom + 12);
    const heroHeight = Math.max(24, Math.min(available / 1.1, platformWidth * .44, compact ? 127 : 260));
    return { compact, platformWidth, platformHeight, platformX: (width - platformWidth) / 2, platformY,
      groundY, heroHeight, girlX: width / 2 - platformWidth * .205, robotX: width / 2 + platformWidth * .205 };
  }

  function resize() {
    width = field.clientWidth;
    height = field.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    particles = [];
    rings = [];
    render();
  }

  function showScreen(screen) {
    $('overlay').hidden = !screen;
    ['start', 'pause', 'end'].forEach(name => { $(`${name}-screen`).hidden = screen !== name; });
    const inGame = ['playing', 'countdown'].includes(state);
    $('hud').hidden = !inGame;
    $('play-ui').hidden = !inGame;
    $('countdown').hidden = state !== 'countdown';
    field.classList.toggle('is-welcome', screen === 'start');
    buttons.forEach(button => { button.disabled = state !== 'playing'; });
  }

  function makeSequence() {
    notes = [];
    let beat = track.beats.findIndex(time => time >= roundStart + .7), previous = 0, bag = [];
    if (beat < 0) return;
    while (beat < track.beats.length) {
      const show = track.beats[beat] - roundStart;
      // The recording never speeds up: difficulty grows by using more of its beats.
      // Robot and girl take alternate beats. A complete shared-pose beat must
      // remain before the robot demonstrates a different movement.
      const step = roundStart >= DURATION ? (roundStart >= DURATION * 2 || show >= 10 ? 2 : 3) : show < 15 ? 4 : show < 30 ? 3 : 2;
      const due = track.beats[beat + 1] - roundStart;
      if (!Number.isFinite(due) || due + .6 >= roundDuration - 1.5) break;
      if (!bag.length) {
        bag = [1, 2, 3, 4, 5];
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        if (bag.at(-1) === previous) [bag[0], bag[4]] = [bag[4], bag[0]];
      }
      const move = bag.pop();
      const holdUntil = Math.min(roundDuration, (track.beats[beat + step] ?? track.duration) - roundStart);
      notes.push({ move, show, due, holdUntil, shown: false, judged: false, result: '' });
      previous = move;
      beat += step;
    }
    if (notes.length) notes.at(-1).holdUntil = roundDuration;
  }

  function announce(text, vars={}) {
    const key=JSON.stringify([text,typeof vars==='function'?vars():vars]);
    if (lastAnnouncement === key) return;
    I.text('announcement',text,vars);
    lastAnnouncement = key;
  }

  async function prepareCountdown(screen) {
    const epoch = ++transportEpoch;
    state = 'preparing';
    musicStarting = false;
    showScreen(screen);
    $('audio-error').hidden = true;
    ['start', 'restart', 'continue-track', 'resume'].forEach(id => { $(id).disabled = true; });
    try {
      // Call play directly inside the user gesture, with the native audio path.
      // Keep it playing silently through the countdown: no delayed autoplay call.
      music.volume = 0;
      music.currentTime = 0;
      await music.play();
      if (epoch !== transportEpoch) return;
      state = 'countdown';
      countdown = 3;
      $('countdown').textContent = '3';
      showScreen(null);
      lastFrame = 0;
      field.focus({ preventScroll: true });
      if (document.hidden) pause();
    } catch (error) {
      if (epoch !== transportEpoch) return;
      state = 'paused';
      music.pause();
      showScreen('pause');
      $('audio-error').hidden = false;
      I.text('audio-error','Не удалось включить песню ({error}). Проверьте звук вкладки и файл assets/dance-track.mp3, затем нажмите «Продолжить».',{error:error.name});
    } finally {
      ['start', 'restart', 'continue-track', 'resume'].forEach(id => { $(id).disabled = false; });
    }
  }

  async function beginMusic() {
    const epoch = transportEpoch;
    musicStarting = true;
    $('countdown').textContent = '✧';
    try {
      music.currentTime = roundStart + elapsed;
      if (music.paused) await music.play();
      if (epoch !== transportEpoch || state !== 'countdown') return;
      music.volume = muted ? 0 : .75;
      state = resumeState;
      musicStarting = false;
      showScreen(null);
      announce('Танцуем!');
    } catch {
      if (epoch !== transportEpoch) return;
      state = 'paused';
      musicStarting = false;
      music.pause();
      showScreen('pause');
      $('audio-error').hidden = false;
      I.text('audio-error','Браузер остановил музыку. Нажмите «Продолжить», чтобы включить её.');
    }
  }

  function start(continueTrack = false) {
    if (state === 'error') { location.reload(); return; }
    if (!['ready', 'ended'].includes(state)) return;
    roundStart = continueTrack ? roundStart + roundDuration : 0;
    roundDuration = Math.min(DURATION, track.duration - roundStart);
    field.style.setProperty('--scene-fade', '0');
    elapsed = score = combo = bestCombo = hits = perfects = misses = wrong = 0;
    girlPose = robotPose = activeMove = 0;
    girlUntil = girlChangedAt = sharedUntil = robotChangedAt = linkUntil = feedbackUntil = pressUntil = 0;
    particles = [];
    rings = [];
    feedbackText = '';
    makeSequence();
    resumeState = 'playing';
    buttons.forEach(button => button.classList.remove('is-pressed', 'is-expected'));
    updateHud();
    prepareCountdown(state === 'ended' ? 'end' : 'start');
    announce('Робот показывает — ты повторяешь. Дождись сигнала «СЕЙЧАС!».');
  }

  function pause() {
    if (!['playing', 'countdown'].includes(state)) return;
    const wasPlaying = state === 'playing';
    // Pausing the return countdown keeps the same pending dance cue.
    if (state === 'playing') resumeState = 'playing';
    state = 'paused';
    transportEpoch++;
    musicStarting = false;
    music.pause();
    if (wasPlaying) elapsed = clamp(music.currentTime - roundStart, 0, roundDuration);
    music.volume = 0;
    showScreen('pause');
    $('resume').focus({ preventScroll: true });
  }

  function resume() {
    if (state !== 'paused' || document.hidden) return;
    prepareCountdown('pause');
  }

  function responseWindow() {
    const base = roundStart >= DURATION * 2 ? .20 : roundStart >= DURATION ? .24 : .28;
    return base - .02 * clamp(elapsed / roundDuration, 0, 1);
  }

  function nextNote() {
    return notes.find(note => note.shown && !note.judged) || null;
  }

  function feedback(text, color = '#f2cf8a') {
    feedbackText = text;
    feedbackUntil = elapsed + .65;
    $('feedback').style.color = color;
  }

  function burst(x, y, color, count = 15) {
    if (reducedMotion) return;
    for (let i = 0; i < count && particles.length < 120; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 65;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 12,
        life: 0, duration: .55 + Math.random() * .4, color, size: 1 + Math.random() * 2 });
    }
  }

  function miss(note, incorrect = false) {
    note.judged = true;
    note.result = incorrect ? 'wrong' : 'miss';
    misses++;
    if (incorrect) wrong++;
    combo = 0;
    feedback(incorrect ? 'Другое движение — танцуем дальше' : 'Не останавливайся', '#d4c5e7');
  }

  function input(move) {
    if (state !== 'playing') return;
    // A successful pose belongs to the whole shared beat. Extra taps must not
    // make the girl land early or break the matched pose.
    if (elapsed < sharedUntil) return;
    activeMove = move;
    pressUntil = elapsed + .15;
    girlPose = move;
    girlChangedAt = elapsed;
    girlUntil = elapsed + .48;
    const note = nextNote();
    if (!note || Math.abs(note.due - elapsed) > responseWindow()) {
      feedback('Дождись «СЕЙЧАС!»', '#d3e9e2');
      return;
    }
    if (note.move !== move) { miss(note, true); updateHud(); return; }
    note.judged = true;
    girlUntil = note.holdUntil;
    sharedUntil = note.holdUntil;
    const perfect = Math.abs(note.due - elapsed) <= .13;
    note.result = perfect ? 'perfect' : 'good';
    hits++;
    if (perfect) perfects++;
    combo++;
    bestCombo = Math.max(bestCombo, combo);
    score += (perfect ? 100 : 60) + Math.min(combo - 1, 10) * 5;
    linkUntil = elapsed + .65;
    feedback(perfect ? 'В ритм! ✧' : 'Поймали волну!', perfect ? '#ffe0a1' : '#a5f3db');
    const g = geometry();
    burst(g.girlX, g.groundY - g.heroHeight * .5, '#9ef6db', move === 5 ? 28 : 16);
    burst(g.robotX, g.groundY - g.heroHeight * .5, '#f7cf8a', 10);
    if (!reducedMotion) rings.push({ x: width / 2, y: g.groundY, age: 0, special: move === 5 });
    const comboAtHit=combo;
    announce('{message}. Серия {combo}.',()=>({message:I.t(perfect ? 'В ритм' : 'Есть контакт'),combo:comboAtHit}));
    updateHud();
  }

  function updateHud() {
    $('score').textContent = score;
    const remaining = Math.max(0, Math.ceil(roundDuration - elapsed));
    $('time').textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
    const judged = hits + misses;
    const sync = judged ? Math.round(hits / judged * 100) : 0;
    $('sync-value').textContent = `${sync}%`;
    $('sync-fill').style.width = `${sync}%`;
    I.text('combo',combo >= 2 ? 'На одной волне: {combo} подряд' : 'Найдите общий ритм',{combo});
    I.text('pace',roundStart >= DURATION * 2 ? 'ТУР 3 · ТОЧНЫЙ РИТМ' : roundStart >= DURATION ? 'ТУР 2 · ВЫШЕ ТЕМП' : elapsed < 20 ? 'НАХОДИМ РИТМ' : elapsed < 40 ? 'ЛОВИМ ВОЛНУ' : 'КОСМИЧЕСКИЙ РАЗГОН');
    const note = nextNote();
    const active = !!note && Math.abs(note.due - elapsed) <= responseWindow();
    $('response').classList.toggle('is-active', active);
    const shared = !note && elapsed < sharedUntil && girlPose && girlPose === robotPose;
    $('response').classList.toggle('is-shared', !!shared);
    $('target-symbol').textContent = note ? moves[note.move].symbol : shared ? moves[girlPose].symbol : '·';
    I.text('target-hint',active ? 'СЕЙЧАС!' : note ? 'Приготовься повторить' : shared ? 'Вместе! Держим позу' : 'Смотри на робота');
    $('cue-fill').style.width = note ? `${clamp((elapsed - note.show) / (note.due - note.show), 0, 1) * 100}%` : '0%';
    $('robot-symbol').textContent = robotPose ? moves[robotPose].symbol : '·';
    I.text('feedback',elapsed < feedbackUntil ? feedbackText : '');
    buttons.forEach(button => {
      const move = Number(button.dataset.move);
      button.classList.toggle('is-expected', active && note.move === move);
      button.classList.toggle('is-pressed', elapsed < pressUntil && move === activeMove);
    });
  }

  function finish() {
    notes.forEach(note => { if (!note.judged) { note.judged = true; misses++; } });
    elapsed = roundDuration;
    state = 'ended';
    music.pause();
    music.volume = 0;
    const nextStart = roundStart + roundDuration;
    $('continue-track').hidden = nextStart >= track.duration - .1;
    I.text('continue-track','Следующий раунд · с {time} →',{time:`${Math.floor(nextStart / 60)}:${String(Math.floor(nextStart % 60)).padStart(2,'0')}`});
    I.text('segment-note',nextStart < track.duration - .1
      ? 'Можно продолжить песню. Следующий раунд: {seconds} сек.'
      : 'Песня завершилась. Можно станцевать заново.',{seconds:Math.ceil(Math.min(DURATION,track.duration-nextStart))});
    best = Math.max(best, score);
    try { localStorage.setItem('october-best', String(best)); } catch { /* Optional storage. */ }
    const accuracy = notes.length ? Math.round(hits / notes.length * 100) : 0;
    $('result-score').textContent = score;
    $('result-accuracy').textContent = `${accuracy}%`;
    $('result-combo').textContent = bestCombo;
    $('result-hits').textContent = `${hits} / ${notes.length}`;
    I.text('result-message',accuracy >= 85 ? 'Разные миры зазвучали в унисон.' : accuracy >= 50 ? 'Между вами уже появилась связь.' : 'Первый сигнал отправлен. Следующий танец будет увереннее.');
    I.text('result-details','Точно в ритм: {perfects}. Мягких попаданий: {good}. Промахов: {misses}.',{perfects,good:hits-perfects,misses});
    I.text('best','Твой лучший результат: {best}',{best});
    robotPose = girlPose = 0;
    updateHud();
    showScreen('end');
    announce('Танец завершён. {score} очков, точность {accuracy} процентов, лучшая серия {bestCombo}.',{score,accuracy,bestCombo});
    $('restart').focus({ preventScroll: true });
  }

  function update(dt) {
    if (state === 'countdown') {
      if (musicStarting) return;
      countdown -= dt;
      $('countdown').textContent = Math.max(1, Math.ceil(countdown));
      if (countdown <= 0) {
        beginMusic();
      }
      return;
    }
    if (state !== 'playing') return;
    // The recording is the master clock: buffering cannot make the cues drift.
    elapsed = clamp(music.currentTime - roundStart, 0, roundDuration);
    const fade = clamp((roundDuration - elapsed) / 1.5, 0, 1);
    music.volume = muted ? 0 : .75 * fade;
    field.style.setProperty('--scene-fade', String((1 - fade) * .8));
    notes.forEach(note => {
      if (!note.shown && elapsed >= note.show) {
        note.shown = true;
        robotPose = note.move;
        robotChangedAt = elapsed;
        const g = geometry();
        burst(g.robotX, g.groundY - g.heroHeight * .65, '#f2cf8a', 6);
      }
      if (!note.judged && elapsed > note.due + responseWindow()) miss(note);
    });
    if (elapsed >= girlUntil) girlPose = 0;
    particles.forEach(p => { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; });
    particles = particles.filter(p => p.life < p.duration);
    rings.forEach(ring => { ring.age += dt; });
    rings = rings.filter(ring => ring.age < .8);
    updateHud();
    if (elapsed >= roundDuration) finish();
  }

  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function background() {
    if (!images.background) return;
    const scale = Math.max(width / images.background.width, height / images.background.height);
    const tileH = Math.ceil(images.background.height * scale);
    const tileW = Math.ceil(images.background.width * scale);
    const offset = reducedMotion ? 0 : ambient * 6 + elapsed * 4;
    const first = Math.floor(offset / tileH);
    // Mirrored alternating tiles meet identical edge pixels without seam gradients.
    for (let i = first; i <= first + 1; i++) {
      const y = i * tileH - offset;
      ctx.save();
      ctx.translate((width - tileW) / 2, y + (i % 2 ? tileH : 0));
      if (i % 2) ctx.scale(1, -1);
      ctx.drawImage(images.background, 0, 0, tileW, tileH);
      ctx.restore();
    }
    ctx.fillStyle = '#04142540';
    ctx.fillRect(0, 0, width, height);
  }

  function drawCharacter(kind, pose, x, g) {
    const image = images[`${kind}-${pose}`];
    if (!image) return;
    const scale = g.heroHeight / 240;
    const bounce = reducedMotion || !['playing', 'countdown'].includes(state) ? 0 : Math.sin((elapsed - track.beats[0]) * Math.PI * 2 * track.bpm / 60) * 1.5;
    const age = kind === 'robot' ? elapsed - robotChangedAt : elapsed - girlChangedAt;
    const glow = pose && age < .35;
    ctx.save();
    if (glow && !reducedMotion) {
      ctx.shadowColor = kind === 'girl' ? '#8dffe4' : '#ffd584';
      ctx.shadowBlur = 10;
    }
    ctx.drawImage(image, x - 160 * scale, g.groundY - 300 * scale + bounce, 320 * scale, 320 * scale);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    background();
    if (!images.platform || !images['girl-0']) return;
    const g = geometry();
    const cx = width / 2, cy = g.platformY + g.platformHeight * .65;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, g.platformWidth * .65);
    halo.addColorStop(0, '#010913ed');
    halo.addColorStop(.57, '#010c1dc9');
    halo.addColorStop(1, '#010b1b00');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, .48);
    ctx.fillStyle = halo;
    ctx.fillRect(-g.platformWidth * .7, -g.platformWidth * .7, g.platformWidth * 1.4, g.platformWidth * 1.4);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = '#5be4d36b';
    ctx.shadowBlur = 16;
    ctx.drawImage(images.platform, g.platformX, g.platformY, g.platformWidth, g.platformHeight);
    ctx.restore();
    ellipse(g.girlX, g.groundY + 2, g.heroHeight * .15, 4, '#020916aa');
    ellipse(g.robotX, g.groundY + 2, g.heroHeight * .15, 4, '#020916aa');
    if (elapsed < linkUntil && !reducedMotion) {
      ctx.save();
      ctx.globalAlpha = clamp((linkUntil - elapsed) / .65, 0, 1);
      ctx.strokeStyle = '#a3f9db';
      ctx.shadowColor = '#a3f9db';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.girlX, g.groundY - g.heroHeight * .5);
      ctx.quadraticCurveTo(cx, g.groundY - g.heroHeight * 1.1, g.robotX, g.groundY - g.heroHeight * .5);
      ctx.stroke();
      ctx.restore();
    }
    drawCharacter('girl', girlPose, g.girlX, g);
    drawCharacter('robot', robotPose, g.robotX, g);
    rings.forEach(ring => {
      ctx.save();
      ctx.globalAlpha = 1 - ring.age / .8;
      ctx.strokeStyle = ring.special ? '#ffe1a0' : '#9cf3de';
      ctx.lineWidth = ring.special ? 2 : 1;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, 15 + ring.age * g.platformWidth * .6, 4 + ring.age * 28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    particles.forEach(p => {
      ctx.globalAlpha = 1 - p.life / p.duration;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min((now - (lastFrame || now)) / 1000, .1);
    lastFrame = now;
    if (!document.hidden && state !== 'paused') ambient += dt;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  $('start').addEventListener('click', () => start());
  $('restart').addEventListener('click', () => start());
  $('continue-track').addEventListener('click', () => start(true));
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('sound').addEventListener('click', () => {
    muted = !muted;
    music.volume = state === 'playing' && !muted ? .75 * clamp((roundDuration - elapsed) / 1.5, 0, 1) : 0;
    $('sound').textContent = muted ? '×' : '♪';
    $('sound').setAttribute('aria-pressed', String(muted));
    I.attr('sound','aria-label',muted ? 'Включить звук' : 'Выключить звук');
    I.attr('sound','title',muted ? 'Включить звук' : 'Выключить звук');
  });
  music.addEventListener('error', () => {
    if (['playing', 'countdown'].includes(state)) {
      pause();
      $('audio-error').hidden = false;
      I.text('audio-error','Не удалось прочитать песню. Проверьте assets/dance-track.mp3 и обновите страницу.');
    }
  });
  music.addEventListener('pause', () => {
    if (state === 'playing') pause();
  });
  music.addEventListener('ended', () => {
    if (state === 'playing' || (state === 'paused' && music.currentTime >= track.duration - .15)) finish();
  });
  buttons.forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();
      input(Number(button.dataset.move));
    });
    button.addEventListener('click', event => { if (event.detail === 0) input(Number(button.dataset.move)); });
  });
  window.addEventListener('keydown', event => {
    const move = moves.findIndex(item => item?.code === event.code);
    if (move > 0 && state === 'playing') {
      event.preventDefault();
      if (!event.repeat) input(move);
    }
    if (!event.repeat && ['Escape', 'KeyP'].includes(event.code)) {
      if (['playing', 'countdown', 'paused'].includes(state)) event.preventDefault();
      if (state === 'paused') resume();
      else pause();
    }
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new ResizeObserver(resize).observe(field);
  resize();
  requestAnimationFrame(frame);

  const files = { background: 'background.png', platform: 'platform.png' };
  ['girl', 'robot'].forEach(kind => { for (let i = 0; i < 6; i++) files[`${kind}-${i}`] = `${kind}-${i}.png`; });
  Promise.all([
    ...Object.entries(files).map(([key, file]) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { images[key] = image; resolve(); };
      image.onerror = () => reject(Object.assign(new Error('Не удалось загрузить {file}'),{file}));
      image.src = `assets/${file}`;
    })),
    document.fonts.load('600 14px Comfortaa', 'Общий ритм'),
    document.fonts.load('700 14px Comfortaa', 'Общий ритм'),
  ]).then(() => {
    state = 'ready';
    $('start').disabled = false;
    I.text('start','Поймать общий ритм →');
  }).catch(error => {
    state = 'error';
    $('load-error').hidden = false;
    I.text('load-error','{error}. Проверьте целостность папки assets и обновите страницу.',()=>({error:I.t(error.message,{file:error.file})}));
    $('start').disabled = false;
    I.text('start','Попробовать снова');
  });
})();
