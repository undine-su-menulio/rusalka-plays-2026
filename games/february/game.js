(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const engine = window.FebruaryEngine;
  const data = window.FEBRUARY_DATA;
  const locale = window.FebruaryI18n;
  const t = locale.t;
  const { set: setText } = window.FebruaryText;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(`february-${key}`)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(`february-${key}`, JSON.stringify(value)); } catch { /* Private/file mode remains playable. */ } }
  };
  let state = 'welcome';
  let round = [];
  let index = 0;
  let answers = [];
  let interior = null;
  let options = [];
  let skipped = [];
  let seen = storage.get('seen', []);
  if (!Array.isArray(seen)) seen = [];
  seen = seen.filter(id => Number.isInteger(id) && id > 0 && id <= 100);
  let motionPreference = storage.get('motion', true) !== false;
  let paused = false;
  let returnFocus = null;
  let loadGeneration = 0;
  let readingPart = 'together';
  let reflectionPages = [];
  let reflectionPage = 0;
  let fitting = false;
  const weather = new window.FebruaryAtmosphere($('effects'));

  function announce(text) { $('announcement').textContent = t(text); }
  function motionEnabled() { return motionPreference && !reducedMotion.matches; }
  function syncMotion() {
    const enabled = motionEnabled();
    $('game-shell').classList.toggle('motion-off', !enabled);
    $('motion-toggle').textContent = t('Анимация: {state}', { state: t(enabled ? 'вкл.' : 'выкл.') });
    $('motion-toggle').setAttribute('aria-pressed', String(!enabled));
    $('motion-toggle').disabled = reducedMotion.matches;
    $('motion-toggle').title = t(reducedMotion.matches ? 'Учитывается настройка уменьшения движения на устройстве' : 'Включить или выключить эффекты');
    for (const element of document.querySelectorAll('.candle-light')) {
      element.style.animationPlayState = paused || document.hidden ? 'paused' : 'running';
    }
    for (const element of document.querySelectorAll('.scenery')) {
      element.style.animationPlayState = paused || document.hidden || state === 'welcome' || state === 'finish' ? 'paused' : 'running';
    }
    weather.configure({ enabled, active: state !== 'welcome' && state !== 'finish', paused: paused || document.hidden });
  }

  function updateAtmosphere() {
    const progress = answers.length / engine.TOTAL;
    $('interior-background').style.opacity = progress;
    $('candle-light').style.opacity = progress;
    const caption = [
      'Всё начинается с белого листа', 'Проступают первые детали',
      'Комната становится отчётливее', 'Всё больше знакомых вещей',
      'Комната почти проявилась', 'Интерьер проявился'
    ][answers.length];
    setText($('scene-caption'), caption);
    setText($('climate-status'), caption);
    $('scene').setAttribute('aria-label', !answers.length ? t('Персонаж стоит в белом пространстве') :
      t('Вокруг персонажа постепенно проявляется интерьер. {caption}.', { caption: t(caption) }));
    weather.setTarget({ warm: progress });
    syncMotion();
  }

  function remember(card) {
    seen = engine.remember(data.cards, seen, card.id);
    storage.set('seen', seen);
  }

  function focusOn(id, scroll = true) {
    $(id).focus({ preventScroll: true });
    if (scroll) $(id).scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function updateProgress() {
    setText($('progress-label'), state === 'finish' ? 'ПЯТЬ ИСТОРИЙ ПОЗАДИ' : t('ИСТОРИЯ {number} ИЗ 5', { number: index + 1 }));
    [...$('progress-dots').children].forEach((dot, position) => {
      dot.classList.toggle('done', position < answers.length);
      dot.classList.toggle('current', state !== 'finish' && position === index);
    });
  }

  function desktopLayout() {
    return matchMedia('(min-width: 760px) and (min-height: 500px)').matches;
  }

  function readingFits() {
    const pane = $('reading-pane');
    return pane.scrollHeight <= pane.clientHeight + 1;
  }

  function showQuestionPart(part) {
    readingPart = part;
    $('game-shell').classList.toggle('choosing-answers', part === 'answers');
    $('game-shell').classList.remove('wide-reading', 'dense-spacing', 'full-reading', 'flow-reading');
    $('story').hidden = false;
    $('story').classList.toggle('compact-story', part === 'answers');
    $('read-answers').hidden = part !== 'story';
    $('reread-story').hidden = part !== 'answers';
    $('decision-deck').hidden = part === 'story';
    if (desktopLayout() && part !== 'together' && !readingFits()) $('game-shell').classList.add('wide-reading');
    if (desktopLayout() && part !== 'together' && !readingFits()) $('game-shell').classList.add('dense-spacing');
    if (desktopLayout() && part !== 'together' && !readingFits()) $('game-shell').classList.add('full-reading');
    // Very short windows or exceptional translations keep readable type and
    // use normal page scrolling rather than clipping or nested scroll panes.
    if (desktopLayout() && part !== 'together' && !readingFits()) $('game-shell').classList.add('flow-reading');
  }

  function fitQuestion(preferredPart = 'story') {
    if (state !== 'question') return;
    showQuestionPart('together');
    if (desktopLayout() && !readingFits()) showQuestionPart(preferredPart === 'answers' ? 'answers' : 'story');
  }

  function paintReflection(page, position, count) {
    const card = locale.card(round[index]);
    const full = page.type === 'full';
    $('chosen-answer').hidden = !full;
    $('gospel-block').hidden = !full && page.type !== 'quote';
    $('comment').hidden = !full && page.type !== 'comment';
    $('gospel-context').hidden = !full && page.type !== 'context';
    setText($('gospel-context'), full ? card.gospel.context : page.type === 'context' ? page.text : '');
    setText($('gospel-text'), full ? card.gospel.text : page.type === 'quote' ? page.text : '');
    setText($('gospel-reference'), card.gospel.label);
    setText($('comment'), full ? card.comment : page.type === 'comment' ? page.text : '');
    $('reflection-page').textContent = count > 1 ? `${position + 1} / ${count}` : '';
    $('reflection-back').disabled = position === 0;
    $('reflection-back').classList.toggle('reflection-back-hidden', position === 0);
    $('next').textContent = t(position < count - 1 ? 'Продолжить →' :
      index === engine.TOTAL - 1 ? 'Завершить пять историй →' : 'Следующая история →');
  }

  function fitReflection() {
    if (state !== 'reflection') return;
    const oldPage = reflectionPage;
    const card = locale.card(round[index]);
    reflectionPages = [{ type: 'full' }];
    paintReflection(reflectionPages[0], 0, 1);
    if (desktopLayout() && !readingFits()) {
      reflectionPages = [];
      for (const [type, text] of [['context', card.gospel.context], ['quote', card.gospel.text], ['comment', card.comment]]) {
        // Keep nonbreaking word groups together even across reflection pages.
        const { units: words, separator } = window.FebruaryText.segments(text);
        let start = 0;
        while (start < words.length) {
          let low = start + 1, high = words.length, best = start + 1;
          while (low <= high) {
            const end = Math.floor((low + high) / 2);
            paintReflection({ type, text: words.slice(start, end).join(separator) }, 1, 9);
            if (readingFits()) { best = end; low = end + 1; }
            else high = end - 1;
          }
          // Prefer sentence/clause boundaries without changing any quoted words.
          if (best < words.length) {
            for (let end = best; end > start + (best - start) * .65; end--) {
              if (/[.,;?!。；，？！][”’」』）]*$/u.test(words[end - 1])) { best = end; break; }
            }
          }
          reflectionPages.push({ type, text: words.slice(start, best).join(separator) });
          start = best;
        }
      }
    }
    reflectionPage = Math.min(oldPage, reflectionPages.length - 1);
    paintReflection(reflectionPages[reflectionPage], reflectionPage, reflectionPages.length);
  }

  function refit() {
    if (fitting || state === 'welcome') return;
    fitting = true;
    if (state === 'question') fitQuestion(readingPart);
    else if (state === 'reflection') fitReflection();
    fitting = false;
  }

  function paintStory() {
    const card = locale.card(round[index]);
    const playerRole = card.player_role || card.audience;
    setText($('role'), playerRole);
    setText($('story-title'), card.title);
    setText($('situation'), card.situation);
    $('character').alt = playerRole;
    return card;
  }

  function renderCard() {
    state = 'question';
    document.body.classList.remove('showing-results');
    // Select only when the story is actually opened. Unread stories are not
    // consumed, and skipping cannot invalidate a preselected future story.
    if (!round[index]) round[index] = engine.nextCard(data.cards, seen, [...round, ...skipped.map(id => data.cards.find(card => card.id === id))]);
    const card = round[index];
    remember(card);
    $('story').hidden = false;
    $('reflection').hidden = true;
    $('finish-panel').hidden = true;
    $('decision-deck').hidden = false;
    $('game-shell').classList.remove('finish-atmosphere');
    paintStory();
    const sprite = data.sprites[card.character_id];
    $('character').src = sprite.src;
    $('character').width = sprite.width;
    $('character').height = sprite.height;
    options = engine.shuffle(card.answers);
    $('answers').replaceChildren(...options.map((answer, position) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'answer';
      const key = document.createElement('kbd');
      key.setAttribute('aria-hidden', 'true');
      key.textContent = position + 1;
      const text = document.createElement('span');
       setText(text, locale.answer(card, answer.kind));
      button.append(key, text);
      button.addEventListener('click', () => choose(position));
      return button;
    }));
    $('skip').disabled = false;
    updateProgress();
    updateAtmosphere();
    fitQuestion();
    focusOn('role');
    const display = locale.card(card);
    announce(t('История {number} из 5. Вы в этой истории: {role}. {title}.',
      { number: index + 1, role: display.player_role || display.audience, title: display.title }));
  }

  function start() {
    if ($('start').disabled || paused) return;
    round = [];
    index = 0;
    answers = [];
    interior = window.FEBRUARY_INTERIORS[Math.floor(Math.random() * window.FEBRUARY_INTERIORS.length)];
    $('interior-background').style.backgroundImage = `url("${interior.src}")`;
    skipped = [];
    weather.reset();
    $('welcome-screen').hidden = true;
    $('play-screen').hidden = false;
    renderCard();
  }

  function choose(position) {
    if (state !== 'question' || paused) return;
    const answer = options[position];
    if (!answer) return;
    // Lock synchronously before any DOM work: double clicks can never score twice.
    state = 'reflection';
    reflectionPage = 0;
    $('game-shell').classList.remove('wide-reading', 'dense-spacing', 'choosing-answers', 'full-reading', 'flow-reading');
    $('story').hidden = desktopLayout();
    const card = round[index];
    answers.push({ id: card.id, kind: answer.kind, text: answer.text });
    for (const button of $('answers').children) button.disabled = true;
    $('decision-deck').hidden = true;
    $('reflection').hidden = false;
    setText($('chosen-answer'), t('Ваш выбор: {answer}', { answer: locale.answer(card, answer.kind) }));
    const display = locale.card(card);
    setText($('gospel-text'), display.gospel.text);
    setText($('gospel-reference'), display.gospel.label);
    setText($('comment'), display.comment);
    $('next').textContent = t(index === engine.TOTAL - 1 ? 'Завершить пять историй →' : 'Следующая история →');
    updateProgress();
    updateAtmosphere();
    fitReflection();
    focusOn('reflection-title');
    announce('Выбор сделан. Прочитайте слова для размышления и продолжите, когда будете готовы.');
  }

  function next() {
    if (state !== 'reflection' || paused) return;
    if (reflectionPage < reflectionPages.length - 1) {
      reflectionPage++;
      paintReflection(reflectionPages[reflectionPage], reflectionPage, reflectionPages.length);
      focusOn('reflection-title');
      return;
    }
    if (index === engine.TOTAL - 1) finish();
    else { index++; renderCard(); }
  }

  function skip() {
    if (state !== 'question' || paused) return;
    const card = round[index];
    const reserved = [...round.map(item => item.id), ...skipped];
    const other = engine.replacement(data.cards, card, reserved, seen);
    if (!other) {
      $('skip').disabled = true;
      announce('Другие ситуации этой темы закончились. Можно вернуться на главный экран и начать новую партию.');
      return;
    }
    skipped.push(card.id);
    round[index] = other;
    renderCard();
  }

  function finish(preserveView = false) {
    state = 'finish';
    $('story').hidden = true;
    $('reflection').hidden = true;
    $('decision-deck').hidden = true;
    $('finish-panel').hidden = false;
    document.body.classList.add('showing-results');
    setText($('finish-title'), 'Что для вас значимо');
    setText($('finish-text'), 'Чем дальше от центра, тем чаще эта ценность проявлялась в ваших ответах.');
    $('arrival-image').src = interior.src;
    $('arrival-image').alt = t(interior.alt);
    setText($('arrival-title'), interior.title);
    setText($('arrival-welcome'), interior.welcome);
    window.FebruaryResults.render(answers, round, interior);
    $('game-shell').classList.add('finish-atmosphere');
    $('game-shell').classList.remove('wide-reading', 'dense-spacing', 'choosing-answers', 'full-reading', 'flow-reading');
    updateProgress();
    updateAtmosphere();
    if (!preserveView) {
      focusOn('arrival-title', false);
      $('finish-panel').scrollIntoView({ block: 'start', behavior: 'instant' });
      announce(t('{title} {welcome} Ниже — две диаграммы решений и скачивание картинки.',
        { title: t(interior.title), welcome: t(interior.welcome) }));
    }
  }

  function setPaused(value) {
    if (state === 'welcome' || paused === value) return;
    paused = value;
    $('pause-overlay').hidden = !value;
    $('play-screen').inert = value;
    if (value) {
      returnFocus = document.activeElement;
      focusOn('resume', false);
    } else if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    syncMotion();
  }

  function home() {
    setPaused(false);
    state = 'welcome';
    document.body.classList.remove('showing-results');
    answers = [];
    $('welcome-screen').hidden = false;
    $('play-screen').hidden = true;
    $('game-shell').classList.remove('finish-atmosphere');
    $('game-shell').classList.remove('wide-reading', 'dense-spacing', 'choosing-answers', 'full-reading', 'flow-reading');
    updateAtmosphere();
    focusOn('start');
  }

  async function load() {
    const generation = ++loadGeneration;
    $('start').disabled = true;
    setText($('start'), 'Готовим истории…');
    $('load-error').hidden = true;
    $('retry').hidden = true;
    try {
      if (!engine || !data || data.cards.length !== 100) throw new Error('Missing local game data');
      const art = [...Object.values(data.sprites).map(sprite => sprite.src),
        ...window.FEBRUARY_INTERIORS.map(item => item.src),
        'assets/ready/paper-story.webp', 'assets/ready/paper-answer-a.webp',
        'assets/ready/paper-answer-b.webp', 'assets/ready/paper-result.webp'];
      await Promise.all(art.map(src => new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Image unavailable: ${src}`));
        image.src = src;
      })));
      if (generation !== loadGeneration) return;
      $('start').disabled = false;
      setText($('start'), 'К первой истории →');
      window.dispatchEvent(new CustomEvent('february-ready'));
    } catch (error) {
      console.error(error);
      if (generation !== loadGeneration) return;
      setText($('load-error'), 'Не удалось загрузить материалы. Проверьте, что папка assets находится рядом с index.html, и попробуйте ещё раз.');
      $('load-error').hidden = false;
      $('retry').hidden = false;
      setText($('start'), 'Материалы пока недоступны');
    }
  }

  window.addEventListener('february-language-change', () => {
    // Repaint only: no selection, shuffle, scoring, remembering or navigation.
    if (state === 'question' || state === 'reflection') {
      paintStory();
      [...$('answers').children].forEach((button, position) =>
        setText(button.querySelector('span'), locale.answer(round[index], options[position].kind)));
      if (state === 'reflection') {
        const chosen = answers[answers.length - 1];
        setText($('chosen-answer'), t('Ваш выбор: {answer}', { answer: locale.answer(round[index], chosen.kind) }));
        fitReflection();
      } else fitQuestion(readingPart);
    } else if (state === 'finish') finish(true);
    else {
      setText($('start'), !$('retry').hidden ? 'Материалы пока недоступны' : $('start').disabled ? 'Готовим истории…' : 'К первой истории →');
      if (!$('load-error').hidden) setText($('load-error'), 'Не удалось загрузить материалы. Проверьте, что папка assets находится рядом с index.html, и попробуйте ещё раз.');
    }
    updateProgress();
    updateAtmosphere();
    if (state === 'question') {
      const display = locale.card(round[index]);
      announce(t('История {number} из 5. Вы в этой истории: {role}. {title}.',
        { number: index + 1, role: display.player_role || display.audience, title: display.title }));
    } else if (state === 'reflection') announce('Выбор сделан. Прочитайте слова для размышления и продолжите, когда будете готовы.');
    else if (state === 'finish') announce(t('{title} {welcome} Ниже — две диаграммы решений и скачивание картинки.',
      { title: t(interior.title), welcome: t(interior.welcome) }));
    else announce('');
    document.fonts.ready.then(refit);
  });

  $('start').addEventListener('click', start);
  $('retry').addEventListener('click', load);
  $('next').addEventListener('click', next);
  $('reflection-back').addEventListener('click', () => {
    if (state !== 'reflection' || paused || reflectionPage === 0) return;
    reflectionPage--;
    paintReflection(reflectionPages[reflectionPage], reflectionPage, reflectionPages.length);
    focusOn('reflection-title');
  });
  $('read-answers').addEventListener('click', () => {
    if (state !== 'question' || paused) return;
    showQuestionPart('answers');
    $('answers').querySelector('button').focus({ preventScroll: true });
  });
  $('reread-story').addEventListener('click', () => {
    if (state !== 'question' || paused) return;
    showQuestionPart('story');
    focusOn('story-title');
  });
  $('skip').addEventListener('click', skip);
  $('again').addEventListener('click', start);
  $('home').addEventListener('click', home);
  $('pause-home').addEventListener('click', home);
  $('pause').addEventListener('click', () => setPaused(true));
  $('resume').addEventListener('click', () => setPaused(false));
  $('motion-toggle').addEventListener('click', () => {
    motionPreference = !motionPreference;
    storage.set('motion', motionPreference);
    syncMotion();
  });
  reducedMotion.addEventListener('change', syncMotion);
  new ResizeObserver(refit).observe($('reading-pane'));
  document.fonts.ready.then(refit);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state !== 'welcome' && state !== 'finish') setPaused(true);
    syncMotion();
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const tag = event.target.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    const key = event.key.toLowerCase();
    if ((key === 'escape' || key === 'p' || key === 'з') && state !== 'welcome') {
      event.preventDefault();
      setPaused(!paused);
    } else if (!paused && state === 'question' && !$('decision-deck').hidden && /^[123]$/.test(key)) {
      event.preventDefault();
      choose(Number(key) - 1);
    } else if (paused && key === 'tab') {
      const buttons = [...$('pause-overlay').querySelectorAll('button')];
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  window.FebruaryText.formatTree(document.querySelector('.shell'));
  syncMotion();
  load();
})();
