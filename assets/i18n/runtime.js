/* Shared language preferences. No network services; no gameplay/storage migration. */
(() => {
  'use strict';
  const codes = ['ru', 'en', 'el', 'tr', 'zh'];
  const names = {ru:'Русский', en:'English', el:'Ελληνικά', tr:'Türkçe', zh:'中文'};
  const labels = {ru:'Язык игры', en:'Game language', el:'Γλώσσα παιχνιδιού', tr:'Oyun dili', zh:'游戏语言'};
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Optional. */ } };
  function initial(month) {
    const requested = new URLSearchParams(location.search).get('lang');
    return [requested, read('calendar-language-v1'), read(`${month}-language-v1`), read(`${month}-language`), 'ru'].find(code => codes.includes(code));
  }
  function controls(priority = 'en') {
    const order = ['ru', priority, ...codes.filter(code => code !== 'ru' && code !== priority)];
    document.querySelectorAll('.languages').forEach(group => {
      group.replaceChildren(...order.map(code => {
        const button = document.createElement('button');
        button.type = 'button'; button.lang = code; button.dataset.language = code;
        button.id = `lang-${code}`; button.textContent = names[code];
        button.setAttribute('aria-pressed', 'false'); return button;
      }));
    });
  }
  function apply(month, code) {
    document.documentElement.dataset.gameMonth = month;
    document.documentElement.lang = code;
    write(`${month}-language-v1`, code); write('calendar-language-v1', code);
    // Keep explicit URLs in sync so reloading does not undo a language change.
    const url = new URL(location.href); url.searchParams.set('lang', code);
    try { history.replaceState(null, '', url); } catch { /* file: previews may restrict history. */ }
    document.querySelectorAll('.languages').forEach(group => {
      group.setAttribute('aria-label', labels[code]);
      group.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.lang === code)));
    });
    document.querySelectorAll('a.brand').forEach(link => { link.href = `../../index${code === 'ru' ? '' : '.' + code}.html`; });
  }
  window.GameLocale = Object.freeze({codes, names, labels, initial, controls, apply});
})();
