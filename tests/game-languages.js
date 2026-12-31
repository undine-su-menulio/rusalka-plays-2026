/* Tests use isolated iframe UI actions; no saved game progress is deleted. */
(async () => {
  const frame = document.getElementById('game'), log = document.getElementById('log');
  const preferenceKeys = ['calendar-language-v1', 'march-language-v1', 'april-language-v1', 'may-language-v1', 'june-language-v1', 'july-language-v1', 'july-language', 'october-language-v1', 'october-best', 'november-language-v1', 'november-best', 'december-language-v1', 'december-best', 'april-pyramid-best-time', 'june-bosphorus-level-v2'];
  const previous = preferenceKeys.map(key => [key, localStorage.getItem(key)]);
  let assertions = 0;
  const check = (value, message) => { assertions++; if (!value) throw new Error(message); };
  const visible = el => !!(el.getClientRects().length && frame.contentWindow.getComputedStyle(el).visibility !== 'hidden');
  function ready(doc, button=doc.getElementById('start')) {
    return new Promise((resolve, reject) => {
      if (!button.disabled) { resolve(); return; }
      const timer = setTimeout(() => { observer.disconnect(); reject(new Error('Assets did not become ready')); }, 30000);
      const observer = new MutationObserver(() => {
        if (!button.disabled) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      observer.observe(button, {attributes:true});
    });
  }
  function shown(element, timeout=30000, hidden=false) {
    return new Promise((resolve,reject) => {
      if (element.hidden===hidden) { resolve(); return; }
      const timer = setTimeout(() => { observer.disconnect(); reject(new Error('Screen did not appear: ' + element.id)); }, timeout);
      const observer = new MutationObserver(() => {
        if (element.hidden===hidden) { clearTimeout(timer); observer.disconnect(); resolve(); }
      });
      observer.observe(element, {attributes:true});
    });
  }
  function noRussian(doc, language) {
    const luminance=rgb=>rgb.slice(0,3).map(value=>{value/=255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
    for(const button of doc.querySelectorAll('.languages button')) {
      if(!visible(button))continue;
      const style=doc.defaultView.getComputedStyle(button);
      const color=style.color.match(/[\d.]+/g).map(Number),background=style.backgroundColor.match(/[\d.]+/g).map(Number);
      check(background.length===3||background[3]===1,'Language buttons have an opaque background');
      const a=luminance(color),b=luminance(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      check(ratio>=4.5,`Language text contrast >= 4.5:1 (${language}, ${button.lang}, ${ratio.toFixed(2)})`);
      check(doc.documentElement.dataset.gameMonth,'Language palette is scoped to the current game');
    }
    if (language === 'ru') return;
    const authorTerms={en:'Undine from the Moon',tr:'Su Perisi',zh:'水仙女'};
    if(authorTerms[language])check(doc.querySelector('.brand').textContent.includes(authorTerms[language]),`Author’s preferred title (${language})`);
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!visible(node.parentElement) || node.parentElement.closest('.languages,script,noscript,style')) continue;
      if(node.parentElement.closest('[translate="no"]'))continue;
      // November's live announcement quotes the original multilingual vocabulary.
      // Its surrounding translated template is checked separately below.
      if(doc.documentElement.dataset.gameMonth==='november'&&node.parentElement.closest('#announcement')&&Number(doc.getElementById('score').textContent)>0&&doc.getElementById('end-screen').hidden)continue;
      check(!/[А-Яа-яЁё]/.test(node.textContent.replace('assets/Книга снов.mp3','').replaceAll('Песня для Ноября.mp3','')), `Untranslated text (${language}): ${node.textContent}`);
    }
    for (const el of doc.querySelectorAll('[aria-label],[title],[alt]')) {
      if (!visible(el) || el.closest('.languages,[translate="no"]')) continue;
      for (const name of ['aria-label','title','alt']) {
        check(!/[А-Яа-яЁё]/.test(el.getAttribute(name) || ''), `Untranslated ${name}: ${el.getAttribute(name)}`);
      }
    }
  }
  try {
    if(new URLSearchParams(location.search).get('only')!=='november') {
    for (const month of ['april', 'may']) {
      await new Promise((resolve, reject) => {
        frame.onload = resolve; frame.onerror = reject; frame.src = `../games/${month}/index.html?lang=en`;
      });
      const doc = frame.contentDocument, win = frame.contentWindow;
      await ready(doc); await doc.fonts.ready;
      const api = month === 'april' ? win.AprilI18n : win.MayI18n;
      const order = [...doc.querySelectorAll('.page-header .languages button')].map(button => button.lang).join(',');
      check(order === (month === 'april' ? 'ru,zh,en,el,tr' : 'ru,el,en,tr,zh'), `${month}: language priority`);
      for (const language of ['ru','en','el','tr','zh']) {
        api.setLanguage(language);
        check(doc.documentElement.lang === language, `${month}: ${language} active`);
        check(doc.querySelector('.brand').getAttribute('href') === `../../index${language === 'ru' ? '' : '.' + language}.html`, 'Localized homepage');
        check(new URL(win.location.href).searchParams.get('lang') === language, 'Reload preserves language');
        noRussian(doc, language);
        for (const width of [280,320,390,640,768,1024,1280]) {
          frame.width = width; void doc.documentElement.offsetWidth;
          check(doc.documentElement.scrollWidth <= width + 1, `${month}/${language}: page overflow at ${width}`);
          for (const button of doc.querySelectorAll('.page-header .languages button')) {
            const box = button.getBoundingClientRect();
            check(box.left >= -1 && box.right <= width + 1, `${month}/${language}: switch fits at ${width}`);
          }
        }
      }
      frame.width = 1280; api.setLanguage('en');
      if (month === 'may') {
        const started = new Promise((resolve,reject) => {
          const timer = setTimeout(() => reject(new Error('May did not start')), 30000);
          win.addEventListener('may-started', () => { clearTimeout(timer); resolve(); }, {once:true});
        });
        doc.getElementById('start').click(); await started;
      } else doc.getElementById('start').click();
      const progress = month === 'april' ? doc.getElementById('pairs').textContent : doc.getElementById('location-name')?.textContent;
      for (const language of ['zh','tr','el','en','ru']) {
        api.setLanguage(language); noRussian(doc, language);
        if (month === 'april') check(doc.getElementById('pairs').textContent === progress, 'Switching does not reset pairs');
      }
      doc.getElementById('pause').click();
      for (const language of ['en','el','tr','zh']) {
        // Header controls are inert in May's modal. Exercise its real cloned buttons.
        const group = month === 'may' ? doc.querySelector('dialog[open] .languages') : doc.querySelector('.languages');
        group.querySelector(`button[lang="${language}"]`).click(); noRussian(doc, language);
        check(api.lang === language, 'Language buttons work while paused');
      }
      doc.getElementById('resume').click();
      if (month === 'april') {
        let moves = 0;
        while (doc.getElementById('end-screen').hidden && moves++ < 100) {
          const free = [...doc.querySelectorAll('.tile.is-free:not(.is-removed)')];
          const first = free.find(tile => free.some(other => other !== tile && other.firstElementChild.src === tile.firstElementChild.src));
          if (first) {
            const second = free.find(tile => tile !== first && tile.firstElementChild.src === first.firstElementChild.src);
            first.click(); second.click();
          } else doc.getElementById('shuffle').click();
        }
        check(!doc.getElementById('end-screen').hidden, 'April completed through real tile clicks');
        for (const language of ['en','el','tr','zh']) { api.setLanguage(language); noRussian(doc, language); }
      }
      log.textContent += `PASS: ${month}, five languages, seven widths, start/play/pause/resume, language priority.\n`;
    }
    localStorage.setItem('june-bosphorus-level-v2', '0');
    await new Promise((resolve,reject) => { frame.onload=resolve; frame.onerror=reject; frame.src='../games/june/index.html?lang=en'; });
    {
      const doc=frame.contentDocument, api=frame.contentWindow.JuneI18n;
      await ready(doc); await doc.fonts.ready;
      check([...doc.querySelectorAll('.languages button')].map(el=>el.lang).join(',')==='ru,tr,en,el,zh','June: Turkish second');
      for(const language of ['ru','en','el','tr','zh']) {
        api.setLanguage(language); noRussian(doc,language);
        for(const width of [280,320,390,640,768,1024,1280]) {
          frame.width=width; void doc.documentElement.offsetWidth;
          check(doc.documentElement.scrollWidth<=width+1,`June/${language}: no overflow at ${width}`);
        }
      }
      frame.width=1280; doc.getElementById('start').click();
      for(let level=1;level<=5;level++) {
        check(Number(doc.getElementById('scene-number').textContent)===level,'June: correct level');
        for(const language of ['en','el','tr','zh']) {
          api.setLanguage(language); noRussian(doc,language);
          doc.getElementById('hint').click(); noRussian(doc,language);
          doc.getElementById('pause').click(); noRussian(doc,language);
          doc.getElementById('help').click(); noRussian(doc,language);
          doc.getElementById('resume').click();
        }
        const objects=[...doc.querySelectorAll('.object-button')];
        objects[0].click();
        const count=doc.getElementById('counter').querySelector('strong').textContent.match(/\d+/g).join(',');
        for(const language of ['en','el','tr','zh']) {
          api.setLanguage(language); noRussian(doc,language);
          check(doc.getElementById('counter').querySelector('strong').textContent.match(/\d+/g).join(',')===count,'June: found objects preserved');
        }
        objects.slice(1).forEach(el=>el.click());
        await shown(doc.getElementById('finish-screen'));
        for(const language of ['en','el','tr','zh']) { api.setLanguage(language); noRussian(doc,language); }
        if(level<5)doc.getElementById('again').click();
      }
      log.textContent+='PASS: june, five languages, seven widths, all five levels completed, items/help/pause/final.\n';
    }
    await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;frame.src='../games/july/index.html?lang=en';});
    {
      const doc=frame.contentDocument, win=frame.contentWindow, api=win.JulyI18n;
      await doc.fonts.ready;
      check([...doc.querySelectorAll('.languages button')].map(el=>el.lang).join(',')==='ru,tr,en,el,zh','July: Turkish second');
      const inspect = () => {
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);noRussian(doc,language);
          for(const width of [280,320,390,640,768,1024,1280]) {
            frame.width=width;void doc.documentElement.offsetWidth;
            check(doc.documentElement.scrollWidth<=width+1,`July/${language}: no page overflow at ${width}`);
          }
        }
      };
      inspect();doc.getElementById('welcome-start').click();inspect();
      for(const language of ['en','el','tr','zh']) {
        api.setLanguage(language);
        check(doc.querySelectorAll('.person').length===17,'July: all characters');
        check([...doc.querySelectorAll('.person .country-name')].every(el=>el.textContent.trim()),'July: countries translated');
      }
      doc.getElementById('to-places').click();inspect();
      check(doc.querySelectorAll('.place').length===9,'July: all places');
      frame.width=1280;api.setLanguage('en');
      const started=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('July did not start')),30000);
        win.addEventListener('july-start',()=>{clearTimeout(timer);resolve();},{once:true});
      });
      doc.getElementById('start').click();await started;inspect();
      doc.getElementById('pause').click();
      for(const language of ['en','el','tr','zh']) {
        doc.querySelector(`.languages button[lang="${language}"]`).click();noRussian(doc,language);
        check(api.lang===language,'July: language switch works in pause');
      }
      // Exercise result translations/layout with the actual result DOM. This is
      // a presentation fixture, not a claim of a completed timed round: the
      // game correctly pauses whenever the desktop browser loses focus.
      doc.getElementById('pause-panel').hidden=true;
      doc.getElementById('finish-panel').hidden=false;
      for(const language of ['en','el','tr','zh']) {api.setLanguage(language);noRussian(doc,language);}
      log.textContent+='PASS: july, five languages, seven widths, characters/countries/places, pause and result UI fixture (not a full timed playthrough).\n';
    }
    await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;frame.src='../games/march/index.html?lang=tr';});
    {
      const doc=frame.contentDocument,win=frame.contentWindow,api=win.MarchI18n;
      await doc.fonts.ready;
      check([...doc.querySelectorAll('.page-header .languages button')].map(el=>el.lang).join(',')==='ru,tr,en,el,zh','March: Turkish second');
      const inspect=()=>{
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);noRussian(doc,language);
          check(api.missing.length===0,`March: complete dictionary: ${api.missing.join('; ')}`);
          for(const width of [280,320,390,640,768,1024,1280]) {
            frame.width=width;void doc.documentElement.offsetWidth;
            check(doc.documentElement.scrollWidth<=width+1,`March/${language}: no overflow at ${width}`);
          }
        }
      };
      inspect();doc.getElementById('welcome-start').click();inspect();
      const horseName='Luna <b>✨</b>';
      doc.getElementById('horse-name').value=horseName;
      doc.getElementById('name-form').requestSubmit();inspect();
      check(doc.getElementById('name-above').textContent===horseName&&!doc.getElementById('name-above').querySelector('b'),'March: user names remain text, not markup');
      const actions=[...doc.querySelectorAll('#actions button')];
      actions[0].click();actions[0].click();actions[0].click();inspect();
      // Flush queued resize events before starting the winning animation.
      // March intentionally cancels sprite transitions on responsive relayout.
      await new Promise(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(resolve)));
      for(let attempt=0;attempt<10&&!actions[0].disabled;attempt++)for(const button of actions)if(!button.disabled)button.click();
      check(actions[0].disabled,`March: winning trust reached (${doc.getElementById('trust').textContent}); ${doc.getElementById('feedback-summary').textContent}`);
      await shown(doc.getElementById('finish'));
      check(doc.getElementById('finish').open,'March: native finish dialog opened');
      inspect();
      for(const language of ['en','el','tr','zh']) {
        doc.querySelector(`#finish .languages button[lang="${language}"]`).click();
        check(api.lang===language,'March: switch works in modal');noRussian(doc,language);
      }
      const trust=doc.getElementById('trust').textContent;
      api.setLanguage('en');check(doc.getElementById('trust').textContent===trust,'March: trust survives language changes');
      doc.getElementById('finish-again').click();
      check(!doc.getElementById('setup').hidden,'March: another meeting');
      log.textContent+='PASS: march, five languages, seven widths, setup/actions/reactions/history, real win and modal language controls.\n';
    }
    await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;frame.src='../games/december/index.html?lang=en';});
    {
      const doc=frame.contentDocument,win=frame.contentWindow,api=win.DecemberI18n;
      await ready(doc);await doc.fonts.ready;
      check([...doc.querySelectorAll('.languages button')].map(el=>el.lang).join(',')==='ru,en,el,tr,zh','December: English second');
      const inspect=()=>{
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);noRussian(doc,language);
          check(api.missing.length===0,`December: complete dictionary: ${api.missing.join('; ')}`);
          check(doc.querySelector('.brand').getAttribute('href')===`../../index${language==='ru'?'':'.'+language}.html`,'December: localized homepage');
          for(const width of [280,320,390,640,768,1024,1280]) {
            frame.width=width;void doc.documentElement.offsetWidth;
            check(doc.documentElement.scrollWidth<=width+1,`December/${language}: no overflow at ${width}`);
          }
        }
      };
      inspect();frame.width=1280;
      // A silent media-clock fixture drives actual game transitions. The
      // supplied recording is not edited; this is not a real-time audio test.
      let clock=0,audio,rejectPlay=true;
      win.HTMLMediaElement.prototype.play=function(){
        audio=this;
        if(!Object.hasOwn(this,'currentTime')) {
          Object.defineProperty(this,'currentTime',{get:()=>clock,set:value=>{clock=value;}});
          Object.defineProperty(this,'duration',{get:()=>202.919184});
        }
        return rejectPlay ? Promise.reject(new win.DOMException('Test playback rejection','NotAllowedError')) : Promise.resolve();
      };
      win.HTMLMediaElement.prototype.pause=function(){};
      doc.getElementById('start').click();
      await shown(doc.getElementById('audio-error'));inspect();
      rejectPlay=false;doc.getElementById('resume').click();await shown(doc.getElementById('overlay'),30000,true);
      check(doc.getElementById('overlay').hidden,'December: resumed after playback error');
      doc.getElementById('pause').click();inspect();
      const savedScore=doc.getElementById('score').textContent;
      doc.getElementById('resume').click();await shown(doc.getElementById('overlay'),30000,true);
      check(doc.getElementById('score').textContent===savedScore,'December: pause/language preserve score');
      for(const endTime of [69,138,202.919184]) {
        clock=endTime;
        await shown(doc.getElementById('end-screen'));
        inspect();frame.width=1280;
        const result=Number(doc.getElementById('result-score').textContent);
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);
          const category=new Intl.PluralRules(language).select(result);
          const source=category==='one'?'согретое сердце':category==='few'?'согретых сердца':'согретых сердец';
          check(doc.getElementById('result-label').textContent===api.t(source),'December: result pluralization');
        }
        if(endTime<200){
          check(!doc.getElementById('continue-song').hidden,'December: next round available');
          doc.getElementById('continue-song').click();await shown(doc.getElementById('overlay'),30000,true);
        }else check(doc.getElementById('continue-song').hidden,'December: song ended after final round');
      }
      doc.getElementById('restart').click();await shown(doc.getElementById('overlay'),30000,true);
      check(clock===0,'December: restart returns song to beginning');
      audio.dispatchEvent(new win.Event('error'));await shown(doc.getElementById('audio-error'));inspect();
      log.textContent+='PASS: december, five languages, seven widths, playback errors/pause/results and three rounds with a silent media-clock fixture (not a real-time audio playthrough).\n';
    }
    await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;frame.src='../games/october/index.html?lang=en';});
    {
      const doc=frame.contentDocument,win=frame.contentWindow,api=win.OctoberI18n,track=win.OctoberTrack;
      await ready(doc);await doc.fonts.ready;
      check([...doc.querySelectorAll('.languages button')].map(el=>el.lang).join(',')==='ru,en,el,tr,zh','October: English second');
      const inspect=()=>{
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);noRussian(doc,language);
          check(api.missing.length===0,`October: complete dictionary: ${api.missing.join('; ')}`);
          check(doc.querySelector('.brand').getAttribute('href')===`../../index${language==='ru'?'':'.'+language}.html`,'October: localized homepage');
          for(const width of [280,320,390,640,768,1024,1280]) {
            frame.width=width;void doc.documentElement.offsetWidth;
            check(doc.documentElement.scrollWidth<=width+1,`October/${language}: no page overflow at ${width}`);
            const header=doc.querySelector('.page-header').getBoundingClientRect();
            for(const button of doc.querySelectorAll('.languages button')) {
              const box=button.getBoundingClientRect();
              check(box.left>=-1&&box.right<=width+1&&box.bottom<=header.bottom+1,`October/${language}: language switch fits header at ${width}`);
            }
          }
        }
      };
      inspect();frame.width=1280;
      let clock=0,audio,rejectPlay=true;
      win.HTMLMediaElement.prototype.play=function(){
        audio=this;
        if(!Object.hasOwn(this,'currentTime'))Object.defineProperty(this,'currentTime',{get:()=>clock,set:value=>{clock=value;}});
        return rejectPlay?Promise.reject(new win.DOMException('Test rejection','NotAllowedError')):Promise.resolve();
      };
      win.HTMLMediaElement.prototype.pause=function(){};
      const advance=async time=>{clock=time;await new Promise(resolve=>win.requestAnimationFrame(resolve));await new Promise(resolve=>win.requestAnimationFrame(resolve));};
      const danceButtons=[...doc.querySelectorAll('[data-move]')];
      const startPlaying=async id=>{doc.getElementById(id).click();await ready(doc,danceButtons[0]);};
      doc.getElementById('start').click();await shown(doc.getElementById('audio-error'));inspect();
      rejectPlay=false;await startPlaying('resume');
      inspect();frame.width=1280;
      doc.getElementById('sound').click();inspect();doc.getElementById('sound').click();
      for(let round=0;round<3;round++) {
        const start=round*82,end=Math.min(start+82,track.duration);
        let beat=track.beats.findIndex(time=>time>=start+.7),index=0;
        while(beat>=0&&beat<track.beats.length) {
          const show=track.beats[beat]-start,due=track.beats[beat+1]-start;
          if(!Number.isFinite(due)||due+.6>=end-start-1.5)break;
          await advance(start+due);
          check(doc.getElementById('response').classList.contains('is-active'),'October: response cue follows media clock');
          const expected=doc.querySelector('[data-move].is-expected');
          check(!!expected,'October: matching movement is highlighted');
          if(round===0||round===1&&index%3!==0)expected.click();
          else if(round===1)danceButtons.find(button=>button!==expected).click();
          if(index===0){inspect();frame.width=1280;}
          if(round===0&&index===1) {
            const score=doc.getElementById('score').textContent,time=doc.getElementById('time').textContent;
            doc.getElementById('pause').click();inspect();frame.width=1280;
            check(doc.getElementById('score').textContent===score&&doc.getElementById('time').textContent===time,'October: language changes preserve score/time');
            await startPlaying('resume');
          }
          beat+=start>=82?(start>=164||show>=10?2:3):show<15?4:show<30?3:2;
          index++;
        }
        await advance(end);await shown(doc.getElementById('end-screen'));inspect();frame.width=1280;
        const accuracy=Number(doc.getElementById('result-accuracy').textContent.replace('%',''));
        check(round===0?accuracy===100:round===1?accuracy>=50&&accuracy<85:accuracy===0,'October: all three real result branches');
        check(doc.getElementById('continue-track').hidden===(end>=track.duration-.1),'October: next segment availability');
        if(round<2)await startPlaying('continue-track');
      }
      await startPlaying('restart');check(clock===0,'October: restart returns to beginning');
      audio.dispatchEvent(new win.Event('error'));await shown(doc.getElementById('audio-error'));inspect();
      log.textContent+='PASS: october, five languages, seven widths, cues/hits/misses/streaks/pause/audio errors and three round/result branches with a silent media-clock fixture (not real-time audio).\n';
    }
    }
    await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;frame.src='../games/november/index.html?lang=en';});
    {
      const doc=frame.contentDocument,win=frame.contentWindow,api=win.NovemberI18n;
      await ready(doc);await doc.fonts.ready;
      const originalVocabulary=JSON.stringify(win.NovemberVocabulary),words=win.NovemberVocabulary.words;
      const english=['city','street','square','park','bridge','building','district','pavement','transport','port'];
      const russianReadings=['górod','úlitsa','plóshchad’','park','most','zdániye','rayón','trotuár','tránsport','port'];
      const expectedInfo=(word,language)=>{
        const index=Number(word.id.slice(word.id.lastIndexOf('-')+1)),target=language==='zh'?'zh-Hans':language;
        return {
          meaning:word.language===target?'':language==='en'?english[index]:words.find(other=>other.id===`${target}-${index}`).text,
          reading:word.language==='ru'?(language==='ru'?'':russianReadings[index]):word.reading,
        };
      };
      for(const language of ['ru','en','el','tr','zh'])for(const word of words) {
        const expected=expectedInfo(word,language),info=win.NovemberWordDisplay.describe(word,language);
        check(info.meaning===expected.meaning&&info.reading===expected.reading,`November: display translation/transliteration for ${word.id}/${language}`);
        if(word.language==='ru'&&language!=='ru')check(info.readingLanguage==='ru-Latn','November: Russian reading has a Latin language tag');
        if(language==='ru')check(info.reading===word.reading&&info.meaning===(word.language==='ru'?'':word.meaning),'November: original Russian learning aids preserved');
      }
      const stamps=[...doc.querySelectorAll('.language-stamps span')].map(el=>el.textContent);
      check([...doc.querySelectorAll('.page-header .languages button')].map(el=>el.lang).join(',')==='ru,en,el,tr,zh','November: English second');
      const inspect=()=>{
        const score=doc.getElementById('score').textContent,time=doc.getElementById('time').textContent;
        const vocabularyNodes=[...doc.querySelectorAll('.collected-text,#translation-word,.word-text')];
        const vocabularyText=vocabularyNodes.map(el=>el.textContent);
        for(const language of ['ru','en','el','tr','zh']) {
          api.setLanguage(language);noRussian(doc,language);
          check(api.missing.length===0,`November: complete dictionary: ${api.missing.join('; ')}`);
          check(JSON.stringify(win.NovemberVocabulary)===originalVocabulary,'November: vocabulary data stays unchanged');
          check([...doc.querySelectorAll('.language-stamps span')].every((el,i)=>el.textContent===stamps[i]),'November: original word samples stay unchanged');
          check(vocabularyNodes.every((el,i)=>el.textContent===vocabularyText[i]),'November: original collected word text stays unchanged');
          for(const card of doc.querySelectorAll('#collection-cards li,#caught-words li')) {
            const word=words.find(word=>word.id===card.dataset.wordId),info=expectedInfo(word,language);
            const reading=card.querySelector('.collected-reading,.word-reading');
            check(reading.textContent===info.reading&&reading.hidden===!info.reading,'November: collected/review reading updates with UI language');
            const meaning=card.querySelector('.collected-meaning,.word-meaning');
            const expected=card.closest('#collection-cards')?(info.meaning||api.t(win.NovemberVocabulary.languages.find(item=>item.code===word.language).name)):(info.meaning?`— ${info.meaning}`:'');
            check(meaning.textContent===expected&&meaning.lang===language,'November: collected/review meaning follows UI language');
            if(card.closest('#collection-cards'))check(card.title.includes(info.reading)&&(!info.meaning||card.title.includes(info.meaning)),'November: tooltip updates learning aids');
          }
          const latest=words.find(word=>word.id===doc.getElementById('translation').dataset.wordId);
          if(latest) {
            const info=expectedInfo(latest,language);
            check(doc.getElementById('translation-reading').textContent===info.reading&&doc.getElementById('translation-reading').hidden===!info.reading,'November: latest-word reading updates');
            check(doc.getElementById('translation-meaning').textContent===info.meaning,'November: latest-word meaning updates');
          }
          check(doc.getElementById('score').textContent===score&&doc.getElementById('time').textContent===time,'November: language preserves score and time');
          check(doc.querySelector('.brand').getAttribute('href')===`../../index${language==='ru'?'':'.'+language}.html`,'November: localized homepage');
          for(const width of [280,320,390,640,768,1024,1280]) {
            frame.width=width;void doc.documentElement.offsetWidth;
            check(doc.documentElement.scrollWidth<=width+1,`November/${language}: no page overflow at ${width}`);
            for(const button of doc.querySelectorAll('.page-header .languages button')) {
              const box=button.getBoundingClientRect();
              check(box.left>=-1&&box.right<=width+1,`November/${language}: language switch fits at ${width}`);
            }
          }
        }
        frame.width=1280;
      };
      inspect();
      let audio,rejectPlay=true;
      win.HTMLMediaElement.prototype.play=function(){audio=this;return rejectPlay?Promise.reject(new win.DOMException('Test rejection','NotAllowedError')):Promise.resolve();};
      win.HTMLMediaElement.prototype.pause=function(){};
      doc.getElementById('start').click();await shown(doc.getElementById('audio-error'));inspect();
      rejectPlay=false;
      const realRaf=win.requestAnimationFrame.bind(win),pending=[];
      win.requestAnimationFrame=callback=>{pending.push(callback);return pending.length;};
      await new Promise(resolve=>realRaf(resolve));
      let clock=win.performance.now();
      const tick=()=>{const callback=pending.shift();check(!!callback,'November: frame scheduled');callback(clock+=100);};
      const play=async id=>{doc.getElementById(id).click();await ready(doc,doc.getElementById('pause'));};
      await play('resume');inspect();
      // Shuffled words have different widths and arrival times; wait for a real
      // catch rather than assuming the first word meets a jump within 4 seconds.
      for(let i=0;i<200&&doc.getElementById('score').textContent==='0';i++){doc.getElementById('jump').click();tick();}
      check(Number(doc.getElementById('score').textContent)>0,'November: actual jumping catches words');
      const lastWord=words.find(word=>word.text===doc.getElementById('translation-word').textContent);
      check(!!lastWord,'November: caught word comes from original vocabulary');
      for(const language of ['ru','en','el','tr','zh']) {
        api.setLanguage(language);
        const info=expectedInfo(lastWord,language);
        const payload=`${lastWord.text}${info.reading?` (${info.reading})`:''}${info.meaning?` — ${info.meaning}`:''}`;
        check(doc.getElementById('announcement').textContent===api.t('{word}. Поймано слов: {score}.',{word:payload,score:doc.getElementById('score').textContent}),'November: translated announcement preserves original word');
      }
      inspect();doc.getElementById('pause').click();inspect();
      const pausedTime=doc.getElementById('time').textContent;tick();
      check(doc.getElementById('time').textContent===pausedTime,'November: pause freezes the clock');
      await play('resume');
      for(let i=0;i<650&&doc.getElementById('end-screen').hidden;i++){doc.getElementById('jump').click();tick();}
      check(!doc.getElementById('end-screen').hidden,'November: actual timed run completed');inspect();
      const finalScore=Number(doc.getElementById('result-score').textContent);
      for(const language of ['en','el','tr','zh']) {
        api.setLanguage(language);
        check(doc.getElementById('result-label').textContent===api.t(finalScore===1?'пойманное слово':'пойманных слов'),'November: result plural follows the interface language');
      }
      check(finalScore>1&&doc.querySelectorAll('#caught-words li').length===finalScore,'November: collected-word review matches result');
      check([...doc.querySelectorAll('#caught-words .word-text')].every(el=>words.some(word=>word.text===el.textContent)),'November: original review words');
      check([...doc.querySelectorAll('#language-totals strong')].reduce((sum,el)=>sum+Number(el.textContent),0)===finalScore,'November: per-language totals match');
      await play('restart');check(doc.getElementById('score').textContent==='0','November: restart clears round only');
      for(let i=0;i<650&&doc.getElementById('end-screen').hidden;i++)tick();
      check(!doc.getElementById('end-screen').hidden&&doc.getElementById('result-score').textContent==='0','November: zero-catch run completes');inspect();
      check(doc.getElementById('best').textContent.includes(String(finalScore)),'November: best result survives restart');
      await play('restart');
      for(let i=0;i<650&&doc.getElementById('end-screen').hidden;i++) {
        if(doc.getElementById('score').textContent==='0')doc.getElementById('jump').click();
        tick();
      }
      check(doc.getElementById('result-score').textContent==='1','November: one-catch run completes');
      for(const language of ['ru','en','el','tr','zh']) {
        api.setLanguage(language);
        check(doc.getElementById('result-label').textContent===api.t('пойманное слово'),'November: singular result label');
      }
      inspect();
      await play('restart');audio.dispatchEvent(new win.Event('error'));await shown(doc.getElementById('audio-error'));inspect();
      log.textContent+='PASS: november, five interface languages, seven widths, translated learning aids/Russian Latin readings, pause/audio errors, actual catches and three complete runs (zero/one/many) with a silent synthetic animation clock; original flying vocabulary unchanged (not real-time audio).\n';
    }
    log.textContent += `PASS: ${assertions} assertions.\n`;
    document.getElementById('status').textContent = 'All tests passed.';
  } catch (error) {
    log.textContent += `${error.stack}\n`;
    document.getElementById('status').textContent = 'FAILED';
  } finally {
    frame.src = 'about:blank';
    for (const [key,value] of previous) value === null ? localStorage.removeItem(key) : localStorage.setItem(key,value);
  }
})();
