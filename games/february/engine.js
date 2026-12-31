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

  function history(cards, seenIds) {
    const valid = new Set(cards.map(card => card.id));
    return new Set(seenIds.filter(id => valid.has(id)));
  }

  function remember(cards, seenIds, id) {
    const seen = history(cards, seenIds);
    if (seen.size === cards.length) seen.clear();
    if (cards.some(card => card.id === id)) seen.add(id);
    return [...seen];
  }

  function nextCard(cards, seenIds = [], previous = [], random = Math.random) {
    const seen = history(cards, seenIds);
    if (seen.size === cards.length) seen.clear();
    const excluded = new Set(previous.map(card => card.id));
    const themes = new Set(previous.map(card => card.theme));
    const people = new Set(previous.map(card => card.character_id));
    let pool = cards.filter(card => !seen.has(card.id) && !excluded.has(card.id));
    // Variety never takes priority over the global no-repeat cycle.
    const newThemes = pool.filter(card => !themes.has(card.theme));
    if (newThemes.length) pool = newThemes;
    const newPeople = pool.filter(card => !people.has(card.character_id));
    if (newPeople.length) pool = newPeople;
    return shuffle(pool, random)[0] || null;
  }

  function chooseRound(cards, seenIds = [], random = Math.random) {
    const round = [];
    let seen = seenIds;
    while (round.length < TOTAL) {
      const card = nextCard(cards, seen, round, random);
      if (!card) break;
      round.push(card);
      seen = remember(cards, seen, card.id);
    }
    return round;
  }

  function replacement(cards, current, reservedIds, seenIds = [], random = Math.random) {
    const reserved = new Set(reservedIds);
    const seen = history(cards, seenIds);
    if (seen.size === cards.length) seen.clear();
    const pool = cards.filter(card => card.theme === current.theme && !reserved.has(card.id));
    const fresh = pool.filter(card => !seen.has(card.id));
    return shuffle(fresh, random)[0] || null;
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

  return Object.freeze({ TOTAL, VALUES, shuffle, remember, nextCard, chooseRound, replacement, scoreAnswers, atmosphere, outcome });
});
