/* Run testJuly() in the July page console. Tests use isolated iframe state. */
async function testJuly(){
  const assert=(value,label)=>{if(!value)throw new Error(label);};
  const html=await(await fetch('index.html')).text();
  const musicSource=await(await fetch('music.js')).text();
  const results=[];
  const expected=['Anta','Vanessa','Derya Hoca','Jawad','Can Hoca','Lana','Madina','Mari','Maria','Mariem','Menna','Salma','Hana','Hafsa','Şadin','Şeyda Hoca','Enes Hoca'];
  const expectedCountries=['sn','de','tr','lb','tr','rs','kz','ge','ru','tn','eg','ma','ba','al','sa,sd','tr','tr'];
  for(const [width,height,dpr] of [[320,568,1],[375,667,2],[390,844,3],[600,800,1],[768,1024,2],[800,838,1],[1024,600,1.25],[1280,720,1],[1366,768,1.5],[1920,1080,2],[844,390,3],[667,375,2]]){
    const frame=document.createElement('iframe');frame.style.cssText=`position:fixed;top:0;left:0;width:${width}px;height:${height}px;border:0;z-index:9999`;
    const preload=`window.__reduced={matches:false};const nativeMatchMedia=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('prefers-reduced-motion')?window.__reduced:nativeMatchMedia(q);Object.defineProperty(window,'devicePixelRatio',{configurable:true,value:${dpr}});window.__frame=null;window.requestAnimationFrame=fn=>{window.__frame=fn;return 1;};window.__ready=new Promise(r=>addEventListener('july-ready',r,{once:true}));window.__errors=[];addEventListener('error',e=>__errors.push(e.message));const noop=()=>{};HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>noop,set:()=>true});`;
    const musicKey=`july-test-music-${width}-${height}`;
    localStorage.removeItem(musicKey);
    const music=musicSource.replace("'july-music-v1'",JSON.stringify(musicKey));
    const mockMusic=`window.__playCalls=0;HTMLMediaElement.prototype.play=function(){window.__playCalls++;Object.defineProperty(this,'paused',{configurable:true,value:false});return Promise.resolve();};`;
    frame.srcdoc=html.replace('<head>',`<head><base href="${location.href}"><script>${preload+mockMusic}<\/script>`)
      .replace(/<script src="music\.js[^>]*><\/script>/,`<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(music)))}"><\/script>`);
    document.body.append(frame);
    try{
      await new Promise(resolve=>frame.onload=resolve);
      const w=frame.contentWindow,d=w.document,$=id=>d.getElementById(id);
      const readableLayout=id=>{
        for(const el of $(id).querySelectorAll('button,p,h1,h2,.name,.role-note')){
          const box=el.getBoundingClientRect();
          if(!box.width||!box.height)continue;
          assert(box.left>=-1&&box.right<=width+1,`${id}: visible ${el.id||el.className||el.tagName}`);
          assert(el.scrollWidth<=el.clientWidth+1,`${id}: unclipped text ${el.id||el.className||el.tagName}`);
        }
      };
      const fittedMatch=()=>{
        assert(w.scrollY===0,'match resets selection scroll');
        assert(d.documentElement.scrollHeight<=height,'match has no page scroll');
        for(const el of [d.querySelector('.page-header'),$('hud'),$('canvas'),$('you-tag'),$('ai-tag'),$('match-bottom'),d.querySelector('.page-footer')]){
          const b=el.getBoundingClientRect();
          assert(b.top>=-1&&b.bottom<=height+1,`match fits vertically: ${el.id||el.className} at ${width}x${height}`);
        }
        const c=$('canvas'),b=c.getBoundingClientRect();
        assert(b.width>0&&b.height>0,'court is not clipped away');
        assert(Math.abs(b.width/b.height-16/9)<.01,`court aspect ratio preserved: ${width}×${height}, canvas ${b.width}×${b.height}`);
        assert(Math.abs(c.width-Math.round(b.width*w.devicePixelRatio))<=1,'HiDPI width matches physical pixels');
        assert(Math.abs(c.height-Math.round(b.height*w.devicePixelRatio))<=1,'HiDPI height matches physical pixels');
        const frame=$('court-artwork'),a=frame.getBoundingClientRect(),slot=$('court-viewport').getBoundingClientRect(),style=w.getComputedStyle(frame);
        assert(style.overflow==='hidden','picture clipped to its own frame');
        assert(a.left>=slot.left-1&&a.right<=slot.right+1&&a.top>=slot.top-1&&a.bottom<=slot.bottom+1,'whole blue frame fits court slot');
        assert(b.left>=a.left+parseFloat(style.borderLeftWidth)-1&&b.right<=a.right-parseFloat(style.borderRightWidth)+1&&b.top>=a.top+parseFloat(style.borderTopWidth)-1&&b.bottom<=a.bottom-parseFloat(style.borderBottomWidth)+1,'picture is inside blue frame on all four sides');
      };
      await w.__ready;
      const checkSorting=()=>{
        const before=w.JulyGame.snapshot(),nodes=[...$('roster').children,...$('places').children];
        for(const lang of ['ru','tr']){
          $(`lang-${lang}`).click();
          const after=w.JulyGame.snapshot();
          assert(before.player===after.player&&before.partner===after.partner&&before.place===after.place,'language preserves selected pair and location');
          for(const [id,items] of [['roster',w.JULY_DATA.people],['places',w.JULY_DATA.places]]){
            const names=[...$(id).children].map(button=>items[Number(button.dataset.index)][lang]);
            const collator=new Intl.Collator(lang,{sensitivity:'base'});
            assert(names.every((name,index)=>index===0||collator.compare(names[index-1],name)<=0),`${id} alphabetic in ${lang}`);
          }
          for(const button of $('roster').children){
            const index=Number(button.dataset.index),person=w.JULY_DATA.people[index];
            assert(person.countries.join(',')===expectedCountries[index],'correct countries for every character');
            const expectedOrigin=person.countries.map(code=>w.JULY_DATA.countries[code][lang]).join(lang==='ru'?' и ':' ve ');
            assert(button.querySelector('.country-name').textContent===expectedOrigin&&button.getAttribute('aria-label').includes(expectedOrigin),'localized country text and accessible label');
            const flags=[...button.querySelectorAll('.country-flag')];
            assert(flags.length===person.countries.length&&flags.every((flag,index)=>flag.src.endsWith(`/flags/${person.countries[index]}.png`)),'matching local flags');
            const card=button.getBoundingClientRect();
            if(card.width){
              for(const node of button.querySelectorAll('.country-name,.country-flag')){
                const b=node.getBoundingClientRect();
                assert(b.left>=card.left-1&&b.right<=card.right+1&&b.bottom<=card.bottom+1,'country captions fit character cards');
              }
              assert(flags.every(flag=>flag.getBoundingClientRect().height<=16),'flags remain small at every viewport');
            }
          }
        }
        assert(nodes.every(node=>node.isConnected),'sorting retains original interactive buttons');
      };
      const saved=w.localStorage.getItem('july-language');
      try{
        $('lang-ru').click();
        const audio=$('background-music');
        assert(w.__playCalls===0&&audio.preload==='none'&&audio.loop,'music waits for match and loops');
        assert(audio.volume===.2&&!audio.muted,'quiet default music volume');
        $('music-toggle').click();$('music-toggle').click();
        assert(w.__playCalls===0,'welcome sound controls never autoplay');
        assert(w.JulyGame.snapshot().state==='setup','initial setup');
        assert(w.JulyGame.snapshot().screen==='welcome'&&!$('welcome-screen').hidden&&$('people-screen').hidden,'welcome before selection');
        assert(d.documentElement.scrollWidth<=width,'welcome: no horizontal overflow');
        readableLayout('welcome-screen');
        assert($('welcome-screen').textContent.includes('bakırcılık'),'craft introduction');
        assert($('welcome-screen').textContent.includes('Играем в волейбол. Выбери, за кого, с кем и где хочешь играть. Передвигай персонажа влево и вправо под мяч. Цель\u00a0— удержать мяч в воздухе.'),'concise welcome rules with nonbreaking space');
        const controls=d.querySelector('.welcome-controls');
        assert(controls.textContent.includes('На компьютере — клавиатурой:')&&controls.querySelectorAll('kbd').length===6,'prominent keyboard and touch instructions');
        assert(parseFloat(w.getComputedStyle(controls).borderTopWidth)>=2&&parseFloat(w.getComputedStyle(controls).fontSize)>=14,'control instructions highlighted without tiny type');
        assert(!d.body.textContent.includes('Без сетки и соперничества.'),'removed old tagline');
        assert(parseFloat(w.getComputedStyle($('welcome-title')).fontSize)===(width<=600?38:44),'monthly welcome title scale');
        assert(parseFloat(w.getComputedStyle($('welcome-screen').querySelector('.lead')).fontSize)>=15,'readable welcome text');
        $('lang-tr').click();assert($('welcome-start').textContent===w.JULY_I18N.tr.welcomeStart,'Turkish welcome');
        assert(controls.textContent.includes('Bilgisayarda — klavyeyle:')&&controls.querySelectorAll('kbd').length===6,'Turkish control instructions');
        assert(d.documentElement.scrollWidth<=width,'Turkish welcome: no horizontal overflow');
        readableLayout('welcome-screen');
        $('welcome-start').click();assert(w.JulyGame.snapshot().screen==='people','welcome button opens pair selection');
        $('back-welcome').click();assert(w.JulyGame.snapshot().screen==='welcome','return to welcome');
        $('lang-ru').click();$('welcome-start').click();
        assert(d.querySelectorAll('.person').length===17,'17 people');assert(d.querySelectorAll('.place').length===9,'9 places');
        checkSorting();$('lang-ru').click();
        for(const el of d.querySelectorAll('[data-i18n]'))assert(w.JULY_I18N.ru[el.dataset.i18n]&&w.JULY_I18N.tr[el.dataset.i18n],`translation ${el.dataset.i18n}`);
        for(const el of d.querySelectorAll('[data-label]'))assert(w.JULY_I18N.ru[el.dataset.label]&&w.JULY_I18N.tr[el.dataset.label],`aria translation ${el.dataset.label}`);
        assert(d.documentElement.scrollWidth<=width,'people: no horizontal overflow');
        readableLayout('people-screen');
        assert(parseFloat(w.getComputedStyle(d.querySelector('.person .name')).fontSize)>=13,'readable character names');
        assert(parseFloat(w.getComputedStyle(d.querySelector('.role-note')).fontSize)>=12,'readable role descriptions');
        for(let i=0;i<17;i++){
          $('role-player').click();$('roster').querySelector(`[data-index="${i}"]`).click();
          let s=w.JulyGame.snapshot();assert(s.player===i&&s.player!==s.partner,'player distinct');
          $('role-partner').click();$('roster').querySelector(`[data-index="${i}"]`).click();
          s=w.JulyGame.snapshot();assert(s.partner===i&&s.player!==s.partner,'partner swaps safely');
        }
        for(let i=0;i<50;i++){$('random-people').click();const s=w.JulyGame.snapshot();assert(s.player!==s.partner,'random distinct');}
        $('lang-tr').click();assert(w.JULY_DATA.people.every((p,i)=>p.tr===expected[i]),'exact Turkish names');assert(d.documentElement.lang==='tr','document language');
        readableLayout('people-screen');
        $('to-places').click();assert(!$('places-screen').hidden,'places screen');
        assert(Boolean($('places').compareDocumentPosition($('start'))&w.Node.DOCUMENT_POSITION_FOLLOWING),'launch button follows location cards');
        const updatedCan=$('roster').querySelector('[data-index="4"] img');
        assert(updatedCan.src.includes('can.webp?v=3'),'updated Can Hoca asset bypasses old browser cache');
        assert(d.documentElement.scrollWidth<=width,'places: no horizontal overflow');
        readableLayout('places-screen');
        for(const [index,id,ru,tr] of [[7,'kemah','Кемах','Kemah'],[8,'kemaliye','Кемалие','Kemaliye']]){
          assert(w.JULY_DATA.places[index].id===id&&w.JULY_DATA.places[index].ru===ru&&w.JULY_DATA.places[index].tr===tr,'new location data');
          const button=$('places').querySelector(`[data-index="${index}"]`);
          button.click();assert(w.JulyGame.snapshot().place===index,'new location selectable');
          assert(button.querySelector('span').textContent===tr,'new location Turkish label');
        }
        const random=w.Math.random;
        try{for(let index=0;index<9;index++){w.Math.random=()=>(index+.5)/9;$('random-place').click();assert(w.JulyGame.snapshot().place===index,'all nine locations in random pool');}}
        finally{w.Math.random=random;}
        assert(parseFloat(w.getComputedStyle(d.querySelector('.place span')).fontSize)>=13,'readable location names');
        $('places').querySelector('[data-index="6"]').click();assert(w.JulyGame.snapshot().place===6,'specific place');$('random-place').click();
        $('places').querySelector('[data-index="6"]').click();w.scrollTo(0,d.documentElement.scrollHeight);
        checkSorting();
        const started=new Promise(resolve=>w.addEventListener('july-start',resolve,{once:true}));$('start').click();await started;
        assert(w.JulyGame.snapshot().state==='playing','match starts');assert(!$('match-screen').hidden,'match visible');
        assert(w.__playCalls===1,'first match starts music');
        await Promise.resolve();await Promise.resolve();await Promise.resolve();
        audio.currentTime=25;
        $('music-toggle').click();assert(audio.muted&&audio.currentTime===25,'mute preserves playback position');
        $('music-toggle').click();
        $('music-volume').value='35';$('music-volume').dispatchEvent(new w.Event('input'));
        assert(audio.volume===.35&&!audio.muted&&JSON.parse(w.localStorage.getItem(musicKey)).volume===.35,'volume and preferences');
        $('music-volume').value='0';$('music-volume').dispatchEvent(new w.Event('input'));
        assert(audio.muted,'zero volume mutes music');
        $('music-volume').value='35';$('music-volume').dispatchEvent(new w.Event('input'));
        assert(d.documentElement.scrollWidth<=width,'match: no horizontal overflow');
        readableLayout('match-screen');
        fittedMatch();
        assert($('you-tag').getBoundingClientRect().top>=$('canvas').getBoundingClientRect().bottom,'labels do not cover players');
        let now=100;w.__frame(now);now+=1000;w.__frame(now);assert(w.JulyGame.snapshot().elapsed<.11,'giant frame clamped');
        $('pause').click();assert(w.JulyGame.snapshot().state==='paused','pause');const elapsed=w.JulyGame.snapshot().elapsed;
        readableLayout('pause-panel');
        now+=10000;w.__frame(now);assert(w.JulyGame.snapshot().elapsed===elapsed,'pause freezes timer');
        $('lang-ru').click();assert($('pause-title').textContent===w.JULY_I18N.ru.pauseTitle,'paused language switch');
        assert($('music-toggle').textContent===w.JULY_I18N.ru.musicOn&&audio.currentTime===25&&w.__playCalls===1,'pause and language preserve music');
        fittedMatch();
        const oldDpr=w.devicePixelRatio;
        Object.defineProperty(w,'devicePixelRatio',{configurable:true,value:oldDpr+1});
        w.dispatchEvent(new w.Event('resize'));fittedMatch();
        Object.defineProperty(w,'devicePixelRatio',{configurable:true,value:oldDpr});w.dispatchEvent(new w.Event('resize'));
        $('resume').click();w.__frame(now+=16.667);
        const oldX=w.JulyGame.snapshot().playerX;
        w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
        for(let i=0;i<12;i++)w.__frame(now+=16.667);
        w.document.dispatchEvent(new w.KeyboardEvent('keyup',{key:'ArrowRight',bubbles:true}));
        assert(w.JulyGame.snapshot().playerX>oldX,'keyboard moves player');
        for(let i=0;i<3610&&w.JulyGame.snapshot().state==='playing';i++)w.__frame(now+=16.667);
        assert(w.JulyGame.snapshot().state==='ending'&&$('overlay').hidden,'minute ends with a coda, not abrupt results');
        const finalScore=w.JulyGame.snapshot();
        assert(finalScore.elapsed===60&&$('match-screen').inert,'coda stops gameplay at exactly 60 seconds');
        w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
        $('pause').click();
        for(let i=0;i<85;i++)w.__frame(now+=16.667);
        assert(w.JulyGame.snapshot().state==='ending'&&Number($('court-artwork').style.getPropertyValue('--closing'))>0,'scene brightens gradually before results');
        $('lang-tr').click();assert(w.JulyGame.snapshot().state==='ending','language switch preserves coda');
        assert($('tempo').textContent===w.JULY_I18N.tr.minuteDone,'localized ending caption');
        fittedMatch();
        for(let i=0;i<100&&w.JulyGame.snapshot().state==='ending';i++)w.__frame(now+=16.667);
        const afterCoda=w.JulyGame.snapshot();
        assert(afterCoda.hits===finalScore.hits&&afterCoda.drops===finalScore.drops&&afterCoda.elapsed===60&&afterCoda.playerX===finalScore.playerX,'coda cannot change score, clock or player');
        assert($('overlay').classList.contains('soft-finish'),'results use soft entrance');
        assert($('background-music')===audio&&audio.currentTime===25&&w.__playCalls===1,'ending and results preserve music');
        assert(w.JulyGame.snapshot().state==='finished','full minute completes');assert(w.JulyGame.snapshot().elapsed===60,'exact 60 active seconds');
        assert(!$('finish-panel').hidden,'results visible');assert(Number($('result-drops').textContent)>0,'drops trigger new serves');
        readableLayout('finish-panel');
        $('lang-tr').click();assert($('finish-title').textContent===w.JULY_I18N.tr.finishTitle,'result translation');
        readableLayout('finish-panel');
        const replayed=new Promise(resolve=>w.addEventListener('july-start',resolve,{once:true}));$('again').click();await replayed;
        assert(w.JulyGame.snapshot().elapsed===0&&w.JulyGame.snapshot().hits===0,'replay resets statistics');
        assert(audio.currentTime===25&&audio.volume===.35&&w.__playCalls===1,'replay continues same track without a new play or seek');
        assert(!$('court-artwork').style.getPropertyValue('--closing')&&!$('overlay').classList.contains('soft-finish'),'replay clears ending visuals');
        if(width===800){
          w.__reduced.matches=true;
          for(let i=0;i<3620&&w.JulyGame.snapshot().state==='playing';i++)w.__frame(now+=16.667);
          assert(w.JulyGame.snapshot().state==='finished','reduced motion skips visual coda');
          const restarted=new Promise(resolve=>w.addEventListener('july-start',resolve,{once:true}));$('again').click();await restarted;
          w.__reduced.matches=false;
        }
        $('pause').click();$('pause-choose').click();assert(w.JulyGame.snapshot().screen==='people','return to pair');
        assert(audio.currentTime===25&&!audio.muted&&w.__playCalls===1,'return to selection leaves music playing');
        assert(!d.documentElement.classList.contains('match-mode'),'selection restores normal page scrolling');
        assert(w.__errors.length===0,`runtime errors: ${w.__errors.join(', ')}`);
        results.push({width,height,dpr,checks:'passed'});
      }finally{if(saved===null)w.localStorage.removeItem('july-language');else w.localStorage.setItem('july-language',saved);}
    }finally{frame.remove();localStorage.removeItem(musicKey);}
  }
  // Deterministic perfect-position player: computer should not lose reachable balls.
  let minimum=Infinity;
  for(let seed=1;seed<=200;seed++){
    let n=seed;const r=new JulyEngine.Rally(()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296));
    while(!r.done){r.step(1/120,{target:r.expected==='left'?r.intercept()-34:r.left.x});assert(Number.isFinite(r.ball.x+r.ball.y),'finite physics');}
    assert(r.drops===0,'reachable cooperative rally');assert(r.elapsed===60,'model duration');minimum=Math.min(minimum,r.hits);
  }
  results.push({simulations:200,minimumHits:minimum,drops:0,checks:'passed'});
  return results;
}

/* Separate smoke test with real Canvas: responsive resizing while paused,
   physical-pixel backing store, filtering and nontransparent scene pixels. */
async function testJulyRendering(){
  const frame=document.createElement('iframe');
  frame.style.cssText='position:fixed;left:0;top:0;width:1366px;height:768px;border:0;z-index:9999';
  frame.src=location.href;document.body.append(frame);
  let saved;
  try{
    await new Promise(resolve=>frame.onload=resolve);
    const w=frame.contentWindow,d=w.document,$=id=>d.getElementById(id);
    w.HTMLMediaElement.prototype.play=function(){return Promise.resolve();};
    saved=w.localStorage.getItem('july-language');
    Object.defineProperty(w,'devicePixelRatio',{configurable:true,value:2});
    $('lang-tr').click();$('welcome-start').click();$('to-places').click();
    for(let index=0;index<w.JULY_DATA.places.length;index++){
      $('places').querySelector(`[data-index="${index}"]`).click();
      const started=new Promise(resolve=>w.addEventListener('july-start',resolve,{once:true}));$('start').click();await started;$('pause').click();
      if($('match-place').textContent!==w.JULY_DATA.places[index].tr)throw new Error('Location failed to start');
    }
    const results=[];
    for(const [width,height] of [[1366,768],[800,600],[390,844],[844,390],[1920,1080]]){
      frame.style.width=`${width}px`;frame.style.height=`${height}px`;
      await new Promise(resolve=>w.requestAnimationFrame(()=>w.requestAnimationFrame(resolve)));
      const c=$('canvas'),b=c.getBoundingClientRect(),ctx=c.getContext('2d');
      const check=(value,label)=>{if(!value)throw new Error(`${label}: ${width}×${height}`);};
      check(Math.abs(c.width-Math.round(b.width*2))<=1,'real raster density');
      check(Math.abs(c.height-Math.round(b.height*2))<=1,'real raster height');
      check($('match-bottom').getBoundingClientRect().bottom<=height+1,'controls visible after resize');
      check(d.querySelector('.page-footer').getBoundingClientRect().bottom<=height+1,'footer visible after resize');
      check(d.documentElement.scrollHeight<=height,'no scroll after resize');
      check(ctx.imageSmoothingQuality==='high','high quality image filtering');
      check(ctx.getImageData(Math.floor(c.width/2),Math.floor(c.height/4),1,1).data[3]===255,'real scene rendered');
      const artwork=$('court-artwork'),a=artwork.getBoundingClientRect(),s=w.getComputedStyle(artwork);
      check(b.left>=a.left+parseFloat(s.borderLeftWidth)-1&&b.right<=a.right-parseFloat(s.borderRightWidth)+1&&b.top>=a.top+parseFloat(s.borderTopWidth)-1&&b.bottom<=a.bottom-parseFloat(s.borderBottomWidth)+1,'landscape stays inside blue border after resize');
      results.push({width,height,dpr:2,canvas:[c.width,c.height],checks:'passed'});
    }
    return results;
  }finally{
    if(saved!==undefined){if(saved===null)localStorage.removeItem('july-language');else localStorage.setItem('july-language',saved);}
    frame.remove();
  }
}
