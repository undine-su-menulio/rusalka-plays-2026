/* No player storage: the original pages run against a per-frame memory map. */
(async()=>{
  'use strict';
  const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
  const phrases=['from\u00a0the\u00a0Moon','του\u00a0Φεγγαριού'];
  const log=document.getElementById('log'),real=Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]);
  let checks=0,frame;
  const check=(ok,message)=>{checks++;if(!ok)throw Error(message);};
  const settle=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();};
  const progress=win=>JSON.stringify([...win.testMemory].filter(([k])=>!k.includes('language')).sort());
  try{
    log.textContent='Running…';
    for(const month of months){
      const base=new URL(`../games/${month}/`,location.href).href;
      const html=await fetch(base+'index.html',{cache:'no-store'}).then(r=>r.text());
      check(html.includes('assets/game-chrome.js?v=2'),`${month}: refreshed common typography script`);
      frame?.remove();frame=document.createElement('iframe');frame.width=1280;frame.height=900;
      const boot=`window.testMemory=new Map([['calendar-language-v1','ru']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>testMemory.get(k)??null,setItem:(k,v)=>testMemory.set(k,String(v)),removeItem:k=>testMemory.delete(k)}});`;
      const loaded=new Promise(r=>frame.onload=r);
      frame.srcdoc=html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`);
      document.body.append(frame);await loaded;
      const w=frame.contentWindow,d=frame.contentDocument,brand=d.querySelector('.page-header .brand');
      await d.fonts.ready;await settle();
      const saved=progress(w),music=[...d.querySelectorAll('.page-header audio,.page-header .music-controls,.page-header #sound')];
      // Exercise repeated actual UI switches, not just dictionary values.
      for(const language of ['en','el','tr','zh','ru','el','en']){
        const button=d.querySelector(`.languages [data-language="${language}"]`);
        if(!button)continue; // September remains unlocalized, not registered.
        button.click();await settle();
        const text=brand.textContent;
        if(language==='en')check(text.includes(phrases[0]),`${month}: English nonbreaking spaces`);
        if(text.includes('του')&&text.includes('Φεγγαριού'))check(text.includes(phrases[1]),`${month}: Greek nonbreaking space`);
        check(!text.includes('from the Moon')&&!text.includes('του Φεγγαριού'),`${month}: no breakable target phrases`);
        for(const width of [320,360,390,640,768,1024,1280,1600]){
          frame.width=width;void d.documentElement.offsetWidth;
          const box=brand.getBoundingClientRect();
          check(box.left>=-1&&box.right<=width+1,`${month}/${language}/${width}: header brand fits`);
          const walker=d.createTreeWalker(brand,NodeFilter.SHOW_TEXT);let node;
          while((node=walker.nextNode()))for(const phrase of phrases){
            const at=node.nodeValue.indexOf(phrase);if(at<0)continue;
            const range=d.createRange();range.setStart(node,at);range.setEnd(node,at+phrase.length);
            check(range.getClientRects().length===1,`${month}/${language}/${width}: phrase stays on one line`);
          }
        }
        check(progress(w)===saved,`${month}: language/typography do not write player progress`);
        check(music.every(el=>el.isConnected),`${month}: music nodes retained`);
      }
      // The shared rule also covers September's future translated header and
      // both text-node updates and textContent replacement by any localizer.
      const label=d.createElement('span');label.textContent='from the Moon · του Φεγγαριού';
      brand.append(label);const node=label.firstChild;await settle();
      check(label.firstChild===node,`${month}: text-node identity preserved`);
      check(label.textContent===phrases.join(' · '),`${month}: shared rule covers both phrases`);
      label.textContent='from the Moon';await settle();
      check(label.textContent===phrases[0],`${month}: replacement text also formatted`);
      label.remove();
    }
    check(JSON.stringify(real)===JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),'Real player storage unchanged');
    log.textContent=`PASS: ${checks} assertions; all twelve shared headers, live language switching, nonbreaking English/Greek phrases, eight widths, single-line ranges, existing text/music nodes and player progress preserved. Memory-only storage. September remains unlocalized.`;
  }catch(e){log.textContent=`FAIL after ${checks}: ${e.stack}`;console.error(e);}
})();
