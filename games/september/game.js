(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cases = globalThis.SeptemberCases;
  const engine = globalThis.SeptemberEngine;
  const ui = globalThis.SeptemberI18n;
  const content = ui.content;
  const STORAGE_KEY = 'september-right-to-points-v1';
  const CATALOG_KEY = 'september-catalog-progress-v1';
  let completed = new Set();
  let catalogStorageAvailable = true;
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
    ui.text('load-error', 'Не удалось загрузить банк дел. Проверь, что cases.js, engine.js и game.js лежат рядом с index.html, и обнови страницу.');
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
    ui.bind('start', () => ui.t(round && round.index < 5 ? 'Новый день\u00a0↗' : 'За работу\u00a0→'));
    $('continue').hidden = !round;
    ui.bind('continue', () => ui.t(round && round.index === 5 ? 'Итоги последнего дня →' : 'Продолжить день →'));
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
  const catalogNodes = new Map();
  function buildCatalog() {
    for (const group of globalThis.SeptemberCatalog) {
      const details = document.createElement('details');
      details.className = 'catalog-group';
      details.dataset.group = group.title;
      const summary = document.createElement('summary');
      details.append(summary);
      const record = {details, sections: new Map(), count: 0};
      ui.bind(summary, () => content.catalogLabel(group.title) + ' · ' + record.count);
      for (const section of group.sections) {
        const block = document.createElement('section');
        block.dataset.section = section.title;
        const heading = document.createElement('h3');
        ui.bind(heading, () => content.catalogLabel(section.title));
        const list = document.createElement('ul');
        const sectionRecord = {block, list, items: new Map()};
        for (const id of section.ids) {
          const item = byID.get(id);
          const li = document.createElement('li');
          const button = document.createElement('button');
          button.className = 'catalog-case';
          button.dataset.caseId = item.id;
          const specialty = document.createElement('strong');
          ui.bind(specialty, () => ui.capitalize(content.field(item.id, 'program')));
          const label = document.createElement('span');
          ui.bind(label, () => ui.t('{title} · дело № {id}', {title: content.title(item.id), id: String(item.id).padStart(3, '0')}));
          button.append(specialty, label);
          const mark = document.createElement('span');
          mark.className = 'catalog-completed';
          ui.text(mark, '✓ Решено');
          button.append(mark);
          button.addEventListener('click', () => openPractice(item.id));
          li.append(button);
          list.append(li);
          sectionRecord.items.set(item.id, {li, button, mark});
        }
        block.append(heading, list);
        details.append(block);
        record.sections.set(section.title, sectionRecord);
      }
      $('catalog-groups').append(details);
      catalogNodes.set(group.title, record);
    }
  }
  // Move existing nodes only when their relative order changes. No rebuilding
  // on language changes: query, details state, listeners and practice order survive.
  function reorder(parent, nodes, offset = 0) {
    nodes.forEach((node, index) => {
      const current = parent.children[index + offset];
      if (current !== node) parent.insertBefore(node, current || null);
    });
  }
  function renderCatalog(queryChanged = true) {
    if (!catalogNodes.size) buildCatalog();
    const view = content.catalogView($('catalog-search').value);
    const order = [];
    for (const record of catalogNodes.values()) {
      record.details.hidden = true;
      record.count = 0;
      if (queryChanged) record.details.open = Boolean($('catalog-search').value.trim());
      for (const section of record.sections.values()) {
        section.block.hidden = true;
        for (const [id, {li, button, mark}] of section.items) {
          li.hidden = true;
          mark.hidden = !completed.has(id);
          button.classList.toggle('is-completed', completed.has(id));
        }
      }
    }
    for (const group of view) {
      const record = catalogNodes.get(group.key);
      record.details.hidden = false;
      for (const section of group.sections) {
        const entry = record.sections.get(section.key);
        entry.block.hidden = false;
        for (const id of section.ids) entry.items.get(id).li.hidden = false;
        reorder(entry.list, section.ids.map(id => entry.items.get(id).li));
        record.count += section.ids.length;
        order.push(...section.ids);
      }
      reorder(record.details, group.sections.map(section => record.sections.get(section.key).block), 1);
      // Rebinding updates the count immediately, not only on a locale change.
      ui.bind(record.details.querySelector('summary'), () => content.catalogLabel(group.key) + ' · ' + record.count);
    }
    reorder($('catalog-groups'), view.map(group => catalogNodes.get(group.key).details));
    if (screen === 'catalog') catalogOrder = order;
    ui.text('catalog-count', 'Доступно дел: {count} из {total}', {count: order.length, total: cases.length});
    ui.text('catalog-progress', 'Решено: {count} из {total}', {count: completed.size, total: cases.length});
    $('catalog-reset').disabled = completed.size === 0 && practiceRounds.size === 0;
    $('catalog-storage-notice').hidden = catalogStorageAvailable;
    $('catalog-empty').hidden = order.length !== 0;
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
    ui.bind('progress-label', () => ui.t(practice ? 'Отдельное рассмотрение' : 'Дело {number} из 5', {number: index + 1}));
    $('day-score').hidden = practice;
    $('folders').hidden = practice;
    $('case-catalog').hidden = !practice;
    const catalogPosition = practice ? catalogOrder.indexOf(item.id) : -1;
    const hasNextPractice = catalogPosition >= 0 && catalogPosition < catalogOrder.length - 1;
    for (const id of ['case-next', 'result-next-case']) {
      $(id).hidden = !practice;
      $(id).disabled = !hasNextPractice;
      ui.text(id, hasNextPractice ? 'Следующее дело →' : 'Последнее дело в списке');
    }
    ui.bind('resume', () => ui.t(practice ? 'Вернуться к делу →' : 'Продолжить день →'));
    $('score').replaceChildren(document.createTextNode(engine.score(round, cases) + ' '));
    const maximum = document.createElement('small');
    maximum.textContent = '/ 10';
    $('score').append(maximum);
    $('folders').replaceChildren(...round.ids.map((_, i) => {
      const li = document.createElement('li');
      li.textContent = i < round.answers.length ? '✓' : i + 1;
      li.className = i === index ? 'current' : i < round.answers.length ? 'done' : '';
      const status = i < round.answers.length ? 'решение принято' : i === index ? 'сейчас открыто' : 'ожидает';
      ui.attr(li, 'aria-label', () => ui.t('Дело {number}: {status}', {number: i + 1, status: ui.t(status)}));
      if (i === index) li.setAttribute('aria-current', 'step');
      return li;
    }));
    $('case-number').textContent = '№ ' + String(item.id).padStart(3, '0');
    $('portrait').src = engine.portraitSource(item, round.portraits[index]);
    $('portrait').parentElement.classList.toggle('personal-portrait', $('portrait').getAttribute('src').startsWith('assets/personal-'));
    ui.attr('portrait', 'alt', () => ui.t('Портрет: {title}', {title: content.title(item.id)}));
    ui.bind('program', () => ui.t('Специальность: {program}', {program: ui.capitalize(content.field(item.id, 'program'))}));
    ui.bind('case-title', () => content.title(item.id));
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
      button.dataset.choiceId = choiceID;
      button.disabled = answered;
      const letter = document.createElement('span');
      letter.className = 'choice-letter';
      letter.setAttribute('aria-hidden', 'true');
      ui.bind(letter, () => ui.letter(position));
      const text = document.createElement('span');
      text.className = 'choice-text';
      ui.lead(text, () => content.choice(item.id, choiceID, 'text'), 'choice');
      button.append(letter, text);
      if (answered) {
        const selected = round.answers[index] === choiceID;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        if (selected) {
          const label = document.createElement('span');
          label.className = 'choice-state';
          ui.text(label, 'ВЫБРАННЫЙ АРГУМЕНТ');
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
        ui.bind('announcement', () => `${signed(selected.delta)}. ${content.choice(item.id, choiceID, 'verdict')}`);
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
      ui.text('verdict-title', choice.delta > 0 ? 'Достижение зачтено' : choice.delta < 0 ? 'Прежняя ошибка исправлена' : 'Оснований для прибавки нет');
      ui.bind('verdict-text', () => content.choice(item.id, choice.id, 'verdict'));
      ui.bind('verdict-selected', () => content.choice(item.id, choice.id, 'text'));
      $('verdict-footnote').hidden = choice.delta >= 0;
      ui.text('verdict-footnote', choice.delta < 0 ? 'Отменены ошибочно начисленные баллы портфолио. Это исправление прежней ошибки, а не штраф за обращение.' : '');
      ui.bind('next', () => ui.t(practice ? 'Выбрать другое дело →' : index === 4 ? 'Подвести итоги →' : 'Следующее дело →'));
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
    ui.bind('end-message', () => ui.admitted(admitted));
    ui.text('end-summary', 'Прибавка: {added} из 5 · Без изменений: {unchanged} · Исправлено прежних ошибок: {corrected}', {added: count(2), unchanged: count(0), corrected: count(-2)});
    ui.bind('best', () => ui.t('Лучший результат на этом устройстве: {best} / 10', {best}));
    renderReview(result);
    focus('end-title');
    ui.text('announcement', 'Рабочий день завершён. {score} баллов из 10.', {score});
  }
  function paragraph(className, text) {
    const node = document.createElement('p');
    node.className = className;
    if (typeof text === 'function') ui.bind(node, text);
    else ui.text(node, text);
    return node;
  }
  function renderReview(result) {
    $('review-items').replaceChildren(...result.map(({item, choice}, i) => {
      const article = document.createElement('article');
      article.className = 'review-item';
      const title = document.createElement('h3');
      ui.bind(title, () => `${i + 1}. ${content.title(item.id)}`);
      const delta = paragraph('review-delta', () => signed(choice.delta) + ' · ' + content.field(item.id, 'program'));
      const correct = item.choices.find(option => option.delta === 2);
      article.append(delta, title,
        paragraph('review-label', 'ВЫБРАННЫЙ АРГУМЕНТ'), paragraph('', () => content.choice(item.id, choice.id, 'text')),
        paragraph('', () => content.choice(item.id, choice.id, 'verdict')));
      if (choice.delta !== 2) article.append(paragraph('review-label', 'ОСНОВАНИЕ ДЛЯ ПРИБАВКИ'), paragraph('', () => content.choice(item.id, correct.id, 'text')), paragraph('', () => content.choice(item.id, correct.id, 'verdict')));
      article.append(paragraph('review-rule', () => content.field(item.id, 'rule')));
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
      ui.text(title, group === 'credited' ? 'Зачтено. Баллы начислены' : 'Отклонено');
      const list = document.createElement('ul');
      list.className = 'portfolio-list';
      for (const index of view[group + 'Order']) {
        const text = document.createElement('li');
        text.className = 'document-text';
        text.dataset.documentIndex = index;
        ui.lead(text, () => content.field(item.id, group, index), 'document');
        list.append(text);
      }
      $(group).append(title, list);
    }
    for (const tab of ['rules', 'commission']) {
      const active = tab === view.tab;
      $(tab + '-panel').hidden = !active;
      $(tab + '-tab').setAttribute('aria-selected', String(active));
      $(tab + '-tab').tabIndex = active ? 0 : -1;
      const list = $(tab === 'rules' ? 'rule' : 'criticisms');
      const indices = tab === 'rules' ? view.ruleOrder : item.criticisms.map((_, index) => index);
      list.replaceChildren(...indices.map(index => {
        const li = document.createElement('li');
        li.dataset.textIndex = index;
        ui.bind(li, () => tab === 'rules' ? content.field(item.id, 'ruleBullets', index) : ui.remark(content.field(item.id, 'criticisms', index)));
        return li;
      }));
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
  $('catalog-search').addEventListener('input', () => renderCatalog());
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
    ui.text('announcement', 'Прогресс отдельных рассмотрений сброшен. Игровой день и рекорд сохранены.');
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
  window.addEventListener('september-language-change', () => {
    // Text callbacks have already run. Never call renderCase, renderPages,
    // currentView, save or engine methods here.
    if (screen !== 'catalog') return;
    const active = document.activeElement;
    const left = window.scrollX, top = window.scrollY;
    renderCatalog(false);
    if (active?.isConnected && document.activeElement !== active) active.focus({preventScroll: true});
    window.scrollTo({left, top, behavior: 'instant'});
  });
  load();
  loadCatalogProgress();
  save();
  updateMenu();
  $('start').disabled = false;
})();
