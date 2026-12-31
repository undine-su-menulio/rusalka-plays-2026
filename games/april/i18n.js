/* Standalone Russian / Simplified Chinese UI. State belongs to game.js. */
(function () {
  'use strict';
  const words = {
    'Апрель · Найди равновесие': '四月 · 寻找平衡',
    '2026 год Русалки с Луны': '2026 · 月亮水仙女之年', '04 / 12 · АПРЕЛЬ': '04 / 12 · 四月',
    'НАЙДЕНО ПАР': '已配对', 'ТАЙЦЗИ · МАДЖОНГ': '太极 · 配对消除',
    'Первое касание — начало': '轻点一下，即刻开始', 'ОСТАЛОСЬ': '剩余时间', 'ПРОШЛО': '已用时间',
    'Подсказка <span aria-hidden="true">✧</span>': '提示 <span aria-hidden="true">✧</span>',
    'Шаг назад <span aria-hidden="true">↶</span>': '撤销 <span aria-hidden="true">↶</span>',
    'Перемешать <span aria-hidden="true">↻</span>': '重新排列 <span aria-hidden="true">↻</span>',
    'Ходов больше нет': '暂无可配对的牌', 'Перемешать': '重新排列', 'Шаг назад': '撤销',
    'Перемешай карточки или вернись на шаг назад.': '可以重新排列，或撤销上一步。',
    'АПРЕЛЬ · ИСКУССТВО РАВНОВЕСИЯ': '四月 · 平衡的艺术',
    'Найди<br><em>равновесие</em>': '寻找<br><em>平衡</em>',
    'Тихий двор. Плавные движения.<br>Всё встаёт на свои места.': '庭院静谧，动作舒缓。<br>一切都恰到好处。',
    'Разбери пирамиду движений': '逐层配对，消除太极牌',
    'Снимай по <b>две одинаковые плитки</b>.<br>Они должны быть открыты сверху<br>и свободны слева или справа.': '每次消除<b>两张相同的牌</b>。<br>牌的上方不能被覆盖，<br>且左侧或右侧至少有一侧没有相邻牌。',
    'Готовим тихий двор…': '正在布置静谧的庭院……', 'Найти равновесие →': '寻找平衡 →',
    'Можно играть без спешки': '不必着急，按自己的节奏来',
    'ПАУЗА ДЛЯ ВДОХА': '停一停，深呼吸', 'Побудь в моменте': '感受此刻', 'Плитки и время подождут.': '牌局和计时都会等你。',
    'Продолжить →': '继续 →', 'ВСЁ НА СВОИХ МЕСТАХ': '一切各归其位',
    'В равновесии': '恰到平衡', 'В своём ритме': '自有节奏', 'на шестнадцать совпадений': '完成十六组配对',
    'Новая раскладка ↻': '新牌局 ↻',
    'Год, полный чудес. В каждом месяце — своя маленькая история.': '充满奇迹的一年，每个月都有一个小故事。',
    'Мария Казакова': '明月（Maria Kazakova）',
    'Маджонг «Найди равновесие»': '太极配对游戏《寻找平衡》',
    '32 плитки в трёх слоях. Найдите шестнадцать пар.': '三层共三十二张牌，请找出十六对。',
    'Пауза': '暂停', 'Пауза — Escape или P': '暂停 — Escape 或 P',
    'Три слоя · найди путь': '层叠之间，寻找出路', 'Теперь без спешки': '现在可以慢慢来',
    'Равновесие уже близко': '平衡近在眼前', 'Открывай нижние слои': '逐步露出下层的牌',
    'Нет доступных пар — что делать дальше?': '没有可配对的牌了，接下来怎么办？',
    'Подсказка уже использована': '本局提示已使用', 'Одна подсказка на раунд': '每局可使用一次提示',
    'Доступно только когда нет ходов': '仅在没有可配对的牌时可用', 'Перестроить оставшиеся пары': '重新排列剩余的牌',
    'Слой {layer}. Поза {number}: {pose}. {status}': '第{layer}层。第{number}式：{pose}。{status}',
    'Пара найдена': '已配对', 'Свободна': '可选', 'Закрыта сверху или с двух сторон': '上方被覆盖，或左右两侧均被挡住',
    'Начало формы': '起势', 'Обнять шар': '抱球', 'Белый журавль': '白鹤亮翅', 'Игра на пипе': '手挥琵琶',
    'Одиночный хлыст': '单鞭', 'Руки-облака': '云手', 'Оттолкнуть обезьяну': '倒卷肱', 'Золотой петух': '金鸡独立',
    'Змея ползёт вниз': '下势', 'Удар пяткой': '蹬脚', 'Шаг и толчок': '上步推掌', 'Скрещённые руки': '十字手',
    'Руки перед грудью': '胸前合手', 'Журавль на одной ноге': '白鹤独立', 'Поворот с раскрытой ладонью': '转身开掌',
    'Обнять шар в шаге': '迈步抱球', 'Толчок двумя ладонями': '双掌前推', 'Колено вверх': '提膝', 'Высокий удар ногой': '高踢腿',
    'Не удалось собрать раскладку. Нажмите кнопку ещё раз.': '未能生成牌局，请再次点击按钮。',
    'Открыта сверху и сбоку? Можно взять.': '上方无遮挡，左右至少一侧空着？这张牌就可以选。',
    'Найдите шестнадцать пар в трёх слоях. Каждая поза встречается четырежды. Отсчёт — с первого выбора.': '在三层牌中找出十六对，每种姿势出现四次。首次选牌后开始计时。',
    'Минута прошла. Можно спокойно закончить раскладку.': '一分钟到了，可以慢慢完成这一局。',
    'Минута прошла. Продолжайте без спешки — все пары остаются на месте.': '一分钟到了，不必着急，所有牌都还在原位。',
    'Эта плитка закрыта сверху или с двух сторон.': '这张牌的上方被覆盖，或左右两侧均被挡住。',
    'Эта плитка закрыта сверху или с двух сторон. Сначала освободите её.': '这张牌的上方被覆盖，或左右两侧均被挡住，请先移开阻挡的牌。',
    'Пара найдена. {pairs} из {total}.': '配对成功！已完成{pairs}组，共{total}组。',
    'Выбирай пару так, чтобы открыть больше нижних плиток.': '试着选择能露出更多下层牌的配对。',
    'Нет ходов. Перемешай плитки или верни последнюю пару.': '没有可配对的牌了，请重新排列或撤销上一次配对。',
    'Разные позы. Новая плитка выбрана, найдите её пару.': '姿势不同，已选中新牌，请为它寻找配对。',
    'Пирамида заблокирована. Нажми «Шаг назад», чтобы вернуть пару.': '牌局被堵住了，点击“撤销”恢复上一对牌。',
    'Перемешать эту раскладку не удалось. Нажми «Шаг назад» и попробуй другой путь.': '未能重新排列，请点击“撤销”，尝试另一条路径。',
    'Плитки перемешаны. Раскладка решаемая, время не сброшено.': '牌已重新排列，本局可以完成，计时未重置。',
    'Доступных пар больше нет. Вернись на шаг назад или перемешай карточки.': '没有可配对的牌了，请撤销上一步或重新排列。',
    'Выделена доступная одинаковая пара.': '已标出一组可以消除的相同牌。',
    'Пара возвращена. Попробуй другой путь.': '上一对牌已恢复，试试另一条路径。',
    'Все движения нашли друг друга за минуту.': '一分钟内，所有动作都找到了彼此。',
    'У каждого свой темп. Все пары найдены.': '每个人都有自己的节奏，所有配对都已完成。',
    '{total} из {total} пар · Подсказок: {hints} · Перемешиваний: {shuffles}': '已完成{total}/{total}组 · 提示：{hints}次 · 重排：{shuffles}次',
    'Твоё лучшее время: {time}': '你的最佳用时：{time}',
    'Раскладка завершена. Время: {seconds} секунд.': '牌局完成，用时{seconds}秒。',
    'Не удалось загрузить {file}. Проверьте папку assets и обновите страницу.': '无法加载{file}，请检查 assets 文件夹并刷新页面。',
  };
  const selectors = {
    '.brand-name': '2026 год Русалки с Луны', '.chapter': '04 / 12 · АПРЕЛЬ',
    '.hud > .stat > span': 'НАЙДЕНО ПАР', '.round-caption > span': 'ТАЙЦЗИ · МАДЖОНГ',
    '#stage-message': 'Первое касание — начало', '#time-label': 'ОСТАЛОСЬ',
    '#board-tip': 'Открыта сверху и сбоку? Можно взять.', '#hint': 'Подсказка <span aria-hidden="true">✧</span>',
    '#undo': 'Шаг назад <span aria-hidden="true">↶</span>', '#shuffle': 'Перемешать <span aria-hidden="true">↻</span>',
    '#no-moves-title': 'Ходов больше нет', '#no-moves-message': 'Перемешай карточки или вернись на шаг назад.',
    '#no-moves-shuffle': 'Перемешать', '#no-moves-undo': 'Шаг назад',
    '#start-screen .eyebrow': 'АПРЕЛЬ · ИСКУССТВО РАВНОВЕСИЯ', '#start-title': 'Найди<br><em>равновесие</em>',
    '#start-screen .intro': 'Тихий двор. Плавные движения.<br>Всё встаёт на свои места.',
    '.instructions > strong': 'Разбери пирамиду движений',
    '.instructions > p': 'Снимай по <b>две одинаковые плитки</b>.<br>Они должны быть открыты сверху<br>и свободны слева или справа.',
    '#start': 'Готовим тихий двор…', '#start-screen .details': 'Можно играть без спешки',
    '#pause-screen .eyebrow': 'ПАУЗА ДЛЯ ВДОХА', '#pause-title': 'Побудь в моменте', '#pause-screen .intro': 'Плитки и время подождут.',
    '#resume': 'Продолжить →', '#end-screen .eyebrow': 'ВСЁ НА СВОИХ МЕСТАХ', '#end-title': 'В равновесии',
    '.result > span': 'на шестнадцать совпадений', '#restart': 'Новая раскладка ↻',
    '.page-footer > p:first-child': 'Год, полный чудес. В каждом месяце — своя маленькая история.', '.credits > span:first-child': 'Мария Казакова',
  };
  const dictionaries = {zh: words, ...window.APRIL_TRANSLATIONS};
  GameLocale.controls('zh');
  let lang = GameLocale.initial('april');
  const format = value => lang === 'ru' ? String(value).replace(/[ \t]+(?=—)/gu, '\u00a0')
    .replace(/(?<![\p{L}\p{N}_])(а|и|в|во|к|ко|с|со|у|о|об|от|до|за|из|на|не|ни|но|по|под|над|при|про|для|без|или|да|же|бы|ли|что|как|то)[ \t]+(?=\S)/giu, '$1\u00a0') : String(value);
  const t = (source, vars = {}) => format(String(dictionaries[lang]?.[source] ?? source).replace(/\{(\w+)\}/g, (_, key) => dictionaries[lang]?.[vars[key]] ?? vars[key] ?? ''));
  const bindings = new Map();
  function text(id, source, vars = {}) {
    bindings.set(id, { source, vars }); document.getElementById(id).textContent = t(source, vars);
  }
  const dynamicAttributes = new Map();
  function attr(id, name, source, vars = {}) {
    dynamicAttributes.set(`${id}/${name}`, { id, name, source, vars });
    document.getElementById(id).setAttribute(name, t(source, vars));
  }
  const attributes = [];
  document.querySelectorAll('[aria-label],[title]').forEach(el => {
    for (const name of ['aria-label', 'title']) {
      const source = el.getAttribute(name);
      if (source && /[А-Яа-яЁё]/.test(source)) attributes.push({ el, name, source });
    }
  });
  function apply() {
    GameLocale.apply('april', lang); document.title = t('Апрель · Найди равновесие');
    for (const [selector, source] of Object.entries(selectors)) document.querySelectorAll(selector).forEach(el => { el.innerHTML = t(source); });
    for (const { el, name, source } of attributes) el.setAttribute(name, t(source));
    for (const [id, { source, vars }] of bindings) document.getElementById(id).textContent = t(source, vars);
    for (const { id, name, source, vars } of dynamicAttributes.values()) document.getElementById(id).setAttribute(name, t(source, vars));
    const descriptions = {
      ru:'Апрель · Найди равновесие. Минутный маджонг с позами тайцзицюаня.',
      zh:'四月 · 寻找平衡。一分钟太极拳主题麻将，也可以慢慢玩。',
      en:'April · Find Your Balance. A one-minute tai chi mahjong game, with time to finish at your own pace.',
      el:'Απρίλιος · Βρες την ισορροπία σου. Ματζόνγκ με στάσεις τάι τσι τσουάν, με χρόνο και για παιχνίδι χωρίς βιασύνη.',
      tr:'Nisan · Dengeni Bul. Tai chi chuan duruşlarıyla bir dakikalık mahjong; süre dolunca da acele etmeden devam edebilirsin.',
    };
    document.querySelector('meta[name="description"]').content = descriptions[lang];
  }
  function setLanguage(value) {
    if (!GameLocale.codes.includes(value)) return;
    lang = value; try { localStorage.setItem('april-language-v1', lang); } catch { /* Optional. */ }
    apply(); window.dispatchEvent(new Event('april-language-change'));
  }
  window.AprilI18n = Object.freeze({ t, text, attr, apply, setLanguage, get lang() { return lang; } });
  for (const code of GameLocale.codes) document.getElementById(`lang-${code}`).addEventListener('click', () => setLanguage(code));
  apply();
})();
