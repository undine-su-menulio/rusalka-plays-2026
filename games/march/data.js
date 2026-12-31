/* Coat artwork only. Personality and background are redrawn each meeting. */
window.YILKI_DATA = Object.freeze({
  title: 'Дикие лошади',
  epigraph: 'Υılkı',
  target: 10,
  horses: [
    { id: 1, coat: 'Жемчужно-белая', endingImage: 'assets/hug-1.webp?v=1' },
    { id: 2, coat: 'Вороная', endingImage: 'assets/hug-2.webp?v=1' },
    { id: 3, coat: 'Рыжая', endingImage: 'assets/hug-3.webp?v=1' },
    { id: 4, coat: 'Буланая', endingImage: 'assets/hug-4.webp?v=1' },
    { id: 5, coat: 'Серая в яблоках', endingImage: 'assets/hug-5.webp?v=1' },
  ],
  backgrounds: [
    { id: 1, name: 'Цветущий сад' },
    { id: 2, name: 'Лунная поляна' },
    { id: 3, name: 'Луг у ручья' },
    { id: 4, name: 'Берёзовая роща' },
    { id: 5, name: 'Сиреневая долина' },
  ],
  actions: [
    { id: 'sit', text: 'Посидеть рядом', hero: 'sit', close: false },
    { id: 'apple', text: 'Угостить яблоком', hero: 'apple', close: false },
    { id: 'carrot', text: 'Угостить морковкой', hero: 'carrot', close: false },
    { id: 'stroke', text: 'Погладить мордочку', hero: 'stroke-head', close: true },
    { id: 'comb', text: 'Расчесать гриву', hero: 'comb', close: true },
    { id: 'call', text: 'Позвать по имени', hero: 'call', close: false },
    { id: 'hand', text: 'Дать понюхать руку', hero: 'hand', close: false },
  ],
  poses: [
    { id: 'standing', text: 'Стоит спокойно' },
    { id: 'angry', text: 'Сердится' },
    { id: 'happy', text: 'Довольна' },
    { id: 'curious', text: 'Заинтересована' },
    { id: 'away', text: 'Отворачивается' },
  ],
});
