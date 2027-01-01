/* Test-only controller adapter. No application state injection or player storage. */
window.LateMonthAdapter=Object.freeze({
  views(month){return month==='october'
    ? ['menu','countdown','game','cue','hit','wrong','pause','resume','buffer','middle','finish','finish2','finish3','replay']
    : month==='november'
      ? ['menu','game','jump','collection','pause','resume','finish','review','replay']
      : ['menu','game','move','pause','resume','buffer','middle','finish','finish2','finish3','replay'];},
  async show(month,view,doc,win,check){
    const $=id=>doc.getElementById(id),click=id=>$(id).click();
    const settle=async()=>{await Promise.resolve();await Promise.resolve();};
    const advance=seconds=>win.fixtureFrames.advance(seconds,.05);
    await new Promise((resolve,reject)=>{
      if(!$('start').disabled)return resolve();
      const timer=setTimeout(()=>{observer.disconnect();reject(Error(month+': assets timeout'));},30000);
      const observer=new MutationObserver(()=>{if(!$('start').disabled){clearTimeout(timer);observer.disconnect();resolve();}});
      observer.observe($('start'),{attributes:true});
    });
    check(!$('load-error')||$('load-error').hidden,month+': real assets loaded');
    if(view==='menu')return;
    const start=async id=>{click(id);await settle();if(month==='october'){
      check(!$('countdown').hidden,'October: genuine countdown');
      if(view==='countdown')return;
      advance(3.2);await settle();
    }check($('overlay').hidden,month+': original controller playing');advance(.1);};
    await start('start');
    if(['game','countdown'].includes(view))return;
    if(month==='october'&&['cue','hit','wrong'].includes(view)){
      const beat=win.OctoberTrack.beats.findIndex(time=>time>=.7);
      win.fixtureMedia.seek(win.OctoberTrack.beats[beat+1]);advance(.001);
      const expected=doc.querySelector('[data-move].is-expected');
      check(expected,'October: real response window');
      if(view==='cue')return;
      (view==='hit'?expected:doc.querySelector('[data-move]:not(.is-expected)')).click();
      check(view==='hit'?+$('score').textContent>0:$('score').textContent==='0','October: actual '+view+' input');
      if(view==='wrong')check($('feedback').textContent===win.OctoberI18n.t('Другое движение — танцуем дальше'),'October: original wrong-move feedback');
      return;
    }
    if(month==='november'){
      const jumping=()=>click('jump');
      if(view==='jump'){jumping();advance(.2);return;}
      // Repeated genuine jump requests, with original collision checks.
      for(let n=0;n<180&&+$('score').textContent<1;n++){jumping();advance(.05);}
      check(+$('score').textContent>0,'November: genuinely collected word');
      if(view==='collection')return;
    }
    if(view==='move'){
      win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'ArrowRight',bubbles:true,cancelable:true}));
      advance(.35);win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'ArrowRight',bubbles:true}));return;
    }
    if(['pause','resume'].includes(view)){
      click('pause');check(!$('pause-screen').hidden,month+': actual pause');
      const frozen=[$('score').textContent,$('time').textContent];advance(.5);
      check(JSON.stringify(frozen)===JSON.stringify([$('score').textContent,$('time').textContent]),month+': pause freezes round');
      if(view==='pause')return;
      click('resume');await settle();if(month==='october'){advance(3.2);await settle();}
      check($('overlay').hidden,month+': actual resume');advance(.2);return;
    }
    if(view==='buffer'){
      const time=$('time').textContent;win.fixtureMedia.freeze(true);advance(2);
      check($('time').textContent===time,month+': buffering freezes round clock');
      win.fixtureMedia.freeze(false);return;
    }
    if(view==='middle'){advance(42);return;}
    check(['finish','finish2','finish3','review','replay'].includes(view),month+': known view '+view);
    const rounds=view==='finish3'?3:view==='finish2'?2:1;
    for(let round=0;round<rounds;round++){
      advance(month==='october'?83:month==='november'?61:70);
      check(!$('end-screen').hidden&&$('time').textContent==='0:00',month+': genuine round '+(round+1)+' finish');
      if(round<rounds-1)await start(month==='october'?'continue-track':'continue-song');
    }
    if(rounds===3)check($(month==='october'?'continue-track':'continue-song').hidden,month+': song exhausted after third segment');
    if(view==='review'){check(!$('word-review').hidden,'November: actual caught-word review');$('word-review').open=true;}
    if(view==='replay'){await start('restart');check($('score').textContent==='0',month+': real replay reset');}
  },
  snapshot(doc,win){
    return {
      counters:['score','time','result-score','result-accuracy','result-combo','result-hits','collection-count','review-count','sync-value','target-symbol','robot-symbol'].map(id=>[id,doc.getElementById(id)?.textContent]),
      screens:[...doc.querySelectorAll('#overlay,#start-screen,#pause-screen,#end-screen,#hud,#play-ui,#countdown,#word-review')].map(element=>[element.id,element.hidden,element.open,element.inert]),
      collection:[...doc.querySelectorAll('[data-word-id]')].map(element=>[element.id,element.dataset.wordId]),
      vocabulary:win.NovemberVocabulary?JSON.stringify(win.NovemberVocabulary):null,
      media:win.fixtureMedia.snapshot(),
      memory:[...win.testMemory].filter(([key])=>!key.includes('language')),
      canvas:doc.querySelector('canvas').toDataURL(),
    };
  },
  vocabularyAnnouncement(doc,win){
    const id=doc.getElementById('translation')?.dataset.wordId;
    const word=win.NovemberVocabulary.words.find(word=>word.id===id);
    if(!word)return null;
    const info=win.NovemberWordDisplay.describe(word,win.NovemberI18n.lang);
    const description=`${word.text}${info.reading?` (${info.reading})`:''}${info.meaning?` — ${info.meaning}`:''}`;
    return win.NovemberI18n.t('{word}. Поймано слов: {score}.',{
      word:description,score:doc.querySelectorAll('.collected-card').length,
    });
  },
  inspect(month,doc,win,check){
    if(month!=='november')return;
    const vocabulary=win.NovemberVocabulary.words;
    for(const card of doc.querySelectorAll('.collected-card,#caught-words > li')){
      const word=vocabulary.find(word=>word.id===card.dataset.wordId);
      const info=win.NovemberWordDisplay.describe(word,win.NovemberI18n.lang);
      const text=card.querySelector('.collected-text,.word-text');
      check(text.textContent.replace(/\u00a0/g,'').trim()===word.text,'November: original vocabulary text retained');
      const reading=card.querySelector('.collected-reading,.word-reading');
      check(reading.textContent===info.reading&&reading.hidden===!info.reading,'November: reading follows interface');
      const meaning=card.querySelector('.collected-meaning,.word-meaning');
      const fallback=card.classList.contains('collected-card')?win.NovemberI18n.t({ru:'Русский',el:'Греческий',tr:'Турецкий','zh-Hans':'Китайский'}[word.language]):'';
      check(meaning.textContent.replace(/^—\s*/,'')===(info.meaning||fallback),'November: meaning follows interface');
    }
  },
});
