/* On the March page: await testMarchScene(). Isolated fixtures, no saved data. */
async function testMarchScene() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const base = new URL('./', location.href).href;
  const html = await (await fetch('index.html')).text();
  const output = [];
  for (const [width, height] of [[320, 568], [375, 667], [797, 838], [1024, 600], [1280, 800]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;z-index:9999;width:${width}px;height:${height}px;border:0;background:white`;
    const setup = `window.ready=new Promise(resolve=>addEventListener('yilki-ready',resolve,{once:true}));`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      const path = element => element.getAttribute('src').split('?')[0];
      await w.ready;
      await d.fonts.ready;
      const imagesLoaded = async () => {
        await Promise.all([...d.images].filter(image => image.getClientRects().length).map(image => image.decode()));
        assert([...d.images].filter(image => image.getClientRects().length).every(image => image.naturalWidth), 'Visible images loaded');
      };
      const noOverflow = label => {
        assert(d.documentElement.scrollWidth <= width + 1, `${label}: no horizontal overflow at ${width}`);
        const walker = d.createTreeWalker(d.body, w.NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node.parentElement.closest('script,style')) continue;
          assert(!/(?<![\p{L}\p{N}_])(?:а|и|в|во|к|ко|с|со|у|о|об|от|до|за|из|на|не|ни|но|по|под|над|при|про|для|без|или|да|же|бы|ли|что|как)[ \t]+(?=\S)/iu.test(node.nodeValue), `${label}: short Russian words bound to following words`);
        }
      };
      await imagesLoaded();
      assert(d.querySelector('h1').textContent === 'Дикиелошади', 'Russian main title');
      assert(d.querySelector('.epigraph').textContent === 'Υılkı', 'Epigraph separate from main title');
      assert(!$('welcome-screen').hidden && $('setup').hidden && $('meeting').hidden, 'Story-first entrance, no roster on welcome');
      assert(parseFloat(w.getComputedStyle($('welcome-title')).fontSize) === (width <= 600 ? 38 : 44), 'Monthly title scale');
      assert(parseFloat(w.getComputedStyle(d.querySelector('.lead')).fontSize) === 15, 'Monthly body scale');
      assert(parseFloat(w.getComputedStyle($('welcome-start')).fontSize) === 14, 'Monthly button scale');
      noOverflow('Welcome');
      $('welcome-start').click();
      assert($('welcome-screen').hidden && !$('setup').hidden, 'Welcome opens roster');
      $('back-welcome').click();
      assert(!$('welcome-screen').hidden && $('setup').hidden, 'Back to welcome');
      $('welcome-start').click();
      assert(d.querySelectorAll('[name=horse]').length === 5, 'Five horses');
      assert($('actions').children.length === 7, 'Seven actions');
      noOverflow('Setup');
      let actions = 0, poses = 0;
      for (let id = 1; id <= 5; id++) {
        const backgroundID = id % 5 + 1;
        w.Math.random = () => (backgroundID - .5) / 5;
        d.querySelector(`[name=horse][value="${id}"]`).click();
        $('horse-name').value = id === 5 ? '<b>İnci & Луна</b>' : `Лошадь ${id}`;
        $('name-form').requestSubmit();
        assert(!$('meeting').hidden && $('setup').hidden, 'Meeting opened');
        assert(!$('name-above').children.length, 'Name is plain text, not markup');
        assert($('name-above').textContent === $('horse-name').value, 'Name preserved');
        const landscape = `assets/background-${backgroundID}.webp`;
        assert(path($('landscape')) === landscape, 'Background independent of selected horse');
        const nameBackground = w.getComputedStyle($('name-above')).backgroundColor;
        assert(nameBackground.includes('0.55'), 'Horse name plate is translucent');
        for (const button of $('actions').children) {
          button.click(); await imagesLoaded();
          assert(button.getAttribute('aria-pressed') === 'true', 'Selected action visible');
          assert($('hero').getAttribute('src').includes('hero-'), 'Hero pose loaded');
          assert(path($('landscape')) === landscape, 'Background stable during actions');
          assert($('feedback').textContent.includes('Итого:'), 'Score feedback visible');
          assert($('action-history').children.length > 0, 'Action recorded in history');
          noOverflow('Action'); actions++;
        }
        assert($('art-review').hidden, 'Debug controls hidden in normal play');
        $('art-review').hidden = false;
        $('art-review').open = true;
        for (const button of $('poses').children) {
          button.click(); await imagesLoaded();
          assert(path($('horse')) === `assets/horse-${id}-${button.dataset.pose}.webp`, 'Horse reaction loaded');
          assert(path($('landscape')) === landscape, 'Background stable during reactions');
          poses++;
        }
        $('art-review').hidden = true;
        assert($('scene').getBoundingClientRect().width > 250, 'Scene remains useful on phones');
        $('change-horse').click();
        assert(!$('setup').hidden && $('meeting').hidden, 'Return to horse choice');
      }
      let backgroundPairs = 0;
      for (let id = 1; id <= 5; id++) {
        d.querySelector(`[name=horse][value="${id}"]`).click();
        for (let backgroundID = 1; backgroundID <= 5; backgroundID++) {
          w.Math.random = () => (backgroundID - .5) / 5;
          $('horse-name').value = 'Луна';
          $('name-form').requestSubmit();
          assert(path($('landscape')) === `assets/background-${backgroundID}.webp`, 'Every horse can meet in every place');
          backgroundPairs++;
          $('change-horse').click();
        }
      }
      $('horse-name').value = '   ';
      $('name-form').requestSubmit();
      assert(!$('name-error').hidden && !$('setup').hidden, 'Whitespace name rejected');
      output.push({ width, height, horses: 5, actions, poses, backgroundPairs, passed: true });
    } finally { frame.remove(); }
  }
  return output;
}

async function testMarchEffects() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const base = new URL('./', location.href).href;
  const html = await (await fetch('index.html')).text();
  const output = [];
  for (const reduced of [false, true]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;inset:0;z-index:9999;width:797px;height:838px;border:0;background:white';
    const setup = `window.ready=new Promise(resolve=>addEventListener('yilki-ready',resolve,{once:true}));
      const media=window.matchMedia.bind(window);
      window.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?
        {matches:${reduced},addEventListener(){},removeEventListener(){}}:media(query);`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready;
      $('welcome-start').click(); $('horse-name').value = 'Искра'; $('name-form').requestSubmit();
      const canvas = $('horse-effects');
      const counts = {};
      for (const mood of ['happy', 'angry']) {
        for (const level of [1, 2]) {
          d.querySelector(`[name=effect-strength][value="${level}"]`).click();
          d.querySelector(`#poses [data-pose="${mood}"]`).click();
          assert(canvas.dataset.active === 'true', `${mood} effect active`);
          assert(canvas.dataset.mood === mood, 'Correct visual family');
          assert(canvas.dataset.intensity === String(level), 'Correct intensity');
          assert(canvas.dataset.reducedMotion === String(reduced), 'Reduced-motion preference honored');
          counts[mood + level] = Number(canvas.dataset.particles);
          await new Promise(resolve => w.requestAnimationFrame(() => w.requestAnimationFrame(resolve)));
          const alpha = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          assert(alpha.some((value, index) => index % 4 === 3 && value > 0), 'Effect actually draws pixels');
        }
      }
      assert(counts.happy2 > counts.happy1 && counts.angry2 > counts.angry1, 'Plus/minus two visibly strengthens each effect');
      assert(w.getComputedStyle(canvas).pointerEvents === 'none', 'Effects do not intercept input');
      d.querySelector('#poses [data-pose=standing]').click();
      assert(canvas.dataset.active === 'false', 'Neutral reaction has no effect');
      d.querySelector('#poses [data-pose=happy]').click();
      $('change-horse').click();
      assert(canvas.dataset.active === 'false', 'Leaving scene clears effects');
      output.push({ reducedMotion: reduced, counts, passed: true });
    } finally { frame.remove(); }
  }
  return output;
}

