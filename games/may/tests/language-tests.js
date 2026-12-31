/* Both standalone months; clocks/media are mocked only inside isolated iframes. */
async function testMonthLanguages() {
  const results = [];
  const root = new URL('../', location.href);
  const assert = (value, message) => { if (!value) throw Error(message); };
  for (const month of ['Май', 'Апрель']) {
    const may = month === 'Май', prefix = may ? 'may' : 'april', foreign = may ? 'el' : 'zh';
    const base = new URL(`${month}/`, root).href;
    const html = await (await fetch(`${base}index.html`)).text();
    const source = await (await fetch(`${base}i18n.js`)).text();
    for (const [width, height] of [[320, 568], [375, 667], [797, 838], [1280, 800], [1024, 360]]) {
      const frame = document.createElement('iframe');
      const key = `${prefix}-language-test-${width}`, musicKey = `may-language-music-test-${width}`;
      localStorage.setItem(key, foreign); localStorage.removeItem(musicKey);
      frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;z-index:9999;border:0;background:white`;
      const setup = `window.errors=[];addEventListener('error',e=>errors.push(e.message));
        window.ready=new Promise(r=>addEventListener('may-ready',r,{once:true}));
        window.playCalls=0;HTMLMediaElement.prototype.play=function(){window.playCalls++;Object.defineProperty(this,'paused',{configurable:true,value:false});return Promise.resolve()};
        HTMLMediaElement.prototype.pause=function(){Object.defineProperty(this,'paused',{configurable:true,value:true})};
        {let clock=0,queue=[];Object.defineProperty(performance,'now',{value:()=>clock});window.requestAnimationFrame=cb=>queue.push(cb);
        window.advance=seconds=>{for(let i=0;i<Math.ceil(seconds*120);i++){clock+=1000/120;const work=queue;queue=[];for(const cb of work)cb(clock)}};}`;
      const i18n = source.replaceAll(`'${prefix}-language-v1'`, JSON.stringify(key));
      let content = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`)
        .replace(/<script src="i18n\.js[^>]*><\/script>/, `<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(i18n)))}"><\/script>`);
      if (may) {
        const music = (await (await fetch(`${base}music.js`)).text()).replace("'may-music-v1'", JSON.stringify(musicKey));
        content = content.replace(/<script src="music\.js[^>]*><\/script>/, `<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(music)))}"><\/script>`);
      }
      frame.srcdoc = content;
      const loaded = new Promise(resolve => { frame.onload = resolve; }); document.body.append(frame);
      try {
        await loaded;
        const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
        if (may) await w.ready;
        else await new Promise((resolve, reject) => {
          const check = () => { if (!$('start').disabled) { observer.disconnect(); resolve(); } else if (!$('load-error').hidden) { observer.disconnect(); reject(Error($('load-error').textContent)); } };
          const observer = new MutationObserver(check); observer.observe($('start'), { attributes: true }); check();
        });
        await d.fonts.ready;
        const I = may ? w.MayI18n : w.AprilI18n;
        const layout = label => {
          assert(d.documentElement.scrollWidth <= width + 1, `${month} ${label}: document width ${width}`);
          for (const el of d.querySelectorAll('.languages,.music-controls,.header-right,.primary,.primary-button,.tool-buttons')) {
            if (!el.getClientRects().length) continue;
            const r = el.getBoundingClientRect();
            assert(r.left >= -1 && r.right <= width + 1, `${month} ${label}: control containment ${width}`);
          }
          if (may && width >= 701 && height >= 600) assert(d.documentElement.scrollHeight <= height + 1, `${month} ${label}: desktop height`);
        };
        const translated = label => {
          const walker = d.createTreeWalker(d.body, w.NodeFilter.SHOW_TEXT), leaks = [];
          while (walker.nextNode()) {
            const node = walker.currentNode, parent = node.parentElement;
            if (!parent || parent.closest('script,style,noscript,[hidden]') || !parent.getClientRects().length) continue;
            if (/[А-Яа-яЁё]/.test(node.nodeValue)) leaks.push(node.nodeValue);
          }
          for (const el of d.querySelectorAll('[aria-label],[title],[alt]')) {
            if (el.closest('[hidden]') || !el.getClientRects().length) continue;
            for (const attr of ['aria-label', 'title', 'alt']) if (/[А-Яа-яЁё]/.test(el.getAttribute(attr) || '')) leaks.push(el.getAttribute(attr));
          }
          assert(!leaks.length, `${month} ${label}: untranslated ${leaks.join(' | ')}`);
        };
        assert(I.lang === foreign && d.documentElement.lang === (may ? 'el' : 'zh-CN'), 'Saved language applied');
        layout('welcome'); translated('welcome');
        $('lang-ru').click(); assert(I.lang === 'ru', 'Russian selectable'); layout('Russian welcome');
        $(`lang-${foreign}`).click();
        if (may) {
          const started = new Promise(resolve => w.addEventListener('may-started', resolve, { once: true }));
          $('start').click(); await started; w.advance(.1);
          const state = w.MayGame.snapshot();
          $('music-volume').value = '35'; $('music-volume').dispatchEvent(new w.Event('input'));
          const audio = $('background-music'); audio.currentTime = 25;
          $('lang-ru').click(); $('lang-el').click(); w.advance(.1);
          assert(w.MayGame.snapshot().x === state.x && w.MayGame.snapshot().foundTotal === state.foundTotal && audio.currentTime === 25 && audio.volume === .35 && w.playCalls === 1, 'May language preserves game and music');
          translated('play'); layout('play');
          $('pause').click();
          $('pause-dialog').querySelector('.languages button[lang=ru]').click();
          $('pause-dialog').querySelector('.languages button[lang=el]').click();
          assert(w.MayGame.snapshot().paused, 'Language preserves pause'); translated('pause'); layout('pause'); $('resume').click();
          const keyEvent = (type, code) => $('stage').dispatchEvent(new w.KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
          keyEvent('keydown', 'ArrowRight');
          for (let i = 0; i < 13000 && !w.MayGame.snapshot().won; i++) {
            const s = w.MayGame.snapshot();
            const p = w.MayEngine.level().find(p => w.MayEngine.surfaces(p).some(top => s.x >= top.x - 18 && s.x <= top.x + top.width + 18 && Math.abs(s.y - top.y) < 1));
            if (s.grounded && p && s.x > p.x + p.width - 45) { keyEvent('keyup', 'Space'); keyEvent('keydown', 'Space'); }
            w.advance(1 / 120);
          }
          assert(w.MayGame.snapshot().won, 'Greek game can finish');
          w.advance(.1); translated('homecoming');
          w.advance(6.1); assert($('finish').open, 'Greek finish dialog');
          $('finish').querySelector('.languages button[lang=ru]').click();
          $('finish').querySelector('.languages button[lang=el]').click();
          translated('finish'); layout('finish');
          assert(audio.currentTime === 25 && w.playCalls === 1, 'May language never restarts track');
        } else {
          $('start').click(); w.advance(.1); layout('play'); translated('play');
          const snapshot = () => [...d.querySelectorAll('.tile')].map(el => [el.getAttribute('style'), el.querySelector('img').getAttribute('src'), el.className]);
          const before = JSON.stringify(snapshot());
          $('lang-ru').click(); $('lang-zh').click();
          assert(JSON.stringify(snapshot()) === before, 'April language preserves layout');
          // Solve the actual geometric layout without test-only game hooks.
          const tiles = [...d.querySelectorAll('.tile')].map(el => ({ el, x: Number(el.style.getPropertyValue('--x')), y: Number(el.style.getPropertyValue('--y')), z: Math.floor((Number(el.style.zIndex) - 1) / 10), face: el.querySelector('img').getAttribute('src') }));
          const occupied = Array(32).fill(true), failed = new Set();
          const free = i => {
            if (!occupied[i]) return false;
            const a = tiles[i];
            if (tiles.some((b, j) => occupied[j] && b.z > a.z && Math.min(a.x + 1, b.x + 1) - Math.max(a.x, b.x) > .02 && Math.min(a.y + 1, b.y + 1) - Math.max(a.y, b.y) > .02)) return false;
            const side = dir => tiles.some((b, j) => occupied[j] && b.z === a.z && Math.abs(b.y - a.y) < .001 && Math.abs(b.x - a.x - dir * 1.04) < .001);
            return !side(1) || !side(-1);
          };
          const solve = left => {
            if (!left) return [];
            const signature = occupied.map(Number).join(''); if (failed.has(signature)) return null;
            const available = tiles.map((_, i) => i).filter(free);
            for (let a = 0; a < available.length; a++) for (let b = a + 1; b < available.length; b++) {
              const i = available[a], j = available[b]; if (tiles[i].face !== tiles[j].face) continue;
              occupied[i] = occupied[j] = false; const tail = solve(left - 2); occupied[i] = occupied[j] = true;
              if (tail) return [[i, j], ...tail];
            }
            failed.add(signature); return null;
          };
          const solution = solve(32); assert(solution?.length === 16, 'April fixture solvable');
          const [a, b] = solution[0]; tiles[a].el.click();
          const selected = JSON.stringify(snapshot()); $('lang-ru').click(); $('lang-zh').click();
          assert(JSON.stringify(snapshot()) === selected, 'Selected tile survives language'); tiles[b].el.click();
          $('undo').click(); assert($('pairs').textContent === '0 / 16', 'Undo works in Chinese');
          $('pause').click(); $('lang-ru').click(); $('lang-zh').click();
          assert(!$('pause-screen').hidden, 'April language preserves pause'); translated('pause'); $('resume').click();
          w.advance(61); translated('overtime');
          for (const pair of solution) for (const i of pair) tiles[i].el.click();
          assert(!$('end-screen').hidden && $('pairs').textContent === '16 / 16', 'Chinese game finishes');
          translated('finish'); layout('finish');
          const result = $('result-time').textContent; $('lang-ru').click(); $('lang-zh').click();
          assert($('result-time').textContent === result, 'Results preserved'); translated('translated results');
          $('restart').click(); assert($('pairs').textContent === '0 / 16', 'New round works in Chinese');
        }
        assert(localStorage.getItem(key) === foreign, 'Language saved');
        assert(!w.errors.length, `No JS errors: ${w.errors}`);
        results.push({ month, language: foreign, width, height, passed: true });
      } finally { frame.remove(); localStorage.removeItem(key); localStorage.removeItem(musicKey); }
    }
  }
  return results;
}
