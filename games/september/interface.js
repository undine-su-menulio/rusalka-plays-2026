/* Pure interface lookup and narrative formatting; no game, DOM, storage or random calls. */
(function (root) {
  'use strict';
  const languages = ['ru', 'en', 'el', 'tr', 'zh'];
  const normalize = source => String(source).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
  const zeroMessage = 'Сегодня изменить решение комиссии в пользу абитуриентов не получилось. Завтра — новые дела и ещё один шанс помочь. Попробуем снова?';
  const oneMessage = 'Благодаря вам сегодня в университет поступил {count} человек. Дополнительные 2 балла помогли подтвердить достижение и пройти конкурс.';
  const fewMessage = 'Благодаря вам сегодня в университет поступили {count} человека. Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.';
  const manyMessage = 'Благодаря вам сегодня в университет поступили {count} человек. Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.';
  function create({rows, language = 'ru'}) {
    const dictionaries = Object.fromEntries(languages.slice(1).map(code => [code, Object.create(null)]));
    const sources = new Set();
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== 5 || row.some(value => typeof value !== 'string' || !value.trim())) {
        throw new TypeError('Invalid September interface row');
      }
      const key = normalize(row[0]);
      if (sources.has(key)) throw new TypeError('Duplicate September interface source: ' + key);
      sources.add(key);
      languages.slice(1).forEach((code, index) => { dictionaries[code][key] = row[index + 1]; });
    }
    Object.values(dictionaries).forEach(Object.freeze);
    Object.freeze(dictionaries);
    const missing = new Set();
    let lang = languages.includes(language) ? language : 'ru';
    function t(source, vars = {}) {
      const key = normalize(source);
      let value = lang === 'ru' ? source : dictionaries[lang][key];
      if (value === undefined) {
        missing.add(`${lang}:${key}`);
        value = source;
      }
      return String(value).replace(/\{(\w+)\}/g, (token, name) => {
        if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
        missing.add(`${lang}:${key}:variable:${name}`);
        return token;
      });
    }
    function admitted(count) {
      if (!Number.isInteger(count) || count < 0 || count > 5) throw new RangeError('Invalid admitted count');
      return t(count === 0 ? zeroMessage : count === 1 ? oneMessage : count < 5 ? fewMessage : manyMessage, {count});
    }
    function letter(position) {
      if (!Number.isInteger(position) || position < 0 || position > 2) throw new RangeError('Invalid choice position');
      return (lang === 'ru' ? ['А', 'Б', 'В'] : lang === 'el' ? ['Α', 'Β', 'Γ'] : ['A', 'B', 'C'])[position];
    }
    return Object.freeze({t, admitted, letter, dictionaries,
      setLanguage(code) { if (languages.includes(code)) lang = code; },
      get lang() { return lang; }, get missing() { return [...missing]; }
    });
  }
  root.SeptemberInterface = Object.freeze({create});
})(globalThis);
