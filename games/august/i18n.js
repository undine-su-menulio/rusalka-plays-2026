/* Presentation only: original artworks, engine state and saves are never translated. */
(() => {
  'use strict';
  const titles = {
    1: ['Where the Water Lilies Slumber', 'Εκεί που λαγοκοιμούνται τα νούφαρα', 'Nilüferlerin Uyukladığı Yerde', '睡莲轻眠的地方'],
    2: ['Mistress of the Street', 'Η κυρά του δρόμου', 'Sokağın Sahibesi', '街道的女主人'],
    3: ['The Bridge by Stalinka', 'Η γέφυρα στη Στάλινκα', 'Stalinka Yanındaki Köprü', '斯大林卡旁的桥'],
    4: ['Along a Ribbon of Summer', 'Στη λωρίδα του καλοκαιριού', 'Yaz Şeridi Boyunca', '沿着夏日的长带'],
    5: ['Forgotten Flowers', 'Ξεχασμένα λουλούδια', 'Unutulmuş Çiçekler', '被遗忘的花'],
    6: ['Water Lilies at Kuskovo', 'Νούφαρα στο Κούσκοβο', 'Kuskovo’da Nilüferler', '库斯科沃的睡莲'],
    7: ['The Sky Flows into the River', 'Ο ουρανός εκβάλλει στο ποτάμι', 'Gökyüzü Nehre Dökülüyor', '天空流入河中'],
    8: ['August by Weight', 'Αύγουστος με το ζύγι', 'Tartıyla Ağustos', '论斤称的八月'],
    9: ['A Street Glazed with Sunshine', 'Ένας δρόμος με γλάσο ήλιου', 'Güneş Sırlı Sokak', '阳光釉彩里的街道'],
    10: ['A Moonlit Round Dance', 'Φεγγαρόλουστος κυκλικός χορός', 'Ay Işığında Çember Dansı', '月光下的环舞']
  };
  const languages = ['en','el','tr','zh'];
  // GameText places modal language controls inside the first child. Keep them
  // separate from close buttons and headings in August's unwrapped dialogs.
  for (const dialog of document.querySelectorAll('dialog:not(.monthly-dialog)')) {
    const host = document.createElement('div'); host.className = 'dialog-languages'; dialog.prepend(host);
  }
  const ui = GameText.create({month:'august', title:'Август · Расписной август', dictionaries:window.AUGUST_TRANSLATIONS});
  for (const [id,source] of [['multi-select','Группа'],['selection-move','Перенести'],['selection-clear','Снять'],['reference-open','Образец']]) {
    ui.attr(id, 'data-compact-label', source);
  }
  function title(art, language=ui.lang) {
    return language === 'ru' ? art.title : titles[art.id]?.[languages.indexOf(language)] ?? art.title;
  }
  function translator(language=ui.lang) {
    return (source,vars={}) => String(language === 'ru' ? source : window.AUGUST_TRANSLATIONS[language]?.[GameText.normalize(source)] ?? source)
      .replace(/\{(\w+)\}/g,(_,key) => vars[key] ?? '');
  }
  window.AugustI18n = Object.freeze({...ui, title, translator, get lang(){return ui.lang;}, get missing(){return ui.missing;}});
})();
