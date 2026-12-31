/* Original assets and real canvas PNG encoding; memory-only player storage. */
(async()=>{
  'use strict';
  const log=document.getElementById('log'),KEY='august-maiolica-v1',languages=['ru','en','el','tr','zh'];
  const originalStorage=Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]);
  let checks=0,frame,scriptURL;
  // Keep independent PNG checks running even if native dialog close delivery
  // fails. A recorded lifecycle failure still makes the entire suite fail.
  const lifecycleFailures=[];
  const check=(value,message)=>{checks++;if(!value)throw new Error(message);};
  const equal=(a,b,message)=>check(JSON.stringify(a)===JSON.stringify(b),message);
  const base=new URL('../games/august/',location.href).href;
  function until(doc,predicate,label) {
    if(predicate())return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const observer=new MutationObserver(()=>{if(predicate()){observer.disconnect();clearTimeout(timer);resolve();}});
      const timer=setTimeout(()=>{observer.disconnect();reject(new Error(label));},20000);
      observer.observe(doc,{subtree:true,childList:true,characterData:true,attributes:true});
    });
  }
  try {
    const [html,source]=await Promise.all([fetch(base+'index.html',{cache:'no-store'}).then(r=>r.text()),fetch(base+'game.js',{cache:'no-store'}).then(r=>r.text())]);
    scriptURL=URL.createObjectURL(new Blob([source.replace(/\}\)\(\);\s*$/,`window.testGame={snapshot:()=>JSON.stringify({state,selection:[...selection],multiSelect,placingSelection})};})();`)],{type:'text/javascript'}));
    async function fixture(language,artId=1,mode='easy',fail='') {
      frame?.remove();frame=document.createElement('iframe');frame.width=1280;frame.height=900;
      const art=AugustArt.find(item=>item.id===artId),s=AugustEngine.create(artId,mode,art.portrait,()=>0);
      // A valid saved panel with just one tile left. Final placement is real UI.
      s.board=s.tiles.map(tile=>tile.id);s.tray=[s.tiles.length-1];s.board[s.tiles.length-1]=null;
      for(const tile of s.tiles){tile.rotation=0;tile.flipped=false;tile.locked=tile.id!==s.tiles.length-1;}
      check(AugustEngine.valid(s,artId,mode,art.portrait),'Valid near-finish fixture');
      const saves={[`${artId}:${mode}`]:s};
      const boot=`window.testMemory=new Map([['calendar-language-v1',${JSON.stringify(language)}],['${KEY}',${JSON.stringify(JSON.stringify(saves))}]]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.testMemory.get(k)??null,setItem:(k,v)=>window.testMemory.set(k,String(v))}});window.testLines=[];window.testDownloads=[];const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(...args){window.testLines.push({text:args[0],font:this.font});return fill.apply(this,args)};HTMLAnchorElement.prototype.click=function(){window.testDownloads.push({url:this.href,name:this.download})};const append=document.head.append.bind(document.head);document.head.append=(...nodes)=>{for(const node of nodes){if(node.tagName==='SCRIPT'&&${JSON.stringify(fail)}&&node.src.includes(${JSON.stringify(fail)})){queueMicrotask(()=>node.dispatchEvent(new Event('error')));return}}return append(...nodes)};`;
      const loaded=new Promise(resolve=>{frame.onload=resolve;});
      frame.srcdoc=html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`)
        .replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${scriptURL}"><\/script>`);
      document.body.append(frame);await loaded;
      const win=frame.contentWindow,doc=frame.contentDocument,get=id=>doc.getElementById(id),ui=win.AugustI18n;
      check(Boolean(win.testGame),'Game initialises');
      get('welcome-start').click();doc.querySelector(`[data-art="${artId}"][data-mode="${mode}"]`).click();
      const last=s.tiles.length-1;doc.querySelector(`#tray [data-tile="${last}"]`).click();doc.querySelector(`[data-cell="${last}"]`).click();
      await until(doc,()=>get('finish-dialog').open,'Real finish dialog did not open');
      check(!get('export-open').hidden&&!get('finish-download').disabled,'Download available only after completion');
      return {win,doc,get,ui,art,saves};
    }
    function noRussian(doc,language) {
      if(language==='ru')return;
      for(const el of doc.querySelectorAll('dialog[open] *')) {
        if(el.closest('.languages')||!el.getClientRects().length)continue;
        for(const node of el.childNodes)if(node.nodeType===3)check(!/[А-Яа-яЁё]/.test(node.nodeValue),`Translated dialog: ${language}/${node.nodeValue}`);
      }
    }
    async function png(win,get) {
      log.dataset.phase='encode';
      const count=win.testDownloads.length;get('export-download').click();
      await until(win.document,()=>win.testDownloads.length>count,'No PNG download');
      log.dataset.phase='read-blob';
      const download=win.testDownloads.at(-1),blob=await fetch(download.url).then(r=>r.blob());
      check(blob.type==='image/png'&&blob.size>1000,'Real encoded PNG');
      log.dataset.phase='decode-blob';
      const bitmap=await createImageBitmap(blob);equal([bitmap.width,bitmap.height],[get('export-canvas').width,get('export-canvas').height],'Decoded PNG dimensions');bitmap.close();
      return download;
    }
    function loadedLayout(win,get,version){
      const ui=win.AugustI18n,language=ui.lang;
      for(const [width,height] of [[320,568],[390,844],[640,360],[768,1024],[844,390],[1280,900]]){
        frame.width=width;frame.height=height;
        for(const code of languages){
          ui.setLanguage(code);
          const modal=get('export-dialog'),box=modal.getBoundingClientRect(),canvas=get('export-canvas').getBoundingClientRect();
          check(box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=height+1,`Loaded ${version} dialog fits ${width}/${height}/${code}`);
          check(modal.scrollWidth<=modal.clientWidth+1,`Loaded ${version} dialog no horizontal scrolling`);
          check(canvas.width>0&&canvas.height>0&&canvas.left>=box.left-1&&canvas.right<=box.right+1,`Loaded ${version} canvas fits dialog width`);
          for(const el of modal.querySelectorAll('button,input'))if(el.getClientRects().length){
            const b=el.getBoundingClientRect();check(b.left>=box.left-1&&b.right<=box.right+1,`Loaded ${version} controls fit ${code}`);
          }
        }
      }
      frame.width=1280;frame.height=900;ui.setLanguage(language);
    }
    for(const language of languages) {
      const {win,doc,get,ui,art}=await fixture(language,language==='zh'?4:1);
      noRussian(doc,language);
      const finished=win.testGame.snapshot(),save=win.testMemory.get(KEY);
      for(const code of languages){get('finish-dialog').querySelector(`[data-language="${code}"]`).click();check(get('finish-dialog').open,'Finish stays open');check(win.testGame.snapshot()===finished,'Finish state preserved');noRussian(doc,code);}
      ui.setLanguage(language);
      get('finish-download').click();
      // Switch while loading: exported title must remain in the opening language.
      const other=language==='en'?'zh':'en';get('export-dialog').querySelector(`[data-language="${other}"]`).click();
      await until(doc,()=>!get('export-download').disabled||get('export-status').textContent.includes(ui.t('Не удалось подготовить PNG. Проверь папку assets/export и открой это окно снова.')),'PNG did not prepare');
      check(!get('export-download').disabled,`PNG prepared: ${get('export-status').textContent}`);
      check(get('export-canvas').lang===language,'Canvas language snapshot');
      check(win.testLines.at(-2).text===ui.title(art,language),'Caption title snapshotted before awaiting');
      check(win.document.fonts.check('20px AugustSignatureCJK'),'Local CJK font loaded');
      get('export-name').value='明月 · Çağrı · Ελένη';get('export-name').dispatchEvent(new win.Event('input',{bubbles:true}));
      check(win.testLines.at(-1).text.includes('明月 · Çağrı · Ελένη'),'Multiscript name rendered');
      check(win.testLines.at(-1).font.includes('AugustSignatureCJK'),'CJK font in canvas family');
      const tiled=await png(win,get);
      loadedLayout(win,get,'tiled');
      check(tiled.name.includes(ui.translator(language)('плиточное')),'Tiled filename keeps opening language');
      const canvas=get('export-canvas'),ctx=canvas.getContext('2d');
      equal([...ctx.getImageData(0,0,1,1).data],[185,172,142,255],'Tiled frame unchanged');
      const tiledPixels=ctx.getImageData(0,0,canvas.width,canvas.height-150).data;
      // Caption bands contain painted glyphs, not an empty footer.
      for(const [top,bottom] of [[20,78],[85,135]]){
        const pixels=ctx.getImageData(40,canvas.height-150+top,canvas.width-80,bottom-top).data;
        let ink=false;for(let i=0;i<pixels.length;i+=4)if(pixels[i]<160&&pixels[i+1]<160){ink=true;break;}
        check(ink,'Visible caption ink');
      }
      get('export-whole').checked=true;get('export-whole').dispatchEvent(new win.Event('change',{bubbles:true}));
      await until(doc,()=>!get('export-download').disabled,'Whole PNG did not prepare');
      const whole=await png(win,get);check(whole.name.includes(ui.translator(language)('цельное')),'Whole filename keeps opening language');
      loadedLayout(win,get,'whole');
      log.dataset.phase='decode-original';
      const original=new win.Image();
      await new Promise((resolve,reject)=>{
        original.onload=resolve;original.onerror=reject;
        original.src=`${base}assets/Август_Изображение_${art.id}.png`;
      });
      equal([canvas.width,canvas.height],[original.naturalWidth,original.naturalHeight+150],'Whole image dimensions plus original caption strip');
      const comparison=doc.createElement('canvas');comparison.width=original.naturalWidth;comparison.height=original.naturalHeight;
      comparison.getContext('2d').drawImage(original,0,0);
      const expected=comparison.getContext('2d').getImageData(0,0,comparison.width,comparison.height).data,actual=ctx.getImageData(0,0,comparison.width,comparison.height).data;
      log.dataset.phase='compare-original';
      check(expected.every((value,index)=>value===actual[index]),'Every whole-original pixel unchanged');
      get('export-tiled').checked=true;get('export-tiled').dispatchEvent(new win.Event('change',{bubbles:true}));
      await until(doc,()=>!get('export-download').disabled,'Tiled PNG did not return');
      const returned=ctx.getImageData(0,0,canvas.width,canvas.height-150).data;
      check(tiledPixels.length===returned.length&&tiledPixels.every((value,index)=>value===returned[index]),'Switching versions retains every board pixel');
      noRussian(doc,other);
      check(win.testMemory.get(KEY)===save&&win.testGame.snapshot()===finished,'Export never modifies puzzle or saved round');
      get('export-dialog').querySelector('[data-close]').click();get('finish-view').click();
       try {
         await until(doc,()=>!get('workshop').inert,'Workshop did not resume after closing finish');
       } catch(error) {
         lifecycleFailures.push(`${language}: ${error.message}`);
         log.dataset.lifecycleFailures=JSON.stringify(lifecycleFailures);
         // No synthetic close event or state repair. Discard this fixture on
         // the next iteration; reopen assertions remain explicitly untested.
         continue;
       }
      check(!get('finish-dialog').open&&!get('workshop').inert,'Admire returns to unlocked workshop');
      get('export-open').click();await until(doc,()=>!get('export-download').disabled,'Reopened PNG did not prepare');
      check(get('export-canvas').lang===other&&win.testLines.at(-2).text===ui.title(art,other),'Reopening takes a fresh language snapshot');
      check(ui.missing.length===0,`No missing output keys: ${ui.missing.join(' | ')}`);
    }
    for(const failure of ['assets/export/1.js','export-cjk-font.js']){
      const {doc,get,ui}=await fixture('tr',1,'simple',failure);get('finish-download').click();
      await until(doc,()=>get('export-status').textContent===ui.t('Не удалось подготовить PNG. Проверь папку assets/export и открой это окно снова.'),'PNG failure not reported');
      check(get('export-download').disabled&&get('export-canvas').hidden,'Failed output cannot be downloaded');
      for(const language of languages){ui.setLanguage(language);noRussian(doc,language);}
    }
    {
      const {win,doc,get,ui}=await fixture('el',1,'simple','assets/export/full-1.js');
      const saved=win.testMemory.get(KEY),state=win.testGame.snapshot();
      get('finish-download').click();await until(doc,()=>!get('export-download').disabled,'Initial PNG not ready');
      get('export-whole').checked=true;get('export-whole').dispatchEvent(new win.Event('change',{bubbles:true}));
      const versionError='Не удалось загрузить выбранную версию. Выбери другую или попробуй снова.';
      await until(doc,()=>get('export-status').textContent===ui.t(versionError),'Selected-version failure not reported');
      check(get('export-download').disabled&&get('export-canvas').hidden,'Failed selected version cannot download stale canvas');
      for(const language of languages){ui.setLanguage(language);check(get('export-status').textContent===ui.t(versionError),'Version error follows interface language');}
      get('export-tiled').checked=true;get('export-tiled').dispatchEvent(new win.Event('change',{bubbles:true}));
      await until(doc,()=>!get('export-download').disabled,'Tiled recovery failed');
      const canvas=get('export-canvas'),encode=canvas.toBlob;
      canvas.toBlob=callback=>callback(null);
      const count=win.testDownloads.length;get('export-download').click();
      const downloadError='Не удалось сохранить PNG. Попробуй скачать ещё раз.';
      await until(doc,()=>get('export-status').textContent===ui.t(downloadError),'Encoding failure not reported');
      check(!get('export-download').disabled&&!get('export-options').disabled,'Download controls recover after failed encoding');
      check(win.testDownloads.length===count,'No download for null PNG');
      for(const language of languages){ui.setLanguage(language);check(get('export-status').textContent===ui.t(downloadError),'Download error follows interface language');}
      canvas.toBlob=encode;await png(win,get);
      check(win.testMemory.get(KEY)===saved&&win.testGame.snapshot()===state,'Failures/recovery retain puzzle state and save');
    }
    equal(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]),originalStorage,'Real player storage untouched');
     if(lifecycleFailures.length){
       log.textContent=`FAIL: ${lifecycleFailures.length} native close/lifecycle failures: ${lifecycleFailures.join(' | ')}. ${checks} independent assertions passed: real last-tile finish, five languages, language/title snapshot during async load, both actual PNG encodings, loaded-preview geometry, whole-original and tiled-switch pixel equality, local CJK/multiscript name, asset/font/selected-version/encoding failures and recovery; isolated storage. Admire/reopen checks were NOT completed for affected languages. Visual review remains separate.`;
     }else{
       log.textContent=`PASS: ${checks} assertions; real last-tile finish, five languages, language/title snapshot during async load, both actual PNG encodings, whole-original and tiled-switch pixel equality, local CJK/multiscript name, reopen/admire, asset/font/selected-version/encoding failures and recovery; isolated storage. Final responsive/editorial review tracked separately.`;
     }
  }catch(error){log.textContent=`FAIL after ${checks}: ${error.stack}`;console.error(error);}
  finally{if(scriptURL)URL.revokeObjectURL(scriptURL);}
})();