async function testMarchContacts(sizes = [[320, 568], [797, 838], [1280, 800]]) {
  const assert = (value, label) => { if (!value) throw Error(label); };
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const results = [];
  for (const [width, height] of sizes) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;z-index:9999;width:${width}px;height:${height}px;border:0`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>window.ready=new Promise(resolve=>addEventListener('yilki-ready',resolve,{once:true}));<\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready;
      $('welcome-start').click();
      // Review-pane renderers can suspend compositor frames. Advance only the
      // test fixture's Web Animations explicitly; timers/round logic stay real.
      const animationObserver = new w.MutationObserver(() => {
        for (const animation of $('scene').getAnimations({ subtree: true })) animation.finish();
      });
      animationObserver.observe($('scene'), { childList: true, subtree: true });
      let accepted = 0, refused = 0;
      const click = id => d.querySelector(`#actions [data-action="${id}"]`).click();
      for (const horse of w.YILKI_DATA.horses) {
        for (const action of ['hand', 'stroke', 'comb']) {
          d.querySelector(`[name=horse][value="${horse.id}"]`).click();
          const random = w.Math.random;
          // Favorite apple, hated call: all three contact actions can be tested.
          const draws = [.1, 1.5 / 7, 4.5 / 6];
          w.Math.random = () => draws.length ? draws.shift() : .1;
          $('horse-name').value = 'Искра'; $('name-form').requestSubmit();
          w.Math.random = random;
          const sceneBox = $('scene').getBoundingClientRect();
          const badgeBox = $('trust').closest('.trust-badge').getBoundingClientRect();
          assert(badgeBox.left >= sceneBox.left && badgeBox.top >= sceneBox.top && badgeBox.right <= sceneBox.right, 'Trust badge inside image at top left');
          assert(parseFloat(w.getComputedStyle($('trust')).fontSize) >= 20, 'Prominent trust numbers');
          click('sit'); click('call'); click(action);
          if ($('scene').dataset.reaction === 'pending')
            await new Promise(resolve => $('scene').addEventListener('yilki-reaction-settled', resolve, { once: true }));
          if (action === 'call') {
            assert(!$('scene').dataset.contact, 'Rejected contact not falsely shown');
            assert($('hero').src.includes('hero-standing'), 'Hand lowered after refusal');
            refused++;
          } else {
            assert($('scene').dataset.contact === action, 'Accepted contact placed');
            const scene = $('scene');
            const layout = w.YilkiContacts.layout(scene.clientWidth, scene.clientHeight, horse.id, action, w.innerWidth <= 600);
            const h = $('hero').getBoundingClientRect(), p = $('horse').getBoundingClientRect();
            const hx = h.left + layout.point[0] * h.width / 320;
            const hy = h.top + layout.point[1] * h.height / 510;
            const px = p.left + layout.target[0] * p.width / 800;
            const py = p.top + layout.target[1] * p.height / 540;
            assert(Math.hypot(hx + layout.gap - px, hy - py) < 1.5, 'Contact landmark or small sniffing gap');
            const mobile = w.innerWidth <= 600;
            assert(Math.abs(h.height - scene.clientHeight * (mobile ? .54 : .64)) < 1.5, 'Normal heroine size, no action-dependent scaling');
            assert(Math.abs(p.height - scene.clientHeight * (mobile ? .65 : .77)) < 1.5, 'Normal horse size, no shrinking for combing');
            assert(action !== 'hand' || hx < px, 'Sniffing heroine slightly left of muzzle');
            assert(Math.abs(h.width / h.height - 320 / 510) < .005, 'Hero proportions preserved');
            accepted++;
          }
          assert(d.documentElement.scrollWidth <= width + 1, 'No horizontal overflow');
          $('change-horse').click();
        }
      }
      results.push({ width, accepted, refused, passed: true });
    } finally { frame.remove(); }
  }
  return results;
}

