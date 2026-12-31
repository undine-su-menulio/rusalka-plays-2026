/* Run in a same-origin browser test page. Test hooks exist only in srcdoc copies. */
async function testJanuary() {
  const [html, source] = await Promise.all(['index.html', 'game.js'].map(url => fetch(url).then(r => r.text())));
  const data = window.JANUARY_QUOTES;
  const results = [];
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  assert(data.quotes.every(q=>/[.?!][»”"’\)\]]*$/.test(q.displayText)),'all 250 displayed quotations have sentence endings');
  for (const [width, height] of [[320,568],[375,667],[390,844],[768,1024],[1024,600],[1280,600],[1280,720],[1366,768],[1920,1080],[844,390]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;z-index:99999;border:0`;
    const js = source.replace('ready = true;', 'ready = true; window.dispatchEvent(new Event("game-ready"));')
      .replace('window.JanuaryQuoteDeck.create(Object.values(allPools).flat())', 'window.JanuaryQuoteDeck.create(Object.values(allPools).flat(), {storage:null})')
      .replace(/\}\)\(\);\s*$/, `window.test={start,answer,pause,resume,advance,nextQuote,paint,get:()=>({state,phase,phaseTime,passed,current,order,pools,mistakes,signalX,background,panoramaProgress,panoramaAspect})};})();`);
    const preload = `window.requestAnimationFrame=()=>0;window.JANUARY_QUOTES=${JSON.stringify(data)};window.__ready=new Promise(r=>window.addEventListener('game-ready',r,{once:true}));`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${location.href}"><script>${preload}<\/script>`)
      .replace(/<script src="quotes-data[^>]*><\/script>/, '')
      .replace(/<script src="game\.js[^>]*><\/script>/, `<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(js)))}"><\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document;
      await w.__ready;
      await d.fonts.ready;
      const t = w.test;
      const welcome=d.querySelector('#start-screen');
      assert(welcome.scrollHeight<=welcome.clientHeight+1,`welcome fits without scrolling at ${width}×${height}: ${welcome.scrollHeight}/${welcome.clientHeight}`);
      assert(w.getComputedStyle(d.querySelector('#start-title')).fontFamily.includes('Comfortaa'),'shared heading font');
      assert(w.getComputedStyle(d.querySelector('#quote-text')).fontFamily.includes('Comfortaa'),'shared quotation font');
      t.start();
      assert(t.get().state === 'playing', 'start');
      assert(t.get().panoramaProgress===0 && t.get().background===0,'panorama starts at first illustration');
      const panoramaStyle=w.getComputedStyle(d.querySelector('#panorama'));
      assert(panoramaStyle.backgroundImage.includes('moscow-panorama.webp') && panoramaStyle.backgroundRepeat==='no-repeat','five-part panorama without looping');
      assert(Math.abs(t.get().panoramaAspect-9265/724)<.001,'full panorama dimensions loaded');
      assert(t.get().order.length===10,'ten stops');
      assert(t.get().order.every(work=>t.get().pools[work]?.length),'all stops use available books');
      assert(!d.querySelector('#time') && !d.querySelector('#timeout-screen'),'no timer or timeout');
      assert(!d.querySelector('#travel-caption').hidden && d.querySelector('#travel-caption').textContent.includes('У каждой улицы'),'opening caption');
      const arrival=[];
      for(let n=0;n<3;n++){const before=t.get();t.advance(.45);arrival.push({light:before.signalX-t.get().signalX,background:before.background-t.get().background});}
      assert(arrival[0].light>arrival[1].light && arrival[1].light>arrival[2].light,'car brakes before red light');
      assert(arrival[0].background>arrival[1].background && arrival[1].background>arrival[2].background,'background brakes with light');
      assert(t.get().phase === 'question', 'arrival');
      const seen = {[t.get().current.workId]:new Set([t.get().current.id])};
      for (let n=0;n<10;n++) {
        const old = t.get().current;
        t.answer(Object.keys(t.get().pools).find(work=>work!==old.workId));
        assert(t.get().phase==='wrong', 'wrong feedback');
        assert(d.querySelector('#book-deck').dataset.result==='wrong','wrong outcome effect');
        const right=d.querySelector(`[data-work="${old.workId}"]`);
        assert(right.classList.contains('revealed'),'correct card revealed after error');
        assert(d.querySelector('#quote-hint').textContent.includes(right.querySelector('.book-title').textContent),'correct title shown beside quote');
        t.answer(old.workId);
        assert(t.get().passed===0, 'rapid click must not pass');
        t.advance(1);
        assert(t.get().current.id===old.id && t.get().phase==='wrong','answer remains readable');
        t.advance(1.81);
        assert(t.get().current.workId!==old.workId,'different book after error');
        const now=t.get().current;
        seen[now.workId] ||= new Set();
        assert(!seen[now.workId].has(now.id), 'no repeats anywhere in this trip');
        seen[now.workId].add(now.id);
        assert(t.get().passed===0,'errors do not advance the route');
      }
      t.pause();
      const frozen=t.get().phaseTime;
      t.advance(10);
      assert(t.get().phaseTime===frozen && t.get().state==='paused','pause freezes');
      t.resume();
      let maxQuoteBottom=0,maxQuoteHeight=0;
      const stage=d.querySelector('#stage').getBoundingClientRect();
      const car=d.querySelector('#car').getBoundingClientRect();
      const signal=d.querySelector('#signal').getBoundingClientRect();
      assert(signal.left-car.right>=6 && signal.left-car.right<=16,`car stops next to light at ${width}: ${signal.left-car.right}`);
      assert(car.left-stage.left<stage.width*.15 && signal.left-stage.left<stage.width*.5,'car and light remain on the left');
      assert(signal.height >= 90,'signal large enough to see its colour');
      assert(parseFloat(w.getComputedStyle(d.querySelector('.book>span')).fontSize)>=13,'larger book names');
      assert([...d.querySelectorAll('.book-author')].every(node=>/^[А-Я]\. [А-Яа-яё]+$/.test(node.textContent)),'author initials and surname');
      assert(w.getComputedStyle(d.querySelector('#start-title')).fontSize===w.getComputedStyle(d.documentElement).getPropertyValue('--type-title').trim(),'shared monthly heading scale');
      for (const q of Object.values(t.get().pools).flat()) {
        d.querySelector('#quote-text').textContent=(q.displayText || q.text).replace(/\s*\n\s*/g,' ');
        d.querySelector('#quotation').classList.toggle('verse',q.workId==='onegin');
        const r=d.querySelector('#quotation').getBoundingClientRect();
        maxQuoteBottom=Math.max(maxQuoteBottom,r.bottom-stage.top);
        maxQuoteHeight=Math.max(maxQuoteHeight,r.height);
        assert(r.left>=stage.left && r.right<=stage.right, 'quotation horizontal fit');
        assert(Math.abs((r.left+r.right)-(stage.left+stage.right))<=1,'quotation centred');
        assert(r.width>=stage.width-38,'quotation spans full scene width');
        assert(r.right <= signal.left || r.bottom <= signal.top, 'quotation must stay clear of signal');
        assert(r.bottom <= car.top, `quotation must stay above car at ${width}: ${r.bottom-stage.top} > ${car.top-stage.top}`);
        d.querySelector('#quote-hint').classList.add('answer-reveal');
        d.querySelector('#quote-hint').textContent=`Это «${d.querySelector(`[data-work="${q.workId}"] .book-title`).textContent}».`;
        const revealed=d.querySelector('#quotation').getBoundingClientRect();
        assert((revealed.right <= signal.left || revealed.bottom <= signal.top) && revealed.bottom <= car.top,'answer reveal stays clear of road');
        assert(d.querySelector('#quotation').scrollHeight <= d.querySelector('#quotation').clientHeight+1,`quote fits without scrolling at ${width}×${height}: ${q.id}`);
      }
      t.start();
      assert(!d.querySelector('#stage').inert && !d.querySelector('#book-deck').inert,'game controls available');
      // Force an uneven route: every stop may belong to the same book.
      t.get().order.fill(Object.keys(t.get().pools)[0]);
      let lastPanoramaProgress=0;
      for(let stop=0;stop<10;stop++) {
        t.advance(1.4);
        assert(t.get().phase==='question', 'question '+stop);
        assert(t.get().panoramaProgress>lastPanoramaProgress && t.get().panoramaProgress<1,'panorama advances without wrapping');
        lastPanoramaProgress=t.get().panoramaProgress;
        assert(!d.querySelector('#quote-text').textContent.includes('\n'),'verse has no forced line breaks');
        assert(d.querySelector('#quote-text').textContent===t.get().current.displayText,'reviewed display casing used');
        t.advance(120);
        assert(t.get().phase==='question' && t.get().state==='playing','unlimited reading time');
        if(stop===9){
          for(let attempt=0;attempt<2;attempt++){
            const old=t.get().current;
            t.answer(Object.keys(t.get().pools).find(work=>work!==old.workId));
            t.advance(2.81);
            assert(t.get().current.workId!==old.workId,'different book even on last stop');
          }
          assert(t.get().passed===9 && t.get().phase==='question','last-stop retries remain ordinary scored questions');
        }
        const title=d.querySelector(`[data-work="${t.get().current.workId}"] .book-title`).textContent;
        t.answer(t.get().current.workId);
        assert(d.querySelector('#feedback').textContent===`Верно! «${title}».`,'success title uses guillemets');
        assert(t.get().passed===stop+1 && !d.querySelector('#signal-green').hidden,'correct turns green');
        assert(d.querySelector('#book-deck').dataset.result==='correct','correct outcome effect');
        assert(d.querySelector('.book.correct'),'correct card highlighted');
        t.advance(1.11);
        assert(d.querySelector('#travel-caption').hidden,'no captions between stops');
        if(stop<9){
          const departure=[];
          for(let n=0;n<3;n++){const before=t.get();t.advance(.6);departure.push({light:before.signalX-t.get().signalX,background:before.background-t.get().background});}
          assert(departure[0].light<departure[1].light && departure[1].light<departure[2].light,'car accelerates after green');
          assert(departure[0].background<departure[1].background && departure[1].background<departure[2].background,'background accelerates with light');
          t.advance(.14);
          assert(t.get().signalX < -.1,'passed light leaves the screen before next one appears');
          t.advance(.02);
        }
      }
      assert(t.get().phase==='exit','final exit');
      t.advance(1.81);
      assert(t.get().phase==='exit' && !d.querySelector('#car').hidden,'time to watch departure');
      t.advance(1.6);
      assert(t.get().phase==='farewell' && d.querySelector('#car').hidden,'car completely exits before farewell pause');
      assert(Math.abs(t.get().panoramaProgress-1)<1e-9,'route reaches last illustration exactly once');
      const travel=Math.max(0,t.get().panoramaAspect*d.querySelector('#stage').clientHeight-d.querySelector('#stage').clientWidth);
      assert(Math.abs(t.get().background+travel)<.01,'panorama stops at right edge without blank space');
      t.advance(1);
      assert(t.get().state==='playing' && d.querySelector('#overlay').hidden,'pause before congratulations');
      t.advance(.81);
      assert(t.get().state==='letter','congratulations after departure and pause');
      assert(d.querySelector('.finish-message h2').textContent.includes('страницы вашей жизни'),'congratulations above letter');
      assert(d.querySelector('#car').hidden && !d.querySelector('#letter-screen').hidden,'letter visible; car gone');
      assert(d.querySelector('#stage').inert && d.querySelector('#book-deck').inert,'background inactive behind letter');
      assert(d.querySelector('#letter-screen').scrollHeight>=d.querySelector('#letter-screen').clientHeight,'letter scrollable');
      d.querySelector('#restart').click();
      assert(t.get().state==='playing' && t.get().passed===0 && d.querySelector('#book-deck').style.visibility==='','restart resets');
      assert(t.get().panoramaProgress===0 && t.get().background===0,'restart rewinds panorama');
      t.advance(1.4);
      t.advance(600);
      assert(t.get().state==='playing' && t.get().phase==='question','no limit after ten minutes');
      w.dispatchEvent(new Event('blur'));
      assert(t.get().state==='paused','window departure pauses');
      const books=[...d.querySelectorAll('.book')].map(button=>button.getBoundingClientRect());
      assert(books.every(r=>r.width>=44 && r.height>=44),'touch targets');
      assert(d.documentElement.scrollWidth<=width,'no horizontal scroll');
      assert(d.documentElement.scrollHeight<=height+1,`no vertical page scroll at ${width}×${height}: ${d.documentElement.scrollHeight}`);
      assert(books.every(r=>r.top>=0 && r.bottom<=height),'all book answers visible in viewport');
      results.push({width,height,checks:'passed',stageHeight:stage.height,maxQuoteBottom,maxQuoteHeight,carTop:car.top-stage.top,signalTop:signal.top-stage.top,bookBottom:Math.max(...books.map(r=>r.bottom)),letterFont:d.fonts.check('21px "Bad Script"')});
    } finally { frame.remove(); }
  }
  return results;
}
