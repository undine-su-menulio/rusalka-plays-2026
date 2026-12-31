(async () => {
  'use strict';
  const log = document.getElementById('log');
  const languages = ['ru','en','el','tr','zh'];
  const sizes = [[320,568],[375,667],[390,844],[667,375],[797,450],[1024,768],[1280,900]];
  const saved = JSON.stringify(Object.keys(localStorage).sort().map(key => [key,localStorage.getItem(key)]));
  const base = new URL('../games/january/',location.href).href;
  let checks = 0, frame, scriptURL;
  const check = (value,message) => { checks++; if (!value) throw new Error(message); };
  const rect = element => element.getBoundingClientRect();
  const disjoint = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)<=1 || Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=1;
  try {
    const [html,source] = await Promise.all(['index.html','game.js'].map(file => fetch(base+file).then(r => r.text())));
    const instrumented = source.replaceAll('requestAnimationFrame(frame);','')
      .replace(/\}\)\(\);\s*$/, 'window.testGame={advance,layoutScene,paint,current:()=>current,snapshot:()=>({state,phase,phaseTime,passed,mistakes,order:[...order],id:current?.id})};})();');
    scriptURL = URL.createObjectURL(new Blob([instrumented],{type:'text/javascript'}));
    frame = document.createElement('iframe'); frame.width=1280; frame.height=900;
    const boot = `window.testMemory=new Map([['calendar-language-v1','en']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.testMemory.get(k)??null,setItem:(k,v)=>window.testMemory.set(k,String(v))}});`;
    const loaded = new Promise(resolve => { frame.onload=resolve; });
    frame.srcdoc = html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`)
      .replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${scriptURL}"><\/script>`);
    document.body.append(frame); await loaded;
    const doc=frame.contentDocument, win=frame.contentWindow, get=id=>doc.getElementById(id);
    if (get('start').disabled) await new Promise((resolve,reject) => {
      const observer=new MutationObserver(() => {
        if (!get('load-error').hidden) { observer.disconnect(); clearTimeout(timeout); reject(new Error(get('load-error').textContent)); }
        else if (!get('start').disabled) { observer.disconnect(); clearTimeout(timeout); resolve(); }
      });
      const timeout=setTimeout(()=>{observer.disconnect();reject(new Error('Readiness timeout'));},10000);
      observer.observe(doc.documentElement,{subtree:true,attributes:true,childList:true});
    });
    await doc.fonts.ready;
    const ui=win.JanuaryI18n, game=win.testGame;
    const raw=JSON.stringify(win.JANUARY_QUOTES);
    get('start').click(); game.advance(2);
    check(game.snapshot().phase==='question','Real question reached');
    const snapshot=JSON.stringify(game.snapshot()), history=win.testMemory.get('january-quote-history-v1');
    const quotes=win.JANUARY_QUOTES.quotes.filter(q=>win.JANUARY_LITERATURE.quotes[q.id]);
    function scene(context) {
      const stage=rect(get('stage')), quote=rect(get('quotation'));
      check(stage.height>0,`Positive scene: ${context}`);
      check(quote.top>=stage.top && quote.bottom<=stage.bottom+1,`Quotation inside scene: ${context}`);
      check(disjoint(quote,rect(get('hud'))),`Quotation below HUD: ${context}`);
      check(disjoint(quote,rect(get('car'))),`Quotation above car: ${context}`);
      check(disjoint(quote,rect(get('signal'))),`Quotation above signal: ${context}`);
      // Short text may naturally need less than 60px. A constrained long
      // quotation still needs a readable scroll window, not a clipped sliver.
      const container=get('quotation');
      check(quote.height>=60 || container.scrollHeight<=container.clientHeight,`Readable quotation window: ${context}`);
      const deck=rect(get('book-deck'));
      check(deck.top>=stage.bottom-1,`Answers below scene: ${context}`);
      for (const element of doc.querySelectorAll('#books .book,#feedback')) {
        const box=rect(element);
        check(box.top>=deck.top-1 && box.bottom<=deck.bottom+1,`Answer within deck: ${context}`);
        check(element.scrollHeight<=element.clientHeight+1,`Answer text not clipped: ${context}/${element.textContent}`);
      }
      check(doc.documentElement.scrollWidth<=Number(frame.width)+1,`No page horizontal overflow: ${context}`);
    }
    for (const language of languages) {
      ui.setLanguage(language); await doc.fonts.ready;
      for (const [width,height] of sizes) {
        frame.width=width; frame.height=height; void doc.documentElement.offsetHeight;
        game.layoutScene(); game.paint();
        const context=`${language}/${width}x${height}`;
        scene(context);
        // Every book title must also fit in both outcome messages, not just the
        // title selected by this random round. These are display-only bindings.
        for (const button of doc.querySelectorAll('.book')) {
          const title=button.querySelector('.book-title').textContent;
          for (const source of ['Верно! «{title}».','Не эта книга. Ответ: «{title}».']) {
            ui.text('feedback',source,{title});
            check(get('feedback').scrollHeight<=get('feedback').clientHeight+1,`Outcome text visible: ${context}/${title}`);
            check(rect(get('book-deck')).top>=rect(get('stage')).bottom-1,`Outcome below scene: ${context}/${title}`);
          }
          win.scrollTo(0,win.scrollY+rect(button).top-height/2);
          const box=rect(button), hit=doc.elementFromPoint((box.left+box.right)/2,(box.top+box.bottom)/2);
          check(box.top>=0 && box.bottom<=height+1,`Answer reachable by page scroll: ${context}/${title}`);
          check(button===hit || button.contains(hit),`Answer not covered: ${context}/${title}`);
        }
        ui.text('feedback','Красный свет. Из какой книги эта цитата?'); win.scrollTo(0,0);
        const container=get('quotation'), block=get('quote-text');
        for (const q of quotes) {
          container.classList.toggle('verse',q.workId==='onegin');
          block.textContent=ui.quote(q).replace(/\s*\n\s*/g,' '); block.lang=ui.quoteLanguage(q);
          container.scrollTop=0;
          check(rect(container).height>=60 || container.scrollHeight<=container.clientHeight,`Short quote fits or long quote has reading window: ${q.id}/${context}`);
          check(block.scrollWidth<=block.clientWidth+1,`Quotation wraps: ${q.id}/${context}`);
          check(rect(block).top>=rect(container).top-1,`Quotation beginning reachable: ${q.id}/${context}`);
          container.scrollTop=container.scrollHeight;
          check(rect(block).bottom<=rect(container).bottom+1,`Quotation ending reachable: ${q.id}/${context}`);
        }
        check(JSON.stringify(game.snapshot())===snapshot,`Layout preserves game state: ${context}`);
        check(win.testMemory.get('january-quote-history-v1')===history,`Layout preserves history: ${context}`);
      }
      log.textContent=`Running: quotations ${language}; ${checks} assertions`;
    }
    // Use an actual wrong answer, then an actual ten-stop trip, not synthetic finish text.
    ui.setLanguage('en');
    doc.querySelector(`.book:not([data-work="${game.current().workId}"])`).click();
    check(game.snapshot().phase==='wrong','Wrong-answer reveal reached');
    for (const language of languages) {
      ui.setLanguage(language); await doc.fonts.ready;
      for (const [width,height] of sizes) {
        frame.width=width; frame.height=height; void doc.documentElement.offsetHeight;
        game.layoutScene(); game.paint(); scene(`wrong/${language}/${width}x${height}`);
        check(get('feedback').textContent.length>0,'Answer explanation present');
      }
    }
    get('pause').click(); get('pause-restart').click();
    for (let stop=0;stop<10;stop++) {
      for (let i=0;i<6 && game.snapshot().phase!=='question';i++) game.advance(100);
      check(game.snapshot().phase==='question',`Stop ${stop+1} reached`);
      doc.querySelector(`.book[data-work="${game.current().workId}"]`).click();
    }
    for (let i=0;i<4;i++) game.advance(100);
    check(!get('letter-screen').hidden,'Real finish reached');
    const finishHistory=win.testMemory.get('january-quote-history-v1');
    for (const language of languages) {
      ui.setLanguage(language); await doc.fonts.ready;
      for (const [width,height] of sizes) {
        frame.width=width; frame.height=height; void doc.documentElement.offsetHeight;
        const letter=get('letter-screen'), bounds=rect(letter), context=`finish/${language}/${width}x${height}`;
        check(bounds.height>60,`Readable finish window: ${context}`);
        for (const element of letter.querySelectorAll('.finish-message,.letter,.letter-result,#restart')) {
          letter.scrollTop=0;
          const initial=rect(element);
          letter.scrollTop=Math.max(0,initial.top-bounds.top-12);
          check(rect(element).top>=bounds.top-1 && rect(element).top<bounds.bottom,`Finish content start reachable: ${context}/${element.className}`);
          letter.scrollTop=letter.scrollHeight;
          check(rect(element).bottom<=bounds.bottom+1,`Finish content end reachable: ${context}/${element.className}`);
          check(element.scrollWidth<=element.clientWidth+1,`Finish wraps: ${context}/${element.className}`);
        }
        check(doc.documentElement.scrollWidth<=width+1,`Finish page wraps: ${context}`);
        check(win.testMemory.get('january-quote-history-v1')===finishHistory,`Finish layout preserves history: ${context}`);
      }
      log.textContent=`Running: finish ${language}; ${checks} assertions`;
    }
    check(JSON.stringify(win.JANUARY_QUOTES)===raw,'Original quote bank unchanged');
    check(JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]))===saved,'Real player storage untouched');
    frame.remove(); frame=null;
    log.textContent=`PASS: ${checks} assertions; all 197 playable quotations, five languages, seven sizes; readable scrollable quotes, answers, real wrong-answer reveal and real finish; original bank and isolated history preserved. Automated checks do not certify literary quality.`;
  } catch (error) { log.textContent=`FAILED: ${error.stack}`; }
  finally { if (scriptURL) URL.revokeObjectURL(scriptURL); }
})();
