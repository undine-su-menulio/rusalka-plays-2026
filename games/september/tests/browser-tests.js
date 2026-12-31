/* No external libraries. Serve the September folder and open tests/index.html. */
(async function () {
  'use strict';
  const values = new Map();
  const localStorage = {getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key), clear: () => values.clear()};
  window.SeptemberLegacyStorage = localStorage;
  const key = 'september-right-to-points-v1';
  const original = localStorage.getItem(key);
  const catalogKey = 'september-catalog-progress-v1';
  const originalCatalog = localStorage.getItem(catalogKey);
  localStorage.removeItem(catalogKey);
  const log = document.getElementById('log');
  const status = document.getElementById('status');
  let checks = 0;
  const check = (value, message) => { if (!value) throw new Error(message); checks++; };
  const print = message => { log.textContent += message + '\n'; };
  const frame = document.createElement('iframe');
  frame.title = 'Game under test';
  document.body.append(frame);
  const saved = () => JSON.parse(localStorage.getItem(key));
  let sequence = 0;
  const sourceHTML = await (await fetch('../index.html', {cache: 'no-store'})).text();
  async function load(width = 1280, height = 800) {
    frame.width = width;
    frame.height = height;
    await new Promise(resolve => {
      sequence++;
      frame.onload = () => { if (frame.contentWindow.SeptemberI18n) resolve(); };
      const base = new URL('../index.html', location.href).href;
      const setup = '<base href="' + base + '"><script>Object.defineProperty(window,"localStorage",{value:parent.SeptemberLegacyStorage});<\/script>';
      frame.srcdoc = sourceHTML.replace('<head>', '<head>' + setup);
    });
    await frame.contentDocument.fonts.ready;
    return frame.contentDocument;
  }
  function click(doc, id) { doc.getElementById(id).click(); }
  function checkFonts(doc, screen) {
    check(doc.fonts.check('400 16px Comfortaa', 'Абитуриент Ёж 0123456789'), 'Regular Comfortaa is loaded');
    check(doc.fonts.check('700 16px Comfortaa', 'Абитуриент Ёж 0123456789'), 'Bold Comfortaa is loaded');
    for (const element of doc.querySelectorAll('body, body *:not(script):not(style)')) {
      if (![...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) continue;
      check(frame.contentWindow.getComputedStyle(element).fontFamily.startsWith('Comfortaa'),
        `${screen}: Comfortaa on ${element.id || element.className || element.tagName}`);
    }
  }
  function checkDossier(doc, item, width) {
    const get = id => doc.getElementById(id);
    const view = saved().round.views[item.id];
    check(get('commission-tab').getAttribute('aria-selected') === 'true', 'Commission is the default tab for each new case');
    check(doc.querySelector('.file-tabs button').id === 'commission-tab', 'Commission is the first tab');
    const round = saved().round;
    for (const [position, text] of [...doc.querySelectorAll('#choices .choice-text')].entries()) {
      const choice = item.choices.find(choice => choice.id === round.orders[round.index][position]);
      const colon = choice.text.indexOf(':');
      const lead = text.querySelector('strong');
      check(lead && lead.textContent === choice.text.slice(0, colon), 'Bold choice opening stops before first colon');
      check(text.childNodes[1].textContent === choice.text.slice(colon), 'Choice explanation remains exact and outside bold opening');
      check(frame.contentWindow.getComputedStyle(lead).fontWeight === '700', 'Choice opening is bold');
      check(frame.contentWindow.getComputedStyle(text).fontWeight === '400', 'Choice explanation has regular weight');
    }
    check(get('program').textContent === 'Специальность: ' + item.program[0].toUpperCase() + item.program.slice(1), 'Specialty prefix and capital');
    check(get('case-title').textContent === item.title && /^[А-ЯЁ][а-яё]+, \d+ (год|года|лет)$/.test(item.title), 'Heading identifies applicant without an answer clue');
    const portrait = round.portraits[round.index];
    check(get('portrait').getAttribute('src') === SeptemberEngine.portraitSource(item, portrait), 'Displayed portrait uses personal image or compatible generic portrait');
    check(SeptemberEngine.portraitMatches(item, portrait), 'Displayed portrait matches applicant profile');
    for (const group of ['credited', 'uncredited']) {
      click(doc, group + '-tab');
      const bullets = [...doc.querySelectorAll('#' + group + ' .document-text')];
      const expected = view[group + 'Order'].map(index => item[group][index]);
      check([...expected].sort().join('|') === [...item[group]].sort().join('|'), 'Portfolio shuffle is a complete permutation');
      check(bullets.map(li => li.textContent).join('|') === expected.join('|'), 'Entire portfolio section shown in saved shuffled order');
      check(get(group + '-tab').getAttribute('aria-pressed') === 'true', 'Portfolio tab status');
      for (let i = 0; i < bullets.length; i++) check(bullets[i].querySelector('strong').textContent === expected[i].split(/[,.;]/)[0], 'Bold lead');
      check(get(group).querySelector('h4').textContent === (group === 'credited' ? 'Зачтено. Баллы начислены' : 'Отклонено'), 'Exact document status');
    }
    for (const tab of ['rules', 'commission']) {
      click(doc, tab + '-tab');
      const entries = tab === 'rules' ? view.ruleOrder.map(index => item.ruleBullets[index]) : item.criticisms.map(text => text.replace(/[а-яёa-z]/i, letter => letter.toUpperCase()).replace(/\.*$/, '.'));
      if (tab === 'rules') check([...entries].sort().join('|') === [...item.ruleBullets].sort().join('|'), 'Rules shuffle is a complete permutation');
      for (let i = 0; i < entries.length; i++) {
        check(doc.querySelectorAll('#' + (tab === 'rules' ? 'rule' : 'criticisms') + ' li')[i].textContent === entries[i], 'All note bullets present');
        check(/^[«"]?[А-ЯЁA-Z0-9]/.test(entries[i]) && entries[i].endsWith('.'), 'Capitalized punctuated bullet');
      }
    }
    const stable = JSON.stringify(saved().round.views[item.id]);
    const computed = element => frame.contentWindow.getComputedStyle(element);
    const portfolioColor = computed(doc.querySelector('.portfolio-list li')).color;
    const ruleBullet = doc.querySelector('#rule li');
    const commissionBullet = doc.querySelector('#criticisms li');
    for (const bullet of [ruleBullet, commissionBullet]) {
      check(computed(bullet).color === portfolioColor, 'Matching graphite portfolio and note text');
      check(frame.contentWindow.getComputedStyle(bullet, '::marker').color === portfolioColor, 'Matching graphite note markers');
    }
    check(computed(doc.querySelector('#criticisms').closest('.note-panel').querySelector('h3')).color ===
      computed(doc.querySelector('#rule').closest('.note-panel').querySelector('h3')).color, 'Matching commission and rules headings');
    click(doc, 'credited-tab'); click(doc, 'uncredited-tab');
    click(doc, 'rules-tab'); click(doc, 'commission-tab');
    check(JSON.stringify(saved().round.views[item.id]) === stable, 'Switching tabs preserves all shuffled orders');
    for (const [key, target] of [['End', 'rules'], ['Home', 'commission'], ['ArrowRight', 'rules'], ['ArrowLeft', 'commission']]) {
      doc.querySelector('.file-tabs [aria-selected="true"]').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', {key, bubbles:true}));
      check(get(target + '-tab').getAttribute('aria-selected') === 'true', 'Keyboard navigation follows visual tab order');
    }
    check(!get('note-next') && !get('portfolio-next'), 'No nested sliders');
    for (const selector of ['.document-text', '.note-list', '.choice', '.verdict>p', '.review-item p']) {
      const element = doc.querySelector(selector);
      if (element) {
        const style = frame.contentWindow.getComputedStyle(element);
        check(style.fontFamily.startsWith('Comfortaa'), 'Comfortaa throughout gameplay');
        check(parseFloat(style.fontSize) === 16, 'Unified body type size');
      }
    }
    if (width >= 1100) {
      check(doc.documentElement.scrollHeight <= frame.contentWindow.innerHeight + 1, 'Desktop workspace fits viewport');
      for (const id of ['portfolio-pages', 'note-window', 'arguments']) {
        const rect = get(id).getBoundingClientRect();
        check(rect.bottom <= frame.contentWindow.innerHeight && rect.height > 100, 'Usable bounded desktop panel');
      }
    }
  }
  try {
    localStorage.removeItem(key);
    let doc = await load();
    checkFonts(doc, 'menu');
    check(!doc.getElementById('start').disabled, 'Start is enabled');
    click(doc, 'start');
    check(!doc.getElementById('play').hidden, 'Start opens a case');
    checkFonts(doc, 'play');
    const round = saved().round;
    check(new Set(round.ids).size === 5, 'Five different cases');
    check(doc.querySelectorAll('#choices .choice').length === 3, 'Three choices');
    check(doc.getElementById('verdict').hidden, 'No outcome shown before choice');
    check(!/[+−]2/.test(doc.getElementById('choices').textContent), 'No outcome labels in choices');
    const snapshot = JSON.stringify(saved().round);
    click(doc, 'pause');
    check(doc.getElementById('pause-dialog').open, 'Pause card opens');
    checkFonts(doc, 'pause');
    click(doc, 'resume');
    check(JSON.stringify(saved().round) === snapshot, 'Pause does not change the round');
    click(doc, 'play-rules');
    check(doc.getElementById('rules').open, 'Rules remain accessible');
    checkFonts(doc, 'instructions');
    click(doc, 'rules-done');
    check(JSON.stringify(saved().round) === snapshot, 'Rules do not change the round');
    for (let i = 0; i < 5; i++) {
      const state = saved().round;
      const item = SeptemberCases.find(item => item.id === state.ids[i]);
      check(doc.getElementById('case-title').textContent === item.title, 'Exact case title');
      check(doc.getElementById('exam').textContent === String(item.exam), 'Exam preserved');
      checkDossier(doc, item, 1280);
      const pageState = JSON.stringify(saved().round.views);
      const choiceID = item.choices.find(choice => choice.delta === 2).id;
      const position = state.orders[i].indexOf(choiceID);
      const button = doc.querySelectorAll('.choice')[position];
      check(button.textContent.includes(item.choices.find(choice => choice.id === choiceID).text), 'Shuffle retains exact option');
      button.click();
      button.click();
      check(saved().round.answers.length === i + 1, 'Only one decision per case');
      check(doc.querySelectorAll('.choice:disabled').length === 3, 'Answered choices disabled');
      check(doc.getElementById('verdict-text').textContent === item.choices.find(choice => choice.id === choiceID).verdict, 'Exact verdict');
      check(doc.getElementById('exam').textContent === String(item.exam), 'Decision does not change exam');
      check(doc.getElementById('arguments').hidden, 'Verdict replaces choices');
      check(doc.getElementById('result-dialog').open, 'Result opens as a modal');
      checkFonts(doc, 'result');
      const resultBox = doc.getElementById('result-dialog').getBoundingClientRect();
      check(Math.abs(resultBox.top + resultBox.height / 2 - frame.contentWindow.innerHeight / 2) < 2, 'Result vertically centered');
      check(JSON.stringify(saved().round.views) === pageState, 'Answer preserves page positions');
      if (i === 1) {
        const before = JSON.stringify(saved().round);
        click(doc, 'result-close');
        click(doc, 'pause'); click(doc, 'leave');
        check(!doc.getElementById('menu').hidden, 'Pause can return home');
        click(doc, 'continue');
        check(JSON.stringify(saved().round) === before, 'Continue preserves chosen answer and order');
        doc = await load();
        check(!doc.getElementById('continue').hidden, 'Reload offers continue');
        click(doc, 'continue');
        check(JSON.stringify(saved().round) === before, 'Reload preserves exact round');
        check(!doc.getElementById('verdict').hidden, 'Reload restores verdict, no second attempt');
      }
      click(doc, 'next');
    }
    check(!doc.getElementById('end').hidden, 'Fifth decision opens final screen');
    check(doc.getElementById('end-score').textContent === '10', 'Perfect day earns 10');
    checkFonts(doc, 'finish');
    check(doc.getElementById('end-message').textContent.includes('поступили 5 человек'), 'Final counts +2 outcomes as admissions');
    check(saved().best === 10, 'Best score saved');
    click(doc, 'review-toggle');
    check(doc.querySelectorAll('.review-item').length === 5 && !doc.getElementById('review').hidden, 'Review contains all five cases');
    checkFonts(doc, 'review of five cases');
    click(doc, 'restart');
    check(saved().round.ids.every(id => !round.ids.includes(id)), 'New day avoids earlier cases');
    click(doc, 'pause'); click(doc, 'leave'); click(doc, 'start');
    check(doc.getElementById('new-day').open, 'Replacing unfinished day requires confirmation');
    const beforeCancel = JSON.stringify(saved().round);
    click(doc, 'new-day-cancel');
    check(JSON.stringify(saved().round) === beforeCancel, 'Cancel keeps unfinished work');
    print('PASS: full perfect day, double clicks, pause, rules, home, reload, resume, result, review, replay and replacement confirmation.');

    for (const [width, height] of [[320,568],[390,844],[844,390],[1000,700],[1100,650],[1280,720],[1280,800],[1366,768],[1920,1080]]) {
      doc = await load(width, height);
      const win = frame.contentWindow;
      const card = doc.getElementById('start-screen');
      check(Math.abs(win.innerWidth - width) <= 1, `Actual frame viewport ${width}`);
      check(parseFloat(win.getComputedStyle(doc.querySelector('#start-screen .hero-description')).fontSize) === parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--type-body')), 'Shared monthly intro font');
      check(card.getBoundingClientRect().right <= win.innerWidth + 1, 'Whole start card stays inside viewport');
      check(doc.documentElement.scrollWidth <= win.innerWidth + 1, `No menu horizontal overflow ${width}`);
      check(card.clientHeight > 250, 'Start card has usable height');
      check(win.getComputedStyle(card).overflowY === 'visible', `Intro uses page scroll, not a nested scroller ${width}`);
      check(win.getComputedStyle(card).overscrollBehaviorY === 'auto', `Intro does not trap vertical swipes ${width}`);
      const startBox = doc.getElementById('start').getBoundingClientRect();
      const startText = doc.getElementById('start').firstChild;
      const arrowRange = doc.createRange();
      arrowRange.setStart(startText, startText.length - 1);
      arrowRange.setEnd(startText, startText.length);
      const wordRange = doc.createRange();
      const wordEnd = startText.length - 2;
      wordRange.setStart(startText, startText.textContent.lastIndexOf(' ', wordEnd - 1) + 1);
      wordRange.setEnd(startText, wordEnd);
      check(Math.abs(arrowRange.getBoundingClientRect().top - wordRange.getBoundingClientRect().top) < 2, 'Start arrow stays on same line as preceding word at ' + width);
      const cardBox = card.getBoundingClientRect();
      print(`${width}×${height} menu: card ${Math.round(card.clientWidth)}×${Math.round(card.clientHeight)}, content ${card.scrollHeight}, start ${startBox.bottom <= cardBox.bottom ? 'visible' : 'reachable by card scroll'}`);
      click(doc, 'continue');
      check(doc.documentElement.scrollWidth <= win.innerWidth + 1, `No play horizontal overflow ${width}`);
      if (width >= 1100) check(doc.documentElement.scrollHeight <= height + 1, 'Desktop viewport fit at responsive size');
      for (const button of doc.querySelectorAll('.choice')) {
        check(parseFloat(win.getComputedStyle(button).fontSize) === 16, 'Unified choice font');
        const rect = button.getBoundingClientRect();
        check(rect.width >= 220 && rect.height >= 44, `Readable choice target ${width}`);
        check(rect.left >= 0 && rect.right <= win.innerWidth + 1, 'Choice stays inside viewport');
      }
      click(doc, 'pause');
      check(doc.getElementById('pause-dialog').open, 'Responsive pause opens');
      check(doc.getElementById('pause-dialog').getBoundingClientRect().width <= win.innerWidth, 'Pause card fits viewport');
      check(parseFloat(win.getComputedStyle(doc.querySelector('#pause-screen .intro')).fontSize) === parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--type-body')), 'Shared monthly pause font');
      check(parseFloat(win.getComputedStyle(doc.querySelector('#end-screen .intro')).fontSize) === parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--type-body')), 'Shared monthly final font');
      check(parseFloat(win.getComputedStyle(doc.querySelector('#resume')).fontSize) === parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--type-button')), 'Shared monthly pause button font');
      click(doc, 'resume');
    }
    // Exercise every authored case, including long portfolio entries, in UI.
    for (const width of [320, 1280]) {
      for (let start = 0; start < 100; start += 5) {
        const state = SeptemberEngine.createRound(SeptemberCases);
        state.ids = SeptemberCases.slice(start, start + 5).map(item => item.id);
        localStorage.setItem(key, JSON.stringify({version:1,dataRevision:SeptemberEngine.DATA_REVISION,round:state,best:10,seen:state.ids}));
        doc = await load(width, 800);
        click(doc, 'continue');
        for (let i = 0; i < 5; i++) {
          check(doc.documentElement.scrollWidth <= width + 1, `Case ${start + i + 1} fits at ${width}`);
          const current = saved().round;
          const item = SeptemberCases.find(item => item.id === current.ids[i]);
          checkDossier(doc, item, width);
          const delta = [-2,0,2][(start + i) % 3];
          const choiceID = item.choices.find(choice => choice.delta === delta).id;
          doc.querySelectorAll('.choice')[current.orders[i].indexOf(choiceID)].click();
          check(doc.getElementById('verdict-delta').textContent === (delta > 0 ? '+2' : delta < 0 ? '−2' : '0'), 'All three outcome types render');
          click(doc, 'next');
        }
        check(doc.getElementById('end-score').textContent >= 0, 'No negative game score');
      }
    }
    print('PASS: all lists of all 100 cases at 320px and 1280px, shuffled rules and portfolios, commission-first tabs, all outcome types, and 9 responsive sizes.');
    // Force a known permutation to catch accidental use of source order.
    const legacy = SeptemberEngine.createRound(SeptemberCases);
    legacy.ids = SeptemberCases.slice(0, 5).map(item => item.id);
    localStorage.setItem(key, JSON.stringify({version:1, dataRevision:SeptemberEngine.DATA_REVISION, round:legacy, best:10, seen:legacy.ids}));
    doc = await load();
    const nativeShuffle = frame.contentWindow.SeptemberEngine.shuffle;
    frame.contentWindow.SeptemberEngine.shuffle = items => [...items].reverse();
    try { click(doc, 'continue'); } finally { frame.contentWindow.SeptemberEngine.shuffle = nativeShuffle; }
    const first = SeptemberCases[0];
    for (const [field, entries] of [['ruleOrder', first.ruleBullets], ['creditedOrder', first.credited], ['uncreditedOrder', first.uncredited]]) {
      check(saved().round.views[first.id][field].join(',') === entries.map((_, index) => index).reverse().join(','), 'All list orders use the shuffle helper');
    }
    checkDossier(doc, first, 1280);
    click(doc, 'rules-tab');
    const renderedLists = () => ['rule', 'credited', 'uncredited'].map(id => doc.getElementById(id).textContent).join('|');
    const stableLists = renderedLists();
    const stableRound = JSON.stringify(saved().round);
    doc = await load(); click(doc, 'continue');
    check(JSON.stringify(saved().round) === stableRound && renderedLists() === stableLists, 'Reload preserves tab selection and rendered shuffled lists');
    const damaged = saved();
    click(doc, 'pause'); click(doc, 'leave');
    damaged.round.views[first.id] = {ruleOrder:[0, 0], creditedOrder:[-1], uncreditedOrder:[99]};
    localStorage.setItem(key, JSON.stringify(damaged));
    doc = await load(); click(doc, 'continue');
    checkDossier(doc, first, 1280);
    print('PASS: legacy saves, deterministic list shuffling, exact rendered order after reload, and invalid-order recovery.');
    click(doc, 'pause'); click(doc, 'leave');
    const gameBeforeCatalog = localStorage.getItem(key);
    const roundBeforeCatalog = JSON.stringify(saved().round);
    click(doc, 'catalog-open');
    check(!doc.getElementById('catalog').hidden && doc.getElementById('menu').hidden, 'Catalog opens from menu');
    check(doc.querySelectorAll('.catalog-case').length === 100, 'Catalog renders all 100 cases');
    check(new Set([...doc.querySelectorAll('.catalog-case')].map(button => button.dataset.caseId)).size === 100, 'Catalog has no repeated cases');
    for (const list of doc.querySelectorAll('.catalog-group ul')) {
      const labels = [...list.querySelectorAll('strong')].map(node => node.textContent);
      check(JSON.stringify(labels) === JSON.stringify([...labels].sort((a, b) => a.localeCompare(b, 'ru'))), 'Specialties are alphabetical inside each subgroup');
    }
    checkFonts(doc, 'Catalog');
    const searchCatalog = text => {
      doc.getElementById('catalog-search').value = text;
      doc.getElementById('catalog-search').dispatchEvent(new frame.contentWindow.Event('input'));
    };
    // Integrated catalog retains filtered-out nodes to preserve focus/listeners.
    const catalogButtons = () => [...doc.querySelectorAll('.catalog-case')].filter(node => !node.closest('[hidden]'));
    const marks = () => [...doc.querySelectorAll('.catalog-completed')].filter(node => !node.hidden);
    searchCatalog('БУХГАЛТЕРСКИЙ УЧЕТ');
    searchCatalog('МАРИЯ');
    check(catalogButtons().length === 1 && catalogButtons()[0].dataset.caseId === '72', 'Name search finds Maria in data journalism');
    searchCatalog('евдокия');
    check(catalogButtons().length === 1 && catalogButtons()[0].dataset.caseId === '51', 'Name search finds Evdokia');
    searchCatalog('БУХГАЛТЕРСКИЙ УЧЕТ');
    check(catalogButtons().length === 1 && catalogButtons()[0].dataset.caseId === '30', 'Search ignores case and ё/е');
    catalogButtons()[0].click();
    check(doc.getElementById('case-title').textContent === 'Диана, 55 лет', 'Catalog opens selected accounting case');
    check(doc.getElementById('day-score').hidden && doc.getElementById('folders').hidden, 'Practice has no day score or progress');
    check(!doc.getElementById('case-catalog').hidden, 'Practice has direct catalog return');
    click(doc, 'rules-tab'); click(doc, 'uncredited-tab');
    const practiceButtons = [...doc.querySelectorAll('.choice')];
    practiceButtons[0].click(); practiceButtons[1].click();
    check(doc.getElementById('result-dialog').open && doc.getElementById('arguments').hidden, 'Practice choice remains irreversible');
    check(doc.getElementById('next').textContent.includes('другое дело'), 'Practice result returns to catalog, not a five-case day');
    check(localStorage.getItem(key) === gameBeforeCatalog, 'Practice tabs and decisions never touch saved game');
    click(doc, 'next');
    check(doc.querySelector('.catalog-case[data-case-id="30"] .catalog-completed')?.textContent === '✓ Решено', 'Solved practice case has a checkmark');
    check(doc.getElementById('catalog-progress').textContent === 'Решено: 1 из 100', 'Catalog shows solved count');
    check(JSON.parse(localStorage.getItem(catalogKey)).completed.includes(30), 'Completion is stored separately from the game');
    catalogButtons()[0].click();
    check(doc.getElementById('result-dialog').open, 'Reopening a practice case retains its chosen argument during the session');
    click(doc, 'result-close'); click(doc, 'case-catalog');
    searchCatalog('журналист');
    check([1, 72].every(id => catalogButtons().some(node => Number(node.dataset.caseId) === id)), 'Journalism search includes both journalism specialties');
    check([...doc.querySelectorAll('.catalog-group:not([hidden])>summary')].every(node => /журналист/i.test(node.textContent)), 'Search can match a whole direction');
    searchCatalog('нет-такой-специальности');
    check(!doc.getElementById('catalog-empty').hidden && catalogButtons().length === 0, 'Catalog has an empty-search message');
    searchCatalog('');
    for (const width of [320, 1280]) {
      frame.width = width;
      for (const details of doc.querySelectorAll('.catalog-group')) details.open = true;
      void doc.documentElement.offsetWidth;
      check(doc.documentElement.scrollWidth <= width + 1, 'Expanded catalog fits screen at ' + width);
    }
    click(doc, 'catalog-menu'); click(doc, 'continue');
    check(JSON.stringify(saved().round) === roundBeforeCatalog, 'Continue restores exact original round after practice');
    click(doc, 'pause'); click(doc, 'leave');
    click(doc, 'catalog-open');
    doc.querySelector('.catalog-case').click();
    doc = await load();
    check(JSON.stringify(saved().round) === roundBeforeCatalog, 'Reload during practice restores original game without overwriting progress');
    click(doc, 'catalog-open');
    check(marks().some(node => node.closest('.catalog-case').dataset.caseId === '30'), 'Checkmark survives reload');
    const beforeReset = localStorage.getItem(key);
    click(doc, 'catalog-reset'); click(doc, 'catalog-reset-cancel');
    check(marks().some(node => node.closest('.catalog-case').dataset.caseId === '30'), 'Cancel reset preserves completion');
    click(doc, 'catalog-reset'); click(doc, 'catalog-reset-confirm');
    check(marks().length === 0 && doc.getElementById('catalog-progress').textContent === 'Решено: 0 из 100', 'Confirmed reset clears all checkmarks');
    check(localStorage.getItem(key) === beforeReset, 'Catalog reset does not change game save or record');
    doc.querySelector('.catalog-case[data-case-id="30"]').click();
    check(!doc.getElementById('arguments').hidden, 'Reset allows choosing an argument again');
    click(doc, 'case-catalog'); click(doc, 'catalog-menu');
    doc = await load(); click(doc, 'catalog-open');
    check(marks().length === 0, 'Reset persists after reload');
    const saveBeforeNext = localStorage.getItem(key);
    const progressBeforeNext = localStorage.getItem(catalogKey);
    searchCatalog('Бухгалтерия и финансы');
    const orderedIDs = catalogButtons().map(node => Number(node.dataset.caseId));
    check(orderedIDs.length === 3, 'Filtered subgroup supplies ordered navigation');
    catalogButtons()[0].click();
    click(doc, 'case-next');
    check(doc.getElementById('case-title').textContent === SeptemberCases.find(item => item.id === orderedIDs[1]).title, 'Direct next opens second visible catalog entry');
    check(localStorage.getItem(catalogKey) === progressBeforeNext, 'Skipping without answer does not mark a case solved');
    doc.querySelector('.choice').click();
    check(!doc.getElementById('result-next-case').hidden && !doc.getElementById('result-next-case').disabled, 'Result offers next case as well as catalog return');
    click(doc, 'result-next-case');
    check(doc.getElementById('case-title').textContent === SeptemberCases.find(item => item.id === orderedIDs[2]).title, 'Result next opens third entry in same filtered list');
    check(doc.getElementById('case-next').disabled, 'Last filtered case has no next transition');
    doc.querySelector('.choice').click();
    check(doc.getElementById('result-next-case').disabled, 'Last result has disabled next, no wraparound');
    click(doc, 'next');
    check(!doc.getElementById('catalog').hidden && catalogButtons().length === 3, 'Catalog return preserves search');
    check(localStorage.getItem(key) === saveBeforeNext, 'Next-case navigation leaves game save intact');
    searchCatalog('');
    const fullOrder = [...doc.querySelectorAll('.catalog-case')].map(node => Number(node.dataset.caseId));
    const boundary = [...doc.querySelector('.catalog-group').querySelectorAll('.catalog-case')].at(-1);
    const boundaryID = Number(boundary.dataset.caseId);
    const expectedNext = fullOrder[fullOrder.indexOf(boundaryID) + 1];
    boundary.click();
    if (doc.getElementById('result-dialog').open) click(doc, 'result-close');
    click(doc, 'case-next');
    check(doc.getElementById('case-title').textContent === SeptemberCases.find(item => item.id === expectedNext).title, 'Next follows catalog order across subgroup boundaries');
    click(doc, 'case-catalog');
    click(doc, 'catalog-menu');
    print('PASS: alphabetical 100-case catalog, search, single-case review, repeated visits, responsive layout and unchanged game saves.');
    localStorage.setItem(key, '{broken');
    doc = await load();
    click(doc, 'start');
    check(!doc.getElementById('play').hidden, 'Corrupt save does not block game');
    check(globalThis.SeptemberEngineTestsPassed === true, 'Engine suite completed successfully');
    print(`PASS: ${checks} browser assertions, plus 1,000 engine decisions.`);
    status.className = 'pass';
    status.textContent = 'All tests passed.';
  } catch (error) {
    status.className = 'fail';
    status.textContent = 'FAILED: ' + error.message;
    print(error.stack);
  } finally {
    // Finish the isolated fixture without a later visibility autosave.
    const doc = frame.contentDocument;
    if (doc?.getElementById('play')?.hidden === false) {
      for (const dialog of doc.querySelectorAll('dialog[open]')) dialog.close();
      click(doc, 'pause'); click(doc, 'leave');
    }
    if (original === null) localStorage.removeItem(key);
    else localStorage.setItem(key, original);
    if (originalCatalog === null) localStorage.removeItem(catalogKey);
    else localStorage.setItem(catalogKey, originalCatalog);
  }
})();
