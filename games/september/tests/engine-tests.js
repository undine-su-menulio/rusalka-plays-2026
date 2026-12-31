'use strict';
const assert = typeof require === 'function' ? require('node:assert/strict') : {
  equal(a, b, message = 'Values differ') { if (a !== b) throw new Error(message + ': ' + a + ' !== ' + b); },
  deepEqual(a, b) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('Structures differ'); },
  ok(value, message = 'Assertion failed') { if (!value) throw new Error(message); },
};
if (typeof require === 'function') require('../cases.js');
if (typeof require === 'function') require('../catalog.js');
const E = typeof require === 'function' ? require('../engine.js') : globalThis.SeptemberEngine;
const cases = globalThis.SeptemberCases;

assert.equal(cases.length, 100);
assert.equal(new Set(cases.map(item => item.id)).size, 100);
assert.equal(new Set(cases.map(item => item.name)).size, 100, 'All 100 first names must be distinct');
const maria = cases.find(item => item.name === 'Мария');
assert.equal(maria.id, 72);
assert.equal(maria.program, 'журналистика данных');
assert.equal(maria.age, 28);
assert.equal(cases.find(item => item.name === 'Тайлер').id, 21);
for (const name of ['Диана', 'Евдокия', 'Рустам', 'Мария', 'Пётр']) {
  const item = cases.find(item => item.name === name);
  for (const portrait of item.portraits) assert.equal(E.portraitSource(item, portrait), 'assets/personal-' + name + '.png', 'Personal portrait always belongs to its named applicant');
}
for (const item of cases.filter(item => !['Диана', 'Евдокия', 'Рустам', 'Мария', 'Пётр'].includes(item.name))) {
  for (const portrait of item.portraits) assert.equal(E.portraitSource(item, portrait), `assets/portrait-${String(portrait).padStart(2, '0')}.png`, 'Other applicants retain existing artwork');
}
const catalog = globalThis.SeptemberCatalog;
const catalogIDs = catalog.flatMap(group => group.sections.flatMap(section => section.ids));
assert.equal(catalogIDs.length, 100, 'Catalog includes exactly 100 entries');
assert.deepEqual([...catalogIDs].sort((a, b) => a - b), cases.map(item => item.id), 'Each case belongs to exactly one catalog subgroup');
function checkAlphabetical(items) {
  assert.deepEqual(items.map(item => item.title), [...items].sort((a, b) => a.title.localeCompare(b.title, 'ru')).map(item => item.title), 'Catalog is alphabetical');
}
checkAlphabetical(catalog);
for (const group of catalog) checkAlphabetical(group.sections);
const namePools = globalThis.SeptemberNamePools;
const allNames = Object.values(namePools).flatMap(groups => Object.values(groups).flat());
assert.equal(new Set(allNames).size, 100, 'Name catalog contains exactly 100 distinct names');
for (const item of cases) {
  assert.equal(item.title.split(',')[0], item.name);
  const group = Object.entries(namePools[item.gender]).find(([, names]) => names.includes(item.name));
  assert.ok(group, 'Name belongs to the expected gender pool');
  const required = {'Алёна': 1, 'Елизавета': 3, 'Евдокия': 1}[item.name];
  const expected = required ? [required] : ['09', '10'].includes(group[0]) ? [Number(group[0])] : [...new Set(group[0].split(',').map(Number).concat(item.gender === 'female' ? [8, 11] : [4]))].sort((a, b) => a - b);
  assert.deepEqual(item.portraits, expected, 'Allowed portraits match the authored name pools');
  for (let portrait = 1; portrait <= 12; portrait++) {
    const matched = E.portraitMatches(item, portrait);
    assert.equal(matched, expected.includes(portrait), 'Every permitted and forbidden pairing is checked');
    if (matched && [9, 10].includes(portrait)) assert.ok(item.age >= 40 && item.age <= 55, 'Mature portraits are 40–55');
    if (matched) assert.equal(item.gender, [1, 3, 5, 7, 8, 9, 11].includes(portrait) ? 'female' : 'male', 'Portrait gender is independently checked');
    if (matched && ![4, 8, 11].includes(portrait)) {
      assert.ok(namePools[item.gender][String(portrait).padStart(2, '0')].includes(item.name), 'Special portrait accepts only its name pool');
    }
  }
  assert.deepEqual(item.choices.map(choice => choice.delta).sort((a, b) => a - b), [-2, 0, 2]);
  assert.equal(item.criticisms.length, 3);
  assert.ok(item.uncredited.length && item.credited.length);
}
for (const name of ['Ривка', 'Сэсэг', 'Алина', 'Кофи', 'Омар', 'Никита']) {
  assert.ok(!allNames.includes(name), 'Removed name must not return');
}
const anna = cases.find(item => item.name === 'Анна');
assert.ok(anna.portraits.includes(8) && /журналист|медиа/.test(anna.program), 'Anna can use female portrait 08 and studies media');
assert.ok(cases.find(item => item.name === 'Юлия').portraits.includes(11), 'Julia can use portrait 11');
assert.ok(cases.find(item => item.name === 'Диана').portraits.includes(9), 'Diana can use mature female portrait 09');
assert.equal(cases.find(item => item.name === 'Диана').program, 'бухгалтерский учёт', 'Diana studies accounting');
assert.equal(cases.find(item => item.name === 'Диана').age, 55, 'Diana the accountant is 55');
assert.equal(cases.find(item => item.name === 'Диана').id, 30, 'Diana accounting case is now 030');
assert.equal(cases.find(item => item.name === 'Валерий').id, 66, 'Valery urban planning case is now 066');
const evdokia = cases.find(item => item.name === 'Евдокия');
assert.equal(evdokia.id, 51);
assert.equal(evdokia.program, 'экономика');
assert.deepEqual(evdokia.portraits, [1]);
assert.equal(cases.find(item => item.name === 'Зайнаб').id, 45);
const oldSave = {version: 1, seen: [30, 66, 51], round: {ids: [66, 30, 1, 2, 3], portraits: [9, 10, 8, 2, 11], orders: [[0, 1, 2]], answers: [2], index: 1, views: {30: {tab: 'rules'}, 66: {tab: 'commission'}}}};
const oldDecisions = JSON.stringify({answers: oldSave.round.answers, orders: oldSave.round.orders, portraits: oldSave.round.portraits, index: oldSave.round.index});
E.migrateSave(oldSave);
assert.deepEqual(oldSave.round.ids, [30, 66, 1, 2, 3]);
assert.deepEqual(oldSave.seen, [66, 30, 51]);
assert.equal(oldSave.round.views[30].tab, 'commission');
assert.equal(oldSave.round.views[66].tab, 'rules');
assert.equal(JSON.stringify({answers: oldSave.round.answers, orders: oldSave.round.orders, portraits: oldSave.round.portraits, index: oldSave.round.index}), oldDecisions, 'Renumbering preserves decisions and portraits');
const migrated = JSON.stringify(oldSave);
E.migrateSave(oldSave);
assert.equal(JSON.stringify(oldSave), migrated, 'Save migration runs only once');
const alena = cases.find(item => item.name === 'Алёна');
assert.deepEqual(alena.portraits, [1], 'Alena is guaranteed portrait 01');
assert.ok(alena.program === 'биология' && alena.uncredited.some(text => /птиц/.test(text)), 'Alena works with animals');
const elizabeth = cases.find(item => item.name === 'Елизавета');
assert.deepEqual(elizabeth.portraits, [3], 'Elizabeth is guaranteed portrait 03');
assert.equal(elizabeth.program, 'анимация', 'Elizabeth studies animation');
const peter = cases.find(item => item.name === 'Пётр');
assert.ok(peter.portraits.includes(10) && /архитект|строитель/.test(peter.program), 'Peter can use mature male portrait 10 and studies architecture');
assert.ok(cases.filter(item => item.gender === 'female').length > 50, 'Russian female name pool has expanded');
for (const portrait of [9, 10]) {
  const item = cases.find(item => item.portraits.includes(portrait));
  for (const age of [40, 55]) assert.ok(E.portraitMatches({...item, age}, portrait), 'Mature age boundaries are inclusive');
  for (const age of [39, 56]) assert.equal(E.portraitMatches({...item, age}, portrait), false, 'Mature age outside 40–55 is rejected');
}
let seed = 932617;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
let total = 0;
for (let cycle = 0; cycle < 10; cycle++) {
  const seen = [];
  for (let day = 0; day < 20; day++) {
    const round = E.createRound(cases, seen, random);
    assert.ok(E.validRound(round, cases));
    for (let i = 0; i < round.ids.length; i++) {
      assert.ok(E.portraitMatches(cases.find(item => item.id === round.ids[i]), round.portraits[i]), 'Portrait matches applicant profile');
    }
    for (const id of round.ids) assert.ok(!seen.includes(id), 'No repeated cases in a 100-case cycle');
    seen.push(...round.ids);
    for (let i = 0; i < 5; i++) {
      assert.equal(E.next(round), false, 'Cannot skip an unanswered case');
      const delta = [-2, 0, 2][(day + i) % 3];
      const item = cases.find(item => item.id === round.ids[i]);
      const choice = item.choices.find(choice => choice.delta === delta);
      const before = E.score(round, cases);
      assert.equal(E.choose(round, choice.id), true);
      assert.equal(E.choose(round, choice.id), false, 'No double scoring');
      assert.equal(E.score(round, cases), Math.max(0, before + delta));
      assert.ok(E.validRound(JSON.parse(JSON.stringify(round)), cases), 'Answered save can resume');
      assert.equal(E.next(round), true);
      assert.ok(E.validRound(round, cases));
      total++;
    }
    assert.equal(E.next(round), false);
    assert.equal(E.choose(round, 0), false);
    assert.ok(E.score(round, cases) >= 0 && E.score(round, cases) <= 10);
  }
  assert.equal(new Set(seen).size, 100);
}
const round = E.createRound(cases, [], random);
for (const gender of ['female', 'male']) {
  const sample = cases.filter(item => item.gender === gender && item.age < 30).slice(0, 5);
  const legacy = {...round, ids: sample.map(item => item.id), portraits: [1, 2, 3, 4, 10], answers: []};
  const before = JSON.stringify({ids: legacy.ids, orders: legacy.orders, answers: legacy.answers});
  E.alignPortraits(legacy, cases);
  assert.ok(E.validRound(legacy, cases), 'Five applicants of the same gender retain a valid portrait assignment');
  assert.ok(legacy.ids.every((id, i) => E.portraitMatches(cases.find(item => item.id === id), legacy.portraits[i])), 'Legacy portraits match after migration');
  assert.equal(JSON.stringify({ids: legacy.ids, orders: legacy.orders, answers: legacy.answers}), before, 'Portrait migration leaves decisions unchanged');
  const aligned = JSON.stringify(legacy.portraits);
  E.alignPortraits(legacy, cases);
  assert.equal(JSON.stringify(legacy.portraits), aligned, 'Portrait migration is stable');
}
for (const group of ['01', '02', '03', '05', '06', '07', '09', '10', '12']) {
  const sample = cases.filter(item => item.portraits.includes(Number(group))).slice(0, 5);
  const state = {...round, ids: sample.map(item => item.id), portraits: Array(5).fill(Number(group)), answers: []};
  E.alignPortraits(state, cases, random);
  assert.ok(E.validRound(state, cases), 'One portrait may appear with multiple compatible names');
  assert.ok(state.ids.every((id, i) => E.portraitMatches(cases.find(item => item.id === id), state.portraits[i])));
}
for (const item of cases) {
  const rendered = new Set();
  for (let attempt = 0; attempt < 256; attempt++) {
    const state = {ids: [item.id], portraits: [null]};
    E.alignPortraits(state, cases, random);
    rendered.add(state.portraits[0]);
  }
  assert.equal(rendered.size, item.portraits.length, 'Each name can receive every allowed portrait, not a fixed image');
}
assert.equal(E.choose(round, 100), false);
for (const broken of [null, {}, {...round, index: 4}, {...round, ids: [1, 1, 2, 3, 4]},
  {...round, answers: [0, 0]}, {...round, orders: [[0, 0, 1], ...round.orders.slice(1)]},
  {...round, portraits: [0, 1, 2, 3, 4]}, {...round, ids: [1, 2, 3, 4, 101]}]) {
  assert.equal(E.validRound(broken, cases), false);
}
const allCorrect = E.createRound(cases, [], random);
for (const id of allCorrect.ids) {
  E.choose(allCorrect, cases.find(item => item.id === id).choices.find(choice => choice.delta === 2).id);
  E.next(allCorrect);
}
assert.equal(E.score(allCorrect, cases), 10);
globalThis.SeptemberEngineTestsPassed = true;
console.log(`Passed: ${total} decisions, 200 complete days, 10 nonrepeating bank cycles, save validation, double-click guards and score bounds.`);
