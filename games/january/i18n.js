/* Display projections only. Original IDs, eligibility and history stay intact. */
(() => {
  'use strict';
  document.querySelectorAll('noscript').forEach(element => element.remove());
  const ui = GameText.create({ month: 'january', title: 'Январь · Навстречу новым историям', dictionaries: window.JANUARY_TRANSLATIONS });
  const letter = document.getElementById('letter-text');
  const walker = document.createTreeWalker(letter, NodeFilter.SHOW_TEXT);
  const letterNodes = [];
  let node;
  while ((node = walker.nextNode())) if (node.nodeValue.trim()) letterNodes.push({ node, source: node.nodeValue });
  function quote(original) {
    return (ui.lang === 'ru' ? null : window.JANUARY_LITERATURE.quotes[original.id]?.[ui.lang])
      || original.displayText || original.text;
  }
  function quoteLanguage(original) {
    return ui.lang !== 'ru' && window.JANUARY_LITERATURE.quotes[original.id]?.[ui.lang] ? ui.lang : 'ru';
  }
  function notices() {
    document.querySelectorAll('.localization-notice').forEach(element => { element.hidden = ui.lang === 'ru'; });
    letterNodes.forEach(({ node, source }, index) => {
      node.nodeValue = ui.lang === 'ru' ? source : window.JANUARY_LITERATURE.letter[ui.lang][index];
    });
    letter.lang = ui.lang;
  }
  window.addEventListener('january-language-change', notices);
  notices();
  window.JanuaryI18n = Object.freeze({ ...ui, quote, quoteLanguage,
    get lang() { return ui.lang; }, get missing() { return ui.missing; }
  });
})();
