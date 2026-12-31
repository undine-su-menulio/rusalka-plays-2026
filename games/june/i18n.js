(() => {
  'use strict';
  const dictionaries={
    ru:{
      pageTitle:'Июнь · Секреты Босфора',brand:'2026 год Русалки с Луны',chapter:'06 / 12 · ИЮНЬ',language:'Язык / Dil',
      musicGroup:'Фоновая музыка',musicVolume:'Громкость музыки',musicOn:'Музыка: вкл.',musicOff:'Музыка: выкл.',musicEnable:'Включить музыку',musicDisable:'Выключить музыку',
      level:'УРОВЕНЬ',counter:'Найдено: <strong>{found} из {total}</strong>',loupe:'Лупа <small>×3</small>',loupeEnable:'Включить лупу',loupeDisable:'Убрать лупу',hint:'Подсказка <span aria-hidden="true">✧</span>',pause:'Пауза',pauseTitleAttr:'Пауза — Escape или P',restart:'Заново',restartLabel:'Начать текущий уровень заново',
      stage:'Пейзаж с предметами для поиска',objects:'Предметы на пейзаже. Для поиска с клавиатуры используйте Tab и Enter.',magnifier:'Увеличенный участок пейзажа',lens:'Нажмите на найденный предмет в увеличении',zoomTip:'Коснись пейзажа, затем предмета в лупе',inventory:'Нужно найти',
      welcomeEyebrow:'ИЮНЬ · ПРОГУЛКА БЕЗ СПЕШКИ',welcomeTitle:'Секреты<br><em>Босфора</em>',welcomeLead:'Сколько историй можно заметить<br>на одной набережной?',welcomeRules:'Пройди <strong>5 уровней</strong>: найди от&nbsp;12 до&nbsp;24 предметов с&nbsp;картинок внизу. Помогут <strong>лупа ×3</strong> и&nbsp;подсказки.',welcomeDetails:'Без таймера · 5 пейзажей',loading:'Готовим прогулку…',start:'На прогулку ↗',continueLevel:'Продолжить: уровень {level} ↗',retry:'Попробовать загрузить ещё раз',notReady:'Пейзаж пока не готов',
      pauseEyebrow:'НЕБОЛЬШАЯ ОСТАНОВКА',pauseTitle:'Город подождёт',pauseLead:'Можно немного выдохнуть.<br>Все находки останутся на месте.',resume:'Продолжить →',help:'Как играть и пользоваться лупой',
      helpEyebrow:'МОЖНО НЕ ТОРОПИТЬСЯ',helpTitle:'Замечай<br><em>маленькое</em>',helpRules:'Нажимай на предметы в пейзаже. На уровнях 3–5 есть повторы: счётчик у картинки показывает остаток. Картинка исчезнет, когда найдены все экземпляры. «Подсказка» подсветит область поиска — без ограничений.',helpDesktop:'<strong>На компьютере:</strong> включи лупу и веди указателем по сцене. Нажимай на предметы в пейзаже или в лупе.',helpMobile:'<strong>На телефоне:</strong> включи лупу, коснись участка, затем предмета внутри увеличения. Лупу можно двигать пальцем по пейзажу.',helpKeyboard:'<strong>Клавиатура:</strong> Tab — переход, Enter — найти, L — лупа, P — пауза, Esc — закрыть лупу или окно.',back:'Вернуться к прогулке',
      finishLead:'Чайки, корабли и маленькие радости —<br>ни одна деталь не ускользнула.',finishSummary:'{total} ИЗ {total} · УРОВЕНЬ {level} / 5',finishTitle:'Город открыл<br><em>свои секреты</em>',levelTitle:'Все детали<br><em>нашлись!</em>',finishDetails:'Все пять уровней пройдены. Можно пройти их заново — предметы окажутся в новых местах.',nextDetails:'Впереди — уровень {level}: {total} предметов на новом пейзаже.',again:'С первого уровня ↗',next:'Следующий уровень →',
      footer:'Год, полный чудес. В каждом месяце — своя маленькая история.',author:'Мария Казакова',
      needItem:'Нужно найти: {name}',itemComplete:'Найдено: {name}, {total} из {total}',itemRemaining:'Нужно найти: {name}. Осталось {remaining} из {total}',findItem:'Найти: {name}',levelAnnouncement:'Уровень {level}. {scene}. Найдите {total} предметов. Время не ограничено.',foundAnnouncement:'{name}. Найдено {found} из {total}.',hintAnnouncement:'Подсказка: в выделенной области находится {name}.',progressAnnouncement:'Уровень {level}. {scene}. Найдено {found} из {total}.',
      placementError:'Не удалось разместить предметы. Попробуйте начать уровень ещё раз.',imageError:'Не удалось загрузить assets/{file}.webp',scenesError:'Не найден файл scenes.js с пятью пейзажами.',genericError:'Не удалось подготовить игру.',loadErrorHint:'Проверьте, что папка assets загружена целиком.',
    },
    tr:{
      pageTitle:'Haziran · Boğaz’ın Sırları',brand:'2026 · Ay’daki Su Perisi’nin Yılı',chapter:'06 / 12 · HAZİRAN',language:'Dil / Язык',
      musicGroup:'Arka plan müziği',musicVolume:'Müzik ses seviyesi',musicOn:'Müzik: açık',musicOff:'Müzik: kapalı',musicEnable:'Müziği aç',musicDisable:'Müziği kapat',
      level:'SEVİYE',counter:'Bulunan: <strong>{found} / {total}</strong>',loupe:'Büyüteç <small>×3</small>',loupeEnable:'Büyüteci aç',loupeDisable:'Büyüteci kapat',hint:'İpucu <span aria-hidden="true">✧</span>',pause:'Duraklat',pauseTitleAttr:'Duraklat — Escape veya P',restart:'Yeniden',restartLabel:'Bu seviyeyi yeniden başlat',
      stage:'Bulunacak nesnelerin olduğu manzara',objects:'Manzaradaki nesneler. Klavyeyle aramak için Tab ve Enter kullan.',magnifier:'Manzaranın büyütülmüş bölümü',lens:'Büyütülmüş alanda bulduğun nesneye dokun',zoomTip:'Manzaraya, ardından büyüteçteki nesneye dokun',inventory:'Bulunacak nesneler',
      welcomeEyebrow:'HAZİRAN · ACELESİZ BİR GEZİ',welcomeTitle:'Boğaz’ın<br><em>Sırları</em>',welcomeLead:'Bir sahil boyunca<br>kaç hikâye fark edebilirsin?',welcomeRules:'<strong>5 seviyeyi</strong> tamamla: alttaki görsellerde yer alan 12–24 nesneyi bul. <strong>Büyüteç ×3</strong> ve ipuçları sana yardımcı olacak.',welcomeDetails:'Süre sınırı yok · 5 manzara',loading:'Gezi hazırlanıyor…',start:'Gezintiye çık ↗',continueLevel:'Devam et: seviye {level} ↗',retry:'Yeniden yüklemeyi dene',notReady:'Manzara henüz hazır değil',
      pauseEyebrow:'KÜÇÜK BİR MOLA',pauseTitle:'Şehir bekler',pauseLead:'Biraz soluklanabilirsin.<br>Buldukların yerinde kalacak.',resume:'Devam et →',help:'Nasıl oynanır, büyüteç nasıl kullanılır?',
      helpEyebrow:'ACELE ETMENE GEREK YOK',helpTitle:'Küçük şeyleri<br><em>fark et</em>',helpRules:'Manzaradaki nesnelere dokun. 3–5. seviyelerde aynı nesneden birden fazla bulunur; görselin yanındaki sayaç kalan sayıyı gösterir. Tüm örnekler bulununca görsel kaybolur. İpucu, araman gereken alanı aydınlatır; sınırsız kullanabilirsin.',helpDesktop:'<strong>Bilgisayarda:</strong> büyüteci aç ve imleci manzarada gezdir. Nesnelere manzarada veya büyüteçte tıkla.',helpMobile:'<strong>Telefonda:</strong> büyüteci aç, bir alana, ardından büyütülmüş alandaki nesneye dokun. Büyüteci parmağınla manzarada gezdirebilirsin.',helpKeyboard:'<strong>Klavye:</strong> Tab — gezin, Enter — bul, L — büyüteç, P — duraklat, Esc — büyüteci veya pencereyi kapat.',back:'Gezintiye dön',
      finishLead:'Martılar, vapurlar ve küçük mutluluklar —<br>hiçbir ayrıntı gözünden kaçmadı.',finishSummary:'{total} / {total} · SEVİYE {level} / 5',finishTitle:'Şehir sırlarını<br><em>açığa çıkardı</em>',levelTitle:'Bütün ayrıntılar<br><em>bulundu!</em>',finishDetails:'Beş seviyenin hepsi tamamlandı. Yeniden oynayabilirsin; nesneler yeni yerlerde olacak.',nextDetails:'Sırada {level}. seviye var: yeni bir manzarada {total} nesne.',again:'İlk seviyeden başla ↗',next:'Sonraki seviye →',
      footer:'Mucizelerle dolu bir yıl. Her ayda küçük bir hikâye.',author:'Maria Kazakova',
      needItem:'Bulunacak: {name}',itemComplete:'Bulundu: {name}, {total} / {total}',itemRemaining:'Bulunacak: {name}. Kalan: {remaining} / {total}',findItem:'Bul: {name}',levelAnnouncement:'Seviye {level}. {scene}. {total} nesneyi bul. Süre sınırı yok.',foundAnnouncement:'{name}. Bulunan: {found} / {total}.',hintAnnouncement:'İpucu: işaretli alanda {name} var.',progressAnnouncement:'Seviye {level}. {scene}. Bulunan: {found} / {total}.',
      placementError:'Nesneler yerleştirilemedi. Seviyeyi yeniden başlatmayı dene.',imageError:'assets/{file}.webp yüklenemedi',scenesError:'Beş manzarayı içeren scenes.js dosyası bulunamadı.',genericError:'Oyun hazırlanamadı.',loadErrorHint:'assets klasörünün tamamının yüklendiğinden emin ol.',
    },
  };
  const names={
    ru:{cormorant:['Баклан'],gull:['Чайка'],'flying-gull':['Летящая чайка','В\u00a0полёте'],angler:['Рыболов'],magnolia:['Магнолия','Десерт'],ticket:['Билет на самолёт','Билет'],ferry:['Пассажирский кораблик','Паром'],swimmer:['Пловец'],sandals:['Сланцы'],flag:['Турецкий флаг','Флаг'],nazar:['Назар'],cargo:['Торговый корабль','Корабль']},
    tr:{cormorant:['Karabatak'],gull:['Martı'],'flying-gull':['Uçan martı','Uçuşta'],angler:['Balıkçı'],magnolia:['Magnolia tatlısı','Tatlı'],ticket:['Uçak bileti','Bilet'],ferry:['Yolcu vapuru','Vapur'],swimmer:['Yüzücü'],sandals:['Terlik'],flag:['Türk bayrağı','Bayrak'],nazar:['Nazar boncuğu','Nazar'],cargo:['Yük gemisi','Gemi']},
  };
  const scenes={ru:['Берег Босфора','У Галатского моста','Ортакёй','Эминёню · Новая мечеть','Саладжак · Девичья башня'],tr:['Boğaz kıyısı','Galata Köprüsü','Ortaköy','Eminönü · Yeni Cami','Salacak · Kız Kulesi']};
  Object.assign(dictionaries, window.JUNE_TRANSLATIONS.dictionaries);
  Object.assign(names, window.JUNE_TRANSLATIONS.names);
  Object.assign(scenes, window.JUNE_TRANSLATIONS.scenes);
  GameLocale.controls('tr');
  // Only leaf nodes are replaced, keeping controls and progress intact.
  const textNodes={
    '#loupe-toggle > span':'loupe','#hint':'hint','#new-game > span':'restart','#zoom-tip':'zoomTip',
    '#welcome > .eyebrow':'welcomeEyebrow','#welcome-title':'welcomeTitle','#welcome > .lead':'welcomeLead','#welcome .instructions p':'welcomeRules','#welcome > .details':'welcomeDetails','#retry':'retry',
    '#pause-screen > .eyebrow':'pauseEyebrow','#pause-title':'pauseTitle','#pause-screen > .lead':'pauseLead','#continue':'resume','#help':'help',
    '#help-screen > .eyebrow':'helpEyebrow','#help-title':'helpTitle','#help-screen .instructions p:nth-child(1)':'helpRules','#help-screen .instructions p:nth-child(2)':'helpDesktop','#help-screen .instructions p:nth-child(3)':'helpMobile','#help-screen .instructions p:nth-child(4)':'helpKeyboard','#resume':'back',
    '#finish-screen > .lead':'finishLead','.page-footer > p:first-child':'footer','.credits > span:first-child':'author',
  };
  const labels={'#pause':'pause','#new-game':'restartLabel','#stage':'stage','#object-controls':'objects','#magnifier':'magnifier','#lens':'lens','#inventory':'inventory'};
  for(const [selector,key] of Object.entries(textNodes))document.querySelector(selector).dataset.i18n=key;
  for(const [selector,key] of Object.entries(labels))document.querySelector(selector).dataset.label=key;
  document.getElementById('pause').dataset.title='pauseTitleAttr';
  let lang=GameLocale.initial('june');
  const t=(key,vars={})=>(dictionaries[lang][key]||key).replace(/\{(\w+)\}/g,(_,name)=>vars[name]??'');
  function apply(){
    GameLocale.apply('june',lang);document.title=t('pageTitle');
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.innerHTML=t(el.dataset.i18n);});
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)));
    document.querySelectorAll('[data-title]').forEach(el=>{el.title=t(el.dataset.title);});
    if(lang!=='ru')document.querySelector('meta[name="description"]').content=t('pageTitle')+' · '+t('welcomeDetails');
    else document.querySelector('meta[name="description"]').content='Июнь. Пять уровней поиска по Стамбулу: от 12 до 24 предметов. Без таймера, с лупой и подсказками.';
  }
  function setLanguage(value){
    if(!GameLocale.codes.includes(value))return;
    lang=value;try{localStorage.setItem('june-language-v1',lang);}catch{}
    apply();window.dispatchEvent(new Event('june-language-change'));
  }
  window.JuneI18n={t,get lang(){return lang;},setLanguage,apply,itemName(id,short=false){const item=names[lang][id];return item?.[short?1:0]||item?.[0]||id;},sceneName(index){return scenes[lang][index]||'';}};
  for(const code of GameLocale.codes)document.getElementById(`lang-${code}`).onclick=()=>setLanguage(code);
  apply();
})();
