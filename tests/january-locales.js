(async () => {
  'use strict';
  const log = document.getElementById('log'), languages = ['ru', 'en', 'el', 'tr', 'zh'];
  let checks = 0, frame;
  const check = (value, message) => { checks++; if (!value) throw new Error(message); };
  const base = new URL('../games/january/', location.href).href;
  const originalStorage = Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)]);
  // Loading readiness is a DOM transition, not an animation. The desktop browser
  // may suspend frame callbacks even after the retry has enabled the start button.
  function waitForReady(doc) {
    const ready = () => !doc.getElementById('start').disabled || !doc.getElementById('load-error').hidden;
    if (ready()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (ready()) { observer.disconnect(); clearTimeout(timeout); resolve(); }
      });
      const timeout = setTimeout(() => { observer.disconnect(); reject(new Error('Loading did not reach ready/error state')); }, 10000);
      observer.observe(doc.documentElement, {subtree:true,attributes:true,childList:true});
    });
  }
  try {
    const [html, source] = await Promise.all(['index.html', 'game.js'].map(file => fetch(base + file).then(r => r.text())));
    const instrumented = source.replaceAll('requestAnimationFrame(frame);', '')
      .replace('const data = window.JANUARY_QUOTES;', 'const data = window.testMissingData ? null : window.JANUARY_QUOTES;')
      .replace(/\}\)\(\);\s*$/, 'window.testGame = {advance, snapshot: () => ({state,phase,phaseTime,passed,mistakes,order:[...order],id:current?.id}), current: () => current}; })();');
    const scriptURL = URL.createObjectURL(new Blob([instrumented], {type:'text/javascript'}));
    async function fixture(language, fail = false) {
      frame?.remove(); frame = document.createElement('iframe'); frame.width = 1280; frame.height = 900;
      const boot = `window.testMemory=new Map([['calendar-language-v1',${JSON.stringify(language)}]]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.testMemory.get(k)??null,setItem:(k,v)=>window.testMemory.set(k,String(v))}});window.testMissingData=${fail};`;
      const loaded = new Promise(resolve => { frame.onload = resolve; });
      frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${boot}<\/script>`)
        .replace(/<script src="game\.js[^>]*><\/script>/, `<script defer src="${scriptURL}"><\/script>`);
      document.body.append(frame); await loaded;
      const win = frame.contentWindow, doc = frame.contentDocument;
      await waitForReady(doc);
      await doc.fonts.ready;
      check(Boolean(win.testGame), 'Game initialises');
      return {win,doc,get:id=>doc.getElementById(id),ui:win.JanuaryI18n};
    }
    function noRussian(doc, language) {
      if (language === 'ru') return;
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.parentElement.getClientRects().length || node.parentElement.closest('[translate="no"],.languages,script,style')) continue;
        const value = node.parentElement.id === 'announcement' ? node.nodeValue.replace(doc.getElementById('quote-text').textContent, '') : node.nodeValue;
        check(!/[А-Яа-яЁё]/.test(value), `No Russian interface text in ${language}: ${value}`);
      }
      for (const element of doc.querySelectorAll('[aria-label],[title],[alt]')) {
        if (element.closest('[translate="no"]')) continue;
        for (const name of ['aria-label','title','alt']) check(!/[А-Яа-яЁё]/.test(element.getAttribute(name)||''), `Translated ${name} in ${language}`);
      }
    }
    for (const initial of languages) {
      const {win,doc,get,ui} = await fixture(initial);
      check(doc.documentElement.lang === initial, `Saved initial language ${initial}`);
      check(!get('start').disabled, `Ready start ${initial}`);
      const raw = JSON.stringify(win.JANUARY_QUOTES);
      const originalLetter = (() => { ui.setLanguage('ru'); return get('letter-text').innerHTML; })();
      const entries = Object.entries(win.JANUARY_LITERATURE.quotes);
      check(entries.length === 197, 'All 197 playable original quote IDs are translated');
      const playable = win.JANUARY_QUOTES.quotes.filter(q => q.pool === 'short' && q.readingSeconds <= 10 && q.text.length <= 190 && q.text.split('\n').length <= 4);
      check(playable.length === 197 && playable.every(q => win.JANUARY_LITERATURE.quotes[q.id]), 'Complete original playable bank is covered');
      check(win.JANUARY_QUOTES.quotes.filter(q => !win.JANUARY_LITERATURE.quotes[q.id]).length === 53, 'Reserved originals are not added to the translated playable deck');
      const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
      for (const [language, dictionary] of Object.entries(win.JANUARY_TRANSLATIONS)) {
        check(Object.keys(dictionary).length === 80, `Complete interface ${language}`);
        for (const [key, value] of Object.entries(dictionary)) {
          check(typeof value === 'string' && value.trim().length > 0, `Nonempty interface ${language}/${key}`);
          check(placeholders(value) === placeholders(key), `Preserved placeholders ${language}/${key}`);
        }
      }
      for (const [id, translations] of entries) {
        const original = win.JANUARY_QUOTES.quotes.find(q => q.id === id);
        check(Boolean(original), `Known original ${id}`);
        check(original.pool === 'short' && original.readingSeconds <= 10 && original.text.length <= 190 && original.text.split('\n').length <= 4, `Playable original ${id}`);
        check(Object.keys(translations).sort().join(',') === 'el,en,tr,zh', `Four translation languages ${id}`);
        for (const language of languages.slice(1)) check(typeof translations[language] === 'string' && translations[language].trim().length > 0, `Nonempty quotation ${id}/${language}`);
      }
      for (const language of languages) {
        ui.setLanguage(language); await doc.fonts.ready;
        for (const [id, translations] of entries) {
          const original = win.JANUARY_QUOTES.quotes.find(q => q.id === id);
          check(ui.quote(original) === (language === 'ru' ? original.displayText || original.text : translations[language]), `Projection ${id}/${language}`);
          check(ui.quoteLanguage(original) === language, `Quote language ${id}/${language}`);
        }
        check(ui.missing.length === 0, `No dictionary gaps: ${ui.missing.join('; ')}`);
        check(get('letter-text').lang === language, `Letter language ${language}`);
        for (const [selector,source] of [
          ['#start-screen .localization-notice','Все игровые цитаты переведены для игры, а не взяты из опубликованных переводов.'],
          ['.letter .localization-notice','Перевод фрагмента подготовлен для игры, а не взят из опубликованного перевода.']
        ]) {
          const notice=doc.querySelector(selector);
          check(notice.hidden === (language === 'ru'), `Translation disclosure visibility: ${language}/${selector}`);
          check(notice.textContent === ui.t(source), `Translation disclosure text: ${language}/${selector}`);
        }
        if (language === 'ru') check(get('letter-text').innerHTML === originalLetter, 'Exact Russian letter markup restored');
        const untranslated = win.JANUARY_QUOTES.quotes.find(quote => !win.JANUARY_LITERATURE.quotes[quote.id]);
        check(ui.quote(untranslated) === (untranslated.displayText || untranslated.text) && ui.quoteLanguage(untranslated) === 'ru', 'Untranslated excerpt remains explicitly Russian');
        for (const width of [320,375,797,1024,1280]) {
          frame.width = width; void doc.documentElement.offsetWidth;
          check(doc.documentElement.scrollWidth <= width + 1, `No horizontal page overflow ${language}/${width}`);
          for (const element of doc.querySelectorAll('.page-header button,.page-header .brand,.page-header .chapter,.book-title,.book-author')) {
            check(element.scrollWidth <= element.clientWidth + 1, `Control/title fits ${language}/${width}: ${element.textContent}`);
          }
        }
        noRussian(doc,language);
      }
      frame.width = 797; ui.setLanguage(initial); await doc.fonts.ready;
      get('start').click(); win.testGame.advance(2);
      check(win.testGame.snapshot().phase === 'question', 'Question reached');
      const snapshot = JSON.stringify(win.testGame.snapshot()), history = win.testMemory.get('january-quote-history-v1');
      // Render every translated excerpt in the real question box without drawing cards.
      for (const language of languages) {
        ui.setLanguage(language); await doc.fonts.ready;
        for (const width of [320,375,797,1024,1280]) {
          frame.width = width;
          for (const [id] of entries) {
            const original = win.JANUARY_QUOTES.quotes.find(q => q.id === id);
            get('quote-text').textContent = ui.quote(original).replace(/\s*\n\s*/g,' ');
            get('quote-text').lang = ui.quoteLanguage(original);
            check(get('quote-text').clientWidth > 0, `Quotation is rendered ${id}/${language}/${width}`);
            check(get('quote-text').scrollWidth <= get('quote-text').clientWidth + 1, `Quotation wraps horizontally ${id}/${language}/${width}`);
          }
        }
      }
      frame.width = 797;
      for (const language of languages) {
        ui.setLanguage(language); await doc.fonts.ready;
        check(JSON.stringify(win.testGame.snapshot()) === snapshot, 'Question state/order/clock preserved');
        check(win.testMemory.get('january-quote-history-v1') === history, 'Language switch never consumes quotation history');
        check(get('quote-text').textContent === ui.quote(win.testGame.current()).replace(/\s*\n\s*/g,' '), 'Current quotation reprojects without selection');
        if (language === 'ru') check(get('announcement').textContent.includes(win.testGame.current().text), 'Original Russian accessible quotation preserved');
        noRussian(doc,language);
      }
      doc.querySelector(`.book:not([data-work="${win.testGame.current().workId}"])`).click();
      const wrong = JSON.stringify(win.testGame.snapshot());
      for (const language of languages) {
        ui.setLanguage(language);
        check(JSON.stringify(win.testGame.snapshot()) === wrong, 'Wrong-answer delay and state preserved');
        noRussian(doc,language);
      }
      get('pause').click();
      for (const language of languages) { ui.setLanguage(language); check(!get('pause-screen').hidden, 'Pause survives language switch'); noRussian(doc,language); }
      // Restart from a wrong-answer pause, then change language before the next draw.
      get('pause-restart').click(); ui.setLanguage('zh');
      check(win.testGame.snapshot().phase === 'approach' && ui.missing.length === 0, 'No stale current-card bindings on restart');
      for (let stop=0; stop<10; stop++) {
        for (let i=0;i<6 && win.testGame.snapshot().phase !== 'question';i++) win.testGame.advance(100);
        doc.querySelector(`.book[data-work="${win.testGame.current().workId}"]`).click();
      }
      for (let i=0;i<4;i++) win.testGame.advance(100);
      check(!get('letter-screen').hidden, 'Real ten-stop finish');
      for (const language of languages) { ui.setLanguage(language); check(!get('letter-screen').hidden, 'Finish preserved'); noRussian(doc,language); }
      check(JSON.stringify(win.JANUARY_QUOTES) === raw, 'Original quotation bank unchanged');
      log.textContent = `Running: ${initial} passed; ${checks} assertions`;
    }
    const {win,doc,get,ui} = await fixture('zh',true);
    check(!get('load-error').hidden && get('start').disabled, 'Missing-data failure shown');
    for (const language of languages) { ui.setLanguage(language); noRussian(doc,language); check(ui.missing.length === 0, 'Translated loading error'); }
    win.testMissingData = false; get('retry').click();
    await waitForReady(doc);
    check(!get('start').disabled, 'Retry succeeds');
    check(JSON.stringify(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])) === JSON.stringify(originalStorage), 'No real player storage writes');
    URL.revokeObjectURL(scriptURL); frame.remove();
    log.textContent = `PASS: ${checks} assertions; five languages and viewport widths; all 197 playable quotation projections; 53 reserved originals excluded; translation disclosures; original bank, history, pause, errors/retry and real finish; isolated storage. Automated checks do not certify literary quality.`;
  } catch (error) { log.textContent = `FAILED: ${error.stack}`; }
})();
