/* Responsive geometry, not a substitute for visual or editorial review. */
(async()=>{
  'use strict';
  const log=document.getElementById('log'),languages=['ru','en','el','tr','zh'];
  const sizes=[[320,568],[390,844],[640,360],[768,1024],[844,390],[1280,900]];
  const real=Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]);
  const base=new URL('../games/august/',location.href).href;
  let checks=0,frame,url;
  const check=(ok,label)=>{checks++;if(!ok)throw Error(label);};
  try{
    const [html,source]=await Promise.all(['index.html','game.js'].map(p=>fetch(base+p,{cache:'no-store'}).then(r=>r.text())));
    url=URL.createObjectURL(new Blob([source.replace(/\}\)\(\);\s*$/,`window.layoutTest={finish:()=>{for(const tile of state.tiles){tile.rotation=0;tile.flipped=false;tile.locked=true;}state.board=state.tiles.map(tile=>tile.id);state.tray=[];render();finishPending=true;showFinish();}};})();`)],{type:'text/javascript'}));
    frame=document.createElement('iframe');frame.width=1280;frame.height=900;
    const boot=`window.testMemory=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>testMemory.get(k)??null,setItem:(k,v)=>testMemory.set(k,String(v))}});`;
    const loaded=new Promise(r=>frame.onload=r);
    frame.srcdoc=html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`).replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${url}"><\/script>`);
    document.body.append(frame);await loaded;
    const w=frame.contentWindow,d=frame.contentDocument,get=id=>d.getElementById(id);
    await d.fonts.ready;
    const visible=el=>el.getClientRects().length&&w.getComputedStyle(el).visibility!=='hidden';
    function bounds(el,label,width,height){
      const b=el.getBoundingClientRect();
      check(b.width>0&&b.height>0&&b.left>=-1&&b.right<=width+1&&b.top>=-1&&b.bottom<=height+1,`${label}: ${JSON.stringify(b.toJSON())}`);
    }
    function geometry(label,workshop=false){
      for(const [width,height] of sizes){frame.width=width;frame.height=height;
        for(const lang of languages){w.AugustI18n.setLanguage(lang);void d.documentElement.offsetWidth;
          const context=`${label}/${width}x${height}/${lang}`;
          check(d.documentElement.scrollWidth<=width+1,`Horizontal overflow ${context}`);
          if(label==='gallery'&&lang!=='ru'){
            check(w.getComputedStyle(d.querySelector('.intro-copy br')).display!=='none',`Gallery sentences remain separated ${context}`);
          }
          bounds(d.querySelector('.page-header'),`Header ${context}`,width,height);
          if(workshop)for(const s of ['#workshop-controls','.workshop-heading','#board','.reference-art','.tray-panel']){
            const el=d.querySelector(s);if(visible(el)){
              bounds(el,`${s} ${context}`,width,(width<=700&&height<=800)||(width>700&&height<=520)?d.documentElement.scrollHeight:height);
              if(s==='#board'||s==='.reference-art'){
                const b=el.getBoundingClientRect();check(Math.min(b.width,b.height)>=64,`Usable image area ${s}/${context}: ${b.width}x${b.height}`);
              }
            }
          }
          for(const modal of d.querySelectorAll('dialog[open]')){
            bounds(modal,`Dialog ${modal.id} ${context}`,width,height);
            check(modal.scrollWidth<=modal.clientWidth+1,`Dialog horizontal overflow ${modal.id} ${context}`);
            // Scrolling is allowed, but every control must fit the scrollable area.
            for(const el of modal.querySelectorAll('button,input'))if(visible(el)){
              const b=el.getBoundingClientRect(),m=modal.getBoundingClientRect();
              check(b.left>=m.left-1&&b.right<=m.right+1,`Dialog control width ${el.id} ${context}`);
            }
          }
          if(workshop&&width<=700&&lang!=='ru')for(const id of ['multi-select','selection-move','selection-clear','reference-open']){
            const el=get(id),content=w.getComputedStyle(el,'::after').content;
            check(content.includes(el.dataset.compactLabel),`Compact caption ${id}/${context}: ${content}`);
            const style=w.getComputedStyle(el),pseudo=w.getComputedStyle(el,'::after'),ctx=d.createElement('canvas').getContext('2d');
            ctx.font=`${pseudo.fontWeight} ${pseudo.fontSize} ${pseudo.fontFamily}`;
            check(ctx.measureText(el.dataset.compactLabel).width<=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)+1,`Compact caption fits ${id}/${context}`);
          }
        }
      }
    }
    geometry('welcome');get('welcome-start').click();geometry('gallery');
    // Both orientations and all detail levels; №10 exercises the longest Greek title.
    for(const art of [w.AugustArt[0],w.AugustArt[3],w.AugustArt[9]])for(const mode of ['simple','easy','detailed']){
      frame.width=1280;frame.height=900;
      d.querySelector(`[data-art="${art.id}"][data-mode="${mode}"]`).click();
      geometry(`${art.id}/${mode}/idle`,true);
      get('tray').querySelector('[data-tile]').click();geometry(`${art.id}/${mode}/selected`,true);
      get('selection-clear').click();get('multi-select').click();
      [...get('tray').querySelectorAll('[data-tile]')].slice(0,2).forEach(el=>el.click());
      get('selection-move').click();geometry(`${art.id}/${mode}/group-transfer`,true);
      get('reference-open').click();geometry(`${art.id}/${mode}/reference-hidden`,true);get('reference-open').click();
      for(const [button,modal] of [['pause','pause-dialog'],['reference-large','reference-dialog'],['game-rules','rules-dialog'],['reset-open','restart-dialog']]){
        get(button).click();geometry(`${art.id}/${mode}/${modal}`);
        get(modal).querySelector('[data-close]').click();
      }
      get('back').click();
    }
    // Finish layout is independent from engine completion, tested in august-output.
    d.querySelector('[data-art="10"][data-mode="simple"]').click();w.layoutTest.finish();
    if(!get('finish-dialog').open)await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{observer.disconnect();reject(Error('Finish dialog did not open'));},10000);
      const observer=new MutationObserver(()=>{if(get('finish-dialog').open){clearTimeout(timer);observer.disconnect();resolve();}});
      observer.observe(get('finish-dialog'),{attributes:true,attributeFilter:['open']});
    });
    check(get('finish-dialog').open,'Finish geometry requires an actually open dialog');
    geometry('finish');
    get('finish-dialog').close();get('export-dialog').showModal();geometry('export-before-load');
    check(JSON.stringify(real)===JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),'Real player storage unchanged');
    log.textContent=`PASS: ${checks} assertions; five languages, six viewport sizes, both orientations/all detail levels, long titles, idle/single/group transfer/hidden reference, welcome/gallery/pause/reference/rules/reset/finish/export geometry and compact pseudo-captions. Narrow low windows intentionally scroll. Memory-only storage. Visual review and loaded PNG layout are separate.`;
  }catch(e){log.textContent=`FAIL after ${checks}: ${e.stack}`;console.error(e);}
  finally{if(url)URL.revokeObjectURL(url);}
})();