async function testMarchTransitions() {
  const assert = (value, label) => { if (!value) throw Error(label); };
  const scene = document.createElement('div');
  scene.style.cssText = 'position:fixed;top:0;left:0;width:500px;height:300px;z-index:9999';
  const actors = document.createElement('div');
  actors.style.cssText = 'position:absolute;inset:0';
  const image = document.createElement('img');
  image.src = 'assets/hero-standing.webp';
  image.style.cssText = 'position:absolute;left:20px;top:30px;width:100px;height:160px';
  actors.append(image); scene.append(actors); document.body.append(scene);
  const transitions = YilkiTransitions.create(scene, actors);
  const originalMedia = window.matchMedia;
  const output = [];
  try {
    for (const reduced of [false, true]) {
      window.matchMedia = query => query === '(prefers-reduced-motion: reduce)' ? { matches: reduced } : originalMedia.call(window, query);
      const finished = transitions.run(() => { image.style.left = '100px'; });
      assert(scene.querySelector('.actor-ghost'), 'Old sprite retained for crossfade');
      const animation = image.getAnimations()[0];
      assert(animation, 'New sprite actually animated');
      assert(animation.effect.getTiming().duration === (reduced ? 180 : 650), 'Gentle duration / reduced-motion fallback');
      const frames = animation.effect.getKeyframes();
      assert(frames.every(frame => !frame.transform.includes('scale')), 'No scaling during approach');
      if (reduced) assert(frames[0].transform === 'translate(0px, 0px)', 'No movement in reduced-motion mode');
      for (const item of scene.getAnimations({ subtree: true })) item.finish();
      assert(await finished, 'Transition completes');
      assert(!scene.querySelector('.actor-ghost'), 'Temporary sprites removed');
      assert(image.style.width === '100px' && image.style.height === '160px', 'Size preserved');
      const cancelled = transitions.run(() => { image.style.left = '20px'; });
      transitions.clear();
      assert(!(await cancelled), 'New input can cancel transition safely');
      assert(!scene.querySelector('.actor-ghost') && !image.getAnimations().length, 'Cancellation cleans up overlays and animation');
      output.push({ reducedMotion: reduced, passed: true });
    }
  } finally {
    window.matchMedia = originalMedia;
    transitions.clear(); scene.remove();
  }
  return output;
}

