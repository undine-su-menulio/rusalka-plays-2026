/* Isolated interface tests. Do not load the game or access player saves. */
(() => {
  'use strict';
  const log = document.getElementById('log');
  let assertions = 0;
  function check(condition, message) {
    assertions++;
    if (!condition) throw Error(message);
  }
  function rejects(callback, kind, message) {
    let caught = false;
    try { callback(); } catch (error) { caught = error instanceof kind; }
    check(caught, message);
  }
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  const originalRandom = Math.random;
  let randomCalls = 0;
  try {
    Math.random = () => { randomCalls++; throw Error('Unexpected random call'); };
    const rows = freeze(SeptemberInterfaceRows), before = JSON.stringify(rows);
    const languages = ['ru', 'en', 'el', 'tr', 'zh'];
    const ui = SeptemberInterface.create({rows});
    const vars = {number: 3, status: 'STATUS', title: 'TITLE', id: '099', program: 'PROGRAM',
      count: 2, total: 100, added: 2, unchanged: 1, corrected: 2, best: 10, score: 4};
    const format = value => value.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
    for (const [column, code] of languages.entries()) {
      ui.setLanguage(code);
      check(ui.lang === code, 'Explicit interface locale: ' + code);
      const alphabet = code === 'ru' ? ['А', 'Б', 'В'] : code === 'el' ? ['Α', 'Β', 'Γ'] : ['A', 'B', 'C'];
      for (let position = 0; position < 3; position++) check(ui.letter(position) === alphabet[position], 'Choice display label, not choice ID');
      for (const row of rows) {
        check(ui.t(row[0], vars) === format(row[column]), 'Exact row: ' + code + '/' + row[0]);
        check(!/[{}]/.test(ui.t(row[0], vars)), 'All variables rendered');
        if (code !== 'ru') {
          check(ui.dictionaries[code][row[0]] === row[column], 'Dictionary for future GameText binding');
        }
      }
      for (let count = 0; count <= 5; count++) {
        const message = ui.admitted(count);
        check(typeof message === 'string' && !!message, 'Every admission count');
        check(!/[{}]/.test(message), 'No unresolved admission placeholders');
        if (count) check(message.includes(String(count)), 'Correct admission count');
        if (code !== 'ru') check(!/[А-Яа-яЁё]/.test(message), 'No Russian outcome fallback');
        if (code === 'en') check(message.includes(count === 1 ? '1 applicant got' : count ? `${count} applicants got` : 'could not'), 'English singular/plural/zero');
        if (code === 'ru' && count) check(message.includes(`${count} ${count > 1 && count < 5 ? 'человека' : 'человек'}.`), 'Exact Russian count grammar');
      }
      // Exhaust all possible five-case result distributions and game score values.
      for (let added = 0; added <= 5; added++) {
        for (let unchanged = 0; unchanged <= 5 - added; unchanged++) {
          const corrected = 5 - added - unchanged;
          const summary = ui.t('Прибавка: {added} из 5 · Без изменений: {unchanged} · Исправлено прежних ошибок: {corrected}', {added, unchanged, corrected});
          check(!/[{}]/.test(summary), 'Complete result distribution');
          check([added, unchanged, corrected].every(number => summary.includes(String(number))), 'All distribution values retained');
        }
      }
      for (let score = 0; score <= 10; score += 2) {
        check(ui.t('Рабочий день завершён. {score} баллов из 10.', {score}).includes(String(score)), 'Every game score');
      }
      check(ui.missing.length === 0, 'Complete interface, no fallback or missing variable');
    }
    ui.setLanguage('en');
    check(ui.t('Новый день\u00a0↗') === 'New day ↗', 'Nonbreaking-space key normalization');
    ui.setLanguage('xx');
    check(ui.lang === 'en', 'Invalid language ignored');
    check(SeptemberInterface.create({rows, language: 'xx'}).lang === 'ru', 'Invalid initial locale falls back to Russian');
    check(SeptemberInterface.create({rows, language: 'zh'}).t('Мария Казакова') === '明月（Maria Kazakova）', 'Chinese author identity');
    for (const value of [-1, 6, 1.5, '2', null, NaN]) rejects(() => ui.admitted(value), RangeError, 'Invalid admission count rejected');
    for (const value of [-1, 3, 1.5, '2', null, NaN]) rejects(() => ui.letter(value), RangeError, 'Invalid choice position rejected');
    rejects(() => SeptemberInterface.create({rows: [rows[0], rows[0]]}), TypeError, 'Duplicate row rejected');
    rejects(() => SeptemberInterface.create({rows: [[...rows[0].slice(0, 4), '']]}), TypeError, 'Empty translation rejected');
    rejects(() => SeptemberInterface.create({rows: [rows[0].slice(0, 4)]}), TypeError, 'Short row rejected');
    const fallback = SeptemberInterface.create({rows: [], language: 'tr'});
    check(fallback.t('Отсутствующий текст') === 'Отсутствующий текст', 'Explicit missing-source Russian fallback');
    check(fallback.missing.length === 1, 'Missing source tracked');
    check(fallback.t('Отсутствующий текст') === 'Отсутствующий текст' && fallback.missing.length === 1, 'Missing entries deduplicated');
    const invalidVariable = SeptemberInterface.create({rows, language: 'el'});
    check(invalidVariable.t('Дело {number} из 5').includes('{number}'), 'Missing variable is visible, not silently erased');
    check(invalidVariable.missing.length === 1, 'Missing variable tracked');
    check(Object.isFrozen(ui) && Object.isFrozen(ui.dictionaries), 'Immutable API and dictionary collection');
    check(Object.values(ui.dictionaries).every(Object.isFrozen), 'Every dictionary frozen');
    check(JSON.stringify(rows) === before, 'Original rows unchanged');
    check(storageCalls === 0 && randomCalls === 0, 'No storage or randomization');
    log.textContent = `PASS: ${assertions} assertions; ${rows.length} interface rows in five languages; admission counts 0–5, every five-case result distribution and score, Russian count grammar, exact dictionary values, placeholder rendering, missing tracking and frozen inputs; no storage or randomness. NOT a live game integration or visual test.`;
  } catch (error) {
    log.textContent = 'FAIL after ' + assertions + ' assertions: ' + error.stack;
    console.error(error);
  } finally {
    Math.random = originalRandom;
  }
})();
