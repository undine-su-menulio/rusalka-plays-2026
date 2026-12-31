/* Visible foreground tests with isolated storage before every game script. */
(async () => {
  'use strict';
  const log = document.getElementById('log'), status = document.getElementById('status');
  const key = 'september-right-to-points-v1', catalogKey = 'september-catalog-progress-v1';
  let checks = 0, doc, win, values;
  const check = (value, message) => { checks++; if (!value) throw Error(message); };
  const print = message => { log.textContent += message + '\n'; };
  const frame = document.createElement('iframe'); frame.title = 'Isolated September game'; document.body.append(frame);
  const html = await (await fetch('../index.html', {cache: 'no-store'})).text();
  const base = new URL('../index.html', location.href).href;
  const get = id => doc.getElementById(id);
  const click = id => get(id).click();
  const saved = () => JSON.parse(values.get(key));
  const tick = () => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
  async function load({language = 'ru', store = new Map(), deny = false, width = 1280} = {}) {
    values = store; values.set('calendar-language-v1', language);
    window.SeptemberFixture = {values, deny}; frame.width = width; frame.height = 900;
    await new Promise(resolve => {
      frame.onload = () => { if (frame.contentWindow.SeptemberI18n) resolve(); };
      frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script src="tests/integration-fixture.js?v=1"><\/script>`)
        .replace('<script src="i18n.js', '<script src="tests/integration-spies.js?v=1" defer><\/script><script src="i18n.js');
    });
    win = frame.contentWindow; doc = frame.contentDocument;
    status.textContent = 'Running: waiting for game fonts…';
    await doc.fonts.ready;
    status.textContent = 'Running: waiting for game paint…';
    await tick();
    status.textContent = 'Running: checking live language bindings…';
    check(!get('start').disabled, 'Game initialized');
    check(win.SeptemberStats.errors.length === 0, 'No iframe exceptions: ' + win.SeptemberStats.errors.join('; '));
    check(!doc.querySelector('audio,video'), 'No music or media added');
    const ids = [...doc.querySelectorAll('[id]')].map(element => element.id);
    check(ids.length === new Set(ids).size, 'Language controls retain unique IDs');
  }
  function state() {
    const stats = win.SeptemberStats;
    return JSON.stringify({day: values.get(key), catalog: values.get(catalogKey),
      writes: stats.writes.filter(value => [key, catalogKey].includes(value)),
      reads: stats.reads.filter(value => [key, catalogKey].includes(value)), engine: stats.engine,
      random: stats.random, rounds: [...stats.rounds]});
  }
  async function language(code) {
    const before = state();
    const nodes = [...doc.querySelectorAll('.choice,.document-text,.review-item,.catalog-case,.catalog-group')];
    const portrait = get('portrait').getAttribute('src');
    const active = doc.activeElement;
    const dialogs = [...doc.querySelectorAll('dialog[open]')].map(node => node.id).join('|');
    const tabs = ['credited-tab', 'uncredited-tab', 'commission-tab', 'rules-tab'].map(id => get(id).outerHTML.replace(/>[^<]*</g, '><')).join('|');
    win.SeptemberI18n.setLanguage(code); await tick();
    check(doc.documentElement.lang === code, 'Language applied: ' + code);
    check(state() === before, 'Switch preserves all round objects, game saves, engine calls and randomness: ' + code);
    check(nodes.every(node => node.isConnected), 'Switch preserves existing game and catalog nodes');
    check(get('portrait').getAttribute('src') === portrait, 'Original portrait source retained');
    check([...doc.querySelectorAll('dialog[open]')].map(node => node.id).join('|') === dialogs, 'Open modal unchanged');
    check(doc.activeElement === active, 'Focus preserved during programmatic switch');
    check(['credited-tab', 'uncredited-tab', 'commission-tab', 'rules-tab'].map(id => get(id).outerHTML.replace(/>[^<]*</g, '><')).join('|') === tabs, 'Tab selection and keyboard states unchanged');
    check(win.SeptemberI18n.missing.length === 0, 'No text fallbacks: ' + win.SeptemberI18n.missing.join('; '));
    check(win.SeptemberStats.errors.length === 0, 'No iframe errors');
    check(doc.querySelector('a.brand').getAttribute('href') === `../../index${code === 'ru' ? '' : '.' + code}.html`, 'Brand links to correct homepage');
    const headerCodes = [...doc.querySelectorAll('.page-header .languages button')].map(button => button.dataset.language).join(',');
    check(headerCodes === 'ru,en,el,tr,zh', 'Required language order');
  }
  function currentCase(id) {
    const item = win.SeptemberCases.find(item => item.id === id), content = win.SeptemberI18n.content;
    check(get('case-title').textContent === content.title(id), 'Localized applicant title: ' + id);
    check(get('portrait').getAttribute('src') === win.SeptemberEngine.portraitSource(item,
      [...win.SeptemberStats.rounds].find(round => round.ids[round.index] === id && round.index < 5)?.portraits[
        [...win.SeptemberStats.rounds].find(round => round.ids[round.index] === id && round.index < 5)?.index]), 'Portrait is based on original applicant');
    for (const group of ['credited', 'uncredited']) {
      const entries = [...get(group).querySelectorAll('.document-text')];
      check(entries.length === item[group].length, 'Every document retained');
      for (const element of entries) {
        const expected = content.field(id, group, Number(element.dataset.documentIndex));
        check(element.textContent === expected, 'Exact document by original index');
        const stop = expected.search(win.SeptemberI18n.lang === 'ru' ? /[,.;]/ : /[,.;:，。；：]/);
        check(element.querySelector('strong').textContent === expected.slice(0, stop < 0 ? expected.length : stop), 'Localized bold document lead');
      }
    }
    for (const element of get('choices').querySelectorAll('.choice')) {
      const choiceID = Number(element.dataset.choiceId);
      const text = element.querySelector('.choice-text');
      const expected = content.choice(id, choiceID, 'text');
      check(text.childNodes[0].textContent + text.childNodes[1].textContent === expected, 'Exact choice by original choice ID');
      const colon = expected.search(/[:：]/);
      check(text.querySelector('strong').textContent === (colon < 0 ? '' : expected.slice(0, colon)), 'Localized choice lead');
    }
    for (const element of get('rule').children) check(element.textContent === content.field(id, 'ruleBullets', Number(element.dataset.textIndex)), 'Exact shuffled rule by index');
    for (const element of get('criticisms').children) check(element.textContent === win.SeptemberI18n.remark(content.field(id, 'criticisms', Number(element.dataset.textIndex))), 'Exact committee comment');
  }
  function chooseDelta(id, delta) {
    const item = win.SeptemberCases.find(item => item.id === id);
    const choice = item.choices.find(choice => choice.delta === delta);
    doc.querySelector(`#choices [data-choice-id="${choice.id}"]`).click();
    check(get('result-dialog').open, 'Result modal opens after choosing');
    check(Number(get('verdict-delta').textContent.replace('−', '-')) === delta, 'Original scoring delta');
    return choice;
  }
  function catalogIDs() {
    return [...get('catalog-groups').querySelectorAll('.catalog-case')]
      .filter(button => !button.closest('[hidden]')).map(button => Number(button.dataset.caseId));
  }
  function visibleRussian() {
    const walker = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT), found = [];
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script,style,noscript,.languages') || !parent.getClientRects().length) continue;
      if (/[А-Яа-яЁё]/.test(node.nodeValue)) found.push(node.nodeValue.trim());
    }
    return found;
  }
  try {
    await load();
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
      await language(code);
      if (code !== 'ru') check(visibleRussian().length === 0, 'No visible Russian on welcome screen: ' + visibleRussian().join('; '));
    }
    click('start');
    const firstID = saved().round.ids[0];
    click('uncredited-tab'); click('rules-tab');
    get('portfolio-pages').scrollTop = 35; get('note-window').scrollTop = 20;
    const portfolioScroll = get('portfolio-pages').scrollTop;
    get('uncredited-tab').focus();
    await language('en'); currentCase(firstID);
    await language('ru');
    check(Math.abs(get('portfolio-pages').scrollTop - portfolioScroll) <= 1, 'Portfolio scroll restored after round trip');
    for (const code of ['el', 'tr', 'zh', 'ru']) { await language(code); currentCase(firstID); }
    for (const id of ['pause', 'play-rules']) {
      click(id);
      for (const code of ['en', 'el', 'tr', 'zh', 'ru']) await language(code);
      check(doc.querySelector('dialog[open] .languages'), 'Language controls reachable inside modal');
      doc.querySelector('dialog[open]').close();
    }
    const selected = chooseDelta(firstID, 2);
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
      await language(code);
      check(get('verdict-selected').textContent === win.SeptemberI18n.content.choice(firstID, selected.id, 'text'), 'Selected argument translated by ID');
      check(get('verdict-text').textContent === win.SeptemberI18n.content.choice(firstID, selected.id, 'verdict'), 'Verdict translated by ID');
    }
    const chosenState = state();
    doc.querySelector('#choices .choice').click();
    check(state() === chosenState, 'Answer remains final');
    click('next');
    for (const delta of [0, -2, 2, 2]) {
      const current = saved().round, id = current.ids[current.index];
      chooseDelta(id, delta); click('next');
    }
    check(saved().round.index === 5 && saved().best === 4, 'Original clamp-at-zero scoring and best score');
    check(get('end-score').textContent === '4', 'End score unchanged');
    click('review-toggle');
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
      await language(code);
      check(!get('review').hidden && get('review-toggle').getAttribute('aria-expanded') === 'true', 'Review stays expanded');
      check(get('end-message').textContent === win.SeptemberI18n.admitted(3), 'Admission narrative uses three +2 outcomes, not game score');
      if (code !== 'ru') check(visibleRussian().length === 0, 'No visible Russian in end/review');
    }
    print('PASS: menu/day/answers, both document and note tabs, pause/rules/result modals, end/review; state and node identity across five languages.');

    const daySave = values.get(key);
    click('end-menu'); click('catalog-open');
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
      const group = doc.querySelector('.catalog-group:not([hidden])'); group.open = true;
      await language(code);
      check(group.open, 'Open catalog group preserved');
      check(JSON.stringify(catalogIDs()) === JSON.stringify(win.SeptemberI18n.content.catalogView().flatMap(group => group.sections.flatMap(section => section.ids))), 'Localized catalog order');
    }
    const search = get('catalog-search');
    search.value = 'ΜΙΧΑΗΛ'; search.dispatchEvent(new win.Event('input'));
    await language('el');
    check(search.value === 'ΜΙΧΑΗΛ' && catalogIDs().includes(94), 'Greek search survives switch and folds tonos');
    search.value = ''; search.dispatchEvent(new win.Event('input'));
    const navigation = catalogIDs();
    doc.querySelector(`[data-case-id="${navigation[0]}"]`).click();
    for (const code of ['en', 'tr', 'zh', 'ru']) await language(code);
    click('case-next');
    check(get('case-number').textContent === '№ ' + String(navigation[1]).padStart(3, '0'), 'Practice next order frozen while switching languages');
    click('case-catalog');
    for (let id = 1; id <= 100; id++) {
      doc.querySelector(`[data-case-id="${id}"]`).click();
      for (const code of ['en', 'el', 'tr', 'zh', 'ru']) { await language(code); currentCase(id); }
      if (id % 25 === 0) {
        chooseDelta(id, id === 25 ? -2 : id === 50 ? 0 : 2);
        await language('zh');
        click('result-close');
      }
      click('case-catalog');
      check(values.get(key) === daySave, 'Practice never writes day/best/seen: ' + id);
    }
    check(JSON.parse(values.get(catalogKey)).completed.length === 4, 'Practice completion independent of correctness');
    click('catalog-reset');
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) await language(code);
    click('catalog-reset-confirm');
    check(JSON.parse(values.get(catalogKey)).completed.length === 0 && values.get(key) === daySave, 'Reset practice only');
    print('PASS: all 100 practice cases × five languages, every document/rule/comment/choice by original ID/index, exact leads, original portraits, catalog search/sort/open groups and independent progress.');

    const resumed = values;
    await load({store: resumed, language: 'tr'}); click('continue');
    check(!get('end').hidden && get('end-score').textContent === '4', 'Completed save resumes in another language');
    const makeSave = (answers = [], legacy = false) => {
      const ids = legacy ? [30, 66, 1, 2, 3] : [1, 2, 3, 4, 5];
      const migrated = legacy ? [66, 30, 1, 2, 3] : ids;
      const round = {version: 1, ids, orders: ids.map(() => [2, 0, 1]),
        portraits: migrated.map(id => win.SeptemberCases.find(item => item.id === id).portraits[0]), answers, index: 0};
      if (!legacy) round.shown = [1];
      return JSON.stringify({version: 1, ...(legacy ? {} : {dataRevision: 1}), round, best: 6, seen: legacy ? [30] : [1]});
    };
    for (const answered of [false, true]) {
      const seed = new Map([[key, makeSave(answered ? [1] : [])]]);
      await load({store: seed, language: 'el'}); click('continue');
      const round = saved().round;
      check(round.ids.join(',') === '1,2,3,4,5' && round.orders[0].join(',') === '2,0,1', 'Old save original IDs/orders retained');
      check(round.answers.length === (answered ? 1 : 0) && saved().best === 6, 'Old save answer and best retained');
      for (const code of ['en', 'el', 'tr', 'zh', 'ru']) await language(code);
      if (answered) check(get('result-dialog').open, 'Answered save resumes with result modal');
    }
    const legacy = new Map([[key, makeSave([], true)]]);
    await load({store: legacy, language: 'zh'}); click('continue');
    check(saved().round.ids.join(',') === '66,30,1,2,3', 'Original legacy 30/66 migration retained');
    check(saved().round.shown.includes(66) && saved().seen.includes(66), 'Legacy shown/history migration retained');
    await language('en'); await language('ru');
    print('PASS: completed, pending and answered saves; legacy 30/66 and shown/history migration; locale changes do not write game state.');

    await load({deny: true});
    for (const code of ['en', 'el', 'tr', 'zh', 'ru']) await language(code);
    check(!get('storage-notice').hidden, 'Storage denial disclosed');
    click('start');
    chooseDelta(Number(get('case-number').textContent.match(/\d+/)[0]), 2);
    await language('zh'); click('next');
    check(!get('play').hidden, 'Day playable without storage');
    click('pause'); click('leave'); click('catalog-open');
    check(!get('catalog-storage-notice').hidden, 'Catalog storage denial disclosed');
    doc.querySelector('[data-case-id="96"]').click(); chooseDelta(96, -2); await language('tr'); click('next');
    check(!get('catalog').hidden, 'Practice playable without storage');
    print('PASS: storage-denied day, results, pause, practice and language changes remain functional.');

    await load();
    const displayed = new Set();
    click('start');
    for (let day = 0; day < 20; day++) {
      for (let index = 0; index < 5; index++) {
        const round = saved().round, id = round.ids[round.index];
        check(!displayed.has(id), 'No repeats before all 100 cases displayed'); displayed.add(id);
        chooseDelta(id, 2); click('next');
      }
      if (day < 19) click('restart');
    }
    check(displayed.size === 100 && saved().seen.length === 100, 'Complete persisted 100-case cycle');
    const cycleStore = values;
    await load({store: cycleStore, language: 'en'}); click('continue'); click('restart');
    check(saved().seen.length === 1, 'Next cycle starts only after full collection, including reload');
    print('PASS: 20 working days cover 100 unique cases; persisted history crosses reload and resets only at exhaustion.');

    for (const width of [390, 1280]) {
      await load({width});
      for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
        await language(code);
        check(doc.documentElement.scrollWidth <= width + 1, 'No horizontal overflow on welcome: ' + width + '/' + code);
      }
      click('start');
      for (const code of ['en', 'el', 'tr', 'zh', 'ru']) {
        await language(code);
        check(doc.documentElement.scrollWidth <= width + 1, 'No horizontal overflow in dossier: ' + width + '/' + code);
      }
    }
    status.textContent = `PASS: ${checks} live localization assertions; isolated storage, frozen source data; no player saves accessed. Visual acceptance and registration remain separate.`;
    print(status.textContent);
  } catch (error) {
    status.textContent = `FAIL after ${checks} assertions: ${error.stack}`;
    print(status.textContent); console.error(error);
  }
})();
