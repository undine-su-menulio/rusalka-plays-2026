(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {t,itemName,sceneName}=window.JuneI18n;
  let loadFailure=null;
  function localizedError(key,vars={}){const error=new Error(t(key,vars));error.key=key;error.vars=vars;return error;}
  const W = 1672, H = 941;
  const STORAGE_KEY = 'june-bosphorus-level-v2';
  const LEVELS = [
    { count:12, scale:1.4 },
    { count:12, scale:1.08 },
    { count:18, scale:1.08 },
    { count:18, scale:.94 },
    { count:24, scale:.94 },
  ];
  const ITEMS = [
    { id:'cormorant', name:'Баклан', zone:'perch', width:.046, flip:true },
    { id:'gull', name:'Чайка', zone:'perch', width:.041, flip:true },
    { id:'flying-gull', name:'Летящая чайка', label:'В полёте', zone:'air', width:.077, flip:true, tilt:8 },
    { id:'angler', name:'Рыболов', zone:'shore', width:.060, sceneScale:1.8, flip:true },
    { id:'magnolia', name:'Магнолия', label:'Десерт', zone:'table', width:.028, sceneScale:.72 },
    { id:'ticket', name:'Билет на самолёт', label:'Билет', zone:'ground', width:.043, tilt:14 },
    { id:'ferry', name:'Пассажирский кораблик', label:'Паром', zone:'water', width:.100, flip:true },
    { id:'swimmer', name:'Пловец', zone:'water', width:.052, flip:true },
    { id:'sandals', name:'Сланцы', zone:'ground', width:.040, tilt:15 },
    { id:'flag', name:'Турецкий флаг', label:'Флаг', zone:'hanging', width:.053 },
    { id:'nazar', name:'Назар', zone:'hanging', width:.025, sceneScale:.72 },
    { id:'cargo', name:'Торговый корабль', label:'Корабль', zone:'cargo', width:.146, sceneScale:.72, flip:true },
  ];
  const images = new Map();
  const masks = new Map();
  const ctx = $('scene').getContext('2d');
  const lensContext = $('lens').getContext('2d');
  let state = 'loading';
  let nextScene = readNextScene();
  let sceneIndex = nextScene;
  let objects = [];
  let found = new Set();
  let finishTimer = null;
  let flashTimer = null;
  let hintTimer = null;
  let hintedId = null;
  let lastHintId = null;
  let lastFocus = null;
  let pointer = null;
  const loupe = { enabled:false, x:W/2, y:H/2, source:null };

  function readNextScene() {
    try {
      const value = Number(localStorage.getItem(STORAGE_KEY));
      return Number.isInteger(value) && value >= 0 && value < 5 ? value : 0;
    } catch { return 0; }
  }

  function saveNextScene() {
    try { localStorage.setItem(STORAGE_KEY, String(nextScene)); } catch { /* Session cycling still works without storage. */ }
  }

  function shuffle(values) {
    const result = [...values];
    for (let i=result.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [result[i],result[j]] = [result[j],result[i]];
    }
    return result;
  }

  function clamp(value, low, high) { return Math.max(low,Math.min(high,value)); }

  function bounds(object) {
    const c = Math.abs(Math.cos(object.angle)), s = Math.abs(Math.sin(object.angle));
    const width = object.width*c + object.height*s;
    const height = object.height*c + object.width*s;
    return { left:object.x-width/2, right:object.x+width/2,
      top:object.y-height/2, bottom:object.y+height/2 };
  }

  function overlaps(a,b,gap=12) {
    return a.left < b.right+gap && a.right+gap > b.left && a.top < b.bottom+gap && a.bottom+gap > b.top;
  }

  // Distance is measured in frame proportions, independently of screen size.
  function frameDistance(a,b) {
    return Math.hypot((a.x-b.x)/W,(a.y-b.y)/H);
  }

  function insidePolygon(x,y,polygon) {
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }

  function fitsScene(object,scene) {
    if(!['water','cargo'].includes(object.zone))return true;
    const box=bounds(object);
    const left=box.left/W,right=box.right/W,top=box.top/H,bottom=box.bottom/H;
    if(![[left,top],[right,top],[right,bottom],[left,bottom]].every(([x,y])=>insidePolygon(x,y,scene.waterArea)))return false;
    // Reject a concave shoreline cutting through the box even if all four
    // corners happen to lie in the water, and exclude islands/buildings.
    if(scene.waterArea.some(([x,y])=>x>left && x<right && y>top && y<bottom))return false;
    return !scene.waterObstacles.some(([x1,y1,x2,y2])=>left<x2 && right>x1 && top<y2 && bottom>y1);
  }

  function placeObjects(scene, level=LEVELS[scene.id-1]) {
    const repeats = shuffle(ITEMS).slice(0,level.count-ITEMS.length);
    const instances = [...ITEMS,...repeats].map((item,index)=>({
      ...item, typeId:item.id, id:`${item.id}-${index}`,
    }));
    // Place each duplicate pair as one unit. Bounded backtracking can reconsider
    // earlier choices without ever weakening spacing, perspective or collisions.
    for (let layoutAttempt=0; layoutAttempt<24; layoutAttempt++) {
      const groups=ITEMS.map(type=>{
        const members=instances.filter(item=>item.typeId===type.id);
        const image=images.get(type.id);
        // On the introductory levels, don't hide targets on the far bank.
        const anchors=scene[type.zone].filter(anchor=>level.count>12 || anchor[3]>=.35);
        const candidates=members.map(item=>anchors.map(anchor=>{
          const depth=anchor[3],perspective=.5+.5*depth;
          // A readable nominal footprint, with the original aspect ratio. Thin
          // ships stay wide, rather than receiving the same height as people.
          const farAngler=item.typeId==='angler' && depth<.2;
          // Across the strait use a separate human scale: a readable silhouette,
          // not the foreground person's large minimum footprint over buildings.
          const nominalWidth=farAngler ? W*.024/perspective : Math.max(W*item.width*(item.sceneScale ?? .9),W*.042,H*.045*image.naturalWidth/image.naturalHeight);
          const width=nominalWidth*level.scale*perspective*(.97+Math.random()*.06);
          const height=width*image.naturalHeight/image.naturalWidth;
          const jitter=['table','hanging','perch','shore'].includes(item.zone) ? .0025 : .012;
          const object={...item,width,height,nominalWidth,depth,perspective,facing:anchor[2],
            x:(anchor[0]+(Math.random()-.5)*jitter)*W,
            y:(anchor[1]+(Math.random()-.5)*jitter)*H-height/2,
            angle:(Math.random()*2-1)*(item.tilt || 0)*Math.PI/180,
            mirrored:item.typeId==='angler' ? anchor[2]===-1 : Boolean((item.flip || members.length===2) && Math.random()<.5)};
          object.box=bounds(object);
          return object;
        }).filter(object=>object.box.left>=4 && object.box.right<=W-4 && object.box.top>=4 && object.box.bottom<=H-4 && fitsScene(object,scene)));
        const options=[];
        for(const a of candidates[0]) {
          if(members.length===1){options.push([a]);continue;}
          for(const b of candidates[1]){
            if(frameDistance(a,b)<.25 || Math.abs(a.depth-b.depth)<.25-1e-9)continue;
            const [far,near]=a.depth<b.depth ? [a,b] : [b,a];
            if(far.width>near.width*.8 || overlaps(a.box,b.box))continue;
            const second={...b,mirrored:type.id==='angler' ? b.mirrored : !a.mirrored};
            options.push([a,second]);
          }
        }
        return {typeId:type.id,options:shuffle(options),paired:members.length===2};
      }).sort((a,b)=>Number(b.paired)-Number(a.paired) || a.options.length-b.options.length);
      const placed=[];
      let budget=2000;
      function choose(remaining){
        if(!remaining.length)return true;
        // Recompute the most constrained group after each placement, rather
        // than exhausting tiny jitter variations of an already blocked group.
        let selected=null,available=null;
        for(const group of remaining){
          const valid=group.options.filter(option=>!option.some(object=>placed.some(other=>overlaps(object.box,other.box))));
          if(!valid.length)return false;
          if(!available || valid.length<available.length){selected=group;available=valid;}
        }
        const rest=remaining.filter(group=>group!==selected);
        for(const option of available){
          if(--budget<0)return false;
          placed.push(...option);
          if(choose(rest))return true;
          placed.length-=option.length;
        }
        return false;
      }
      if(choose(groups))return placed.sort((a,b)=>(a.y+a.height/2)-(b.y+b.height/2));
    }
    throw localizedError('placementError');
  }

  function render() {
    ctx.clearRect(0,0,W,H);
    const background = images.get(`background-${sceneIndex+1}`);
    if (background) ctx.drawImage(background,0,0,W,H);
    for (const object of objects) {
      if (found.has(object.id)) continue;
      ctx.save();
      ctx.translate(object.x,object.y);
      ctx.rotate(object.angle);
      ctx.scale(object.mirrored ? -1 : 1,1);
      ctx.drawImage(images.get(object.typeId),-object.width/2,-object.height/2,object.width,object.height);
      ctx.restore();
    }
    if (loupe.enabled) drawLens();
  }

  function layout() {
    const stage = $('stage');
    const width = Math.max(1,Math.min(stage.clientWidth,stage.clientHeight*W/H));
    $('world').style.width = `${width}px`;
    $('world').style.height = `${width*H/W}px`;
    if (loupe.enabled) positionLens();
  }

  function buildInventory() {
    $('item-list').replaceChildren();
    for (const item of ITEMS) {
      const card = document.createElement('li');
      card.className = 'item-card';
      card.dataset.item = item.id;
      card.setAttribute('aria-label',t('needItem',{name:itemName(item.id)}));
      const content = document.createElement('div');
      content.className = 'item-content';
      const image = document.createElement('img');
      image.src = `assets/${item.id}.webp`;
      image.alt = '';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = itemName(item.id,true);
      content.append(image,name);
      card.append(content);
      const count = document.createElement('span');
      count.className = 'item-count';
      card.append(count);
      $('item-list').append(card);
    }
    updateInventory();
  }

  function updateInventory() {
    for (const item of ITEMS) {
      const instances=objects.filter(object=>object.typeId===item.id);
      const total=instances.length || 1;
      const remaining=instances.filter(object=>!found.has(object.id)).length;
      const complete=instances.length>0 && remaining===0;
      const card=$('item-list').querySelector(`[data-item="${item.id}"]`);
      card.classList.toggle('found',complete);
      card.querySelector('.name').textContent=itemName(item.id,true);
      card.setAttribute('aria-label',t(complete ? 'itemComplete' : 'itemRemaining',{name:itemName(item.id),total,remaining:remaining || total}));
      const count=card.querySelector('.item-count');
      count.hidden=total===1;
      count.textContent=`${remaining} / ${total}`;
    }
  }

  function buildControls() {
    $('object-controls').replaceChildren();
    for (const object of objects) {
      const box = bounds(object);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'object-button';
      button.dataset.item = object.id;
      button.setAttribute('aria-label',t('findItem',{name:itemName(object.typeId)}));
      button.style.cssText = `left:${box.left/W*100}%;top:${box.top/H*100}%;width:${(box.right-box.left)/W*100}%;height:${(box.bottom-box.top)/H*100}%`;
      button.addEventListener('click',()=>collect(object.id));
      $('object-controls').append(button);
    }
  }

  function updateCounter() {
    $('counter').innerHTML = t('counter',{found:found.size,total:objects.length || LEVELS[sceneIndex].count});
  }

  function setOverlay(id) {
    $('overlay').hidden = !id;
    for (const name of ['welcome','pause-screen','help-screen','finish-screen']) $(name).hidden = name!==id;
    for (const name of ['toolbar','stage','inventory']) $(name).inert = Boolean(id);
    if (id) {
      $('overlay').scrollTop = 0;
      $(id).scrollTop = 0;
      const button = $(id).querySelector('button:not([disabled]):not([hidden])');
      button?.focus({preventScroll:true});
    }
  }

  function start(index=sceneIndex) {
    if (!images.has('background-5') || state==='loading') return;
    if (!Number.isInteger(index) || index<0 || index>=LEVELS.length) return;
    clearTimeout(finishTimer);
    clearTimeout(flashTimer);
    clearHint();
    lastHintId=null;
    $('find-flash').hidden = true;
    setLoupe(false);
    // Restart keeps the current level; only the finish button advances it.
    let placed;
    try { placed = placeObjects(window.JUNE_SCENES[index]); }
    catch (error) {
      state = 'welcome';
      loadFailure=error;
      $('load-error').textContent = t(error.key || 'genericError',error.vars);
      $('load-error').hidden = false;
      setOverlay('welcome');
      return;
    }
    sceneIndex = index;
    nextScene = sceneIndex;
    saveNextScene();
    objects = placed;
    found = new Set();
    state = 'playing';
    window.JuneMusic.start();
    $('scene-number').textContent = String(sceneIndex+1);
    $('location-name').textContent = sceneName(sceneIndex);
    buildInventory();
    buildControls();
    updateCounter();
    setOverlay(null);
    layout();
    render();
    $('announcement').textContent = t('levelAnnouncement',{level:sceneIndex+1,scene:sceneName(sceneIndex),total:objects.length});
    $('loupe-toggle').focus({preventScroll:true});
  }

  function collect(id) {
    if (state!=='playing' || found.has(id)) return false;
    const object = objects.find(item=>item.id===id);
    if (!object) return false;
    found.add(id);
    if (hintedId===id) clearHint();
    updateInventory();
    const control = $('object-controls').querySelector(`[data-item="${id}"]`);
    if (document.activeElement===control) {
      const next = [...$('object-controls').querySelectorAll('button')].find(button=>!button.hidden && button!==control);
      (next || $('loupe-toggle')).focus({preventScroll:true});
    }
    control.hidden = true;
    $('announcement').textContent = t('foundAnnouncement',{name:itemName(object.typeId),found:found.size,total:objects.length});
    updateCounter();
    render();
    const flash = $('find-flash');
    flash.hidden = true;
    flash.style.left = `${object.x/W*100}%`;
    flash.style.top = `${object.y/H*100}%`;
    void flash.offsetWidth;
    flash.hidden = false;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(()=>{flash.hidden=true;},750);
    if (found.size===objects.length) {
      state = 'complete';
      setLoupe(false);
      nextScene=(sceneIndex+1)%LEVELS.length;
      saveNextScene();
      updateFinish();
      finishTimer = setTimeout(()=>{
        if (state!=='complete') return;
        state='finished';
        setOverlay('finish-screen');
      },1150);
    }
    return true;
  }

  function alphaHit(object,x,y) {
    const dx=x-object.x, dy=y-object.y;
    const c=Math.cos(object.angle), s=Math.sin(object.angle);
    let lx=dx*c+dy*s;
    const ly=-dx*s+dy*c;
    if (object.mirrored) lx=-lx;
    const u=lx/object.width+.5, v=ly/object.height+.5;
    if (u<0 || u>=1 || v<0 || v>=1) return false;
    const mask=masks.get(object.typeId);
    if (!mask) return true; // Some file:// browsers prohibit canvas pixel reads.
    return mask.data[(Math.floor(v*mask.height)*mask.width+Math.floor(u*mask.width))*4+3]>45;
  }

  function hitTest(x,y,tolerance=0) {
    const remaining=objects.filter(object=>!found.has(object.id)).reverse();
    for (const object of remaining) if (alphaHit(object,x,y)) return object;
    if (tolerance) {
      for (const object of remaining) {
        for (let angle=0;angle<Math.PI*2;angle+=Math.PI/4) {
          if (alphaHit(object,x+Math.cos(angle)*tolerance,y+Math.sin(angle)*tolerance)) return object;
        }
      }
    }
    return null;
  }

  function worldPoint(event) {
    const rect=$('world').getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width*W;
    const y=(event.clientY-rect.top)/rect.height*H;
    return x>=0 && x<=W && y>=0 && y<=H ? {x,y} : null;
  }

  function findAt(x,y,inLens=false) {
    const tolerance=Math.min(28,7*W/$('world').clientWidth)/(inLens ? 3 : 1);
    const object=hitTest(x,y,tolerance);
    if (object) collect(object.id);
  }

  function setLoupe(enabled) {
    loupe.enabled = Boolean(enabled && state==='playing');
    $('loupe-toggle').setAttribute('aria-pressed',String(loupe.enabled));
    $('loupe-toggle').setAttribute('aria-label',t(loupe.enabled ? 'loupeDisable' : 'loupeEnable'));
    $('magnifier').hidden = !loupe.enabled;
    $('zoom-tip').hidden = !loupe.enabled;
    if (loupe.enabled) positionLens();
  }

  function positionLens() {
    const stage=$('stage').getBoundingClientRect();
    const world=$('world').getBoundingClientRect();
    const preferred=window.innerWidth<=650 ? 160 : (window.innerHeight<=500 ? 140 : 180);
    const fitted=Math.max(72,Math.min(preferred,stage.width-12,stage.height-46));
    $('magnifier').style.width=`${fitted}px`;
    $('magnifier').style.height=`${fitted}px`;
    const size=$('magnifier').offsetWidth;
    const x=world.left-stage.left+loupe.x/W*world.width;
    const y=world.top-stage.top+loupe.y/H*world.height;
    const top=y-size-22>=5 ? y-size-22 : y+24;
    $('magnifier').style.left=`${clamp(x+26,6,Math.max(6,stage.width-size-6))}px`;
    // Leave the instruction strip readable below the lens, also on phones.
    $('magnifier').style.top=`${clamp(top,6,Math.max(6,stage.height-size-38))}px`;
    drawLens();
  }

  function drawLens() {
    const lens=$('lens');
    const size=lens.getBoundingClientRect().width;
    if (!size || !$('world').clientWidth) return;
    const sourceSize=Math.min(H,size/($('world').clientWidth/W)/3);
    const x=clamp(loupe.x,sourceSize/2,W-sourceSize/2)-sourceSize/2;
    const y=clamp(loupe.y,sourceSize/2,H-sourceSize/2)-sourceSize/2;
    loupe.source={x,y,size:sourceSize};
    lensContext.clearRect(0,0,lens.width,lens.height);
    lensContext.drawImage($('scene'),x,y,sourceSize,sourceSize,0,0,lens.width,lens.height);
  }

  function moveLoupe(event) {
    const point=worldPoint(event);
    if (!point) return;
    loupe.x=point.x;
    loupe.y=point.y;
    positionLens();
  }

  function openHelp() {
    if (!['playing','paused'].includes(state)) return;
    lastFocus=$('pause');
    clearHint();
    setLoupe(false);
    state='help';
    setOverlay('help-screen');
  }

  function closeHelp() {
    if (!['help','paused'].includes(state)) return;
    state='playing';
    setOverlay(null);
    (lastFocus || $('help')).focus({preventScroll:true});
  }

  function pause() {
    if (state!=='playing') return;
    lastFocus=$('pause');
    clearHint();
    setLoupe(false);
    pointer=null;
    state='paused';
    setOverlay('pause-screen');
  }

  function clearHint() {
    clearTimeout(hintTimer);
    hintedId=null;
    $('hint-area').hidden=true;
  }

  function showHint() {
    if (state!=='playing') return;
    const remaining=objects.filter(object=>!found.has(object.id));
    const alternatives=remaining.filter(object=>object.id!==lastHintId);
    const object=shuffle(alternatives.length ? alternatives : remaining)[0];
    if (!object) return;
    clearHint();
    hintedId=object.id;
    lastHintId=object.id;
    const box=bounds(object);
    const width=Math.max(190,(box.right-box.left)+100);
    const height=Math.max(150,(box.bottom-box.top)+90);
    const x=clamp(object.x-width/2+(Math.random()-.5)*45,0,W-width);
    const y=clamp(object.y-height/2+(Math.random()-.5)*35,0,H-height);
    const area=$('hint-area');
    area.style.cssText=`left:${x/W*100}%;top:${y/H*100}%;width:${width/W*100}%;height:${height/H*100}%`;
    void area.offsetWidth;
    area.hidden=false;
    $('announcement').textContent=t('hintAnnouncement',{name:itemName(object.typeId)});
    hintTimer=setTimeout(clearHint,5500);
  }

  function loadImage(key) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{images.set(key,image);resolve(image);};
      image.onerror=()=>reject(localizedError('imageError',{file:key}));
      image.src=`assets/${key}.webp`;
    });
  }

  async function prepare() {
    state='loading';
    $('start').disabled=true;
    $('retry').hidden=true;
    $('load-error').hidden=true;
    loadFailure=null;
    $('start').textContent=t('loading');
    try {
      if (window.JUNE_SCENES?.length!==5) throw localizedError('scenesError');
      await Promise.all([...ITEMS.map(item=>item.id),'loupe',...Array.from({length:5},(_,i)=>`background-${i+1}`)].map(loadImage));
      for (const item of ITEMS) {
        try {
          const image=images.get(item.id);
          const scratch=document.createElement('canvas');
          scratch.width=image.naturalWidth;
          scratch.height=image.naturalHeight;
          const context=scratch.getContext('2d',{willReadFrequently:true});
          context.drawImage(image,0,0);
          masks.set(item.id,context.getImageData(0,0,scratch.width,scratch.height));
        } catch { masks.set(item.id,null); }
      }
      $('scene-number').textContent=String(sceneIndex+1);
      $('location-name').textContent=sceneName(sceneIndex);
      buildInventory();
      layout();
      render();
      state='welcome';
      $('start').disabled=false;
      refreshLanguage();
    } catch (error) {
      state='error';
      loadFailure=error;
      $('load-error').textContent=`${t(error.key || 'genericError',error.vars)}. ${t('loadErrorHint')}`;
      $('load-error').hidden=false;
      $('retry').hidden=false;
      $('start').textContent=t('notReady');
    }
  }

  $('stage').addEventListener('pointerdown',event=>{
    if (state!=='playing' || event.button!==0) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    $('stage').setPointerCapture(event.pointerId);
    if (loupe.enabled) moveLoupe(event);
  });
  $('stage').addEventListener('pointermove',event=>{
    if (state!=='playing') return;
    if (pointer?.id===event.pointerId && Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>6) pointer.moved=true;
    if (loupe.enabled && (event.pointerType==='mouse' || pointer?.id===event.pointerId)) moveLoupe(event);
  });
  $('stage').addEventListener('pointerup',event=>{
    const previous=pointer;
    pointer=null;
    if ($('stage').hasPointerCapture(event.pointerId)) $('stage').releasePointerCapture(event.pointerId);
    if (state!=='playing' || previous?.id!==event.pointerId || previous.moved) return;
    if (loupe.enabled && event.pointerType!=='mouse') return;
    const point=worldPoint(event);
    if (point) findAt(point.x,point.y);
  });
  $('stage').addEventListener('pointercancel',()=>{pointer=null;});
  $('magnifier').addEventListener('pointerdown',event=>event.stopPropagation());
  $('magnifier').addEventListener('pointermove',event=>event.stopPropagation());
  $('magnifier').addEventListener('pointerup',event=>{
    event.stopPropagation();
    if (state!=='playing' || !loupe.enabled || !loupe.source) return;
    const rect=$('lens').getBoundingClientRect();
    const u=(event.clientX-rect.left)/rect.width, v=(event.clientY-rect.top)/rect.height;
    if (Math.hypot(u-.5,v-.5)>.5) return;
    findAt(loupe.source.x+u*loupe.source.size,loupe.source.y+v*loupe.source.size,true);
  });
  $('loupe-toggle').addEventListener('click',()=>setLoupe(!loupe.enabled));
  ['start','new-game'].forEach(id=>$(id).addEventListener('click',()=>start()));
  $('again').addEventListener('click',()=>start(nextScene));
  $('retry').addEventListener('click',prepare);
  $('help').addEventListener('click',openHelp);
  $('resume').addEventListener('click',closeHelp);
  $('pause').addEventListener('click',pause);
  $('continue').addEventListener('click',closeHelp);
  $('hint').addEventListener('click',showHint);
  window.addEventListener('resize',layout);
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe($('stage'));
  document.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.code==='KeyL' && state==='playing') { event.preventDefault(); setLoupe(!loupe.enabled); }
    if (event.key==='Escape') {
      if (['help','paused'].includes(state)) closeHelp();
      else if (loupe.enabled) setLoupe(false);
      else pause();
    }
    if (event.code==='KeyP') {
      if (['help','paused'].includes(state)) closeHelp();
      else pause();
    }
    if (event.key==='Tab' && !$('overlay').hidden) {
      const panel=$('overlay').querySelector('.panel:not([hidden])');
      const buttons=[...panel.querySelectorAll('button:not([disabled]):not([hidden])'),...document.querySelectorAll('.languages button,.music-controls button,.music-controls input')];
      const first=buttons[0], last=buttons.at(-1);
      if (event.shiftKey && (document.activeElement===first || !buttons.includes(document.activeElement))) {
        event.preventDefault();last?.focus();
      } else if (!event.shiftKey && (document.activeElement===last || !buttons.includes(document.activeElement))) {
        event.preventDefault();first?.focus();
      }
    }
  });
  function updateFinish(){
    const last=sceneIndex===LEVELS.length-1;
    $('finish-summary').textContent=t('finishSummary',{total:objects.length,level:sceneIndex+1});
    $('finish-title').innerHTML=t(last ? 'finishTitle' : 'levelTitle');
    $('finish-details').textContent=t(last ? 'finishDetails' : 'nextDetails',{level:sceneIndex+2,total:LEVELS[sceneIndex+1]?.count});
    $('again').textContent=t(last ? 'again' : 'next');
  }
  function refreshLanguage(){
    $('location-name').textContent=sceneName(sceneIndex);
    $('start').textContent=t(state==='loading' ? 'loading' : state==='error' ? 'notReady' : sceneIndex===0 ? 'start' : 'continueLevel',{level:sceneIndex+1});
    $('loupe-toggle').setAttribute('aria-label',t(loupe.enabled ? 'loupeDisable' : 'loupeEnable'));
    if($('item-list').children.length)updateInventory();
    for(const object of objects){
      const control=$('object-controls').querySelector(`[data-item="${object.id}"]`);
      control?.setAttribute('aria-label',t('findItem',{name:itemName(object.typeId)}));
    }
    updateCounter();updateFinish();
    if(loadFailure)$('load-error').textContent=`${t(loadFailure.key || 'genericError',loadFailure.vars)}. ${t('loadErrorHint')}`;
    if(objects.length)$('announcement').textContent=t('progressAnnouncement',{level:sceneIndex+1,scene:sceneName(sceneIndex),found:found.size,total:objects.length});
    layout();
  }
  window.addEventListener('june-language-change',refreshLanguage);
  refreshLanguage();
  setOverlay('welcome');
  layout();
  prepare();
})();
