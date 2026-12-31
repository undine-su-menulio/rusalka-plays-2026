(async () => {
  'use strict';
  const log = document.getElementById('log');
  const languages = ['ru','en','el','tr','zh'];
  const sizes = [[320,568],[375,667],[390,844],[667,375],[797,450],[1024,768],[1280,900]];
  const saved = JSON.stringify(Object.keys(localStorage).sort().map(key => [key,localStorage.getItem(key)]));
  const base = new URL('../games/january/',location.href).href;
  let checks = 0, frame, scriptURL;
  const check = (value,message) => { checks++; if (!value) throw new Error(message); };
  const ready = doc => new Promise((resolve,reject) => {
    const done = () => !doc.getElementById('start').disabled || !doc.getElementById('load-error').hidden;
    if (done()) return resolve();
    const observer = new MutationObserver(() => {
      if (done()) { observer.disconnect(); clearTimeout(timeout); resolve(); }
    });
    const timeout = setTimeout(() => { observer.disconnect(); reject(new Error('Game readiness timeout')); },10000);
    observer.observe(doc.documentElement,{subtree:true,attributes:true,childList:true});
  });
  try {
    const [html,source] = await Promise.all(['index.html','game.js'].map(file => fetch(base+file).then(r => r.text())));
    const instrumented = source.replaceAll('requestAnimationFrame(frame);','')
      .replace('const data = window.JANUARY_QUOTES;','const data = window.testMissingData ? null : window.JANUARY_QUOTES;');
    scriptURL = URL.createObjectURL(new Blob([instrumented],{type:'text/javascript'}));
    for (const fail of [false,true]) {
      frame = document.createElement('iframe'); frame.width = 320; frame.height = 568;
      const boot = `window.testMemory=new Map([['calendar-language-v1','en']]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>window.testMemory.get(k)??null,setItem:(k,v)=>window.testMemory.set(k,String(v))}});window.testMissingData=${fail};`;
      const loaded = new Promise(resolve => { frame.onload = resolve; });
      frame.srcdoc = html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`)
        .replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${scriptURL}"><\/script>`);
      document.body.append(frame); await loaded;
      const doc = frame.contentDocument, win = frame.contentWindow;
      await ready(doc);
      const history = win.testMemory.get('january-quote-history-v1');
      function inspect(panel,context) {
        const overlay = doc.getElementById('overlay');
        overlay.scrollTop = 0;
        const bounds = overlay.getBoundingClientRect();
        check(panel.scrollHeight <= panel.clientHeight+1,`No nested panel scrollbar: ${context}`);
        check(panel.getBoundingClientRect().top >= bounds.top-1,`Dialog top reachable: ${context}`);
        check(doc.documentElement.scrollWidth <= Number(frame.width)+1,`Page wraps: ${context}`);
        const children = [...panel.children].filter(e => e.getClientRects().length && win.getComputedStyle(e).position !== 'absolute');
        for (const element of children) {
          check(element.scrollWidth <= element.clientWidth+1,`Text wraps: ${context}/${element.id || element.className}`);
          overlay.scrollTop = 0;
          const box = element.getBoundingClientRect();
          overlay.scrollTop = Math.max(0,box.top-bounds.top-14);
          const moved = element.getBoundingClientRect();
          check(moved.top >= bounds.top-1 && moved.top < bounds.bottom,`Content start reachable: ${context}/${element.id || element.className}`);
          if (box.height <= bounds.height-28) check(moved.bottom <= bounds.bottom+1,`Content end reachable: ${context}/${element.id || element.className}`);
        }
        for (let i=0;i<children.length;i++) for (let j=i+1;j<children.length;j++) {
          const a = children[i].getBoundingClientRect(), b = children[j].getBoundingClientRect();
          check(Math.min(a.right,b.right)-Math.max(a.left,b.left) <= 1 || Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top) <= 1,`No overlapping dialog content: ${context}/${i}/${j}`);
        }
        overlay.scrollTop = overlay.scrollHeight;
        check(panel.getBoundingClientRect().bottom <= bounds.bottom+1,`Dialog bottom reachable: ${context}`);
      }
      for (const language of languages) {
        win.JanuaryI18n.setLanguage(language); await doc.fonts.ready;
        for (const [width,height] of sizes) {
          frame.width = width; frame.height = height; void doc.documentElement.offsetHeight;
          inspect(doc.getElementById('start-screen'),`${language}/${width}x${height}/${fail?'error':'ready'}`);
          if (!fail) {
            doc.getElementById('start-screen').hidden = true;
            doc.getElementById('pause-screen').hidden = false;
            inspect(doc.getElementById('pause-screen'),`${language}/${width}x${height}/pause`);
            doc.getElementById('pause-screen').hidden = true;
            doc.getElementById('start-screen').hidden = false;
          }
        }
        log.textContent = `Running: ${language}/${fail?'error':'ready'}; ${checks} assertions`;
      }
      check(win.testMemory.get('january-quote-history-v1') === history,'Dialog checks never consume quote history');
      frame.remove(); frame = null;
    }
    check(JSON.stringify(Object.keys(localStorage).sort().map(key => [key,localStorage.getItem(key)])) === saved,'Real player storage untouched');
    log.textContent = `PASS: ${checks} assertions; five languages, seven viewport sizes; start, loading error and pause; one dialog scroll owner, reachable content, no overlaps; isolated storage. Automated checks do not certify literary quality.`;
  } catch (error) { log.textContent = `FAILED: ${error.stack}`; }
  finally { if (scriptURL) URL.revokeObjectURL(scriptURL); }
})();
