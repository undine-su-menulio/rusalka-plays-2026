/* Display-only learning aids. Never change the vocabulary or flying sprites. */
(() => {
  'use strict';
  const words=window.NovemberVocabulary.words;
  const byId=new Map(words.map(word=>[word.id,word]));
  const english=['city','street','square','park','bridge','building','district','pavement','transport','port'];
  // Learner-friendly Latin transliteration; accents mark Russian word stress.
  const russianReadings=['górod','úlitsa','plóshchad’','park','most','zdániye','rayón','trotuár','tránsport','port'];
  function describe(word, language) {
    const concept=Number(word.id.slice(word.id.lastIndexOf('-')+1));
    const target=language==='zh'?'zh-Hans':language;
    const meaning=word.language===target?'':target==='en'?english[concept]:byId.get(`${target}-${concept}`).text;
    const reading=word.language==='ru'?(language==='ru'?'':russianReadings[concept]):word.reading;
    const readingLanguage=word.language==='ru'?'ru-Latn':word.language==='el'?'el-Latn':'zh-Latn-pinyin';
    return {meaning,reading,readingLanguage,meaningLanguage:language};
  }
  window.NovemberWordDisplay=Object.freeze({describe});
})();
