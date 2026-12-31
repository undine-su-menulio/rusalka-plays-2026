/* Pure round logic, shared by the browser game and dependency-free Node tests. */
(function (root) {
  'use strict';
  const VERSION = 1;
  const ROUND_SIZE = 5;
  const PERSONAL_PORTRAITS = {Диана: 'assets/personal-Диана.png', Евдокия: 'assets/personal-Евдокия.png', Рустам: 'assets/personal-Рустам.png', Мария: 'assets/personal-Мария.png', Пётр: 'assets/personal-Пётр.png'};
  function portraitSource(item, portrait) {
    return PERSONAL_PORTRAITS[item.name] || `assets/portrait-${String(portrait).padStart(2, '0')}.png`;
  }
  const DATA_REVISION = 1;
  function migrateSave(value) {
    if (!value || value.dataRevision >= DATA_REVISION) return;
    const renumber = id => id === 30 ? 66 : id === 66 ? 30 : id;
    if (Array.isArray(value.seen)) value.seen = value.seen.map(renumber);
    if (value.round) {
      if (Array.isArray(value.round.ids)) value.round.ids = value.round.ids.map(renumber);
      if (value.round.views && typeof value.round.views === 'object') {
        value.round.views = Object.fromEntries(Object.entries(value.round.views).map(([id, view]) => [renumber(Number(id)), view]));
      }
    }
    value.dataRevision = DATA_REVISION;
  }
  // Authored illustrations: these groups only control visual consistency.
  const PORTRAITS = {female: [1, 3, 5, 7, 8, 9, 11], male: [2, 4, 6, 10, 12]};
  function portraitMatches(item, portrait) {
    return PORTRAITS[item.gender].includes(portrait) && item.portraits.includes(portrait) &&
      ([9, 10].includes(portrait) ? item.age >= 40 && item.age <= 55 : item.age < 40);
  }
  function alignPortraits(round, cases, random = Math.random) {
    const used = new Set();
    // Preserve compatible saved portraits before filling gaps, so replacements
    // cannot take a portrait already associated with a later applicant.
    const portraits = round.ids.map((id, index) => {
      const item = cases.find(item => item.id === id);
      const portrait = round.portraits[index];
      if (!portraitMatches(item, portrait)) return null;
      used.add(portrait);
      return portrait;
    });
    round.ids.forEach((id, index) => {
      if (portraits[index] !== null) return;
      const item = cases.find(item => item.id === id);
      const pool = shuffle(item.portraits.filter(value => portraitMatches(item, value)), random);
      // A restricted pool may contain just one portrait. Never change the five
      // sampled cases (or their names) to force five different illustrations.
      const portrait = pool.find(value => !used.has(value)) ?? pool[0];
      if (portrait === undefined) throw new Error('No compatible portrait for applicant');
      portraits[index] = portrait;
      used.add(portrait);
    });
    round.portraits = portraits;
  }
  function shuffle(items, random = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function createRound(cases, seen = [], random = Math.random) {
    let candidates = shuffle(cases.filter(item => !seen.includes(item.id)), random);
    if (candidates.length < ROUND_SIZE) {
      const existing = new Set(candidates.map(item => item.id));
      candidates = candidates.concat(shuffle(cases.filter(item => !existing.has(item.id)), random));
    }
    if (cases.length < ROUND_SIZE) throw new Error('Not enough cases');
    const round = {
      version: VERSION,
      ids: candidates.slice(0, ROUND_SIZE).map(item => item.id),
      orders: Array.from({length: ROUND_SIZE}, () => shuffle([0, 1, 2], random)),
      portraits: Array(ROUND_SIZE).fill(null),
      answers: [],
      index: 0,
      shown: [],
    };
    alignPortraits(round, cases, random);
    return round;
  }
  function remember(cases, seenIds, id) {
    const valid = new Set(cases.map(item => item.id));
    const seen = new Set(seenIds.filter(value => valid.has(value)));
    if (seen.size === valid.size) seen.clear();
    if (valid.has(id)) seen.add(id);
    return [...seen];
  }
  function validRound(value, cases) {
    if (!value || value.version !== VERSION || !Array.isArray(value.ids) || value.ids.length !== ROUND_SIZE) return false;
    if (new Set(value.ids).size !== ROUND_SIZE || !value.ids.every(id => cases.some(item => item.id === id))) return false;
    if (!Array.isArray(value.orders) || value.orders.length !== ROUND_SIZE || !value.orders.every(order =>
      Array.isArray(order) && [...order].sort().join(',') === '0,1,2')) return false;
    if (!Array.isArray(value.portraits) || value.portraits.length !== ROUND_SIZE ||
      !value.portraits.every(id => Number.isInteger(id) && id >= 1 && id <= 12)) return false;
    if (!Number.isInteger(value.index) || value.index < 0 || value.index > ROUND_SIZE) return false;
    if (!Array.isArray(value.answers) || !value.answers.every(id => Number.isInteger(id) && id >= 0 && id < 3)) return false;
    return value.index === ROUND_SIZE ? value.answers.length === ROUND_SIZE :
      value.answers.length === value.index || value.answers.length === value.index + 1;
  }
  function choose(round, choiceID) {
    if (round.index >= ROUND_SIZE || round.answers.length !== round.index || ![0, 1, 2].includes(choiceID)) return false;
    round.answers.push(choiceID);
    return true;
  }
  function next(round) {
    if (round.index >= ROUND_SIZE || round.answers.length !== round.index + 1) return false;
    round.index++;
    return true;
  }
  function results(round, cases) {
    return round.answers.map((choiceID, index) => {
      const item = cases.find(item => item.id === round.ids[index]);
      const choice = item.choices.find(choice => choice.id === choiceID);
      return {item, choice, portrait: round.portraits[index]};
    });
  }
  function score(round, cases) {
    return results(round, cases).reduce((total, entry) => Math.max(0, total + entry.choice.delta), 0);
  }
  const api = {VERSION, ROUND_SIZE, DATA_REVISION, migrateSave, shuffle, createRound, remember, validRound, choose, next, results, score, portraitMatches, portraitSource, alignPortraits};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SeptemberEngine = api;
})(globalThis);
