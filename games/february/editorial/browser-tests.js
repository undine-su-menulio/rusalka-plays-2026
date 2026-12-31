/* Run await testFebruary() in the February page console after loading this file. */
async function testFebruary() {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const plain = text => text.replace(/\u00a0/g, ' ');
  const results = [];
  const source = await (await fetch('index.html')).text();
  const root = new URL('./', location.href).href;
  const sizes = [[320,568,1],[375,667,2],[390,844,3],[600,800,1],[768,1024,2],
    [800,838,1],[1024,600,1.25],[1280,720,1],[1366,768,1.5],[1920,1080,2],[844,390,3],[667,375,2]];

  function seedRandom(seed) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }

  async function fixture(width, height, dpr, reduce = false) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;border:0;z-index:9999;background:white`;
    const prelude = `
      window.__errors=[];addEventListener('error',e=>__errors.push(e.message));
      addEventListener('unhandledrejection',e=>__errors.push(String(e.reason)));
      Object.defineProperty(window,'devicePixelRatio',{configurable:true,value:${dpr}});
      const memory=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}});
      window.__media={matches:${reduce},addEventListener:(event,fn)=>{window.__mediaListener=fn}};
      const originalMedia=matchMedia.bind(window);window.matchMedia=q=>q.includes('prefers-reduced-motion')?window.__media:originalMedia(q);
      window.__frames=new Map();window.__frameId=0;
      window.requestAnimationFrame=fn=>{const id=++window.__frameId;window.__frames.set(id,fn);return id};
      window.cancelAnimationFrame=id=>window.__frames.delete(id);
      window.__tick=time=>{const frames=[...window.__frames.values()];window.__frames.clear();frames.forEach(fn=>fn(time))};
      window.__ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));
    `;
    frame.srcdoc = source.replace('<head>', `<head><base href="${root}"><script>${prelude}<\/script>`);
    const loaded = new Promise(resolve => frame.onload = resolve);
    document.body.append(frame);
    await loaded;
    await frame.contentWindow.__ready;
    await frame.contentDocument.fonts.ready;
    return frame;
  }

  function helpers(frame, width) {
    const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
    const card = () => w.FEBRUARY_DATA.cards.find(item => item.title === plain($('story-title').textContent));
    const choose = kind => {
      if (!$('read-answers').hidden) $('read-answers').click();
      const answer = card().answers.find(item => item.kind === kind);
      const button = [...$('answers').children].find(item => plain(item.querySelector('span').textContent) === answer.text);
      assert(button, 'Requested answer exists after shuffling');
      button.click();
    };
    const climate = (total) => {
      assert(Number($('cold-background').style.opacity) === Math.max(0, -total / 5), 'Correct cold opacity');
      assert(Number($('warm-background').style.opacity) === Math.max(0, total / 5), 'Correct warm opacity');
      assert(!(Number($('cold-background').style.opacity) && Number($('warm-background').style.opacity)), 'Only one target background');
    };
    const layout = () => {
      assert(d.documentElement.scrollWidth <= width + 1, `No horizontal overflow at ${width}`);
      for (const element of d.querySelectorAll('button,p,h1,h2,blockquote,.role,.chapter')) {
        if (element.classList.contains('sr-only')) continue;
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        assert(box.left >= -1 && box.right <= width + 1, `Element in bounds at ${width}: ${element.id || element.className} (${box.left}, ${box.right})`);
        assert(element.scrollWidth <= element.clientWidth + 1, `Unclipped text: ${element.id || element.className}`);
        assert(element.scrollHeight <= element.clientHeight + 1, `No vertical text clipping: ${element.id || element.className}`);
      }
    };
    const advance = (verify = false) => {
      const current = card(), quote = [], comment = [];
      let pages = 0;
      do {
        assert(++pages < 50, 'Reflection pagination terminates');
        if (!$('gospel-block').hidden) quote.push($('gospel-text').textContent);
        if (!$('comment').hidden) comment.push($('comment').textContent);
        if (verify) layout();
        const more = $('next').textContent === 'Продолжить →';
        $('next').click();
        if (!more) break;
      } while (true);
      if (verify) {
        assert(plain(quote.join(' ')) === current.gospel.text, 'Complete quotation across pages');
        assert(plain(comment.join(' ')) === current.comment, 'Complete commentary across pages');
      }
    };
    return { w, d, $, card, choose, climate, layout, advance };
  }

  for (const [width, height, dpr] of sizes) {
    const frame = await fixture(width, height, dpr);
    try {
      const { w, d, $, card, choose, climate, layout, advance } = helpers(frame, width);
      assert(!$('start').disabled, 'All art preloaded');
      layout();
      $('start').click();
      climate(0);
      assert(w.__frames.size === 0, 'No weather in initial white scene');
      layout();
      const firstCard = card();
      const firstRole = $('role').textContent;
      assert(plain(firstRole) === (firstCard.player_role || firstCard.audience), 'Player role identified');
      assert($('character').getAttribute('src') === w.FEBRUARY_DATA.sprites[firstCard.character_id].src, 'Correct sprite');
      $('skip').click();
      assert(card().id !== firstCard.id && card().theme === firstCard.theme, 'Skip changes story, preserving theme');
      climate(0);
      $('pause').click();
      assert(!$('pause-overlay').hidden && $('play-screen').inert, 'Modal pause and inert play area');
      const titleBefore = $('story-title').textContent;
      d.dispatchEvent(new w.KeyboardEvent('keydown', { key:'1', bubbles:true }));
      assert($('reflection').hidden && $('story-title').textContent === titleBefore, 'No answers during pause');
      $('resume').click();
      const themes = new Set(), ids = new Set(), sprites = new Set();
      const sequence = ['gospel-oriented','gospel-oriented','harm','secular-ethical','gospel-oriented'];
      let total = 0;
      for (let index = 0; index < 5; index++) {
        const current = card();
        themes.add(current.theme); ids.add(current.id); sprites.add(current.character_id);
        layout();
        const kind = sequence[index];
        choose(kind);
        total += w.FebruaryEngine.VALUES[kind];
        climate(total);
        assert(!$('reflection').hidden && $('decision-deck').hidden, 'Reflection follows every answer');
        assert(plain($('gospel-reference').textContent) === current.gospel.label, 'Correct Gospel reference');
        assert(!d.querySelector('.answer[data-kind]'), 'No answer classification exposed in DOM labels');
        layout();
        $('pause').click();
        assert(w.__frames.size === 0, 'Animation stopped during pause');
        $('resume').click();
        advance(true);
      }
      assert(themes.size === 5 && ids.size === 5, 'Five different themes and cards');
      assert(sprites.size >= 3, 'Visual variety');
      assert($('finish-title').textContent === 'Тепло возвращается', 'Mixed round final');
      layout();
      $('again').click();
      climate(0);
      assert(w.__frames.size === 0, 'New round resets particle intensity');
      const firstAnswer = $('answers').children[0];
      const kind = card().answers.find(item => item.text === plain(firstAnswer.querySelector('span').textContent)).kind;
      if (!$('read-answers').hidden) $('read-answers').click();
      firstAnswer.click(); firstAnswer.click();
      climate(w.FebruaryEngine.VALUES[kind]);
      assert($('progress-dots').querySelectorAll('.done').length === 1, 'Double clicks count once');
      $('motion-toggle').click();
      assert($('game-shell').classList.contains('motion-off') && w.__frames.size === 0, 'Motion toggle stops animation');
      $('pause').click(); $('pause-home').click();
      assert(!$('welcome-screen').hidden && $('play-screen').hidden, 'Return home');
      assert(w.__errors.length === 0, `No runtime errors: ${w.__errors.join(', ')}`);
      results.push({ width, height, dpr, passed:true });
    } finally { frame.remove(); }
  }

  const frame = await fixture(1280, 900, 2);
  try {
    const { w, $, card, choose, climate, advance } = helpers(frame, 1280);
    const engine = w.FebruaryEngine;
    const kinds = ['harm','secular-ethical','gospel-oriented'];
    const random = seedRandom(4821);
    const permutations = new Set();
    const positions = [0,0,0];
    const allCards = new Set();
    for (let iteration = 0; iteration < 6000; iteration++) {
      const shuffled = engine.shuffle(kinds, random);
      permutations.add(shuffled.join(','));
      positions[shuffled.indexOf('gospel-oriented')]++;
      const round = engine.chooseRound(w.FEBRUARY_DATA.cards, [], random);
      assert(new Set(round.map(item => item.theme)).size === 5, 'Unique sampled themes');
      round.forEach(item => allCards.add(item.id));
    }
    assert(permutations.size === 6 && positions.every(count => count > 1750 && count < 2250), 'All six answer orders, balanced positions');
    assert(allCards.size === 100, 'All cards can be sampled');
    const actualOrders = new Set();
    for (let variant = 0; variant < 243; variant++) {
      $('start').click();
      let code = variant, total = 0;
      for (let index = 0; index < 5; index++) {
        const current = card();
        actualOrders.add([...$('answers').children].map(button => current.answers.find(item => item.text === plain(button.querySelector('span').textContent)).kind).join(','));
        const kind = kinds[code % 3]; code = Math.floor(code / 3);
        total += engine.VALUES[kind];
        choose(kind); climate(total); advance();
      }
      assert(plain($('finish-title').textContent) === engine.outcome(total).title, `Final for combination ${variant}`);
      $('home').click();
    }
    assert(actualOrders.size === 6, 'All six shuffles occur in actual UI');
    results.push({ exhaustiveRounds:243, actualOrders:actualOrders.size, sampledRounds:6000, allCards:allCards.size, positions });
    // Exercise the real Canvas renderer with deterministic frame advancement.
    $('start').click(); choose('harm');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    w.__tick(0); w.__tick(100); w.__tick(200);
    assert($('effects').width > 0 && $('effects').height > 0, 'HiDPI Canvas allocated');
    advance(); choose('gospel-oriented');
    for (let index = 0; index < 100; index++) w.__tick(300 + index * 50);
    climate(0);
    assert(w.__frames.size === 0, 'Particles settle to zero after cancellation');
    assert(w.__errors.length === 0, `No exhaustive-test runtime errors: ${w.__errors.join(', ')}`);
  } finally { frame.remove(); }

  const reduced = await fixture(390, 844, 3, true);
  try {
    const { w, $, choose } = helpers(reduced, 390);
    $('start').click(); choose('gospel-oriented');
    assert($('game-shell').classList.contains('motion-off'), 'Reduced-motion honored');
    assert(w.__frames.size === 0, 'No Canvas animation in reduced-motion mode');
    assert(Number($('warm-background').style.opacity) === .2, 'Static scene changes preserved');
    assert($('motion-toggle').disabled, 'System motion preference takes priority');
    results.push({ reducedMotion:true, passed:true });
  } finally { reduced.remove(); }
  return results;
}
window.testFebruary = testFebruary;
