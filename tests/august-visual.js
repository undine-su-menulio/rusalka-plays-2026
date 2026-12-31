/* Visual-only fixtures. Synthetic finish exercises layout, not completion logic. */
(async()=>{
  'use strict';
  const status=document.getElementById('status'),params=new URLSearchParams(location.search);
  const view=params.get('view')||'group',width=Number(params.get('w'))||390,height=Number(params.get('h'))||844;
  const base=new URL('../games/august/',location.href).href;
  const real=Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]);
  let url;
  try{
    const [html,source]=await Promise.all(['index.html','game.js'].map(p=>fetch(base+p,{cache:'no-store'}).then(r=>r.text())));
    const end=source.lastIndexOf('})();');if(end<0)throw Error('Game ending not found');
    url=URL.createObjectURL(new Blob([source.slice(0,end)+'window.visualTest={finish:()=>{for(const tile of state.tiles){tile.rotation=0;tile.flipped=false;tile.locked=true;}state.board=state.tiles.map(tile=>tile.id);state.tray=[];render();finishPending=true;showFinish();},state:()=>JSON.parse(JSON.stringify(state))};})();'],{type:'text/javascript'}));
    for(const [i,lang] of ['en','el','tr','zh'].entries()){
      const wrap=document.createElement('section'),label=document.createElement('h3'),f=document.createElement('iframe');
      label.textContent=`${lang} · ${view} · ${width}×${height}`;f.width=width;f.height=height;
      wrap.append(label,f);document.getElementById('cases').append(wrap);
      const boot=`window.testMemory=new Map([['calendar-language-v1',${JSON.stringify(lang)}]]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>testMemory.get(k)??null,setItem:(k,v)=>testMemory.set(k,String(v))}});`;
      const loaded=new Promise(r=>f.onload=r);
      f.srcdoc=html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`).replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${url}"><\/script>`);
      await loaded;const w=f.contentWindow,d=f.contentDocument,g=id=>d.getElementById(id);
      await d.fonts.ready;
      if(view!=='welcome'){
        g('welcome-start').click();
        if(view!=='gallery'){
          const id=[1,10,4,2][i],mode=['easy','simple','detailed','simple'][i];
          d.querySelector(`[data-art="${id}"][data-mode="${mode}"]`).click();
          if(view==='single')g('tray').querySelector('[data-tile]').click();
          if(view==='group'){
            g('multi-select').click();[...g('tray').querySelectorAll('[data-tile]')].slice(0,2).forEach(el=>el.click());g('selection-move').click();
          }
          if(view==='finish'){
            w.visualTest.finish();
            if(!g('finish-dialog').open)await new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>{observer.disconnect();reject(Error('Finish dialog timeout'));},10000);
              const observer=new MutationObserver(()=>{if(g('finish-dialog').open){clearTimeout(timer);observer.disconnect();resolve();}});
              observer.observe(g('finish-dialog'),{attributes:true,attributeFilter:['open']});
            });
          }
          if(['rules','pause','restart','reference'].includes(view))g({rules:'game-rules',pause:'pause',restart:'reset-open',reference:'reference-large'}[view]).click();
          if(view==='export'||view==='whole'){
            g('export-dialog').showModal();
            // Export appearance uses a completed clone, not an empty board.
            // Real last-tile completion remains covered by august-output.
            const completed=w.visualTest.state();
            for(const tile of completed.tiles){tile.rotation=0;tile.flipped=false;tile.locked=true;}
            completed.board=completed.tiles.map(tile=>tile.id);completed.tray=[];
            await w.AugustExport.open(w.AugustArt.find(a=>a.id===id),completed);
            g('export-name').value='明月 · Çağrı · Ελένη';g('export-name').dispatchEvent(new w.Event('input',{bubbles:true}));
            if(view==='whole'){
              g('export-whole').checked=true;g('export-whole').dispatchEvent(new w.Event('change',{bubbles:true}));
              if(g('export-download').disabled)await new Promise((resolve,reject)=>{
                const timer=setTimeout(()=>{observer.disconnect();reject(Error('Whole preview timeout'));},20000);
                const observer=new MutationObserver(()=>{if(!g('export-download').disabled){clearTimeout(timer);observer.disconnect();resolve();}});
                observer.observe(g('export-download'),{attributes:true});
              });
            }
          }
          await Promise.all([...d.images].filter(img=>img.getClientRects().length&&!img.complete).map(img=>new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});})));
        }
      }
    }
    if(JSON.stringify(real)!==JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))throw Error('Real storage changed');
    status.textContent=`READY: ${view}; four languages; memory-only fixtures. Finish layout is synthetic; real completion is tested separately.`;
  }catch(e){status.textContent='FAIL: '+e.stack;console.error(e);}
  finally{if(url)URL.revokeObjectURL(url);}
})();
