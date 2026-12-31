/* Text lookup only. No DOM, storage, randomization, engine calls or bank writes. */
(function (root) {
  'use strict';
  const languages = ['ru', 'en', 'el', 'tr', 'zh'];
  const scalarFields = ['name', 'program', 'rule'];
  const listFields = ['credited', 'uncredited', 'ruleBullets', 'criticisms'];
  function create({cases, translations, catalog = [], catalogTranslations = {}, language = 'ru'}) {
    const bank = new Map(cases.map(item => [item.id, item]));
    const people = new Map((catalogTranslations.people || []).map(row => [row[0], row.slice(1)]));
    const labels = new Map((catalogTranslations.labels || []).map(row => [row[0], row.slice(1)]));
    const missing = new Set();
    let lang = languages.includes(language) ? language : 'ru';
    function itemFor(id) {
      const item = bank.get(id);
      if (!item) throw new RangeError('Unknown September case: ' + id);
      return item;
    }
    function resolve(id, path, original, translated) {
      if (lang === 'ru') return original;
      if (typeof translated === 'string' && translated.trim()) return translated;
      missing.add(`${lang}:${id}:${path}`);
      return original;
    }
    function field(id, key, index) {
      const item = itemFor(id);
      if (scalarFields.includes(key)) {
        const column = (languages.indexOf(lang) - 1) * 2 + (key === 'program' ? 1 : 0);
        const metadata = ['name', 'program'].includes(key) ? people.get(id)?.[column] : undefined;
        return resolve(id, key, item[key], translations[lang]?.[id]?.[key] ?? metadata);
      }
      if (!listFields.includes(key)) throw new RangeError('Not a presentation field: ' + key);
      if (!Number.isInteger(index) || index < 0 || index >= item[key].length) {
        throw new RangeError('Unknown September text index: ' + key + '/' + index);
      }
      return resolve(id, `${key}.${index}`, item[key][index], translations[lang]?.[id]?.[key]?.[index]);
    }
    function choice(id, choiceID, key) {
      if (!['text', 'verdict'].includes(key)) throw new RangeError('Not a choice text field: ' + key);
      const original = itemFor(id).choices.find(option => option.id === choiceID);
      if (!original) throw new RangeError('Unknown September choice: ' + choiceID);
      return resolve(id, `choices.${choiceID}.${key}`, original[key], translations[lang]?.[id]?.choices?.[choiceID]?.[key]);
    }
    function title(id) {
      const item = itemFor(id);
      if (lang === 'ru') return item.title;
      const name = field(id, 'name');
      return lang === 'el' ? `${name}, ${item.age} ετών` : lang === 'tr' ? `${name}, ${item.age} yaşında` :
        lang === 'zh' ? `${name}，${item.age}岁` : `${name}, ${item.age}`;
    }
    function catalogLabel(source) {
      return resolve('catalog', source, source, labels.get(source)?.[languages.indexOf(lang) - 1]);
    }
    function catalogView(query = '') {
      const normalize = text => {
        const lowered = String(text).normalize('NFC').toLocaleLowerCase(lang).replace(/ё/g, 'е');
        // Greek all-caps omit tonos and may use medial sigma after folding.
        // Do not strip marks in Turkish: dotted/dotless I are different letters.
        return lang === 'el' ? lowered.normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ').normalize('NFC') : lowered;
      };
      const needle = normalize(query.trim());
      const compare = (a, b) => a.title.localeCompare(b.title, lang);
      return catalog.map(group => {
        const groupTitle = catalogLabel(group.title);
        const sections = group.sections.map(section => {
          const sectionTitle = catalogLabel(section.title);
          const ids = section.ids.filter(id => !needle || normalize([
            groupTitle, sectionTitle, field(id, 'program'), field(id, 'name')
          ].join(' ')).includes(needle)).sort((a, b) =>
            field(a, 'program').localeCompare(field(b, 'program'), lang) || a - b);
          return {key: section.title, title: sectionTitle, ids};
        }).filter(section => section.ids.length).sort(compare);
        return {key: group.title, title: groupTitle, sections};
      }).filter(group => group.sections.length).sort(compare);
    }
    return Object.freeze({field, choice, title, catalogLabel, catalogView,
      setLanguage(code) { if (languages.includes(code)) lang = code; },
      get lang() { return lang; }, get missing() { return [...missing]; }
    });
  }
  root.SeptemberPresentation = Object.freeze({create});
})(globalThis);
