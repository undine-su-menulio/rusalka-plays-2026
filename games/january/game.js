(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ui = window.JanuaryI18n;
  const { t, text, attr } = ui;
  const buttons = [...document.querySelectorAll('.book')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TOTAL_STOPS = 10;
  const EXIT_SECONDS = 3.4;
  const FAREWELL_SECONDS = 1.8;
  const APPROACH_SECONDS = 1.35;
  const LEAVE_SECONDS = 1.95;
  const ANSWER_SECONDS = 2.8;
  let state = 'start';
  let phase = 'approach';
  let phaseTime = 0;
  let passed = 0;
  let mistakes = 0;
  let order = [];
  let pools = {};
  let allPools = {};
  let quoteDeck = null;
  let current = null;
  let ready = false;
  let lastFrame = null;
  let background = 0;
  let panoramaProgress = 0;
  let panoramaAspect = 9265 / 724;
  let signalX = 1.36;
  let carX = .12;
  let lastFocus = null;
  const screens = ['start-screen', 'pause-screen', 'letter-screen'];

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function showScreen(id) {
    $('overlay').hidden = !id;
    $('stage').inert = Boolean(id);
    $('book-deck').inert = Boolean(id);
    $('overlay').classList.toggle('finished', id === 'letter-screen');
    for (const screen of screens) $(screen).hidden = screen !== id;
    if (id) {
      $('overlay').scrollTop = 0;
      const screen = $(id);
      screen.scrollTop = 0;
      const target = id === 'letter-screen' ? screen.querySelector('.finish-message') : screen.querySelector('button:not([disabled])');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function say(source, values = {}) {
    text('announcement', source, values);
  }

  function setBooksEnabled(enabled) {
    buttons.forEach(button => { button.disabled = !enabled; });
  }

  function workTitle(work) {
    return buttons.find(button => button.dataset.work === work).querySelector('.book-title').textContent;
  }

  function displayQuote(quote) {
    return ui.quote(quote).replace(/\s*\n\s*/g, ' ');
  }

  function changeWorkAfterError() {
    order[passed] = shuffle(Object.keys(pools).filter(work => work !== current.workId))[0];
  }

  function carHome() {
    return $('stage').clientWidth <= 700 ? .10 : .12;
  }

  function signalStop() {
    const width = $('stage').clientWidth;
    const gap = Math.min(14, Math.max(8, width * .025));
    return carHome() + ($('car').offsetWidth + gap) / width;
  }

  function layoutScene() {
    if (!Object.keys(allPools).length) return;
    const stage = $('stage').getBoundingClientRect();
    const car = $('car').getBoundingClientRect();
    const top = parseFloat(getComputedStyle($('stage')).getPropertyValue('--quote-top'));
    const signal = $('signal');
    const signalWasHidden = signal.hidden;
    signal.hidden = false;
    const signalHeight = signal.offsetHeight;
    const signalBottom = parseFloat(getComputedStyle(signal).bottom);
    signal.hidden = signalWasHidden;
    // A full-width quote must end above both the car and the signal head.
    const available = Math.max(48, Math.min(
      stage.height - top - car.height - 28,
      stage.height - top - signalHeight - signalBottom - 4
    ));
    $('stage').style.setProperty('--quote-limit', `${available}px`);
    const probe = $('quotation').cloneNode(true);
    probe.removeAttribute('id');
    probe.removeAttribute('aria-labelledby');
    probe.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    probe.hidden = false;
    probe.setAttribute('aria-hidden', 'true');
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.maxHeight = 'none';
    $('stage').append(probe);
    const measured = {};
    for (const quote of Object.values(allPools).flat()) {
      probe.classList.toggle('verse', quote.workId === 'onegin');
      probe.querySelector('blockquote').textContent = displayQuote(quote);
      const hint = probe.querySelector('.quote-hint');
      hint.classList.remove('answer-reveal');
      hint.textContent = t('Выбери произведение внизу');
      let height = probe.offsetHeight;
      hint.classList.add('answer-reveal');
      hint.textContent = t('Это «{title}».', { title: workTitle(quote.workId) });
      height = Math.max(height, probe.offsetHeight);
      measured[quote.id] = height;
    }
    probe.remove();
    // Prefer quotations that fit, rather than making the entire game taller.
    pools = Object.fromEntries(Object.entries(allPools).map(([work, quotes]) => {
      const fitting = quotes.filter(quote => measured[quote.id] <= available);
      const pool = fitting.length >= 2 ? fitting : [...quotes].sort((a, b) => measured[a.id] - measured[b.id]).slice(0, 2);
      return [work, pool];
    }));
  }

  function updateHud() {
    $('route-count').textContent = `${passed} / ${TOTAL_STOPS}`;
    attr('route', 'aria-label', 'Пройдено {passed} из {total} остановок', { passed, total: TOTAL_STOPS });
    [...$('route').querySelectorAll('i')].forEach((dot, index) => {
      dot.classList.toggle('done', index < passed);
      dot.classList.toggle('current', index === passed);
    });
  }

  function nextQuote(avoidWork) {
    delete $('book-deck').dataset.result;
    current = quoteDeck.next({
      preferredWork: order[passed],
      preferredIds: Object.values(pools).flat().map(quote => quote.id),
      avoidWork
    });
    if (!current) {
      state = 'start';
      setBooksEnabled(false);
      text('quote-notice', 'Все доступные для этой поездки цитаты уже показаны. Начни новую поездку, чтобы продолжить без повторов внутри игры.');
      $('quote-notice').hidden = false;
      showScreen('start-screen');
      say('Все доступные для этой поездки цитаты уже показаны. Начни новую поездку, чтобы продолжить без повторов внутри игры.');
      return;
    }
    const work = current.workId;
    text('quote-hint', 'Выбери произведение внизу');
    $('quote-hint').classList.remove('answer-reveal');
    text('feedback', 'Красный свет. Из какой книги эта цитата?');
    $('quote-text').textContent = displayQuote(current);
    $('quote-text').lang = ui.quoteLanguage(current);
    $('quotation').classList.toggle('verse', work === 'onegin');
    $('quotation').hidden = false;
    $('quotation').scrollTop = 0;
    $('travel-caption').hidden = true;
    phase = 'question';
    phaseTime = 0;
    setBooksEnabled(state === 'playing');
    const shownQuote = current, shownStop = passed + 1;
    say('Остановка {stop} из {total}. {quote} Выбери произведение.', () => ({ stop: shownStop, total: TOTAL_STOPS, quote: ui.lang === 'ru' ? shownQuote.text : displayQuote(shownQuote) }));
  }

  function setPhase(next) {
    phase = next;
    phaseTime = 0;
  }

  function start() {
    if (!ready) return;
    state = 'playing';
    passed = 0;
    mistakes = 0;
    quoteDeck.startRound();
    $('quote-notice').hidden = true;
    current = null;
    // Each stop is independent: no minimum or maximum count per book.
    order = Array.from({ length: TOTAL_STOPS }, () => shuffle(Object.keys(pools))[0]);
    background = 0;
    panoramaProgress = 0;
    signalX = 1.36;
    carX = .12;
    lastFrame = null;
    buttons.forEach(button => button.classList.remove('wrong', 'correct', 'revealed'));
    delete $('book-deck').dataset.result;
    $('hud').hidden = false;
    $('signal').hidden = false;
    $('signal-red').hidden = false;
    $('signal-green').hidden = true;
    $('car').hidden = false;
    $('quotation').hidden = true;
    $('travel-caption').hidden = false;
    text('travel-caption', 'У каждой улицы — своя история');
    $('stage').classList.remove('departing');
    $('book-deck').hidden = false;
    layoutScene();
    text('feedback', 'Подъезжаем к светофору…');
    setBooksEnabled(false);
    showScreen(null);
    setPhase('approach');
    updateHud();
    paint();
    $('pause').focus({ preventScroll: true });
  }

  function answer(work) {
    if (state !== 'playing' || phase !== 'question') return;
    setBooksEnabled(false);
    const button = buttons.find(item => item.dataset.work === work);
    if (work !== current.workId) {
      const correctWork = current.workId;
      mistakes++;
      button.classList.add('wrong');
      $('book-deck').dataset.result = 'wrong';
      buttons.find(item => item.dataset.work === current.workId).classList.add('revealed');
      text('quote-hint', 'Это «{title}».', () => ({ title: workTitle(correctWork) }));
      $('quote-hint').classList.add('answer-reveal');
      text('feedback', 'Не эта книга. Ответ: «{title}».', () => ({ title: workTitle(correctWork) }));
      say('Не эта книга. Это «{title}». Сейчас появится новая цитата.', () => ({ title: workTitle(correctWork) }));
      setPhase('wrong');
      return;
    }
    button.classList.add('correct');
    $('book-deck').dataset.result = 'correct';
    text('feedback', 'Верно! «{title}».', () => ({ title: workTitle(work) }));
    passed++;
    $('signal-red').hidden = true;
    $('signal-green').hidden = false;
    $('quotation').hidden = true;
    $('travel-caption').hidden = true;
    say(passed === TOTAL_STOPS ? 'Верно! Последний зелёный. Дорога открыта.' : 'Верно! Зелёный свет. Пройдено {passed} из {total}.', { passed, total: TOTAL_STOPS });
    setPhase('green');
    updateHud();
  }

  function pause() {
    if (state !== 'playing') return;
    lastFocus = document.activeElement;
    state = 'paused';
    setBooksEnabled(false);
    $('car').classList.remove('moving');
    showScreen('pause-screen');
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'playing';
    lastFrame = null;
    showScreen(null);
    setBooksEnabled(phase === 'question');
    if (lastFocus && !lastFocus.disabled) lastFocus.focus({ preventScroll: true });
    else $('pause').focus({ preventScroll: true });
  }

  function finish() {
    state = 'letter';
    $('car').hidden = true;
    $('signal').hidden = true;
    $('quotation').hidden = true;
    $('travel-caption').hidden = true;
    $('hud').hidden = true;
    $('book-deck').style.visibility = 'hidden';
    text('letter-result', 'Десять зелёных. Пять книг. И новая глава впереди.');
    showScreen('letter-screen');
    say('Путь открыт. На экране — письмо Владимира Гиляровского.');
  }

  function paint() {
    const width = $('stage').clientWidth;
    const travel = Math.max(0, panoramaAspect * $('stage').clientHeight - width);
    background = -travel * panoramaProgress;
    const home = carHome();
    $('signal').style.left = `${signalX * 100}%`;
    $('car').style.left = `${(['exit', 'farewell'].includes(phase) ? carX : home) * 100}%`;
    $('panorama').style.backgroundPositionX = `${background}px`;
    $('car').classList.toggle('moving', state === 'playing' && ['approach', 'leave', 'exit'].includes(phase) && !reducedMotion.matches);
  }

  function movePanorama(delta, distance) {
    // Fixed route units preserve progress when the viewport changes. Ten
    // approaches, nine departures and the final exit traverse the image once.
    if (!reducedMotion.matches) {
      panoramaProgress = Math.min(1, Math.max(0,
        panoramaProgress + delta * distance / (TOTAL_STOPS + (TOTAL_STOPS - 1) * .6 + .2)));
    }
  }

  function advance(dt) {
    if (state !== 'playing') return;
    const previousPhaseTime = phaseTime;
    phaseTime += dt;
    if (phase === 'approach') {
      // The camera and light share one distance curve: cruise, then brake to zero.
      const progress = 1 - (1 - Math.min(1, phaseTime / APPROACH_SECONDS)) ** 3;
      const previous = 1 - (1 - Math.min(1, previousPhaseTime / APPROACH_SECONDS)) ** 3;
      const distance = 1.36 - signalStop();
      signalX = 1.36 - distance * progress;
      movePanorama(progress - previous, 1);
      if (phaseTime >= APPROACH_SECONDS) {
        signalX = signalStop();
        text('feedback', 'Красный свет. Из какой книги эта цитата?');
        nextQuote();
      }
    } else if (phase === 'wrong' && phaseTime >= ANSWER_SECONDS) {
      buttons.forEach(button => button.classList.remove('wrong', 'revealed'));
      changeWorkAfterError();
      nextQuote(current.workId);
    } else if (phase === 'green' && phaseTime >= 1.1) {
      buttons.forEach(button => button.classList.remove('correct'));
      if (passed === TOTAL_STOPS) {
        carX = carHome();
        $('stage').classList.add('departing');
        text('feedback', 'Все остановки позади. Впереди — новая глава.');
        setPhase('exit');
      } else setPhase('leave');
    } else if (phase === 'leave') {
      // Pull away from rest; end speed matches the next approach's cruise speed.
      const progress = Math.min(1, phaseTime / LEAVE_SECONDS) ** 2;
      const previous = Math.min(1, previousPhaseTime / LEAVE_SECONDS) ** 2;
      const stop = signalStop();
      const distance = stop + .26;
      signalX = stop - distance * progress;
      movePanorama(progress - previous, .6);
      if (phaseTime >= LEAVE_SECONDS) {
        $('signal-red').hidden = false;
        $('signal-green').hidden = true;
        text('feedback', 'Едем к следующему светофору…');
        signalX = 1.36;
        setPhase('approach');
      }
    } else if (phase === 'exit') {
      const progress = Math.min(1, phaseTime / EXIT_SECONDS);
      const home = carHome();
      carX = home + (1.12 - home) * progress * progress;
      signalX = signalStop() - .20 * progress * progress;
      const previous = Math.min(1, previousPhaseTime / EXIT_SECONDS);
      movePanorama(progress * progress - previous * previous, .2);
      if (phaseTime >= EXIT_SECONDS) {
        carX = 1.12;
        $('car').hidden = true;
        $('signal').hidden = true;
        setPhase('farewell');
      }
    } else if (phase === 'farewell' && phaseTime >= FAREWELL_SECONDS) {
      finish();
    }
    updateHud();
    paint();
  }

  function frame(now) {
    const dt = lastFrame === null ? 0 : Math.max(0, (now - lastFrame) / 1000);
    lastFrame = now;
    advance(dt);
    requestAnimationFrame(frame);
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Object.assign(new Error('Не удалось загрузить {url}'), { values: { url } }));
      image.src = url;
    });
  }

  async function prepare() {
    $('retry').hidden = true;
    $('load-error').hidden = true;
    $('start').disabled = true;
    text('start', 'Готовим дорогу…');
    try {
      const data = window.JANUARY_QUOTES;
      if (!data?.quotes?.length || data.works?.length !== 5) throw new Error('Не найдена подборка цитат. Проверь файл quotes-data.js рядом с игрой.');
      allPools = Object.fromEntries(data.works.map(work => [work.id, data.quotes.filter(q => q.workId === work.id && q.pool === 'short' && q.readingSeconds <= 10 && q.text.length <= 190 && q.text.split('\n').length <= 4)]));
      if (Object.values(allPools).some(pool => pool.length < 2)) throw new Error('Недостаточно коротких цитат для игры.');
      if (!quoteDeck) quoteDeck = window.JanuaryQuoteDeck.create(Object.values(allPools).flat());
      layoutScene();
      document.fonts.ready.then(layoutScene);
      const [panorama] = await Promise.all(['assets/moscow-panorama.webp', 'assets/car.png', 'assets/signal-red.png', 'assets/signal-green.png', ...buttons.map(button => button.querySelector('img').getAttribute('src'))].map(loadImage));
      panoramaAspect = panorama.naturalWidth / panorama.naturalHeight;
      layoutScene();
      paint();
      ready = true;
      $('start').disabled = false;
      text('start', 'В путь →');
    } catch (error) {
      ready = false;
      ui.bind($('load-error'), () => t('{error} Исходные файлы должны находиться рядом с игрой.', { error: t(error.message, error.values || {}) }));
      $('load-error').hidden = false;
      text('start', 'Дорога пока не готова');
      $('retry').hidden = false;
    }
  }

  buttons.forEach(button => button.addEventListener('click', () => answer(button.dataset.work)));
  $('start').addEventListener('click', start);
  ['restart', 'pause-restart'].forEach(id => $(id).addEventListener('click', () => {
    $('book-deck').style.visibility = '';
    start();
  }));
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('retry').addEventListener('click', prepare);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', pause);
  window.addEventListener('resize', () => { layoutScene(); paint(); });
  window.addEventListener('january-language-change', () => {
    // Re-measure display preferences only: do not draw a card or touch history.
    layoutScene();
    if (current) {
      $('quote-text').textContent = displayQuote(current);
      $('quote-text').lang = ui.quoteLanguage(current);
    }
    document.fonts.ready.then(layoutScene);
    paint();
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.key === 'Escape' || event.code === 'KeyP') {
      if (state === 'playing') { event.preventDefault(); pause(); }
      else if (state === 'paused') { event.preventDefault(); resume(); }
    } else if (/^[1-5]$/.test(event.key) && state === 'playing' && phase === 'question') {
      event.preventDefault();
      answer(buttons[Number(event.key) - 1].dataset.work);
    }
    if (event.key === 'Tab' && !$('overlay').hidden) {
      const screen = screens.map(id => $(id)).find(item => !item.hidden);
      const focusable = [...document.querySelectorAll('.languages button'), ...screen.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter(item => !item.hidden);
      const first = focusable[0], last = focusable.at(-1);
      if (first && event.shiftKey && (document.activeElement === first || !focusable.includes(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (first && !event.shiftKey && (document.activeElement === last || !focusable.includes(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
  });
  // Stop animation/clock while reading another window; resume is always explicit.
  showScreen('start-screen');
  prepare();
  requestAnimationFrame(frame);
})();
