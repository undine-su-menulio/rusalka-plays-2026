(async function () {
  'use strict';
  const log = document.getElementById('log');
  let assertions = 0, projections = 0, pages = 0, context = '';
  const check = (value, message) => { assertions++; if (!value) throw new Error(context + ': ' + message); };
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const base = new URL('../games/february/', location.href).href;
    const html = await (await fetch(base + 'index.html')).text();
    const requestedWidth = Number(new URLSearchParams(location.search).get('width'));
    for (const [width, height] of [[320,568], [375,667], [797,838], [1024,600], [1280,720]].filter(size => !requestedWidth || size[0] === requestedWidth)) {
      frame.style.width = width + 'px'; frame.style.height = height + 'px';
      const setup = `let seed=202602;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        window.memory=new Map();Object.defineProperty(window,'localStorage',{value:{
        getItem(key){return memory.get(key)||null},setItem(key,value){memory.set(key,value)}}});
        window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));`;
      const loaded = new Promise(resolve => { frame.onload = resolve; });
      frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
      await loaded;
      const w = frame.contentWindow, d = frame.contentDocument, $ = id => d.getElementById(id);
      await w.ready; await d.fonts.ready;
      const desktop = width >= 760;
      const visited = new Set();
      const normalized = value => value.replace(/\s+/gu, '');
      function fits() {
        check(d.documentElement.scrollWidth <= width + 1, 'horizontal overflow');
        if (desktop) check($('reading-pane').scrollHeight <= $('reading-pane').clientHeight + 1,
          `reading overflow ${$('reading-pane').scrollHeight}/${$('reading-pane').clientHeight}`);
        if ($('game-shell').classList.contains('flow-reading')) {
          check(w.getComputedStyle($('reading-pane')).overflowY !== 'auto', 'nested reading scrollbar');
          check(w.getComputedStyle($('game-shell').closest('.shell')).height !== height + 'px' || d.documentElement.scrollHeight <= height,
            'document flow fallback still fixed to viewport');
        }
      }
      function charts() {
        for (const svg of d.querySelectorAll('.radar-art svg')) {
          const boxes = [...svg.querySelectorAll('text')].map(node => node.getBBox());
          for (const box of boxes) {
            check(box.x >= -.5 && box.x + box.width <= svg.viewBox.baseVal.width + .5, 'chart label outside horizontal bounds');
            check(box.y >= -.5 && box.y + box.height <= svg.viewBox.baseVal.height + .5, 'chart label outside vertical bounds');
          }
          boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => check(
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
            'chart label collision')));
        }
        check(d.documentElement.scrollWidth <= width + 1, 'results horizontal overflow');
      }
      for (let round = 0; round < 20; round++) {
        $('start').click();
        for (let story = 0; story < 5; story++) {
          const id = JSON.parse(w.memory.get('february-seen')).at(-1);
          check(!visited.has(id), 'exhaustive deck repeated'); visited.add(id);
          const original = w.FEBRUARY_DATA.cards.find(card => card.id === id);
          for (const language of ['ru', 'en', 'el', 'tr', 'zh']) {
            context = `${width}×${height}/${id}/${language}/question`;
            w.FebruaryI18n.setLanguage(language);
            await d.fonts.ready;
            const card = w.FebruaryI18n.card(original);
            check(normalized($('situation').textContent) === normalized(card.situation), 'story text changed');
            if (!$('reread-story').hidden) $('reread-story').click();
            fits();
            if (!$('read-answers').hidden) { $('read-answers').click(); fits(); }
            for (const button of $('answers').children) {
              check(button.scrollHeight <= button.clientHeight + 1, 'answer clipped');
            }
            projections++;
          }
          $('answers').children[(round + story) % 3].click();
          for (const language of ['ru', 'en', 'el', 'tr', 'zh']) {
            context = `${width}×${height}/${id}/${language}/reflection`;
            w.FebruaryI18n.setLanguage(language);
            await d.fonts.ready;
            while (!$('reflection-back').disabled) $('reflection-back').click();
            const collected = { 'gospel-context': [], 'gospel-text': [], comment: [] };
            let count = 0;
            while (true) {
              fits(); pages++;
              for (const key of Object.keys(collected)) {
                if (!$(key).hidden && $(key).getClientRects().length && !$(key).closest('[hidden]')) collected[key].push($(key).textContent);
              }
              check(++count < 100, 'pagination stuck');
              if ($('next').textContent !== w.FebruaryI18n.t('Продолжить →')) break;
              $('next').click();
            }
            const card = w.FebruaryI18n.card(original);
            for (const [key, expected] of [['gospel-context', card.gospel.context], ['gospel-text', card.gospel.text], ['comment', card.comment]]) {
              check(normalized(collected[key].join('')) === normalized(expected), `${key} lost or duplicated across pages`);
            }
          }
          $('next').click();
          await new Promise(resolve => requestAnimationFrame(resolve));
          log.textContent = `Running: ${width}×${height}; ${visited.size}/100 stories; ${projections} projections; ${assertions} assertions`;
        }
        for (const language of ['ru', 'en', 'el', 'tr', 'zh']) {
          context = `${width}×${height}/${language}/charts`;
          w.FebruaryI18n.setLanguage(language); charts();
        }
        $('home').click();
      }
      check(visited.size === 100, 'not all stories covered');
    }
    log.textContent = `PASS: ${assertions} assertions; ${projections} story projections; ${pages} reflection pages; five languages; ${requestedWidth || 'all five viewport sizes'}; isolated history`;
    window.testResults = { passed: true, assertions, projections, pages };
  } catch (error) {
    log.textContent = 'FAIL: ' + error.stack;
    window.testResults = { passed: false, assertions, projections, pages, error: error.message };
  }
})();
