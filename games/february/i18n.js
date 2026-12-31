/* Display-only projections: selection/history always use the original cards. */
(function () {
  'use strict';
  // With scripting enabled, <noscript> contains inert HTML as a text node.
  // It is not an interface string for the live binding walker.
  document.querySelectorAll('noscript').forEach(element => element.remove());
  const ui = GameText.create({ month: 'february', title: 'Февраль · Тепло внутри', dictionaries: window.FEBRUARY_TRANSLATIONS });
  function card(original) {
    if (ui.lang === 'ru') return original;
    const story = window.FEBRUARY_NARRATIVES[ui.lang][original.id];
    const quote = window.FEBRUARY_GOSPEL_TRANSLATIONS[original.gospel.reference][ui.lang];
    return { ...original, ...story,
      answers: original.answers.map(answer => ({ ...answer, text: story.answers[answer.kind] })),
      gospel: { ...original.gospel, ...quote, context: story.gospel_context }
    };
  }
  function answer(original, kind) { return card(original).answers.find(answer => answer.kind === kind).text; }
  function translator(language = ui.lang) {
    return (source, values = {}) => {
      const key = GameText.normalize(source);
      const text = language === 'ru' ? source : window.FEBRUARY_TRANSLATIONS[language][key] ?? source;
      return String(text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
    };
  }
  function rights() {
    const notice = document.getElementById('turkish-quote-rights');
    notice.hidden = ui.lang !== 'tr';
    if (notice.hidden) notice.open = false;
  }
  window.addEventListener('february-language-change', rights);
  rights();
  window.FebruaryI18n = Object.freeze({ ...ui, card, answer, translator,
    get lang() { return ui.lang; }, get missing() { return ui.missing; }
  });
})();
