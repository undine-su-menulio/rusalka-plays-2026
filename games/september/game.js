(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cases = globalThis.SeptemberCases;
  const engine = globalThis.SeptemberEngine;
  const STORAGE_KEY = 'september-right-to-points-v1';
  const CATALOG_KEY = 'september-catalog-progress-v1';
  let completed = new Set();
  let catalogStorageAvailable = true;
  const letters = ['А', 'Б', 'В'];
  let round = null;
  let seen = [];
  let best = 0;
  let screen = 'menu';
  let storageAvailable = true;
  let practice = false;
  let gameRound = null;
  const practiceRounds = new Map();
  let catalogOrder = [];

  if (!engine || !Array.isArray(cases) || cases.length !== 100) {
    $('load-error').hidden = false;
    $('load-error').textContent = 'Не удалось загрузить банк дел. Проверь, что cases.js, engine.js и game.js лежат рядом с index.html, и обнови страницу.';
    return;
  }
  const byID = new Map(cases.map(item => [item.id, item]));
  function loadCatalogProgress() {
    try {
      const value = JSON.parse(localStorage.getItem(CATALOG_KEY));
      if (value?.version === 1 && Array.isArray(value.completed)) {
        completed = new Set(value.completed.filter(id => Number.isInteger(id) && byID.has(id)));
      }
    } catch (_) { catalogStorageAvailable = false; }
  }
  function saveCatalogProgress() {
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify({version: 1, completed: [...completed]}));
      catalogStorageAvailable = true;
    } catch (_) { catalogStorageAvailable = false; }
  }
  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!value || value.version !== engine.VERSION) return;
      engine.migrateSave(value);
      if (engine.validRound(value.round, cases)) {
        round = value.round;
        engine.alignPortraits(round, cases);
        // Legacy saves did not distinguish opened cases from reserved ones.
        // Preserve their progress without counting a resumed case twice.
        if (!Array.isArray(round.shown)) round.shown = round.ids.slice(0, Math.min(round.index + 1, round.ids.length));
        round.shown = [...new Set(round.shown.filter(id => round.ids.includes(id)))];
      }
      if (Number.isInteger(value.best) && value.best >= 0 && value.best <= 10 && value.best % 2 === 0) best = value.best;
      if (Array.isArray(value.seen)) seen = [...new Set(value.seen.filter(id => byID.has(id)))];
    } catch (_) {
      // A malformed save must not prevent a fresh round. Browser storage may
      // also be unavailable in private/file browsing; play remains functional.
    }
  }
  function save() {
    if (practice) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({version: engine.VERSION, dataRevision: engine.DATA_REVISION, round, seen, best}));
    } catch (_) {
      storageAvailable = false;
      $('storage-notice').hidden = false;
    }
  }
  function focus(id) {
    $(id).focus({preventScroll: true});
  }
  function show(name) {
    screen = name;
    for (const id of ['menu', 'play', 'end', 'catalog']) $(id).hidden = id !== name;
    $('review').hidden = true;
    $('review-toggle').setAttribute('aria-expanded', 'false');
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function announce(message) {
    $('announcement').textContent = message;
  }
  function updateMenu() {
    $('start').textContent = round && round.index < 5 ? 'Новый день\u00a0↗' : 'За работу\u00a0→';
    $('continue').hidden = !round;
    $('continue').textContent = round && round.index === 5 ? 'Итоги последнего дня →' : 'Продолжить день →';
    $('storage-notice').hidden = storageAvailable;
  }
  function menu() {
    leavePractice();
    show('menu');
    updateMenu();
    focus('menu-title');
  }
  function leavePractice() {
    if (!practice) return;
    round = gameRound;
    gameRound = null;
    practice = false;
  }
  function openCatalog() {
    leavePractice();
    show('catalog');
    renderCatalog();
    focus('catalog-title');
  }
  function renderCatalog() {
    const normalize = text => text.toLocaleLowerCase('ru').replace(/ё/g, 'е');
    const query = normalize($('catalog-search').value.trim());
    let count = 0;
    catalogOrder = [];
    const groups = [];
    for (const group of globalThis.SeptemberCatalog) {
      const details = document.createElement('details');
      details.className = 'catalog-group';
      details.open = Boolean(query);
      const summary = document.createElement('summary');
      summary.textContent = group.title;
      details.append(summary);
      let groupCount = 0;
      for (const section of group.sections) {
        const items = section.ids.map(id => byID.get(id)).filter(item =>
          !query || normalize(group.title + ' ' + section.title + ' ' + item.program + ' ' + item.name).includes(query)
        ).sort((a, b) => a.program.localeCompare(b.program, 'ru') || a.id - b.id);
        if (!items.length) continue;
        const block = document.createElement('section');
        const heading = document.createElement('h3');
        heading.textContent = section.title;
        const list = document.createElement('ul');
        for (const item of items) {
          catalogOrder.push(item.id);
          const li = document.createElement('li');
          const button = document.createElement('button');
          button.className = 'catalog-case';
          button.dataset.caseId = item.id;
          const specialty = document.createElement('strong');
          specialty.textContent = item.program[0].toUpperCase() + item.program.slice(1);
          const label = document.createElement('span');
          label.textContent = item.title + ' · дело № ' + String(item.id).padStart(3, '0');
          button.append(specialty, label);
          if (completed.has(item.id)) {
            button.classList.add('is-completed');
            const mark = document.createElement('span');
            mark.className = 'catalog-completed';
            mark.textContent = '✓ Решено';
            button.append(mark);
          }
          button.addEventListener('click', () => openPractice(item.id));
          li.append(button);
          list.append(li);
        }
        block.append(heading, list);
        details.append(block);
        groupCount += items.length;
      }
      if (groupCount) {
        summary.append(document.createTextNode(' · ' + groupCount));
        groups.push(details);
        count += groupCount;
      }
    }
    $('catalog-groups').replaceChildren(...groups);
    $('catalog-count').textContent = 'Доступно дел: ' + count + ' из ' + cases.length;
    $('catalog-progress').textContent = 'Решено: ' + completed.size + ' из ' + cases.length;
    $('catalog-reset').disabled = completed.size === 0 && practiceRounds.size === 0;
    $('catalog-storage-notice').hidden = catalogStorageAvailable;
    $('catalog-empty').hidden = count !== 0;
  }
  function openPractice(id) {
    if (!byID.has(id)) return;
    if (!practice) gameRound = round;
    practice = true;
    if (!practiceRounds.has(id)) {
      const state = {version: engine.VERSION, ids: [id], orders: [engine.shuffle([0, 1, 2])], portraits: [null], answers: [], index: 0};
      engine.alignPortraits(state, cases);
      practiceRounds.set(id, state);
    }
    round = practiceRounds.get(id);
    renderCase();
  }
  function nextPractice() {
    if (!practice) return;
    const position = catalogOrder.indexOf(round.ids[0]);
    const id = position >= 0 ? catalogOrder[position + 1] : undefined;
    if (id === undefined) return;
    $('result-dialog').close();
    openPractice(id);
  }
  function begin() {
    round = engine.createRound(cases, seen);
    save();
    renderCase();
  }
  function requestNewDay() {
    if (round && round.index < 5) $('new-day').showModal();
    else begin();
  }
  function fillList(id, values) {
    $(id).replaceChildren(...values.map(value => {
      const li = document.createElement('li');
      li.textContent = value;
      return li;
    }));
  }
  function signed(value) {
    return value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';
  }
  // The achievement art is an editorial illustration, not a clue or evidence:
  // classification only uses the first document, never any option or outcome.
  function achievementFor(text) {
    if (/волонтёр|наставни|помощ[ьи] ученикам/i.test(text)) return 4;
    if (/экспедици|полев|раскоп/i.test(text)) return 7;
    if (/летн.{1,12}школ|обучение|заверш.{1,15}курс/i.test(text)) return 8;
    if (/доклад|выступлени/i.test(text)) return 3;
    if (/приложени|программ.{1,8}(?:модул|код)|сервис|баз[ауы] данных/i.test(text)) return 5;
    if (/побед|приз|наград|стипенди|грант/i.test(text)) return 2;
    if (/стать|публикаци|перевод|издан|каталог|текст|расследован|пособи|отчёт/i.test(text)) return 1;
    return 6;
  }
  function renderCase() {
    if (!round || round.index === 5) return finish();
    show('play');
    const index = round.index;
    const item = byID.get(round.ids[index]);
    if (!practice) {
      round.shown ||= [];
      if (!round.shown.includes(item.id)) {
        seen = engine.remember(cases, seen, item.id);
        round.shown.push(item.id);
      }
    }
    const answered = round.answers.length > index;
    $('progress-label').textContent = practice ? 'Отдельное рассмотрение' : `Дело ${index + 1} из 5`;
    $('day-score').hidden = practice;
    $('folders').hidden = practice;
    $('case-catalog').hidden = !practice;
    const catalogPosition = practice ? catalogOrder.indexOf(item.id) : -1;
    const hasNextPractice = catalogPosition >= 0 && catalogPosition < catalogOrder.length - 1;
    for (const id of ['case-next', 'result-next-case']) {
      $(id).hidden = !practice;
      $(id).disabled = !hasNextPractice;
      $(id).textContent = hasNextPractice ? 'Следующее дело →' : 'Последнее дело в списке';
    }
    $('resume').textContent = practice ? 'Вернуться к делу →' : 'Продолжить день →';
    $('score').replaceChildren(document.createTextNode(engine.score(round, cases) + ' '));
    const maximum = document.createElement('small');
    maximum.textContent = '/ 10';
    $('score').append(maximum);
    $('folders').replaceChildren(...round.ids.map((_, i) => {
      const li = document.createElement('li');
      li.textContent = i < round.answers.length ? '✓' : i + 1;
      li.className = i === index ? 'current' : i < round.answers.length ? 'done' : '';
      li.setAttribute('aria-label', `Дело ${i + 1}: ${i < round.answers.length ? 'решение принято' : i === index ? 'сейчас открыто' : 'ожидает'}`);
      if (i === index) li.setAttribute('aria-current', 'step');
      return li;
    }));
    $('case-number').textContent = '№ ' + String(item.id).padStart(3, '0');
    $('portrait').src = engine.portraitSource(item, round.portraits[index]);
    $('portrait').parentElement.classList.toggle('personal-portrait', $('portrait').getAttribute('src').startsWith('assets/personal-'));
    $('portrait').alt = 'Портрет: ' + item.title;
    $('program').textContent = 'Специальность: ' + item.program[0].toUpperCase() + item.program.slice(1);
    $('case-title').textContent = item.title;
    $('exam').textContent = item.exam;
    renderPages();
    save();
    $('arguments').hidden = answered;
    $('choices').classList.toggle('answered', answered);
    $('choices').replaceChildren(...round.orders[index].map((choiceID, position) => {
      const choice = item.choices.find(choice => choice.id === choiceID);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice';
      button.disabled = answered;
      const letter = document.createElement('span');
      letter.className = 'choice-letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = letters[position];
      const text = document.createElement('span');
      text.className = 'choice-text';
      const colon = choice.text.indexOf(':');
      if (colon > 0) {
        const lead = document.createElement('strong');
        lead.textContent = choice.text.slice(0, colon);
        text.append(lead, document.createTextNode(choice.text.slice(colon)));
      } else {
        text.textContent = choice.text;
      }
      button.append(letter, text);
      if (answered) {
        const selected = round.answers[index] === choiceID;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        if (selected) {
          const label = document.createElement('span');
          label.className = 'choice-state';
          label.textContent = 'ВЫБРАННЫЙ АРГУМЕНТ';
          text.append(label);
        }
      }
      button.addEventListener('click', () => {
        if (screen !== 'play' || !engine.choose(round, choiceID)) return;
        if (practice) {
          completed.add(item.id);
          saveCatalogProgress();
        }
        save();
        renderCase();
        const selected = item.choices.find(choice => choice.id === choiceID);
        announce(`${signed(selected.delta)}. ${selected.verdict}`);
        $('verdict').focus({preventScroll: true});
      });
      return button;
    }));
    $('verdict').hidden = !answered;
    $('decision-summary').hidden = !answered;
    if (answered) {
      const choice = item.choices.find(choice => choice.id === round.answers[index]);
      $('verdict').dataset.delta = choice.delta;
      $('verdict-delta').textContent = signed(choice.delta);
      $('verdict-title').textContent = choice.delta > 0 ? 'Достижение зачтено' : choice.delta < 0 ? 'Прежняя ошибка исправлена' : 'Оснований для прибавки нет';
      $('verdict-text').textContent = choice.verdict;
      $('verdict-selected').textContent = choice.text;
      $('verdict-footnote').hidden = choice.delta >= 0;
      $('verdict-footnote').textContent = choice.delta < 0 ? 'Отменены ошибочно начисленные баллы портфолио. Это исправление прежней ошибки, а не штраф за обращение.' : '';
      $('next').textContent = practice ? 'Выбрать другое дело →' : index === 4 ? 'Подвести итоги →' : 'Следующее дело →';
    }
    focus('case-title');
    if (answered && !$('result-dialog').open) $('result-dialog').showModal();
  }
  function finish() {
    if (!round || round.index !== 5) return;
    const result = engine.results(round, cases);
    const score = engine.score(round, cases);
    best = Math.max(best, score);
    save();
    show('end');
    const count = delta => result.filter(entry => entry.choice.delta === delta).length;
    $('end-score').textContent = score;
    const admitted = count(2);
    const people = admitted === 1 ? 'человек' : admitted >= 2 && admitted <= 4 ? 'человека' : 'человек';
    $('end-message').textContent = admitted ? `Благодаря вам сегодня в университет ${admitted === 1 ? 'поступил' : 'поступили'} ${admitted} ${people}. ${admitted === 1 ? 'Дополнительные 2 балла помогли подтвердить достижение и пройти конкурс.' : 'Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.'}` : 'Сегодня изменить решение комиссии в пользу абитуриентов не получилось. Завтра — новые дела и ещё один шанс помочь. Попробуем снова?';
    $('end-summary').textContent = `Прибавка: ${count(2)} из 5 · Без изменений: ${count(0)} · Исправлено прежних ошибок: ${count(-2)}`;
    $('best').textContent = 'Лучший результат на этом устройстве: ' + best + ' / 10';
    renderReview(result);
    focus('end-title');
    announce('Рабочий день завершён. ' + score + ' баллов из 10.');
  }
  function paragraph(className, text) {
    const node = document.createElement('p');
    node.className = className;
    node.textContent = text;
    return node;
  }
  function renderReview(result) {
    $('review-items').replaceChildren(...result.map(({item, choice}, i) => {
      const article = document.createElement('article');
      article.className = 'review-item';
      const title = document.createElement('h3');
      title.textContent = `${i + 1}. ${item.title}`;
      const delta = paragraph('review-delta', signed(choice.delta) + ' · ' + item.program);
      const correct = item.choices.find(option => option.delta === 2);
      article.append(delta, title,
        paragraph('review-label', 'ВЫБРАННЫЙ АРГУМЕНТ'), paragraph('', choice.text),
        paragraph('', choice.verdict));
      if (choice.delta !== 2) article.append(paragraph('review-label', 'ОСНОВАНИЕ ДЛЯ ПРИБАВКИ'), paragraph('', correct.text), paragraph('', correct.verdict));
      article.append(paragraph('review-rule', item.rule));
      return article;
    }));
  }
  function pause() {
    if (screen !== 'play' || document.querySelector('dialog[open]')) return;
    save();
    $('pause-dialog').showModal();
  }
  function closeRules() { $('rules').close(); }
  function currentView() {
    if (!round.views || typeof round.views !== 'object' || Array.isArray(round.views)) round.views = {};
    const key = round.ids[round.index];
    if (!round.views[key] || typeof round.views[key] !== 'object') round.views[key] = {};
    const view = round.views[key];
    if (!['credited', 'uncredited'].includes(view.portfolio)) view.portfolio = 'credited';
    if (!['rules', 'commission'].includes(view.tab)) view.tab = 'commission';
    const item = byID.get(key);
    for (const [field, entries] of [['ruleOrder', item.ruleBullets], ['creditedOrder', item.credited], ['uncreditedOrder', item.uncredited]]) {
      const count = entries.length;
      if (!Array.isArray(view[field]) || view[field].length !== count ||
          new Set(view[field]).size !== count ||
          !view[field].every(index => Number.isInteger(index) && index >= 0 && index < count)) {
        view[field] = engine.shuffle(Array.from({length: count}, (_, index) => index));
      }
    }
    return view;
  }
  function renderPages() {
    const item = byID.get(round.ids[round.index]);
    const view = currentView();
    for (const group of ['credited', 'uncredited']) {
      const active = group === view.portfolio;
      $(group).hidden = !active;
      $(group).replaceChildren();
      $(group + '-tab').setAttribute('aria-pressed', String(active));
      const title = document.createElement('h4');
      title.textContent = group === 'credited' ? 'Зачтено. Баллы начислены' : 'Отклонено';
      const list = document.createElement('ul');
      list.className = 'portfolio-list';
      for (const index of view[group + 'Order']) {
        const entry = item[group][index];
        const text = document.createElement('li');
        text.className = 'document-text';
        const stop = entry.search(/[,.;]/);
        const end = stop < 0 ? entry.length : stop;
        const lead = document.createElement('strong');
        lead.textContent = entry.slice(0, end);
        text.append(lead, document.createTextNode(entry.slice(end)));
        list.append(text);
      }
      $(group).append(title, list);
    }
    const rules = view.ruleOrder.map(index => item.ruleBullets[index]);
    const remarks = item.criticisms.map(text => text.replace(/[а-яёa-z]/i, letter => letter.toUpperCase()).replace(/\.*$/, '.'));
    for (const tab of ['rules', 'commission']) {
      const entries = tab === 'rules' ? rules : remarks;
      const active = tab === view.tab;
      $(tab + '-panel').hidden = !active;
      $(tab + '-tab').setAttribute('aria-selected', String(active));
      $(tab + '-tab').tabIndex = active ? 0 : -1;
      fillList(tab === 'rules' ? 'rule' : 'criticisms', entries);
    }
    $('portfolio-pages').scrollTop = 0;
    $('note-window').scrollTop = 0;
  }
  for (const tab of ['commission', 'rules']) {
    const select = () => { currentView().tab = tab; renderPages(); save(); };
    $(tab + '-tab').addEventListener('click', select);
    $(tab + '-tab').addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const target = event.key === 'Home' ? 'commission' : event.key === 'End' ? 'rules' : tab === 'rules' ? 'commission' : 'rules';
        $(target + '-tab').click();
        focus(target + '-tab');
      }
    });
  }
  for (const group of ['credited', 'uncredited']) $(group + '-tab').addEventListener('click', () => {
    currentView().portfolio = group;
    renderPages(); save();
  });
  $('start').addEventListener('click', requestNewDay);
  $('catalog-open').addEventListener('click', openCatalog);
  $('catalog-menu').addEventListener('click', menu);
  $('case-catalog').addEventListener('click', openCatalog);
  $('case-next').addEventListener('click', nextPractice);
  $('result-next-case').addEventListener('click', nextPractice);
  $('catalog-search').addEventListener('input', renderCatalog);
  $('catalog-reset').addEventListener('click', () => $('catalog-reset-dialog').showModal());
  $('catalog-reset-cancel').addEventListener('click', () => {
    $('catalog-reset-dialog').close();
    focus('catalog-reset');
  });
  $('catalog-reset-confirm').addEventListener('click', () => {
    completed.clear();
    practiceRounds.clear();
    saveCatalogProgress();
    $('catalog-reset-dialog').close();
    renderCatalog();
    focus('catalog-title');
    announce('Прогресс отдельных рассмотрений сброшен. Игровой день и рекорд сохранены.');
  });
  $('restart').addEventListener('click', requestNewDay);
  $('continue').addEventListener('click', () => round && (round.index === 5 ? finish() : renderCase()));
  $('next').addEventListener('click', () => {
    $('result-dialog').close();
    if (practice) return openCatalog();
    if (engine.next(round)) {
      save();
      renderCase();
    }
  });
  $('pause').addEventListener('click', pause);
  $('result-open').addEventListener('click', () => $('result-dialog').showModal());
  $('result-close').addEventListener('click', () => $('result-dialog').close());
  $('resume').addEventListener('click', () => $('pause-dialog').close());
  $('leave').addEventListener('click', () => {
    $('pause-dialog').close();
    save();
    menu();
  });
  for (const id of ['rules-open', 'play-rules']) $(id).addEventListener('click', () => $('rules').showModal());
  $('rules-close').addEventListener('click', closeRules);
  $('rules-done').addEventListener('click', closeRules);
  $('new-day-cancel').addEventListener('click', () => $('new-day').close());
  $('new-day-confirm').addEventListener('click', () => {
    $('new-day').close();
    begin();
  });
  $('end-menu').addEventListener('click', menu);
  $('review-toggle').addEventListener('click', () => {
    const expanded = $('review-toggle').getAttribute('aria-expanded') !== 'true';
    $('review-toggle').setAttribute('aria-expanded', String(expanded));
    $('review').hidden = !expanded;
    if (expanded) {
      focus('review-title');
      $('review').scrollIntoView({block: 'start', behavior: 'instant'});
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.key === 'Escape' || event.code === 'KeyP') && !document.querySelector('dialog[open]') && screen === 'play') {
      event.preventDefault();
      pause();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  load();
  loadCatalogProgress();
  save();
  updateMenu();
  $('start').disabled = false;
})();