async function testMarchFinish() {
  const assert = (value, label) => { if (!value) throw Error(label); };
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const output = [];
  for (const [width, height] of [[320, 568], [375, 667], [797, 838], [1280, 800], [1024, 360]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;z-index:9999;width:${width}px;height:${height}px;border:0`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>window.ready=new Promise(resolve=>addEventListener('yilki-ready',resolve,{once:true}));<\/script>`);
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready; await d.fonts.ready;
      $('welcome-start').click();
      w.Math.random = () => 0; // favorite sit, hated apple
      $('horse-name').value = 'Маргарита'; $('name-form').requestSubmit();
      const guideBox = $('show-actions').getBoundingClientRect();
      assert(guideBox.top >= 0 && guideBox.bottom <= height, 'Action guide visible before scrolling');
      assert(parseFloat(w.getComputedStyle($('scene-caption')).fontSize) >= 18, 'Readable scene emotion');
      assert(parseFloat(w.getComputedStyle($('feedback')).fontSize) >= 18, 'Readable detailed feedback');
      // Test the guide without a compositor-dependent smooth-scroll wait.
      const interaction = d.querySelector('.interaction');
      let scrollTarget = false;
      const nativeScroll = interaction.scrollIntoView;
      interaction.scrollIntoView = () => { scrollTarget = true; };
      $('show-actions').click();
      interaction.scrollIntoView = nativeScroll;
      assert(scrollTarget && d.activeElement === $('actions').querySelector('button'), 'Guide scrolls to actions and focuses first choice');
      const click = id => d.querySelector(`#actions [data-action="${id}"]`).click();
      for (let turn = 0; turn < 9; turn++) click(turn % 2 ? 'carrot' : 'call');
      w.scrollTo(0, d.documentElement.scrollHeight);
      let reveal = null;
      const nativeTimeout = w.setTimeout;
      w.setTimeout = (callback, delay, ...args) => {
        if (delay === 2500) { reveal = callback; return 0; }
        return nativeTimeout.call(w, callback, delay, ...args);
      };
      try { click('carrot'); } finally { w.setTimeout = nativeTimeout; }
      assert(!$('finish').open && !$('meeting').classList.contains('is-finishing'), 'Last action remains visible before final fade');
      assert(reveal && $('trust').textContent.includes('10 / 10'), 'Final pose held for 2.5 seconds after winning');
      assert([...$('actions').children].every(button => button.disabled), 'No extra scoring during final pause');
      reveal();
      assert($('finish').open && $('finish').matches(':modal'), 'Modal ending on victory');
      assert($('finish-text').textContent.includes('Маргарита'), 'Named ending');
      assert(d.activeElement === $('finish-title'), 'Focus on completion');
      const card = d.querySelector('.finish-card');
      const reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) {
        assert(parseFloat(w.getComputedStyle(card).animationDelay) >= .6, 'Title follows the scene fade, not an abrupt cut');
        assert(parseFloat(w.getComputedStyle(card).animationDuration) >= 1, 'Slow title reveal');
      }
      // Advance CSS animations in renderer-throttled Review panes.
      for (const animation of d.getAnimations()) animation.finish();
      const rectangle = card.getBoundingClientRect();
      assert(rectangle.top >= -1 && rectangle.bottom <= height + 1, 'Ending card fits viewport even after scrolling down');
      assert(rectangle.left >= -1 && rectangle.right <= width + 1, 'Ending card fits phone width');
      assert(parseFloat(w.getComputedStyle(card).opacity) === 1, 'Ending visible after fade');
      assert(w.getComputedStyle(d.body).overflow === 'hidden', 'No background scrolling');
      assert(parseFloat(w.getComputedStyle($('feedback')).paddingLeft) >= 16, 'Feedback inset from colored border');
      assert(!$('finish-art').hidden, 'Embrace shown in ending');
      const hug = $('finish-hug');
      if (!hug.complete) await new Promise((resolve, reject) => { hug.onload = resolve; hug.onerror = reject; });
      assert(hug.naturalWidth === 520 && hug.naturalHeight === 580, 'Real full-body embrace loaded');
      assert(hug.getAttribute('src').includes('hug-1.webp'), 'Correct coat in ending');
      const artBox = hug.getBoundingClientRect();
      const buttonBox = $('finish-again').getBoundingClientRect();
      assert(artBox.top >= rectangle.top && artBox.bottom <= rectangle.bottom, 'Embrace fits inside completion card');
      assert(buttonBox.bottom <= rectangle.bottom + 1, 'New meeting button remains visible with embrace');
      $('finish-again').click();
      assert(!$('finish').open && $('finish').hidden, 'New meeting closes modal');
      assert(!d.body.classList.contains('finish-open') && !$('setup').hidden, 'Setup and scrolling restored');
      output.push({ width, height, passed: true });
    } finally { frame.remove(); }
  }
  return output;
}

