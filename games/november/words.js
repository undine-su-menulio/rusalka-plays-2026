(() => {
  'use strict';
  const languages = [
    { code: 'ru', name: 'Русский', short: 'РУС', color: '#5151a8', flag: 'ru' },
    { code: 'el', name: 'Греческий', short: 'ГРЕЧ', color: '#255c9c', flag: 'gr' },
    { code: 'tr', name: 'Турецкий', short: 'ТУР', color: '#9d304c', flag: 'tr' },
    { code: 'zh-Hans', name: 'Китайский', short: 'КИТ', color: '#83601b', flag: 'cn' },
  ];
  const concepts = [
    ['город', 'πόλη', 'şehir', '城市'],
    ['улица', 'οδός', 'sokak', '街道'],
    ['площадь', 'πλατεία', 'meydan', '广场'],
    ['парк', 'πάρκο', 'park', '公园'],
    ['мост', 'γέφυρα', 'köprü', '桥梁'],
    ['здание', 'κτίριο', 'bina', '建筑'],
    ['район', 'γειτονιά', 'mahalle', '街区'],
    ['тротуар', 'πεζοδρόμιο', 'kaldırım', '人行道'],
    ['транспорт', 'μεταφορές', 'ulaşım', '交通'],
    ['порт', 'λιμάνι', 'liman', '港口'],
  ];
  // Greek: pronunciation-oriented Latin spelling with stressed vowels.
  // Chinese: Hanyu Pinyin, with lexical tone marks.
  const readings = {
    el: ['póli', 'odós', 'platía', 'párko', 'yéfira', 'ktírio', 'yitoniá', 'pezodrómio', 'metaforés', 'limáni'],
    'zh-Hans': ['chéng shì', 'jiē dào', 'guǎng chǎng', 'gōng yuán', 'qiáo liáng', 'jiàn zhù', 'jiē qū', 'rén xíng dào', 'jiāo tōng', 'gǎng kǒu'],
  };
  window.NovemberVocabulary = Object.freeze({
    languages: Object.freeze(languages.map(language => Object.freeze(language))),
    words: Object.freeze(concepts.flatMap((row, concept) => languages.map((language, index) =>
      Object.freeze({ id: `${language.code}-${concept}`, text: row[index], meaning: row[0], language: language.code,
        reading: readings[language.code]?.[concept] || '' })
    ))),
  });
})();
