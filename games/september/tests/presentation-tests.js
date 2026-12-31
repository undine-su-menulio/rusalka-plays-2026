/* Data-only tests; no game controller, shared preference runtime or engine. */
(() => {
  'use strict';
  const log = document.getElementById('log');
  let assertions = 0;
  function check(condition, message) {
    assertions++;
    if (!condition) throw Error(message);
  }
  function throws(callback, message) {
    let caught = false;
    try { callback(); } catch (error) { caught = error instanceof RangeError; }
    check(caught, message);
  }
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  try {
    const bank = freeze(SeptemberCases), data = freeze(SeptemberCaseTranslations);
    const batchIDs = Array.from({length: 100}, (_, index) => index + 1);
    const expectedIDs = JSON.stringify(batchIDs);
    for (const lang of ['en', 'el', 'tr', 'zh']) {
      check(JSON.stringify(Object.keys(data[lang]).map(Number).sort((a, b) => a - b)) === expectedIDs, 'Exact translated bank 001–100');
    }
    const catalog = freeze(SeptemberCatalog), metadata = freeze(SeptemberCatalogTranslations);
    const catalogBefore = JSON.stringify(catalog), metadataBefore = JSON.stringify(metadata);
    const before = JSON.stringify(bank), sourceData = JSON.stringify(data);
    const originalRandom = Math.random;
    let randomCalls = 0;
    Math.random = () => { randomCalls++; throw Error('Unexpected randomization'); };
    try {
      const presentation = SeptemberPresentation.create({cases: bank, translations: data, catalog, catalogTranslations: metadata});
      for (const item of bank) {
        check(presentation.title(item.id) === item.title, 'Original Russian title');
        for (const key of ['name', 'program', 'rule']) check(presentation.field(item.id, key) === item[key], 'Original scalar');
        for (const key of ['credited', 'uncredited', 'ruleBullets', 'criticisms']) {
          item[key].forEach((text, index) => check(presentation.field(item.id, key, index) === text, 'Original document order'));
        }
        for (const choice of item.choices) for (const key of ['text', 'verdict']) {
          check(presentation.choice(item.id, choice.id, key) === choice[key], 'Original choice ID');
        }
      }
      check(presentation.missing.length === 0, 'Russian does not create missing translations');
      for (const lang of ['en', 'el', 'tr', 'zh']) {
        presentation.setLanguage(lang);
        check(presentation.lang === lang, 'Language selected');
        for (const [id, entry] of Object.entries(data[lang])) {
          const caseID = Number(id), original = bank.find(item => item.id === caseID);
          check(presentation.title(caseID).includes(entry.name), 'Localized title name');
          check(presentation.title(caseID).includes(String(original.age)), 'Original age');
          for (const key of ['name', 'program', 'rule']) check(presentation.field(caseID, key) === entry[key], 'Localized scalar');
          for (const key of ['credited', 'uncredited', 'ruleBullets', 'criticisms']) {
            entry[key].forEach((text, index) => check(presentation.field(caseID, key, index) === text, 'Localized original index'));
          }
          for (const [choiceID, option] of Object.entries(entry.choices)) for (const key of ['text', 'verdict']) {
            check(presentation.choice(caseID, Number(choiceID), key) === option[key], 'Localized original choice ID');
          }
        }
        check(presentation.missing.length === 0, 'No missing fields in completed batch');
      }
      // Missing data is visible to coverage checks, never fabricated as a translation.
      // Deliberately incomplete fixture stays valid when the real bank is complete.
      const absentID = 1;
      const partial = SeptemberPresentation.create({cases: bank, translations: {}, language: 'en'});
      check(partial.field(absentID, 'rule') === bank.find(item => item.id === absentID).rule, 'Missing fallback');
      partial.field(absentID, 'rule');
      check(partial.missing.length === 1 && partial.missing[0] === `en:${absentID}:rule`, 'Missing deduplicated and identified');
      const report = partial.missing;
      report.length = 0;
      check(partial.missing.length === 1, 'Missing report cannot mutate internal state');
      presentation.setLanguage('invalid');
      check(presentation.lang === 'zh', 'Invalid language ignored');
      check(SeptemberPresentation.create({cases: bank, translations: {}, language: 'invalid'}).lang === 'ru', 'Invalid initial language falls back');
      const reversed = freeze([...bank].reverse().map(item => ({...item, choices: [...item.choices].reverse()})));
      const reordered = SeptemberPresentation.create({cases: reversed, translations: data, language: 'tr'});
      for (const item of bank.filter(item => batchIDs.includes(item.id))) for (const choice of item.choices) {
        check(reordered.choice(item.id, choice.id, 'text') === data.tr[item.id].choices[choice.id].text, 'IDs independent of bank/choice array order');
      }
      for (const lang of ['en', 'el', 'tr', 'zh']) {
        reordered.setLanguage(lang);
        for (const item of bank.filter(item => batchIDs.includes(item.id))) {
          for (const choice of [...item.choices].reverse()) for (const key of ['text', 'verdict']) {
            check(reordered.choice(item.id, choice.id, key) === data[lang][item.id].choices[choice.id][key], 'All batch choice IDs survive reordering');
          }
          for (const key of ['credited', 'uncredited', 'ruleBullets', 'criticisms']) {
            for (let index = item[key].length - 1; index >= 0; index--) {
              check(reordered.field(item.id, key, index) === data[lang][item.id][key][index], 'Reverse display access preserves source text index');
            }
          }
        }
      }
      reordered.setLanguage('tr');
      throws(() => presentation.field(999, 'name'), 'Unknown case rejected');
      throws(() => presentation.field(1, 'portraits'), 'Portrait access rejected');
      throws(() => presentation.field(1, 'exam'), 'Exam access rejected');
      throws(() => presentation.field(1, 'credited', -1), 'Negative index rejected');
      throws(() => presentation.field(1, 'credited', 999), 'Out-of-range index rejected');
      throws(() => presentation.field(1, 'credited', '0'), 'Non-integer index rejected');
      throws(() => presentation.choice(1, 999, 'text'), 'Unknown choice rejected');
      throws(() => presentation.choice(1, 0, 'delta'), 'Delta access rejected');
      check(presentation.lang === 'zh' && reordered.lang === 'tr' && partial.lang === 'en', 'Independent instances');
      const flatten = groups => groups.flatMap(group => group.sections.flatMap(section => section.ids));
      for (const [column, lang] of ['ru', 'en', 'el', 'tr', 'zh'].entries()) {
        presentation.setLanguage(lang);
        const view = presentation.catalogView();
        const ids = flatten(view);
        check(ids.length === 100 && new Set(ids).size === 100, 'Every catalog ID exactly once');
        check(view.length === catalog.length, 'Every editorial group retained');
        const sorted = values => values.every((value, index) => !index || values[index - 1].localeCompare(value, lang) <= 0);
        check(sorted(view.map(group => group.title)), 'Localized group sort');
        for (const group of view) {
          check(sorted(group.sections.map(section => section.title)), 'Localized section sort');
          check(group.key === catalog.find(source => source.title === group.key).title, 'Stable original group key');
          for (const section of group.sections) {
            check(sorted(section.ids.map(id => presentation.field(id, 'program'))), 'Localized program sort');
            const original = catalog.find(source => source.title === group.key).sections.find(source => source.title === section.key);
            check(JSON.stringify([...section.ids].sort((a, b) => a - b)) === JSON.stringify([...original.ids].sort((a, b) => a - b)), 'Editorial membership preserved');
          }
        }
        for (const row of metadata.people) {
          const id = row[0], original = bank.find(item => item.id === id);
          const name = column ? row[1 + (column - 1) * 2] : original.name;
          const program = column ? row[2 + (column - 1) * 2] : original.program;
          check(presentation.field(id, 'name') === name, 'All 100 localized names');
          check(presentation.field(id, 'program') === program, 'All 100 localized programs');
          check(presentation.title(id).includes(name), 'All 100 title names');
          check(flatten(presentation.catalogView(name)).includes(id), 'Localized name search');
          check(flatten(presentation.catalogView(program)).includes(id), 'Localized program search');
          check(flatten(presentation.catalogView(name.toLocaleUpperCase(lang))).includes(id), `Locale-aware case folding: ${lang}/${id}/${name}`);
        }
        for (const row of metadata.labels) check(presentation.catalogLabel(row[0]) === row[column], 'All translated group/section labels');
        check(flatten(presentation.catalogView('UNMATCHED-XYZ-987')).length === 0, 'Empty search');
        const copy = presentation.catalogView();
        copy[0].sections[0].ids.length = 0;
        check(flatten(presentation.catalogView()).length === 100, 'Catalog results cannot mutate source');
        check(presentation.missing.length === 0, 'Complete catalog metadata, no fallback');
      }
      presentation.setLanguage('tr');
      check(flatten(presentation.catalogView('İŞ')).includes(71), 'Turkish dotted I search');
      presentation.setLanguage('el');
      check(flatten(presentation.catalogView('ΜΙΧΑΗΛ')).includes(94), 'Greek uppercase without tonos');
      check(flatten(presentation.catalogView('ΤΖΕΙΜΣ')).includes(33), 'Greek final sigma and tonos');
      presentation.setLanguage('ru');
      check(flatten(presentation.catalogView('Алёна')).includes(5) && flatten(presentation.catalogView('Алена')).includes(5), 'Russian yo search retained');
      presentation.setLanguage('ru');
      check(presentation.title(1) === bank[0].title, 'Round-trip to exact Russian');
      check(Object.isFrozen(presentation), 'Public API immutable');
      check(JSON.stringify(bank) === before, 'Frozen original bank unchanged');
      check(JSON.stringify(data) === sourceData, 'Frozen translation data unchanged');
      check(JSON.stringify(catalog) === catalogBefore && JSON.stringify(metadata) === metadataBefore, 'Frozen catalog and metadata unchanged');
      check(randomCalls === 0, 'No randomization');
      check(storageCalls === 0, 'No storage access');
    } finally {
      Math.random = originalRandom;
    }
    log.textContent = `PASS: ${assertions} assertions; 100-case Russian lookup; translated materials 001–100 in four locales; all 100 catalog names/programs, groups, sorting and search in five languages; reordered choices and reversed document access; original IDs/indexes, missing coverage, immutable data, no storage or randomization. NOT a live game integration test.`;
  } catch (error) {
    log.textContent = 'FAIL after ' + assertions + ' assertions: ' + error.stack;
    console.error(error);
  }
})();
