/* Isolated same-origin test copies only; no hooks are shipped in game.js. */
async function testJune() {
  const [html,source,musicSource,i18nSource] = await Promise.all(['index.html','game.js','music.js','i18n.js'].map(url=>fetch(url).then(r=>r.text())));
  const results=[];
  let sharedLabels=null;
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  for(const [width,height] of [[320,568],[375,667],[390,844],[768,1024],[800,838],[1024,600],[1280,600],[1366,768],[1920,1080],[844,390]]) {
    const frame=document.createElement('iframe');
    frame.style.cssText=`position:fixed;left:0;top:0;width:${width}px;height:${height}px;z-index:99999;border:0`;
    const key=`june-isolated-test-${width}-${height}`;
    localStorage.removeItem(key);
    const js=source.replace("'june-bosphorus-level-v2'",JSON.stringify(key))
      .replace("$('start').disabled=false;","$('start').disabled=false; window.dispatchEvent(new Event('game-ready'));")
      .replace(/\}\)\(\);\s*$/,`window.test={start,collect,placeObjects,bounds,overlaps,fitsScene,hitTest,alphaHit,findAt,setLoupe,positionLens,layout,openHelp,closeHelp,pause,showHint,readNextScene,LEVELS,get:()=>({state,sceneIndex,nextScene,objects,found,images,masks,loupe,hintedId})};})();`);
    const preload=`window.__playCalls=0;HTMLMediaElement.prototype.play=function(){window.__playCalls++;return Promise.resolve();};window.__ready=new Promise(r=>window.addEventListener('game-ready',r,{once:true}));window.__timers=new Map();window.__timerId=0;window.setTimeout=(fn,ms)=>{const id=++window.__timerId;window.__timers.set(id,{fn,ms});return id;};window.clearTimeout=id=>window.__timers.delete(id);`;
    const music=musicSource.replace("'june-bosphorus-music-v1'",JSON.stringify(key+'-music'));
    localStorage.removeItem(key+'-language');
    const i18n=i18nSource.replaceAll("'june-language-v1'",JSON.stringify(key+'-language'));
    frame.srcdoc=html.replace('<head>',`<head><base href="${location.href}"><script>${preload}<\/script>`)
      .replace(/<script src="i18n\.js[^>]*><\/script>/,`<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(i18n)))}"><\/script>`)
      .replace(/<script src="music\.js[^>]*><\/script>/,`<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(music)))}"><\/script>`)
      .replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(js)))}"><\/script>`);
    const loaded=new Promise(resolve=>frame.onload=resolve);
    document.body.append(frame);
    try {
      await loaded;
      const w=frame.contentWindow,d=w.document;
      await w.__ready;
      await d.fonts.ready;
      const t=w.test;
      const switchCheck=()=>{
        const before=t.get(),objects=before.objects,found=before.found;
        const snapshot=JSON.stringify({positions:objects,found:[...found],state:before.state,loupe:before.loupe});
        const controls=[...d.querySelectorAll('.object-button')],audio=d.querySelector('#background-music');
        const time=audio.currentTime,plays=w.__playCalls,volume=audio.volume,muted=audio.muted;
        d.querySelector('#lang-tr').click();
        assert(d.documentElement.lang==='tr' && d.querySelector('#welcome-title').textContent.includes('Boğaz'),'Turkish static text');
        assert(d.querySelector('#location-name').textContent===w.JuneI18n.sceneName(before.sceneIndex),'Turkish scene name');
        assert(d.querySelector('.item-card .name').textContent==='Karabatak','Turkish item names');
        assert(d.querySelector('#music-toggle').textContent.startsWith('Müzik:'),'Turkish music controls');
        assert(d.documentElement.scrollWidth<=width,'Turkish has no horizontal overflow');
        assert([...d.querySelectorAll('.item-card .name')].every(node=>{const a=node.closest('.item-card').getBoundingClientRect(),b=node.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1;}),'Turkish inventory labels fit cards');
        assert([...d.querySelectorAll('.tools button,.languages button')].every(node=>{const b=node.getBoundingClientRect();return b.left>=0&&b.right<=width+1;}),'Turkish controls fit viewport');
        if(['complete','finished'].includes(before.state))assert(d.querySelector('#finish-summary').textContent.includes('SEVİYE'),'Turkish results');
        assert(snapshot===JSON.stringify({positions:t.get().objects,found:[...t.get().found],state:t.get().state,loupe:t.get().loupe}),'switch preserves complete game state');
        assert(t.get().objects===objects && t.get().found===found && controls.every((node,index)=>node===d.querySelectorAll('.object-button')[index]),'switch preserves objects and controls');
        assert(audio.currentTime===time && w.__playCalls===plays && audio.volume===volume && audio.muted===muted,'switch preserves music playback and preferences');
        d.querySelector('#lang-ru').click();
        assert(d.documentElement.lang==='ru','switch returns to Russian');
      };
      t.layout();
      assert(t.get().state==='welcome','ready welcome');
      const audio=d.querySelector('#background-music');
      assert(w.__playCalls===0 && audio.preload==='none','music never autoplays on welcome');
      assert(audio.loop && audio.volume===.2 && !audio.muted,'quiet looping music defaults');
      assert(d.querySelector('#welcome').scrollHeight<=d.querySelector('#welcome').clientHeight+1,`welcome fits at ${width}×${height}`);
      assert(d.querySelector('#stage').inert,'scene inactive behind dialog');
      assert(w.getComputedStyle(d.querySelector('#welcome-title')).fontFamily.includes('Comfortaa'),'shared local font');
      assert(w.getComputedStyle(d.querySelector('#welcome-title')).fontSize===w.getComputedStyle(d.documentElement).getPropertyValue('--type-title').trim(),'shared monthly welcome title size');
      assert(d.querySelector('.brand').textContent.includes('2026 год Русалки с Луны') && d.querySelector('.chapter').textContent==='06 / 12 · ИЮНЬ','shared monthly header');
      assert(d.querySelector('.credits').textContent.includes('Мария Казакова') && d.querySelectorAll('.credits a').length===2,'shared credited footer');
      switchCheck();
      t.start();
      assert(t.get().state==='playing','start');
      assert(w.__playCalls===1,'first game initiates music');
      await Promise.resolve();await Promise.resolve();await Promise.resolve();
      audio.currentTime=25;
      d.querySelector('#music-toggle').click();
      assert(audio.muted && audio.currentTime===25,'mute keeps playback position');
      d.querySelector('#music-toggle').click();
      const slider=d.querySelector('#music-volume');
      slider.value='35';slider.dispatchEvent(new w.Event('input'));
      assert(audio.volume===.35 && !audio.muted,'volume slider works');
      assert(JSON.parse(w.localStorage.getItem(key+'-music')).volume===.35,'music preferences saved separately');
      assert(t.get().objects.length===12 && new Set(t.get().objects.map(o=>o.id)).size===12,'12 unique targets');
      for(const object of t.get().objects){
         const baseWidth={angler:.060,magnolia:.028,nazar:.025,cargo:.146}[object.typeId];
        if(baseWidth){
           const scale=object.width/(object.nominalWidth*object.perspective*1.4);
           assert(scale>=.97 && scale<=1.03,'readable level size retained');
        }
         const image=t.get().images.get(object.typeId);
        assert(Math.abs(object.width/object.height-image.naturalWidth/image.naturalHeight)<.001,'subject aspect ratio preserved');
      }
      assert(!d.querySelector('[id*=timer]'),'no countdown');
      assert(d.querySelectorAll('.item-card').length===12,'all reference pictures');
      const labels=[...d.querySelectorAll('.item-card .name')].map(node=>node.textContent);
      sharedLabels ||= labels;
      assert(JSON.stringify(labels)===JSON.stringify(sharedLabels),'same short labels on desktop and mobile');
      assert(labels.includes('В\u00a0полёте'),'nonbreaking space in flying gull label');
      assert(d.querySelector('#hint').previousElementSibling.id==='loupe-toggle','hint immediately after loupe');
      assert(!d.querySelector('.inventory-heading'),'no text block over inventory');
      assert(!d.querySelector('#status'),'removed status block');
      assert([...d.querySelectorAll('.item-card .name')].every(node=>parseFloat(w.getComputedStyle(node).fontSize)>=(height<=500?10:10.5)),'larger object labels');
      assert([...d.querySelectorAll('.item-card')].every(card=>{const a=card.getBoundingClientRect(),b=card.querySelector('.name').getBoundingClientRect();return b.left>=a.left-.5 && b.right<=a.right+.5;}),'short labels fit inside cards');
      assert(t.readNextScene()===t.get().nextScene,'cycle persists');
      let original=t.get().objects.map(o=>[o.id,o.x,o.y]);
      const points=new Map();
      function opaquePoint(object) {
        const mask=t.get().masks.get(object.typeId);
        assert(mask,`alpha mask exists: ${object.id}`);
        for(let y=Math.floor(mask.height*.2);y<mask.height*.9;y+=3)for(let x=Math.floor(mask.width*.2);x<mask.width*.9;x+=3){
          if(mask.data[(y*mask.width+x)*4+3]<240)continue;
          let lx=(x/mask.width-.5)*object.width;
          const ly=(y/mask.height-.5)*object.height;
          if(object.mirrored)lx=-lx;
          return {x:object.x+lx*Math.cos(object.angle)-ly*Math.sin(object.angle),y:object.y+lx*Math.sin(object.angle)+ly*Math.cos(object.angle)};
        }
        throw Error('no opaque subject');
      }
      for(const object of t.get().objects){
        const point=opaquePoint(object);
        points.set(object.id,point);
        assert(t.hitTest(point.x,point.y)?.id===object.id,`rotated/flipped alpha hit: ${object.id}`);
      }
      t.showHint();
      const firstHint=t.get().hintedId;
      assert(firstHint && !d.querySelector('#hint-area').hidden,'hint highlights a remaining target area');
      const hinted=t.get().objects.find(object=>object.id===firstHint);
      const targetBounds=t.bounds(hinted),hint=d.querySelector('#hint-area');
      const hintBounds={left:parseFloat(hint.style.left)/100*1672,top:parseFloat(hint.style.top)/100*941,width:parseFloat(hint.style.width)/100*1672,height:parseFloat(hint.style.height)/100*941};
      assert(hintBounds.left<=targetBounds.left && hintBounds.left+hintBounds.width>=targetBounds.right && hintBounds.top<=targetBounds.top && hintBounds.top+hintBounds.height>=targetBounds.bottom,'hint area includes complete object');
      t.showHint();assert(t.get().hintedId!==firstHint,'repeated hints vary while several objects remain');
      const hintTarget=t.get().hintedId;t.collect(hintTarget);
      switchCheck();
      assert(d.querySelector('#hint-area').hidden,'finding hinted subject clears highlight');
      // Restore an empty route before exercising pointer and magnifier discovery.
      t.start();
      assert(audio.currentTime===25,'restart does not rewind background music');
      original=t.get().objects.map(o=>[o.id,o.x,o.y]);
      points.clear();for(const object of t.get().objects)points.set(object.id,opaquePoint(object));
      const one=t.get().objects[0];
      t.findAt(points.get(one.id).x,points.get(one.id).y);
      assert(t.get().found.size===1,'pointer hit collects');
      assert(!t.collect(one.id) && t.get().found.size===1,'duplicate click protected');
      assert(d.querySelector(`.item-card[data-item="${one.typeId}"]`).classList.contains('found'),'bottom picture fades');
      assert(w.getComputedStyle(d.querySelector('.item-content')).transitionProperty.includes('opacity'),'opacity transition');
      const second=t.get().objects.find(o=>!t.get().found.has(o.id));
      const p=points.get(second.id);
      t.setLoupe(true);
      t.get().loupe.x=p.x;t.get().loupe.y=p.y;t.positionLens();
      assert(!d.querySelector('#magnifier').hidden && d.querySelector('#loupe-toggle').getAttribute('aria-pressed')==='true','loupe active');
      const lens=d.querySelector('#lens'),rect=lens.getBoundingClientRect(),sample=t.get().loupe.source;
      const displayScale=d.querySelector('#world').clientWidth/1672;
      assert(Math.abs(rect.width/sample.size/displayScale-3)<.01,'background and subjects magnified x3');
      const stageRect=d.querySelector('#stage').getBoundingClientRect();
      const magnifierRect=d.querySelector('#magnifier').getBoundingClientRect();
      assert(magnifierRect.left>=stageRect.left && magnifierRect.right<=stageRect.right+1 && magnifierRect.top>=stageRect.top && magnifierRect.bottom<=stageRect.bottom+1,'loupe stays within stage');
      lens.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true,pointerType:'touch',clientX:rect.left+(p.x-sample.x)/sample.size*rect.width,clientY:rect.top+(p.y-sample.y)/sample.size*rect.height}));
      assert(t.get().found.has(second.id),'touch can collect directly inside loupe');
      d.querySelector('#pause').click();
      assert(t.get().state==='paused' && !d.querySelector('#pause-screen').hidden && d.querySelector('#stage').inert,'pause panel');
      switchCheck();
      assert(d.querySelector('#pause-screen').scrollHeight<=d.querySelector('#pause-screen').clientHeight+1,'pause panel fits');
      assert(w.getComputedStyle(d.querySelector('#pause-title')).fontSize===w.getComputedStyle(d.documentElement).getPropertyValue('--type-heading').trim(),'shared pause heading scale');
      d.querySelector('#continue').click();
      assert(t.get().state==='playing' && t.get().found.size===2,'pause preserves discoveries');
      t.openHelp();
      assert(t.get().state==='help' && d.querySelector('#stage').inert,'help protects scene');
      switchCheck();
      assert(!t.collect(t.get().objects.find(o=>!t.get().found.has(o.id)).id),'no collection behind help');
      t.closeHelp();
      assert(t.get().state==='playing','resume');
      for(const object of t.get().objects)if(!t.get().found.has(object.id)){
        d.querySelector(`.object-button[data-item="${object.id}"]`).click();
      }
      assert(t.get().state==='complete' && t.get().found.size===12,'12 discoveries finish game');
      assert(d.querySelectorAll('.item-card.found').length===12,'all bottom pictures disappear');
      assert(d.querySelector('#counter').textContent.includes('12 из 12'),'final count');
      const timer=[...w.__timers.values()].find(timer=>timer.ms===1150);
      assert(timer,'short pause before congratulations');timer.fn();
      assert(t.get().state==='finished' && !d.querySelector('#finish-screen').hidden,'congratulations');
      switchCheck();
      assert(d.querySelector('#finish-screen').scrollHeight<=d.querySelector('#finish-screen').clientHeight+1,'finish panel fits');
      assert(w.getComputedStyle(d.querySelector('#finish-title')).fontSize===w.getComputedStyle(d.documentElement).getPropertyValue('--type-heading').trim(),'shared finish heading scale');
      const cycle=[t.get().sceneIndex];
      for(let i=0;i<5;i++){
        d.querySelector('#again').click();
        assert(d.querySelector('#background-music')===audio && audio.currentTime===25,'level transition preserves music element and position');
        assert(t.get().state==='playing',`level starts: ${d.querySelector('#load-error').textContent}`);
        cycle.push(t.get().sceneIndex);
        const level=t.get().sceneIndex,expected=[12,12,18,18,24][level];
        const targets=t.get().objects;
        assert(targets.length===expected && new Set(targets.map(o=>o.id)).size===expected,'level count and unique instance IDs');
        assert(new Set(targets.map(o=>o.typeId)).size===12,'all 12 types on every level');
        assert(t.LEVELS[level].scale===[1.4,1.08,1.08,.94,.94][level],'level scale scheme');
        for(const object of targets){
          const point=opaquePoint(object);
          assert(t.hitTest(point.x,point.y)?.id===object.id,`duplicate instance alpha hit level ${level+1} ${object.id}, state ${t.get().state}`);
          const base={angler:.060,magnolia:.028,nazar:.025,cargo:.146}[object.typeId];
          if(base){
            const scale=object.width/(object.nominalWidth*t.LEVELS[level].scale*object.perspective);
            assert(scale>=.97 && scale<=1.03,'level size preserved');
          }
        }
        const repeated=targets.find(o=>targets.filter(other=>other.typeId===o.typeId).length===2);
        if(repeated){
          const card=d.querySelector(`.item-card[data-item="${repeated.typeId}"]`);
          assert(card.querySelector('.item-count').textContent==='2 / 2','duplicate counter initially 2');
          t.collect(repeated.id);
          assert(!card.classList.contains('found') && card.querySelector('.item-count').textContent==='1 / 2','first duplicate does not fade type');
          const other=targets.find(o=>o.typeId===repeated.typeId && o.id!==repeated.id);
          t.showHint();
          assert(!t.get().found.has(t.get().hintedId),'hint selects remaining instance only');
          t.collect(other.id);
          assert(card.classList.contains('found') && card.querySelector('.item-count').textContent==='0 / 2','last duplicate fades type');
        }
        assert(d.querySelector('#counter').textContent.includes(`из ${expected}`),'variable total in HUD');
        assert(t.readNextScene()===level,'current level persists during play');
        const before=targets.map(o=>[o.id,o.x,o.y]);
        d.querySelector('#new-game').click();
        assert(t.get().sceneIndex===level && t.get().found.size===0,'restart retains level, resets finds');
        assert(JSON.stringify(before)!==JSON.stringify(t.get().objects.map(o=>[o.id,o.x,o.y])),'restart randomizes');
        assert(d.documentElement.scrollWidth<=width && d.documentElement.scrollHeight<=height+1,'level fits viewport');
        const tools=[...d.querySelectorAll('.tools button')].map(n=>n.getBoundingClientRect());
        assert(tools.every(r=>r.left>=0 && r.right<=width+1),'toolbar including hint fits');
        if(i<4){
          for(const object of t.get().objects)t.collect(object.id);
          assert(t.get().found.size===expected && t.get().state==='complete','all instances required to finish');
          const finish=[...w.__timers.values()].find(timer=>timer.ms===1150);finish.fn();
          assert(t.get().state==='finished','next level finish');
          switchCheck();
          assert(d.querySelector('#finish-summary').textContent.includes(`${expected} ИЗ ${expected}`),'variable finish total');
          assert(t.readNextScene()===(level+1)%5,'unlock persists after completion');
        }
      }
      assert(new Set(cycle.slice(0,5)).size===5 && cycle[0]===cycle[5],'all five backgrounds cycle without repeats');
      assert(JSON.stringify(original)!==JSON.stringify(t.get().objects.map(o=>[o.id,o.x,o.y])),'new positions on returning to same background');
      assert(t.get().found.size===0 && !d.querySelector('.item-card.found'),'new game clears discoveries');
      const scene=d.querySelector('#world').getBoundingClientRect();
      assert(Math.abs(scene.width/scene.height-1672/941)<.002,'full background, no cropping');
      assert(scene.width>0 && scene.height>0,'non-empty scene');
      assert(d.documentElement.scrollWidth<=width && d.documentElement.scrollHeight<=height+1,`no page scroll at ${width}×${height}`);
      const cards=[...d.querySelectorAll('.item-card')].map(node=>node.getBoundingClientRect());
      assert(cards.every(r=>r.left>=0 && r.right<=width+1 && r.top>=0 && r.bottom<=height+1),'all 12 references visible');
      t.setLoupe(true);
      frame.style.width='480px';frame.style.height='720px';t.layout();
      assert(t.get().objects.length===12 && t.get().found.size===0,'resizing preserves positions and progress');
      if(width===1280){
        const vessel={zone:'water',angle:0,width:160,height:80};
        assert(!t.fitsScene({...vessel,x:1672*.35,y:941*.47},w.JUNE_SCENES[2]),'regression: ferry cannot cover Ortakoy mosque');
        assert(!t.fitsScene({...vessel,x:1672*.64,y:941*.44},w.JUNE_SCENES[3]),'regression: ferry cannot cover pavilion');
        assert(!t.fitsScene({...vessel,x:1672*.24,y:941*.44},w.JUNE_SCENES[4]),'regression: ferry cannot cover Maiden tower');
        let layouts=0, mirrored=0, unmirrored=0;
        for(const config of w.JUNE_SCENES)for(let i=0;i<100;i++){
          let objects;
          try { objects=t.placeObjects(config); }
          catch(error){ throw new Error(`Scene ${config.id}, layout ${i}: ${error.message}`); }
           assert(objects.length===[12,12,18,18,24][config.id-1],'stress layout complete');
           for(const object of objects){
             const level=t.LEVELS[config.id-1];
             const farAngler=object.typeId==='angler' && object.depth<.2;
             assert(object.width>=1672*(farAngler ? .024 : .042*.525)*level.scale*.97-1e-6,'no microscopic target widths');
             if(!farAngler)assert(object.height>=941*.045*level.scale*.525*.97-1e-6,'minimum short-detail height');
             if(farAngler)assert(object.width<=1672*.024*level.scale*1.03+1e-6,'far-bank angler uses human-scale silhouette');
             assert(object.perspective===.5+.5*object.depth,'gentle perspective');
             assert(t.fitsScene(object,config),'whole vessel fits water, not mosque, pavilion, tower or quay');
             if(object.zone==='perch')assert(object.depth>=.35,'no foreground-size birds on opposite skyline');
             if(config.id<=2)assert(object.depth>=.35,'first two levels exclude distant bank');
            const box=t.bounds(object);
            assert(box.left>=0 && box.right<=1672 && box.top>=0 && box.bottom<=941,'stress bounds');
            assert(objects.filter(other=>other!==object).every(other=>!t.overlaps(box,t.bounds(other))),'stress no overlaps');
             const twin=objects.find(other=>other!==object && other.typeId===object.typeId);
             if(['flag','ticket','nazar'].includes(object.typeId) && !twin)assert(!object.mirrored,'unpaired symbols not mirrored');
             if(object.typeId==='angler')assert(object.mirrored===(object.facing===-1),'angler faces water at its anchor');
             if(twin){
               assert(Math.hypot((object.x-twin.x)/1672,(object.y-twin.y)/941)>=.25,'duplicates separated by quarter frame');
               assert(Math.abs(object.depth-twin.depth)>=.25-1e-9,'distinct duplicate depths');
               const far=object.depth<twin.depth ? object : twin,near=far===object ? twin : object;
               assert(far.width<=near.width*.8,'far duplicate at least 20 percent smaller');
               if(object.typeId!=='angler')assert(object.mirrored!==twin.mirrored,'duplicates face opposite directions');
             }
            if(object.flip){if(object.mirrored)mirrored++;else unmirrored++;}
          }
          layouts++;
        }
        assert(mirrored>0 && unmirrored>0,'characters face both directions');
        results.push({width,height,checks:'passed',stressLayouts:layouts});
      }else results.push({width,height,checks:'passed'});
    } finally {
      frame.contentWindow?.localStorage.removeItem(key);
      frame.contentWindow?.localStorage.removeItem(key+'-music');
      frame.contentWindow?.localStorage.removeItem(key+'-language');
      frame.remove();
    }
  }
  return results;
}
