(() => {
  'use strict';
  const $=id=>document.getElementById(id),{people,places}=window.JULY_DATA,{Rally,W,H,FLOOR}=window.JulyEngine;
  Object.assign(window.JULY_I18N, window.JULY_TRANSLATIONS.dictionaries);
  for (const category of ['people','places','countries']) {
    const entries = category === 'countries' ? Object.entries(window.JULY_DATA.countries) : window.JULY_DATA[category].map(entry => [entry.id,entry]);
    for (const [language, values] of Object.entries(window.JULY_TRANSLATIONS[category])) {
      for (const [id, entry] of entries) entry[language] = values[id];
    }
  }
  GameLocale.controls('tr');
  const images=new Map(),keys=new Set(),held=new Map(),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let lang='ru',player=0,partner=1,place=0,role='player',screen='welcome',state='setup',model=null;
  let target=null,last=0,accumulator=0,messageKey='',messageUntil=0,loadSerial=0;
  const ENDING_SECONDS=2.8;
  let ending=null;
  let announcement=null;
  lang=GameLocale.initial('july');
  const t=(key,vars={})=>(window.JULY_I18N[lang][key]||key).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??'');
  const name=p=>p[lang];
  const origin=p=>new Intl.ListFormat(lang,{style:'long',type:'conjunction'}).format(p.countries.map(code=>name(window.JULY_DATA.countries[code])));
  function image(id){
    if(images.has(id))return images.get(id);
    const img=new Image();img.src=`assets/${id}.webp?v=${['can','lana'].includes(id)?3:2}`;images.set(id,img);return img;
  }
  function ready(img){
    if(img.complete)return img.naturalWidth ? Promise.resolve() : Promise.reject(new Error(img.src));
    return new Promise((resolve,reject)=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',reject,{once:true});});
  }
  // Failed downloads are replaceable: a retry does not retain a broken Image.
  function asset(id){let img=images.get(id);if(img?.complete&&!img.naturalWidth)images.delete(id);return image(id);}
  function renderSelection(){
    for(const [id,index] of [['player',player],['partner',partner]]){
      $(`${id}-preview`).src=image(people[index].id).src;$(`${id}-name`).textContent=name(people[index]);
      $(`role-${id}`).setAttribute('aria-pressed',String(role===id));
    }
    $('selection-caption').textContent=t(role==='player'?'selectYou':'selectPartner');
    for(const button of $('roster').children){
      const i=Number(button.dataset.index);
      const selected=i===player?'player':i===partner?'partner':'';
      button.dataset.role=selected;button.setAttribute('aria-pressed',String(Boolean(selected)));
      button.querySelector('.name').textContent=name(people[i]);
      button.querySelector('.country-name').textContent=origin(people[i]);
      const fullName=`${name(people[i])} · ${origin(people[i])}`;
      button.setAttribute('aria-label',selected?t(selected==='player'?'selectedYou':'selectedPartner',{name:fullName}):fullName);
      const badge=button.querySelector('.role-badge');badge.hidden=!selected;badge.textContent=selected==='player'?'1':'2';
    }
    for(const button of $('places').children){
      const i=Number(button.dataset.index);
      button.setAttribute('aria-pressed',String(i===place));button.querySelector('span').textContent=name(places[i]);
    }
    const collator=new Intl.Collator(lang,{sensitivity:'base'});
    for(const [id,items] of [['roster',people],['places',places]]){
      const list=$(id);
      const sorted=[...list.children].sort((a,b)=>collator.compare(name(items[Number(a.dataset.index)]),name(items[Number(b.dataset.index)])));
      if(sorted.some((button,index)=>list.children[index]!==button))list.append(...sorted);
    }
  }
  function localize(){
    window.JulyMusic.localize(lang);
    GameLocale.apply('july',lang);document.title=t('pageTitle');
    document.querySelector('meta[name="description"]').content=t('pageTitle')+' · '+t('artNote');
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.innerHTML=t(el.dataset.i18n);});
    document.querySelectorAll('[data-label]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.label));});
    $('fullscreen').title=t('fullscreen');$('pause').title=t('pause');
    renderSelection();if(model){matchLabels();hud();renderResults();draw();}
    if(announcement)$('match-announcement').textContent=t(announcement.key,announcement.vars);
    if(state==='loading')$('start').textContent=t('loading');
    if(!$('load-error').hidden)$('load-error').textContent=t('loadError');
  }
  people.forEach((p,i)=>{
    const b=document.createElement('button');b.type='button';b.className='person';b.dataset.index=String(i);
    const img=document.createElement('img');img.src=image(p.id).src;img.alt='';img.draggable=false;
    const label=document.createElement('span');label.className='name';
    const country=document.createElement('span');country.className='person-country';
    const flags=document.createElement('span');flags.className='country-flags';flags.setAttribute('aria-hidden','true');
    for(const code of p.countries){
      const flag=document.createElement('img');flag.src=`assets/flags/${code}.png`;flag.alt='';flag.className='country-flag';flag.draggable=false;
      flags.append(flag);
    }
    const countryName=document.createElement('span');countryName.className='country-name';country.append(flags,countryName);
    const badge=document.createElement('span');badge.className='role-badge';badge.setAttribute('aria-hidden','true');
    b.append(img,label,country,badge);b.addEventListener('click',()=>{
      if(role==='player'){if(i===partner)partner=player;player=i;role='partner';}
      else{if(i===player)player=partner;partner=i;}
      renderSelection();
    });$('roster').append(b);
  });
  places.forEach((p,i)=>{
    const b=document.createElement('button');b.type='button';b.className='place';b.dataset.index=String(i);
    const img=document.createElement('img');img.src=`assets/${p.id}.webp`;img.alt='';img.loading='lazy';
    b.append(img,document.createElement('span'));b.addEventListener('click',()=>{place=i;renderSelection();});$('places').append(b);
  });
  function clearInput(){keys.clear();held.clear();target=null;}
  function show(next){
    ending=null;$('court-artwork').style.removeProperty('--closing');$('overlay').classList.remove('soft-finish');
    screen=next;for(const id of ['welcome','people','places','match'])$(`${id}-screen`).hidden=id!==next;
    document.documentElement.classList.toggle('match-mode',next==='match');
    if(next==='match')window.scrollTo(0,0);
    $('overlay').hidden=true;$('pause-panel').hidden=true;$('finish-panel').hidden=true;
    $('match-screen').inert=false;clearInput();
  }
  function setup(){loadSerial++;state='setup';role='player';$('start').disabled=false;$('start').textContent=t('start');show('people');renderSelection();$('role-player').focus({preventScroll:true});}
  $('welcome-start').onclick=setup;
  $('back-welcome').onclick=()=>{state='setup';show('welcome');$('welcome-start').focus({preventScroll:true});};
  $('role-player').onclick=()=>{role='player';renderSelection();};$('role-partner').onclick=()=>{role='partner';renderSelection();};
  $('random-people').onclick=()=>{player=Math.floor(Math.random()*people.length);partner=(player+1+Math.floor(Math.random()*(people.length-1)))%people.length;renderSelection();};
  $('random-place').onclick=()=>{place=Math.floor(Math.random()*places.length);renderSelection();};
  $('to-places').onclick=()=>{show('places');$('places-title').setAttribute('tabindex','-1');$('places-title').focus({preventScroll:true});};
  $('back-people').onclick=setup;
  function setLanguage(code){
    if(!GameLocale.codes.includes(code))return;
    lang=code;try{localStorage.setItem('july-language',lang);}catch{}localize();
  }
  window.JulyI18n=Object.freeze({t,setLanguage,get lang(){return lang;}});
  for(const code of GameLocale.codes)$(`lang-${code}`).onclick=()=>setLanguage(code);
  function matchLabels(){
    $('match-place').textContent=name(places[place]);
    $('you-tag').textContent=t('youTag',{name:name(people[player])});$('ai-tag').textContent=t('aiTag',{name:name(people[partner])});
  }
  async function start(){
    const serial=++loadSerial;state='loading';$('start').disabled=true;$('start').textContent=t('loading');$('load-error').hidden=true;
    try{
      await Promise.all([people[player].id,people[partner].id,places[place].id,'ball'].map(id=>ready(asset(id))));
      if(serial!==loadSerial)return;
      model=new Rally();announcement=null;$('match-announcement').textContent='';state='playing';show('match');matchLabels();messageKey='serve';messageUntil=2;last=0;accumulator=0;
      window.JulyMusic.start();
      hud();draw();$('court').focus({preventScroll:true});
      window.dispatchEvent(new Event('july-start'));
    }catch{if(serial===loadSerial){state='setup';$('load-error').textContent=t('loadError');$('load-error').hidden=false;}}
    finally{if(serial===loadSerial){$('start').disabled=false;$('start').textContent=t('start');}}
  }
  $('start').onclick=start;$('again').onclick=start;
  function dialog(id){
    $('overlay').hidden=false;$('pause-panel').hidden=id!=='pause';$('finish-panel').hidden=id!=='finish';
    $('match-screen').inert=true;clearInput();$(`${id}-panel`).querySelector('button').focus({preventScroll:true});
  }
  function pause(){if(state!=='playing')return;state='paused';dialog('pause');}
  function resume(){if(state!=='paused')return;state='playing';$('overlay').hidden=true;$('match-screen').inert=false;last=0;accumulator=0;clearInput();$('court').focus({preventScroll:true});}
  $('pause').onclick=pause;$('resume').onclick=resume;$('pause-choose').onclick=setup;$('finish-choose').onclick=setup;
  function renderResults(){
    $('finish-pair').textContent=`${name(people[player])} & ${name(people[partner])} · ${name(places[place])}`;
    $('result-hits').textContent=model.hits;$('result-best').textContent=model.best;$('result-drops').textContent=model.drops;
  }
  function announce(key,vars){
    announcement={key,vars};$('match-announcement').textContent=t(key,vars);
  }
  function finish(){
    if(state!=='playing')return;
    state='ending';clearInput();last=0;accumulator=0;
    ending={elapsed:0,ball:{...model.ball}};
    $('match-screen').inert=true;
    hud();renderResults();
    announce('finishAnnouncement',{hits:model.hits,best:model.best});
    if(reducedMotion.matches)completeFinish();
  }
  function completeFinish(){
    state='finished';dialog('finish');$('overlay').classList.add('soft-finish');
  }
  function advanceEnding(dt){
    ending.elapsed=Math.min(ENDING_SECONDS,ending.elapsed+dt);
    const progress=ending.elapsed/ENDING_SECONDS;
    // A visual-only coda: score and the exact 60-second model stay untouched.
    const step=dt*(1-progress)**2,b=ending.ball;
    b.vy+=model.gravity*step;b.x+=b.vx*step;b.y+=b.vy*step;b.angle+=b.vx*step/100;
    if(b.y>FLOOR-model.radius){b.y=FLOOR-model.radius;b.vy=-Math.abs(b.vy)*.35;b.vx*=.8;}
    if(b.x<model.radius||b.x>W-model.radius){b.x=Math.max(model.radius,Math.min(W-model.radius,b.x));b.vx*=-.5;}
    $('court-artwork').style.setProperty('--closing',String(progress*progress*(3-2*progress)));
    if(progress===1||reducedMotion.matches)completeFinish();
  }
  function hud(){
    $('time').textContent=`${Math.floor(Math.ceil(model.remaining)/60)}:${String(Math.ceil(model.remaining)%60).padStart(2,'0')}`;
    $('hits').textContent=model.hits;$('rally').textContent=model.streak;
    $('tempo').textContent=t(model.done?'minuteDone':model.elapsed<20?'tempo1':model.elapsed<40?'tempo2':'tempo3');
    $('court-message').textContent=model.done?'':model.elapsed<messageUntil?t(messageKey):'';
  }
  const canvas=$('canvas'),ctx=canvas.getContext('2d');
  function fitCanvas(){
    if(screen!=='match')return;
    const slot=$('court-viewport'),artwork=$('court-artwork'),viewport=slot.getBoundingClientRect();
    if(viewport.width<=0||viewport.height<=0)return;
    // Layout uses available height, not viewport-width estimates. The simulation
    // stays 1200 × 675; the raster contains one pixel per physical screen pixel.
    const padding=getComputedStyle(slot),border=getComputedStyle(artwork);
    const availableWidth=Math.max(1,viewport.width-parseFloat(padding.paddingLeft)-parseFloat(padding.paddingRight)-parseFloat(border.borderLeftWidth)-parseFloat(border.borderRightWidth));
    const availableHeight=Math.max(1,viewport.height-parseFloat(padding.paddingTop)-parseFloat(padding.paddingBottom)-parseFloat(border.borderTopWidth)-parseFloat(border.borderBottomWidth));
    const width=Math.min(availableWidth,availableHeight*W/H),height=width*H/W;
    artwork.style.width=`${width}px`;
    const dpr=window.devicePixelRatio||1;
    const pixelsW=Math.max(1,Math.round(width*dpr)),pixelsH=Math.max(1,Math.round(height*dpr));
    if(canvas.width!==pixelsW||canvas.height!==pixelsH){canvas.width=pixelsW;canvas.height=pixelsH;}
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  }
  function cover(img){const s=Math.max(W/img.naturalWidth,H/img.naturalHeight);ctx.drawImage(img,(W-img.naturalWidth*s)/2,(H-img.naturalHeight*s)/2,img.naturalWidth*s,img.naturalHeight*s);}
  function character(index,body,side){
    const img=image(people[index].id),height=210,width=height*img.naturalWidth/img.naturalHeight;
    const bob=reducedMotion.matches?0:Math.sin(model.elapsed*17)*Math.min(2,Math.abs(body.moving)/200);
    ctx.fillStyle='#63462f20';ctx.beginPath();ctx.ellipse(body.x,FLOOR+2,width*.39,7,0,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.translate(body.x,FLOOR-bob-body.pulse*5);ctx.scale(side==='left'?1:-1,1);
    ctx.drawImage(img,-width/2,-height,width,height);ctx.restore();
  }
  function draw(){
    if(!model||screen!=='match')return;
    fitCanvas();
    const bg=image(places[place].id);if(!bg.naturalWidth)return;
    ctx.clearRect(0,0,W,H);cover(bg);
    character(player,model.left,'left');character(partner,model.right,'right');
    const b=ending?.ball||model.ball,r=model.radius;
    ctx.fillStyle='#503e2922';ctx.beginPath();ctx.ellipse(b.x,FLOOR+4,Math.max(6,23-(FLOOR-b.y)/40),5,0,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);
    ctx.shadowColor='#fffcf4';ctx.shadowBlur=4;ctx.drawImage(image('ball'),-r,-r,r*2,r*2);ctx.restore();
  }
  function tick(now){
    if(state==='playing'){
      if(!last)last=now;
      // A suspended tab never spends session time or creates a giant physics step.
      const delta=Math.min((now-last)/1000,.1);last=now;accumulator+=delta;
      const direction=(keys.has('ArrowRight')||keys.has('d')||[...held.values()].includes(1)?1:0)-(keys.has('ArrowLeft')||keys.has('a')||[...held.values()].includes(-1)?1:0);
      while(accumulator>=1/120&&state==='playing'){
        model.step(1/120,{direction,target});accumulator-=1/120;
        if(model.event==='drop'){messageKey='newServe';messageUntil=model.elapsed+1.6;}
        if(model.event==='hit'&&model.hits%5===0)announce('scoreAnnouncement',{hits:model.hits,rally:model.streak});
        if(model.done)finish();
      }
      hud();draw();
    }else if(state==='ending'){
      if(!last)last=now;
      const delta=Math.min((now-last)/1000,.1);last=now;
      advanceEnding(delta);draw();
    }else last=0;
    requestAnimationFrame(tick);
  }
  document.addEventListener('keydown',e=>{
    const key=e.key.length===1?e.key.toLowerCase():e.key;
    if((key==='Escape'||key==='p'||key==='з')&&(state==='playing'||state==='paused')){e.preventDefault();if(!e.repeat)(state==='playing'?pause:resume)();return;}
    const moveKey={ф:'a',в:'d'}[key]||key;
    if(state==='playing'&&['ArrowLeft','ArrowRight','a','d'].includes(moveKey)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();keys.add(moveKey);target=null;}
    if(e.key==='Tab'&&!$('overlay').hidden){
      const all=[...$('overlay').querySelectorAll('section:not([hidden]) button'),...document.querySelectorAll('.languages button'),$('music-toggle'),$('music-volume')];
      const index=all.indexOf(document.activeElement);e.preventDefault();all[(index+(e.shiftKey?-1:1)+all.length)%all.length].focus();
    }
  });
  document.addEventListener('keyup',e=>{const key=e.key.length===1?e.key.toLowerCase():e.key;keys.delete(({ф:'a',в:'d'})[key]||key);});
  const court=$('court');
  function point(e){const box=canvas.getBoundingClientRect();target=Math.max(80,Math.min(520,(e.clientX-box.left)/box.width*W-34));}
  court.addEventListener('pointerdown',e=>{if(state!=='playing'||e.button>0)return;e.preventDefault();court.setPointerCapture(e.pointerId);point(e);});
  court.addEventListener('pointermove',e=>{if(state==='playing'&&court.hasPointerCapture(e.pointerId))point(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])court.addEventListener(event,()=>{target=null;});
  for(const [id,direction] of [['move-left',-1],['move-right',1]]){
    const button=$(id);button.addEventListener('pointerdown',e=>{if(state!=='playing')return;e.preventDefault();button.setPointerCapture(e.pointerId);target=null;held.set(e.pointerId,direction);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>held.delete(e.pointerId));
  }
  window.addEventListener('blur',()=>{clearInput();pause();});
  new ResizeObserver(()=>draw()).observe($('court-viewport'));
  window.addEventListener('resize',()=>draw());
  window.visualViewport?.addEventListener('resize',()=>draw());
  document.addEventListener('fullscreenchange',()=>draw());
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pause();}});
  $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('game-shell').requestFullscreen();}catch{/* Unsupported fullscreen does not interrupt play. */}};
  if(!$('game-shell').requestFullscreen)$('fullscreen').hidden=true;
  // Read-only diagnostics; model tests run separately from the visible game.
  window.JulyGame={snapshot:()=>({state,screen,lang,player,partner,place,elapsed:model?.elapsed,hits:model?.hits,drops:model?.drops,playerX:model?.left.x,partnerX:model?.right.x})};
  localize();requestAnimationFrame(tick);window.dispatchEvent(new Event('july-ready'));
})();
