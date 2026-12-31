/* Display bindings only. Original IDs, portraits, engine state and saves stay Russian. */
(() => {
  'use strict';
  const labels = SeptemberInterface.create({rows: SeptemberInterfaceRows});
  const content = SeptemberPresentation.create({cases: Array.isArray(globalThis.SeptemberCases) ? SeptemberCases : [], translations: SeptemberCaseTranslations,
    catalog: globalThis.SeptemberCatalog || [], catalogTranslations: SeptemberCatalogTranslations});
  const ui = GameText.create({month: 'september', title: 'Сентябрь · Право на баллы', dictionaries: labels.dictionaries});
  const custom = new Map();
  let scrollSnapshot = null;
  function rememberScroll() {
    scrollSnapshot = {left: scrollX, top: scrollY, elements: [...document.querySelectorAll('body *')]
      .filter(element => element.scrollTop || element.scrollLeft)
      .map(element => [element, element.scrollLeft, element.scrollTop])};
  }
  document.addEventListener('click', event => {
    if (event.target.closest('.languages button[data-language]')) rememberScroll();
  }, true);
  function sync() { labels.setLanguage(ui.lang); content.setLanguage(ui.lang); }
  function bind(element, callback) {
    if (typeof element === 'string') element = document.getElementById(element);
    ui.bind(element, () => { sync(); return callback(); });
  }
  function customBinding(element, key, render) {
    let bindings = custom.get(element);
    if (!bindings) { bindings = new Map(); custom.set(element, bindings); }
    bindings.set(key, render);
    sync(); render();
  }
  function attr(element, name, callback) {
    if (typeof element === 'string') element = document.getElementById(element);
    customBinding(element, name, () => element.setAttribute(name, callback()));
  }
  function lead(element, callback, kind) {
    const strong = document.createElement('strong'), tail = document.createTextNode('');
    element.append(strong, tail);
    customBinding(element, 'lead', () => {
      const value = callback();
      const stop = value.search(kind === 'choice' ? /[:：]/ : ui.lang === 'ru' ? /[,.;]/ : /[,.;:，。；：]/);
      const end = stop < 0 ? value.length : stop;
      strong.hidden = kind === 'choice' && stop < 0;
      strong.textContent = strong.hidden ? '' : value.slice(0, end);
      tail.nodeValue = strong.hidden ? value : value.slice(end);
    });
  }
  function refresh() {
    sync();
    for (const [element, bindings] of custom) {
      if (!element.isConnected) { custom.delete(element); continue; }
      for (const render of bindings.values()) render();
    }
    const snapshot = scrollSnapshot;
    scrollSnapshot = null;
    if (snapshot) requestAnimationFrame(() => {
      for (const [element, left, top] of snapshot.elements) if (element.isConnected) element.scrollTo({left, top, behavior: 'instant'});
      window.scrollTo({left: snapshot.left, top: snapshot.top, behavior: 'instant'});
    });
  }
  window.addEventListener('september-language-change', refresh);
  sync();
  window.SeptemberI18n = Object.freeze({bind, attr, lead, content,
    text: ui.text, t: ui.t,
    setLanguage(code) { rememberScroll(); ui.setLanguage(code); },
    admitted(count) { sync(); return labels.admitted(count); },
    letter(position) { sync(); return labels.letter(position); },
    capitalize(value) { return value[0].toLocaleUpperCase(ui.lang) + value.slice(1); },
    remark(value) {
      return value.replace(/\p{L}/u, letter => letter.toLocaleUpperCase(ui.lang)).replace(/[.。]*$/u, ui.lang === 'zh' ? '。' : '.');
    },
    get lang() { return ui.lang; },
    get missing() { return [...ui.missing, ...labels.missing, ...content.missing]; }
  });
})();
