(async function () {
  'use strict';
  const log = document.getElementById('log');
  let assertions = 0;
  function check(value, message) { assertions++; if (!value) throw new Error(message); }
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const languages = ['ru', 'en', 'el', 'tr', 'zh'];
  try {
    const base = new URL('../games/february/', location.href).href;
    const html = await (await fetch(base + 'index.html')).text();
    for (const width of [320, 390, 768, 1100]) {
      frame.style.width = width + 'px'; frame.style.height = '844px';
      const setup = `window.memory=new Map();Object.defineProperty(window,'localStorage',{value:{
        getItem(key){return memory.get(key)||null},setItem(key,value){memory.set(key,value)}}});
        window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));`;
      const loaded = new Promise(resolve => { frame.onload = resolve; });
      frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
      await loaded;
      const win = frame.contentWindow, doc = frame.contentDocument;
      await win.ready; await doc.fonts.ready;
      const ui = win.FebruaryI18n;
      const get = id => doc.getElementById(id);
      const seen = () => win.memory.get('february-seen');
      function noRussian() {
        const contextLabel = win.getComputedStyle(get('gospel-context'), '::before').content;
        const contextLabels = { ru: 'Контекст. ', en: 'Context. ', el: 'Πλαίσιο. ', tr: 'Bağlam. ', zh: '背景。' };
        check(contextLabel === JSON.stringify(contextLabels[ui.lang]), `${ui.lang}: wrong CSS context label: ${contextLabel}`);
        if (ui.lang === 'ru') return;
        const walker = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const parent = node.parentElement;
          if (parent.closest('script,style,.languages,[hidden]') || !parent.getClientRects().length) continue;
          check(!/[А-Яа-яЁё]/u.test(node.nodeValue), `${width}/${ui.lang}: visible Russian: ${node.nodeValue}`);
        }
      }
      function switchTo(language) {
        const before = seen();
        doc.querySelector(`.languages button[data-language="${language}"]`).click();
        check(ui.lang === language && doc.documentElement.lang === language, 'Language not applied');
        check(seen() === before, 'Language switch consumed a story');
        check(get('turkish-quote-rights').hidden === (language !== 'tr'), 'Rights notice visible in wrong language');
        if (language === 'tr') get('turkish-quote-rights').open = true;
        else check(!get('turkish-quote-rights').open, 'Rights disclosure not closed when leaving Turkish');
        check(doc.querySelector('.brand').href.endsWith(`index${language === 'ru' ? '' : '.' + language}.html`), 'Wrong home link');
      }
      for (const language of languages) {
        switchTo(language); noRussian();
        check([...doc.querySelectorAll('.languages button')].map(button => button.lang).join(',') === languages.join(','), 'Language order changed');
        for (const original of win.FEBRUARY_DATA.cards) {
          const copy = ui.card(original);
          check(copy.id === original.id && copy.character_id === original.character_id, 'Card identity changed');
          check(copy.gospel.reference === original.gospel.reference, 'Reference changed');
          check(copy.answers.map(answer => answer.kind).join() === original.answers.map(answer => answer.kind).join(), 'Answer kinds changed');
          if (language !== 'ru') {
            check(copy.gospel.text === win.FEBRUARY_GOSPEL_TRANSLATIONS[original.gospel.reference][language].text, 'Published quotation changed');
            check(copy.situation === win.FEBRUARY_NARRATIVES[language][original.id].situation, 'Wrong narrative');
          }
        }
      }
      switchTo('ru');
      get('start').click();
      for (let story = 0; story < 5; story++) {
        const id = JSON.parse(seen()).at(-1);
        const original = win.FEBRUARY_DATA.cards.find(card => card.id === id);
        const sprite = get('character').src;
        let order = null;
        for (const language of languages) {
          switchTo(language);
          const copy = ui.card(original);
          check(get('story-title').textContent === win.FebruaryText.format(copy.title), 'Question title not retranslated');
          const kinds = [...get('answers').children].map(button => copy.answers.find(answer =>
            win.FebruaryText.format(answer.text) === button.querySelector('span').textContent)?.kind);
          check(kinds.every(Boolean), 'Unknown answer text');
          if (!order) order = kinds.join();
          check(order === kinds.join(), 'Switch shuffled answer order');
          check(get('character').src === sprite, 'Switch changed character');
          noRussian();
        }
        if (story === 0) {
          get('pause').click();
          for (const language of languages) {
            switchTo(language);
            check(!get('pause-overlay').hidden && get('play-screen').inert, 'Language switch lost pause');
            noRussian();
          }
          get('resume').click();
          check(get('pause-overlay').hidden && !get('play-screen').inert, 'Pause did not resume');
        }
        get('answers').firstElementChild.click();
        for (const language of languages) {
          switchTo(language);
          check(!get('reflection').hidden && get('decision-deck').hidden, 'Switch lost reflection');
          check(get('gospel-reference').textContent === win.FebruaryText.format(ui.card(original).gospel.label), 'Quotation label not retranslated');
          noRussian();
        }
        switchTo('ru');
        let pages = 0;
        while (get('next').textContent === ui.t('Продолжить →') && pages++ < 100) get('next').click();
        check(pages < 100, 'Pagination stuck');
        get('next').click();
      }
      check(!get('finish-panel').hidden, 'Five answers did not finish round');
      const picture = get('arrival-image').src;
      for (const language of languages) {
        switchTo(language);
        check(get('arrival-image').src === picture, 'Switch changed interior');
        check(doc.querySelectorAll('.result-decisions li').length === 5, 'Switch lost decisions');
        noRussian();
      }
      check(ui.missing.length === 0, JSON.stringify(ui.missing));
      check(!get('turkish-quote-rights').open, 'Hidden Turkish disclosure remained open');
      log.textContent = `PASS at ${width}px; ${assertions} assertions so far`;
    }
    log.textContent = `PASS: ${assertions} assertions; all 100 story projections, five languages, question/reflection/results switching, Turkish-only rights, isolated history`;
    window.testResults = { passed: true, assertions };
  } catch (error) {
    log.textContent = 'FAIL: ' + error.stack;
    window.testResults = { passed: false, assertions, error: error.message };
  }
})();
