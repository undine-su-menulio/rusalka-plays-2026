/* Isolated fixtures: do not change the player's saved history. */
async function testFebruaryInteriors() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const results = [];
  for (const reduce of [false, true]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;inset:0;width:1024px;height:720px;border:0';
    const setup = `
      Object.defineProperty(window,'localStorage',{value:{getItem:()=>null,setItem:()=>{}}});
      const media=matchMedia.bind(window);
      window.matchMedia=query=>query.includes('prefers-reduced-motion')?{matches:${reduce},addEventListener:()=>{}}:media(query);
      window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));
    `;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    const loaded = new Promise(resolve => frame.onload = resolve);
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready; await d.fonts.ready;
      assert(w.FEBRUARY_INTERIORS.length === 6, 'All six supplied interiors are available');
      for (let destination = 0; destination < w.FEBRUARY_INTERIORS.length; destination++) {
        const interior = w.FEBRUARY_INTERIORS[destination];
        for (const kind of ['harm', 'secular-ethical', 'gospel-oriented']) {
          // Destination selection remains identical for opposite answer sequences.
          w.Math.random = () => (destination + .1) / w.FEBRUARY_INTERIORS.length;
          $('start').click();
          const background = $('interior-background');
          assert(background.style.backgroundImage.includes(interior.src), 'Independent destination selection');
          assert($('game-shell').classList.contains('motion-off') === reduce, 'Device motion preference respected');
          assert(!$('cold-background') && !$('warm-background'), 'No obsolete weather scenery');
          assert(Number(w.getComputedStyle($('effects')).zIndex) < Number(w.getComputedStyle($('character')).zIndex), 'Ambient light stays behind the character');
          if (reduce) assert($('motion-toggle').disabled, 'Device reduction cannot be overridden');
          else {
            const pan = background.getAnimations().find(item => item.animationName === 'room-pan');
            if (pan) {
              assert(pan.effect.getTiming().duration === 240000, 'One-way pan takes four minutes');
              pan.pause(); pan.currentTime = 0;
              const left = w.getComputedStyle(background).backgroundPositionX;
              pan.currentTime = 240000;
              const right = w.getComputedStyle(background).backgroundPositionX;
              assert(left !== right, 'Background actually pans horizontally');
              pan.currentTime = 480000;
              assert(w.getComputedStyle(background).backgroundPositionX === left, 'Pan returns smoothly to its start');
              pan.play();
            }
            $('pause').click();
            assert(background.style.animationPlayState === 'paused', 'Pause stops background');
            $('resume').click();
            assert(background.style.animationPlayState === 'running', 'Resume continues background');
          }
          for (let index = 0; index < 5; index++) {
            const plain = value => value.replace(/\u00a0/g, ' ');
            const card = w.FEBRUARY_DATA.cards.find(item => item.title === plain($('story-title').textContent));
            if (!$('read-answers').hidden) $('read-answers').click();
            const answer = card.answers.find(item => item.kind === kind);
            const button = [...$('answers').children].find(item => plain(item.querySelector('span').textContent) === answer.text);
            assert(button, 'Requested answer exists');
            button.click();
            assert(Number(background.style.opacity) === (index + 1) / 5, 'Reveal follows progress, not moral scoring');
            assert(Number($('candle-light').style.opacity) === (index + 1) / 5, 'Ambient light follows progress for every answer type');
            assert(!/холод|снег|тепл/i.test($('scene-caption').textContent + $('climate-status').textContent), 'Captions never classify answers as temperature');
            let pages = 0;
            while ($('next').textContent === 'Продолжить →') { assert(++pages < 100, 'Pagination terminates'); $('next').click(); }
            $('next').click();
          }
          assert($('arrival-image').getAttribute('src') === interior.src, 'Same final apartment for all answer types');
          assert($('arrival-title').textContent.replace(/\u00a0/g, ' ') === interior.title, 'Matching individual welcome');
          assert(background.style.animationPlayState === 'paused', 'Final stops hidden movement');
          $('home').click();
        }
      }
      results.push({ reducedMotion: reduce, interiors: w.FEBRUARY_INTERIORS.length, answerSequences: w.FEBRUARY_INTERIORS.length * 3, passed: true });
    } finally { frame.remove(); }
  }
  return results;
}
window.testFebruaryInteriors = testFebruaryInteriors;