async function testMarchFinalHold() {
  const assert = (value, label) => { if (!value) throw Error(label); };
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;inset:0;width:797px;height:838px;z-index:9999;border:0';
  frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>window.ready=new Promise(resolve=>addEventListener('yilki-ready',resolve,{once:true}));<\/script>`);
  const loaded = new Promise(resolve => { frame.onload = resolve; });
  document.body.append(frame);
  try {
    await loaded;
    const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
    await w.ready;
    $('welcome-start').click(); w.Math.random = () => 0;
    $('horse-name').value = 'Искра'; $('name-form').requestSubmit();
    const click = id => d.querySelector(`#actions [data-action="${id}"]`).click();
    click('sit'); // +2, then seven ordinary actions bring trust to nine.
    for (let turn = 0; turn < 7; turn++) click(turn % 2 ? 'carrot' : 'call');
    const timers = new Map();
    const nativeTimeout = w.setTimeout, nativeClear = w.clearTimeout;
    w.setTimeout = (callback, delay, ...args) => {
      if (delay === 2500) { timers.set(-2500, callback); return -2500; }
      return nativeTimeout.call(w, callback, delay, ...args);
    };
    w.clearTimeout = id => { timers.delete(id); nativeClear.call(w, id); };
    const observer = new w.MutationObserver(() => {
      for (const animation of $('scene').getAnimations({ subtree: true })) animation.finish();
    });
    observer.observe($('scene'), { subtree: true, childList: true });
    const settled = new Promise(resolve => $('scene').addEventListener('yilki-reaction-settled', resolve, { once: true }));
    click('stroke'); // Ninth positive turn: interest, 700 ms pause, approach.
    assert($('trust').textContent.includes('10 / 10'), 'Final accepted contact wins');
    assert($('scene').dataset.reaction === 'pending' && !timers.size, 'Final hold does not start during approach');
    assert(!$('finish').open, 'No modal over final contact');
    await settled;
    assert($('scene').dataset.contact === 'stroke' && timers.size === 1, '2.5 second hold starts after contact settles');
    assert(!$('finish').open, 'Contact remains visible during hold');
    $('change-horse').click();
    assert(!timers.size && !$('finish').open, 'Leaving cancels delayed completion');
    observer.disconnect();
    w.setTimeout = nativeTimeout; w.clearTimeout = nativeClear;
    return { passed: true, afterContact: true, cancelable: true };
  } finally { frame.remove(); }
}
