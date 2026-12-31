/* Pure game rules; also usable from Node for exhaustive tests. */
(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.FebruaryEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const TOTAL = 5;
  const VALUES = Object.freeze({ harm: -1, 'secular-ethical': 0, 'gospel-oriented': 1 });

  function shuffle(items, random = Math.random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function chooseRound(cards, seenIds = [], random = Math.random) {
    const seen = new Set(seenIds);
    const themes = shuffle([...new Set(cards.map(card => card.theme))], random).slice(0, TOTAL);
    const people = new Set();
    return themes.map(theme => {
      const group = cards.filter(card => card.theme === theme);
      const unseen = group.filter(card => !seen.has(card.id));
      const pool = shuffle(unseen.length ? unseen : group, random);
      const chosen = pool.find(card => !people.has(card.character_id)) || pool[0];
      people.add(chosen.character_id);
      return chosen;
    });
  }

  function replacement(cards, current, reservedIds, seenIds = [], random = Math.random) {
    const reserved = new Set(reservedIds);
    const seen = new Set(seenIds);
    const pool = cards.filter(card => card.theme === current.theme && !reserved.has(card.id));
    const fresh = pool.filter(card => !seen.has(card.id));
    return shuffle(fresh.length ? fresh : pool, random)[0] || null;
  }

  function scoreAnswers(kinds) {
    return kinds.reduce((total, kind) => {
      if (!Object.hasOwn(VALUES, kind)) throw new Error('Unknown answer kind');
      return total + VALUES[kind];
    }, 0);
  }

  function atmosphere(score) {
    const value = Math.max(-TOTAL, Math.min(TOTAL, score));
    return { cold: Math.max(0, -value / TOTAL), warm: Math.max(0, value / TOTAL) };
  }

  function outcome(score) {
    if (score <= -5) return { title: 'Вы замёрзли', text: 'Стужа бессердечных решений заполнила всё пространство. История закончилась, но можно начать другую — с чистого листа.' };
    if (score <= -2) return { title: 'Холод подступает', text: 'В этих пяти историях стало холоднее. Можно остановиться, оглянуться и попробовать другой путь.' };
    if (score === -1) return { title: 'Вы чувствуете прохладу', text: 'В воздухе появилась прохлада. Пять историй позади — впереди ещё много возможных решений.' };
    if (score === 0) return { title: 'Вы сохранили равновесие', text: 'Пространство осталось белым. Ваши решения привели к равновесию между холодом и теплом.' };
    if (score === 1) return { title: 'Вы чувствуете первое тепло', text: 'В пространстве появилось немного света. Иногда тепло начинается с небольшого шага.' };
    if (score < 5) return { title: 'Тепло возвращается', text: 'Свет становится мягче, а пространство — теплее. В этих историях нашлось место заботе о другом.' };
    return { title: 'Вы согрелись', text: 'Тёплый свет окружил вас. Пусть немного этого тепла останется и за пределами игры.' };
  }

  return Object.freeze({ TOTAL, VALUES, shuffle, chooseRound, replacement, scoreAnswers, atmosphere, outcome });
});
