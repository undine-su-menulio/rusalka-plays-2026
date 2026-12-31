/* Isolated deterministic RAF fixtures; production game keeps its real clock. */
async function testMayUI() {
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const output = [];
  const assert = (value, label) => { if (!value) throw Error(label); };
  for (const [width, height] of [[320, 568], [375, 667], [797, 838], [1280, 800], [1024, 360]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;z-index:9999;border:0;background:#edf4f3`;
    const setup = `window.ready=new Promise(resolve=>addEventListener('may-ready',resolve,{once:true}));
      window.musicPlayCalls=0;
      HTMLMediaElement.prototype.play=function(){window.musicPlayCalls++;Object.defineProperty(this,'paused',{configurable:true,value:false});return Promise.resolve();};
      {let clock=0,queue=[];window.requestAnimationFrame=callback=>{queue.push(callback);return queue.length};
      window.advance=seconds=>{for(let i=0;i<Math.ceil(seconds*120);i++){clock+=1000/120;const work=queue;queue=[];for(const callback of work)callback(clock)}};}`;
    const musicKey = `may-test-music-${width}-${height}`;
    const languageKey = `may-ui-test-language-${width}-${height}`;
    localStorage.removeItem(musicKey);
    localStorage.removeItem(languageKey);
    const music = (await (await fetch('music.js')).text()).replace("'may-music-v1'", JSON.stringify(musicKey));
    const i18n = (await (await fetch('i18n.js')).text()).replaceAll("'may-language-v1'", JSON.stringify(languageKey));
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`)
      .replace(/<script src="i18n\.js[^>]*><\/script>/, `<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(i18n)))}"><\/script>`)
      .replace(/<script src="music\.js[^>]*><\/script>/, `<script defer src="data:text/javascript;base64,${btoa(unescape(encodeURIComponent(music)))}"><\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; }); document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready; await d.fonts.ready;
      const noOverflow = label => assert(d.documentElement.scrollWidth <= width + 1, `${label}: no overflow at ${width}`);
      noOverflow('Welcome');
      const welcomeBox = d.querySelector('.welcome-panel').getBoundingClientRect();
      assert(welcomeBox.left >= 0 && welcomeBox.right <= width, 'Welcome card is not clipped');
      if (width >= 701 && height >= 600) {
        assert(d.documentElement.scrollHeight <= height + 1, `Desktop welcome fits screen at ${width}x${height}`);
        const panel = d.querySelector('.welcome-panel');
        assert(panel.scrollHeight <= panel.clientHeight + 1, 'Desktop welcome needs no internal scrolling');
      }
      assert(!$('welcome').hidden && $('play').hidden, 'Welcome first');
      const audio = $('background-music');
      assert(w.musicPlayCalls === 0 && audio.preload === 'none' && audio.loop, 'Music waits for start and loops');
      assert(audio.volume === .2 && !audio.muted, 'Music defaults to twenty percent');
      const started = new Promise(resolve => w.addEventListener('may-started', resolve, { once: true }));
      $('start').click(); await started;
      w.advance(.1);
      assert(w.musicPlayCalls === 1, 'First game starts music');
      audio.currentTime = 25;
      $('music-toggle').click();
      assert(audio.muted && audio.currentTime === 25, 'Music toggle preserves position');
      $('music-toggle').click();
      $('music-volume').value = '35'; $('music-volume').dispatchEvent(new w.Event('input'));
      assert(audio.volume === .35 && !audio.muted && JSON.parse(w.localStorage.getItem(musicKey)).volume === .35, 'Volume changes and persists');
      $('music-volume').value = '0'; $('music-volume').dispatchEvent(new w.Event('input'));
      assert(audio.muted, 'Zero volume silences music');
      $('music-toggle').click();
      assert(!audio.muted && audio.volume === .2, 'Enable restores audible volume from zero');
      assert(w.MayGame.ready() && w.MayGame.snapshot().loaded === 62, 'All local art preloaded');
      assert($('welcome').hidden && !$('play').hidden, 'Game opens');
      const before = w.MayGame.snapshot(); w.advance(15);
      const rest = w.MayGame.snapshot();
      assert(rest.x === before.x && rest.camera === before.camera && rest.pose === 'sit', 'Neither cat nor background auto-scrolls');
      assert(rest.foundTotal === 0, 'Idle cat does not automatically collect discoveries');
      noOverflow('Game');
      assert(!d.querySelector('.control-bar'), 'Touch buttons are replaced by field gestures');
      if (width >= 701 && height >= 600) {
        assert(d.documentElement.scrollHeight <= height + 1, 'Desktop game fits screen');
        for (const id of ['stage']) {
          const box = $(id).getBoundingClientRect();
          assert(box.top >= 0 && box.bottom <= height, `Desktop ${id} fits screen`);
        }
      }
      if (width <= 500) for (const id of ['stage']) {
        const box = $(id).getBoundingClientRect();
        assert(box.top >= 0 && box.bottom <= height, `Mobile ${id} control fits viewport`);
      }
      const key = (type, code, repeat = false) => $('stage').dispatchEvent(new w.KeyboardEvent(type, { code, repeat, bubbles: true, cancelable: true }));
      key('keydown', 'ArrowRight'); w.advance(.35); key('keyup', 'ArrowRight');
      const stopped = w.MayGame.snapshot();
      assert(stopped.x > rest.x, 'Arrow drives movement');
      for (const kind of w.MayFinds.kinds) assert(Number($(`find-count-${kind}`).textContent) === stopped.foundCounts[kind], `Early ${kind} counter stays in sync`);
      w.advance(2);
      assert(w.MayGame.snapshot().x === stopped.x && w.MayGame.snapshot().camera === stopped.camera, 'Release stops cat and camera');
      key('keydown', 'ArrowLeft'); w.advance(.2); key('keyup', 'ArrowLeft');
      const backward = w.MayGame.snapshot();
      assert(backward.x < stopped.x && backward.facing === -1, 'Left arrow returns and faces left');
      w.advance(.4);
      assert(w.MayGame.snapshot().x === backward.x && w.MayGame.snapshot().pose === 'brake', 'Returning cat stops immediately and braking remains visible');
      w.advance(1.2);
      key('keydown', 'Space'); w.advance(.15);
      assert(w.MayGame.snapshot().jumps === 1, 'One key press gives one jump');
      key('keydown', 'Space', true); w.advance(.01);
      assert(w.MayGame.snapshot().jumps === 1, 'Held-space repeat does not double jump');
      key('keyup', 'Space'); key('keydown', 'Space'); w.advance(.01);
      assert(w.MayGame.snapshot().jumps === 2, 'Second distinct press gives double jump');
      w.advance(2);
      $('pause').click(); const frozen = w.MayGame.snapshot(); w.advance(4);
      assert($('pause-dialog').matches(':modal') && w.MayGame.snapshot().x === frozen.x, 'Pause freezes physics in native modal');
      $('resume').click(); assert(!$('pause-dialog').open, 'Resume closes dialog');
      assert(d.activeElement === $('stage'), 'Resume restores keyboard focus');
      // Touch fixtures verify pointer cancellation without pretending a synthetic
      // event owns a real OS pointer capture.
      const stage = $('stage'), area = stage.getBoundingClientRect();
      stage.setPointerCapture = () => {};
      const pointer = (type, id, x, y) => stage.dispatchEvent(new w.PointerEvent(type,
        { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
      const leftX = area.left + area.width * .08, rightX = area.left + area.width * .92;
      const y = area.top + area.height * .75;
      const holdStart = w.MayGame.snapshot().x;
      pointer('pointerdown', 1, rightX, y); w.advance(.18);
      const touchX = w.MayGame.snapshot().x;
      assert(touchX > holdStart, 'Holding right edge runs right');
      pointer('pointerup', 1, rightX, y); w.advance(.15);
      assert(w.MayGame.snapshot().x === touchX, 'Releasing right edge immediately stops');
      pointer('pointerdown', 4, leftX, y); w.advance(.18);
      const touchLeftX = w.MayGame.snapshot().x;
      assert(touchLeftX < touchX, 'Holding left edge runs left');
      pointer('pointercancel', 4, leftX, y); w.advance(.15);
      assert(w.MayGame.snapshot().x === touchLeftX, 'Pointer cancellation releases movement');
      pointer('pointerdown', 5, rightX, y); w.advance(.15);
      pointer('lostpointercapture', 5, rightX, y);
      const lostX = w.MayGame.snapshot().x; w.advance(.15);
      assert(w.MayGame.snapshot().x === lostX, 'Lost capture cannot leave running latched');
      const swipe = (id, direction, release = true) => {
        const x = area.left + area.width * (direction > 0 ? .35 : .65);
        const dx = direction * Math.max(28, Math.min(60, area.width * .2));
        const dy = Math.max(35, Math.min(80, area.height * .6));
        pointer('pointerdown', id, x, y);
        pointer('pointermove', id, x + dx, y - dy);
        // More move events from the same finger must never double-jump.
        pointer('pointermove', id, x + dx + direction * 4, y - dy - 4);
        if (release) pointer('pointerup', id, x + dx, y - dy);
        return { x: x + dx, y: y - dy };
      };
      const beforeSwipe = w.MayGame.snapshot().x;
      swipe(10, 1); w.advance(.18);
      assert(w.MayGame.snapshot().jumps === 1 && w.MayGame.snapshot().x > beforeSwipe, 'Released up-right swipe jumps diagonally right');
      const atApex = w.MayGame.snapshot().x;
      swipe(11, -1); w.advance(.12);
      assert(w.MayGame.snapshot().jumps === 2 && w.MayGame.snapshot().x < atApex, 'Second up-left swipe double-jumps and changes direction');
      const vy = w.MayGame.snapshot().vy;
      swipe(12, 1); w.advance(.01);
      assert(w.MayGame.snapshot().jumps === 2 && w.MayGame.snapshot().vy > vy, 'Third swipe cannot jump again');
      w.advance(2);
      assert(w.MayGame.snapshot().grounded, 'Gesture jump eventually lands');
      const landedX = w.MayGame.snapshot().x; w.advance(.5);
      assert(w.MayGame.snapshot().x === landedX, 'Swipe never becomes automatic running after landing');
      const pending = swipe(13, 1, false);
      pointer('pointercancel', 13, pending.x, pending.y); w.advance(.2);
      assert(w.MayGame.snapshot().grounded && w.MayGame.snapshot().x === landedX, 'Cancelled pending swipe clears jump and direction');
      pointer('pointerdown', 20, rightX, y); w.advance(.15);
      $('pause').click(); $('resume').click();
      const pausedX = w.MayGame.snapshot().x; w.advance(.3);
      assert(w.MayGame.snapshot().x === pausedX, 'Pause clears held touches');
      // Restart so the full-route fixture begins from the same safe roof.
      $('pause').click(); $('home').click();
      const restarted = new Promise(resolve => w.addEventListener('may-started', resolve, { once: true }));
      $('start').click(); await restarted; w.advance(.1);
      // Complete the actual controller route using only keyboard inputs.
      key('keydown', 'ArrowRight');
      for (let i = 0; i < 13000 && !w.MayGame.snapshot().won; i++) {
        const s = w.MayGame.snapshot();
        const p = w.MayEngine.level().find(p => w.MayEngine.surfaces(p).some(top => s.x >= top.x - 18 && s.x <= top.x + top.width + 18 && Math.abs(s.y - top.y) < 1));
        if (s.grounded && p && s.x > p.x + p.width - 45) { key('keyup', 'Space'); key('keydown', 'Space'); }
        w.advance(1 / 120);
      }
      assert(w.MayGame.snapshot().won && !$('finish').open, 'Full route wins but final pose stays visible');
      const discoveries = w.MayGame.snapshot();
      assert(discoveries.foundTotal > 0 && discoveries.foundTotal <= 31, 'Real route discovers sparse extras');
      for (const kind of w.MayFinds.kinds) assert(Number($(`find-count-${kind}`).textContent) === discoveries.foundCounts[kind], `Separate ${kind} counter stays in sync`);
      w.advance(2); assert(!$('finish').open, 'Two-second final rest still visible');
      assert($('scene-note').textContent.replace(/\s/g, ' ').includes('Ура, вы дома! Теперь можно отдохнуть.'), 'Homecoming hint replaces roof text');
      assert(Number($('ending-fade').style.opacity) === 0, 'No fade during final reading pause');
      w.advance(2.5);
      assert(!$('finish').open && Number($('ending-fade').style.opacity) > .4 && Number($('ending-fade').style.opacity) < .6, 'Slow fade follows final rest before dialog');
      w.advance(1.7); assert($('finish').matches(':modal'), 'Completion appears after slow fade');
      for (const animation of d.getAnimations()) animation.finish();
      const box = $('finish').getBoundingClientRect();
      assert(box.left >= -1 && box.right <= width + 1 && box.top >= -1 && box.bottom <= height + 1, 'Finish fits viewport');
      assert(d.activeElement === $('finish-title'), 'Finish title focused');
      assert(d.body.classList.contains('modal-open'), 'Background scroll blocked');
      assert($('finish-finds').textContent.includes(String(w.MayGame.snapshot().foundTotal)), 'Finish reports discoveries');
      $('again').click();
      await new Promise(resolve => w.addEventListener('may-started', resolve, { once: true }));
      assert(w.MayGame.snapshot().x === 110 && !w.MayGame.snapshot().won && !$('finish').open, 'Replay resets route and modal');
      assert(w.MayGame.snapshot().foundTotal === 0, 'Replay resets discoveries');
      assert(Number($('ending-fade').style.opacity) === 0, 'Replay clears final fade');
      assert($('background-music') === audio && audio.currentTime === 25 && w.musicPlayCalls === 1, 'Same music continues through pause, ending and replay without restarting');
      for (const kind of w.MayFinds.kinds) assert($(`find-count-${kind}`).textContent === '0', `Replay resets ${kind} counter`);
      $('pause').click(); $('home').click();
      assert(!$('welcome').hidden && $('play').hidden && !d.body.classList.contains('modal-open'), 'Return home resets focus and scroll lock');
      noOverflow('Return');
      output.push({ width, height, passed: true });
    } finally { frame.remove(); localStorage.removeItem(musicKey); localStorage.removeItem(languageKey); }
  }
  return output;
}
