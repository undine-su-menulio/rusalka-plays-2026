(async function () {
  'use strict';
  const log = document.getElementById('log');
  const frame = document.createElement('iframe');
  document.body.append(frame);
  let assertions = 0, context = '';
  function check(value, message) { assertions++; if (!value) throw new Error(context + ': ' + message); }
  function until(win, root, predicate) {
    if (predicate()) return Promise.resolve();
    return new Promise(resolve => {
      const observer = new win.MutationObserver(() => {
        if (predicate()) { observer.disconnect(); resolve(); }
      });
      observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    });
  }
  try {
    const base = new URL('../games/february/', location.href).href;
    const html = await (await fetch(base + 'index.html')).text();
    const startLabels = { ru: 'К первой истории →', en: 'To the first story →',
      el: 'Στην πρώτη ιστορία →', tr: 'İlk hikâyeye geç →', zh: '前往第一个故事 →' };
    for (const language of ['ru', 'en', 'el', 'tr', 'zh']) {
      for (const mode of ['normal', 'error', 'held']) {
        context = `${language}/${mode}`;
        const setup = `window.memory=new Map([['calendar-language-v1',${JSON.stringify(language)}]]);
          Object.defineProperty(window,'localStorage',{value:{getItem(key){return memory.get(key)||null},setItem(key,value){memory.set(key,value)}}});
          window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));
          window.loadGate={mode:${JSON.stringify(mode)},pending:[],release(){this.mode='normal';this.pending.splice(0).forEach(run=>run())}};
          const NativeImage=window.Image;window.Image=class extends NativeImage {
            set src(value){const run=()=>{super.src=value};
              if(loadGate.mode==='held')loadGate.pending.push(run);
              else if(loadGate.mode==='error')queueMicrotask(()=>this.onerror?.(new Event('error')));
              else run()}
            get src(){return super.src}
          };`;
        const loaded = new Promise(resolve => { frame.onload = resolve; });
        frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
        await loaded;
        const w = frame.contentWindow, d = frame.contentDocument, $ = id => d.getElementById(id);
        const ui = w.FebruaryI18n;
        check(ui.lang === language && d.documentElement.lang === language, 'initial saved language ignored');
        if (mode === 'held') {
          check($('start').disabled, 'button enabled before assets');
          check($('start').textContent === w.FebruaryText.format(ui.t('Готовим истории…')), 'loading label not localized');
          for (const target of ['zh', 'tr', 'en', 'el', 'ru', language]) {
            ui.setLanguage(target);
            check($('start').textContent === w.FebruaryText.format(ui.t('Готовим истории…')), 'language switch lost loading label');
          }
          w.loadGate.release();
        } else if (mode === 'error') {
          await until(w, d.body, () => !$('retry').hidden);
          check($('start').disabled, 'failed load permits start');
          check($('start').textContent === w.FebruaryText.format(ui.t('Материалы пока недоступны')), 'error button not localized');
          check($('load-error').textContent === w.FebruaryText.format(ui.t('Не удалось загрузить материалы. Проверьте, что папка assets находится рядом с index.html, и попробуйте ещё раз.')), 'error message not localized');
          w.loadGate.release();
          $('retry').click();
        }
        await w.ready;
        await d.fonts.ready;
        check(!$('start').disabled, 'ready button disabled');
        check($('start').textContent === w.FebruaryText.format(startLabels[language]), `wrong ready label: ${$('start').textContent}`);
        if (language !== 'ru') {
          const walker = d.createTreeWalker(d.body, w.NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const parent = node.parentElement;
            if (parent.closest('script,style,.languages,[hidden]') || !parent.getClientRects().length) continue;
            check(!/[А-Яа-яЁё]/u.test(node.nodeValue), 'Russian text on initial screen: ' + node.nodeValue);
          }
          for (const element of d.querySelectorAll('[aria-label],[title],[alt]')) {
            if (element.closest('.languages,[hidden]') || !element.getClientRects().length) continue;
            for (const attribute of ['aria-label', 'title', 'alt']) {
              check(!/[А-Яа-яЁё]/u.test(element.getAttribute(attribute) || ''), 'Russian accessible attribute: ' + attribute);
            }
          }
        }
        check($('retry').hidden && $('load-error').hidden, 'error remains after successful retry');
        check($('turkish-quote-rights').hidden === (language !== 'tr'), 'rights disclosure in wrong locale');
        check(!w.memory.has('february-seen'), 'loading consumed a story');
        $('start').click();
        check(!$('play-screen').hidden && $('welcome-screen').hidden, 'localized start button does not start');
        check(JSON.parse(w.memory.get('february-seen')).length === 1, 'start did not remember exactly one story');
        check(ui.missing.length === 0, JSON.stringify(ui.missing));
        log.textContent = `Running: ${context}; ${assertions} assertions`;
      }
    }
    log.textContent = `PASS: ${assertions} assertions; five initial saved languages; normal loading, failure/retry, switching while assets are pending; isolated storage`;
    window.testResults = { passed: true, assertions };
  } catch (error) {
    log.textContent = 'FAIL: ' + error.stack;
    window.testResults = { passed: false, assertions, error: error.message };
  }
})();
