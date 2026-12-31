/* March meeting: score-driven reactions and explicit point explanations. */
(function () {
  'use strict';
  const data = window.YILKI_DATA;
  const I = window.MarchI18n;
  const $ = id => document.getElementById(id);
  let selected = data.horses[0];
  let horseName = '';
  let currentPose = 'standing';
  let currentBackground = null;
  let round = window.YilkiEngine.initial();
  let personality = null;
  let reactionTimer = 0;
  let positiveReactions = 0;
  let finishTimer = 0;
  function cancelReaction() {
    clearTimeout(reactionTimer); reactionTimer = 0;
    clearTimeout(finishTimer); finishTimer = 0;
    transitions.clear();
    $('scene').dataset.reaction = 'settled';
  }
  $('art-review').hidden = !new URLSearchParams(location.search).has('art-review');
  const effects = window.YilkiEffects.create($('scene'), $('horse-effects'), $('horse'));
  const contacts = window.YilkiContacts.create($('scene'), $('hero'), $('horse'));
  const transitions = window.YilkiTransitions.create($('scene'), document.querySelector('.actors'));
  const format = value => String(value)
    .replace(/[ \t]+(?=—)/gu, '\u00a0')
    .replace(/(?<![\p{L}\p{N}_])(а|и|в|во|к|ко|с|со|у|о|об|обо|от|ото|до|за|из|изо|на|не|ни|но|по|под|подо|над|надо|при|про|для|без|безо|или|либо|да|же|бы|ли|что|как|то)([ \t\u00a0]+)(?=\S)/giu,
      '$1\u00a0');
  const set = (element, value, vars={}) => { typeof value==='function' ? I.bind(element,value) : I.text(element,value,vars); };
  const asset = filename => `assets/${filename}?v=${/^horse-(1|5)-/.test(filename) ? 6 : /^horse-3-/.test(filename) ? 4 : 3}`;

  $('show-actions').addEventListener('click', () => {
    document.querySelector('.interaction').scrollIntoView({
      block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
    $('actions').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  });

  function setPose(pose, delta = null) {
    contacts.reset();
    currentPose = pose;
    $('horse').src = asset(`horse-${selected.id}-${pose}.webp`);
    $('scene').dataset.pose = pose;
    for (const button of $('poses').children)
      button.setAttribute('aria-pressed', String(button.dataset.pose === pose));
    const description = data.poses.find(item => item.id === pose).text;
    I.attr('scene','aria-label','{name}. {coat} лошадь. {pose}.',()=>({name:horseName,coat:I.t(selected.coat),pose:I.t(description)}));
    set($('scene-caption'), '{name} — {pose}.',()=>({name:horseName,pose:I.t(description).toLocaleLowerCase(I.lang)}));
    const level = Number(document.querySelector('[name=effect-strength]:checked').value);
    if (delta === 0) effects.clear();
    else effects.react(pose, delta === null ? (pose === 'angry' ? -level : level) : delta);
  }

  const signed = value => value > 0 ? `+${value}` : String(value).replace('-', '−');
  function updateRound() {
    set($('trust'), `${round.trust} / ${data.target}`);
    set($('step'), round.won ? 'Шагов: {step}' : 'Следующий шаг: {step}', {step:round.won ? round.step : round.step+1});
    for (const button of $('actions').children) button.disabled = round.won;
  }

  function closeFinish() {
    if ($('finish').open) $('finish').close();
    $('finish').hidden = true;
    $('finish').classList.remove('has-art');
    $('meeting').classList.remove('is-finishing');
    document.body.classList.remove('finish-open');
    $('finish-art').hidden = true;
    $('finish-hug').removeAttribute('src');
  }

  function showFinish() {
    set($('finish-text'), '{name} доверяет вам. Вы нашли к ней подход и набрали {trust} баллов доверия.',{name:horseName,trust:round.trust});
    // Each coat uses its own crop from the user-supplied embrace sheet.
    if (selected.endingImage) {
      $('finish-hug').src = selected.endingImage;
      I.attr('finish-hug','alt','Вы обнимаете лошадь по имени {name}.',{name:horseName});
      $('finish-art').hidden = false;
      $('finish').classList.add('has-art');
    }
    $('meeting').classList.add('is-finishing');
    document.body.classList.add('finish-open');
    $('finish').hidden = false;
    $('finish').showModal();
    $('finish').scrollTop = 0;
    $('finish-title').focus({ preventScroll: true });
  }

  function queueFinish() {
    clearTimeout(finishTimer);
    // Let the final settled pose be enjoyed before the slow completion fade.
    finishTimer = setTimeout(() => {
      finishTimer = 0;
      if (round.won && !$('meeting').hidden) showFinish();
    }, 2500);
  }
  // Keep the completion visible until the player chooses a new meeting.
  $('finish').addEventListener('cancel', event => event.preventDefault());

  function explain(reason) {
    const explanations = {
      hated: 'Лошадь отстраняется: ей это не по душе.',
      early: 'Слишком рано! Лошадь к вам ещё не привыкла. Вы убираете руку и даёте ей пространство.',
      repeat: 'Она уже видела это только что и не реагирует.',
      repeated: 'Вы продолжаете делать одно и то же. Лошадь начинает раздражаться.',
      favorite: reason.points ? 'Лошадь особенно радуется вашему вниманию.' : 'Обычно ей это очень нравится, но сейчас она не отвечает на ваш жест.',
      ordinary: 'Лошадь с интересом принимает ваше внимание.'
    };
    return `${signed(reason.points)} — ${I.t(explanations[reason.code])}`;
  }

  for (const horse of data.horses) {
    const label = document.createElement('label');
    label.className = 'horse-option';
    const radio = document.createElement('input');
    radio.type = 'radio'; radio.name = 'horse'; radio.value = horse.id;
    radio.checked = horse.id === selected.id;
    const card = document.createElement('span');
    card.className = 'horse-card';
    const image = document.createElement('img');
    image.src = asset(`horse-${horse.id}-standing.webp`);
    image.alt = ''; image.width = 800; image.height = 540;
    const title = document.createElement('strong'); set(title, horse.coat);
    card.append(image, title); label.append(radio, card);
    radio.addEventListener('change', () => { selected = horse; });
    $('horse-options').append(label);
  }

  $('name-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('horse-name').value.normalize('NFC').trim().replace(/\s+/gu, ' ');
    if (!/[\p{L}\p{N}]/u.test(name) || [...name].length > 24) {
      $('name-error').hidden = false;
      $('horse-name').setAttribute('aria-invalid', 'true');
      $('horse-name').focus();
      return;
    }
    horseName = name;
    cancelReaction();
    positiveReactions = 0;
    $('name-error').hidden = true;
    $('horse-name').removeAttribute('aria-invalid');
    I.bind($('name-above'), () => name);
    // A fresh independent draw per meeting; never derived from the horse ID.
    // Repeated draws may legitimately produce the same place.
    currentBackground = data.backgrounds[Math.floor(Math.random() * data.backgrounds.length)];
    personality = window.YilkiEngine.personality(data.actions);
    if (selected.endingImage) {
      const ending = new Image(); ending.src = selected.endingImage;
    }
    set($('place'), currentBackground.name);
    $('landscape').src = asset(`background-${currentBackground.id}.webp`);
    I.attr('landscape','alt',currentBackground.name);
    $('hero').src = asset('hero-standing.webp');
    $('scene').dataset.action = '';
    for (const button of $('actions').children) button.setAttribute('aria-pressed', 'false');
    round = window.YilkiEngine.initial();
    closeFinish();
    updateRound();
    set($('feedback-summary'), 'Выберите действие, чтобы начать знакомство.');
    $('feedback-reasons').replaceChildren();
    $('action-history').replaceChildren();
    $('history-empty').hidden = false;
    $('feedback').removeAttribute('data-mood');
    setPose('standing');
    $('setup').hidden = true;
    $('meeting').hidden = false;
    $('change-horse').focus({ preventScroll: true });
    $('meeting').scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  for (const action of data.actions) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'action'; button.dataset.action = action.id;
    button.setAttribute('aria-pressed', 'false');
    const image = document.createElement('img');
    image.src = asset(`action-${action.id}.webp`); image.alt = ''; image.width = 180; image.height = 120;
    const label = document.createElement('span'); set(label, action.text);
    button.append(image, label);
    button.addEventListener('click', () => {
      const result = window.YilkiEngine.play(round, personality, action, data.target);
      if (!result) return;
      cancelReaction();
      round = result.state;
      $('hero').src = asset(`hero-${action.hero}.webp`);
      $('scene').dataset.action = action.id;
      for (const item of $('actions').children) item.setAttribute('aria-pressed', String(item === button));
      const contactAction = ['hand', 'stroke', 'comb'].includes(action.id);
      if (contactAction && result.delta > 0) {
        // Warm the two destination sprites during the interested pause.
        for (const filename of [`horse-${selected.id}-happy.webp`, `hero-${action.hero}.webp`]) {
          const image = new Image(); image.src = asset(filename);
        }
      }
      // Alternate genuine positive responses. A zero-point repeat does not
      // change the horse's sprite or replay its effects.
      const mood = result.delta > 0 ? (++positiveReactions % 2 ? 'curious' : 'happy') : result.delta < 0 ? 'angry' : 'neutral';
      if (mood === 'neutral') {
        effects.clear();
        set($('scene-caption'), '{name} не реагирует на повтор.',{name:horseName});
      } else {
        setPose(mood, result.delta);
        if (result.delta > 0) effects.react('happy', result.delta);
      }
      function showContact() {
        // Contact anchors are calibrated to the lowered-head sprite. Interest
        // comes first; the horse then lowers its head to accept the contact.
        $('scene').dataset.reaction = 'pending';
        transitions.run(() => {
          if (currentPose !== 'happy') setPose('happy', 0);
          const pose = contacts.apply(selected.id, action.id);
          $('hero').src = asset(`hero-${pose}.webp`);
          const captions = { hand: 'Лошадь нюхает вашу ладонь.', stroke: 'Вы нежно гладите мордочку лошади.', comb: 'Гребень касается прядей гривы.' };
          set($('scene-caption'), captions[action.id]);
          effects.react('happy', result.delta);
        }).then(completed => {
          if (!completed) return;
          $('scene').dataset.reaction = 'settled';
           $('scene').dispatchEvent(new Event('yilki-reaction-settled'));
           if (round.won) queueFinish();
        });
      }
      if (contactAction) {
        if (result.delta > 0 && mood === 'happy') showContact();
        else if (result.delta > 0) {
          $('hero').src = asset('hero-standing.webp');
          $('scene').dataset.reaction = 'pending';
          reactionTimer = setTimeout(() => { reactionTimer = 0; showContact(); }, 700);
        } else if (result.delta < 0) {
          $('hero').src = asset('hero-standing.webp');
          set($('scene-caption'), 'Вы убираете руку и даёте лошади пространство.');
        }
      }
      $('feedback').dataset.mood = mood;
      const nameAtStep=horseName;
      const caption=()=>action.id==='call' ? I.t('Вы зовёте: «{name}!»',{name:nameAtStep}) : `${I.t(action.text)}.`;
      set($('feedback-summary'), 'Шаг {step}. {caption} Итого: {delta}. Доверие: {trust} / {target}.',()=>({step:result.state.step,caption:caption(),delta:signed(result.delta),trust:result.state.trust,target:data.target}));
      $('feedback-reasons').replaceChildren(...result.reasons.filter(reason => reason.code !== 'ordinary').map(reason => {
        const item = document.createElement('li');
        item.dataset.reason = reason.code;
        set(item, () => explain(reason));
        return item;
      }));
      const entry = document.createElement('li');
      const name = document.createElement('span'); set(name, caption);
      const points = document.createElement('strong'); set(points, signed(result.delta));
      points.className = 'history-points';
      const total = document.createElement('small'); set(total, 'Доверие: {trust} / {target}', {trust:round.trust,target:data.target});
      entry.append(name, points, total);
      $('action-history').append(entry);
      $('history-empty').hidden = true;
      updateRound();
      if (round.won) {
        $('scene').scrollIntoView({ block: 'center',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        if ($('scene').dataset.reaction !== 'pending') queueFinish();
      }
    });
    $('actions').append(button);
  }

  for (const pose of data.poses) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.pose = pose.id;
    button.setAttribute('aria-pressed', String(pose.id === currentPose));
    set(button, pose.text);
    button.addEventListener('click', () => { cancelReaction(); setPose(pose.id); });
    $('poses').append(button);
  }

  $('welcome-start').addEventListener('click', () => {
    $('welcome-screen').hidden = true; $('setup').hidden = false;
    $('setup-title').focus({ preventScroll: true });
    $('game-shell').scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  $('back-welcome').addEventListener('click', () => {
    $('setup').hidden = true; $('welcome-screen').hidden = false;
    $('welcome-start').focus({ preventScroll: true });
    $('game-shell').scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  $('change-horse').addEventListener('click', () => {
    cancelReaction();
    closeFinish();
    effects.clear();
    $('meeting').hidden = true; $('setup').hidden = false;
    $('horse-name').focus({ preventScroll: true });
    $('setup').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('finish-again').addEventListener('click', () => $('change-horse').click());

  for (const radio of document.querySelectorAll('[name=effect-strength]')) {
    radio.addEventListener('change', () => {
      const level = Number(radio.value);
      effects.react(currentPose, currentPose === 'angry' ? -level : level);
    });
  }

  // User names are always written with textContent, never interpreted as markup.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement.closest('script,style'))
      walker.currentNode.nodeValue = format(walker.currentNode.nodeValue);
  }
  window.dispatchEvent(new Event('yilki-ready'));
})();
