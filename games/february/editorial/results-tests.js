/* Isolated fixtures: never read or write the player's saved history. */
async function testFebruaryResults() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const results = [];
  for (const [width, height] of [[320,568], [375,667], [797,838], [1024,600], [1280,720]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;border:0`;
    const setup = `Object.defineProperty(window,'localStorage',{value:{getItem:()=>null,setItem:()=>{}}});window.ready=new Promise(r=>addEventListener('february-ready',r,{once:true}));`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    const loaded = new Promise(resolve => frame.onload = resolve);
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready; await d.fonts.ready;
      const cards = w.FEBRUARY_DATA.cards;
      assert(cards.every(c => c.gospel.context && c.gospel.label.startsWith('Евангелие от ')), 'Full references and contexts');
      const pool = [cards[8], cards[21], cards[37], cards[52], cards[95]];
      const fixture = pool.map(card => ({ id: card.id, kind: 'harm', text: card.answers.find(a => a.kind === 'harm').text }));
      const profile = w.FebruaryResults.summarize(fixture, pool);
      assert(profile.axes[1].find(a => a.id === 'control').count === 2, 'Explicit control, not all recognition');
      assert(profile.stories[2].patterns.length === 0, 'No invented motive in 038');
      assert(profile.stories[3].patterns.length === 0, 'Claimed care not counted in 053');
      for (let sequence = 0; sequence < 243; sequence++) {
        let value = sequence;
        const answers = pool.map(card => {
          const answer = card.answers[value % 3]; value = Math.floor(value / 3);
          return { id: card.id, kind: answer.kind, text: answer.text };
        });
        const summary = w.FebruaryResults.summarize(answers, pool);
        assert(summary.axes.flat().every(axis => axis.count >= 0 && axis.count <= axis.opportunities && axis.opportunities <= 5), 'Count and opportunity bounds');
      }
      $('start').click();
      const destination = $('interior-background').style.backgroundImage;
      assert(destination.includes('apartment-'), 'A supplied interior is selected');
      assert(Number($('interior-background').style.opacity) === 0, 'Interior begins on white');
      assert(w.getComputedStyle($('interior-background')).animationName === 'room-pan' || w.matchMedia('(prefers-reduced-motion: reduce)').matches, 'Slow room pan enabled');
      $('motion-toggle').click();
      assert(w.getComputedStyle($('interior-background')).animationName === 'none', 'Motion toggle stops background movement');
      $('motion-toggle').click();
      $('pause').click();
      assert($('interior-background').style.animationPlayState === 'paused', 'Pause freezes room movement');
      $('resume').click();
      for (let story = 0; story < 5; story++) {
        if (!$('read-answers').hidden) $('read-answers').click();
        $('answers').firstElementChild.click();
        assert(Number($('interior-background').style.opacity) === (story + 1) / 5, 'Gradual interior reveal');
        assert($('interior-background').style.backgroundImage === destination, 'Destination stays the same throughout the round');
        let count = 0;
        while ($('next').textContent === 'Продолжить →') { assert(++count < 100, 'Pagination terminates'); $('next').click(); }
        $('next').click();
      }
      assert(!$('finish-panel').hidden, 'Real five-story finish');
      const arrival = $('arrival-image');
      if (!arrival.complete) await new Promise((resolve, reject) => { arrival.onload = resolve; arrival.onerror = reject; });
      assert(arrival.naturalWidth > 0, 'Final image is loaded');
      assert(destination.includes(arrival.getAttribute('src')), 'Final shows the same apartment');
      assert(w.FEBRUARY_INTERIORS.some(item => item.title === $('arrival-title').textContent.replace(/\u00a0/g, ' ')), 'Individual welcome for the interior');
      const photo = arrival.getBoundingClientRect();
      assert(Math.abs(photo.width / photo.height - arrival.naturalWidth / arrival.naturalHeight) < .01, 'Whole image retains its proportions without cropping');
      assert(w.getComputedStyle($('scene')).display === 'none', 'Final photograph is not covered by character or weather');
      assert($('interior-background').style.animationPlayState === 'paused', 'No hidden background animation in final');
      assert($('finish-title').textContent.replace(/\u00a0/g, ' ') === 'Что для вас значимо', 'New final title');
      const panelRect = $('finish-panel').getBoundingClientRect();
      const center = panelRect.left + panelRect.width / 2;
      for (const node of d.querySelectorAll('.result-paper, .result-paper > *')) {
        const rect = node.getBoundingClientRect();
        assert(Math.abs(rect.left + rect.width / 2 - center) < 1, 'Whole final header is centered in the panel');
        assert(w.getComputedStyle(node).textAlign === 'center', 'Header text is centered');
      }
      assert(d.querySelector('.finish-note').textContent.replace(/\u00a0/g, ' ').includes('Ноль не означает, что ценность вам в принципе не важна.'), 'Exact zero caveat');
      for (const node of d.querySelectorAll('.result-values')) {
        const names = node.textContent.split(':')[1].trim();
        assert(names === names.toLocaleLowerCase('ru'), 'Lowercase values after the colon');
      }
      assert(w.getComputedStyle($('gospel-context'), '::before').content.includes('Контекст.'), 'Plain period after context');
      assert(!d.getElementById('result-next') && !d.getElementById('result-back'), 'No result slider');
      assert(d.querySelectorAll('.radar-card').length === 2, 'Both radars present');
      assert(d.querySelectorAll('.result-decisions > li').length === 5, 'Five answers in one list');
      assert(!/[ \t]—/.test($('finish-panel').textContent), 'Final report binds em dashes to previous words');
      assert(!/Встречалось|Встречается|Основания решения/.test($('finish-panel').textContent), 'No opportunity legend or old wording');
      const chartRects = [...d.querySelectorAll('.radar-card')].map(node => node.getBoundingClientRect());
      if (width >= 900) {
        assert(Math.abs(chartRects[0].top - chartRects[1].top) < 1, 'Radars side by side');
        assert(chartRects[0].right < chartRects[1].left, 'Cards have a clear gutter');
      } else {
        assert(chartRects[1].top >= chartRects[0].bottom, 'Narrow screen stacks both visible radars');
      }
      for (const svg of d.querySelectorAll('.radar-art svg')) {
        const labels = [...svg.querySelectorAll('text')];
        assert(labels.length >= 6 && labels.every(node => !/^\d+$/.test(node.textContent)), 'Value names at vertices, no footnote digits');
        const boxes = labels.map(node => node.getBBox());
        for (const box of boxes) {
          assert(box.x >= 0 && box.x + box.width <= svg.viewBox.baseVal.width, 'Labels stay inside chart');
          assert(box.y >= 0 && box.y + box.height <= 400, 'Labels stay inside chart vertically');
        }
        boxes.forEach((a, index) => boxes.slice(index + 1).forEach(b => {
          assert(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, 'Value labels do not overlap');
        }));
      }
      assert(d.documentElement.scrollWidth <= width + 1, 'No horizontal overflow');
      assert(d.body.classList.contains('showing-results'), 'Only results enable document scrolling');
      const last = d.querySelector('.result-decisions > li:last-child');
      last.scrollIntoView();
      assert(last.getBoundingClientRect().bottom <= height + 1, 'Last answer is reachable without nested clipping');
      // Exercise actual canvas+SVG export, intercept only the download link.
      let blob = null;
      const originalURL = w.URL.createObjectURL.bind(w.URL);
      w.URL.createObjectURL = value => { if (value.type === 'image/png') blob = value; return originalURL(value); };
      w.HTMLAnchorElement.prototype.click = function () {};
      // Emulate the runtime fetch restriction of file://. Export must use only
      // packaged data URLs, including its font and the apartment photograph.
      w.fetch = () => Promise.reject(new Error('Runtime fetch unavailable'));
      const exported = new Promise((resolve, reject) => {
        const observer = new w.MutationObserver(() => {
          const text = $('download-status').textContent.replace(/\u00a0/g, ' ');
          if (text.startsWith('Картинка подготовлена')) { observer.disconnect(); resolve(); }
          if (text.startsWith('Не удалось')) { observer.disconnect(); reject(new Error(text)); }
        });
        observer.observe($('download-status'), { childList: true, subtree: true });
      });
      $('download-result').click(); await exported;
      assert(blob && blob.size > 10000, 'Real nonempty PNG export');
      const image = await w.createImageBitmap(blob);
      assert(image.width === 1800 && image.height > 1500 && image.height < 6000, 'PNG dimensions and no crop');
      $('home').click();
      assert(!d.body.classList.contains('showing-results'), 'Home restores normal viewport layout');
      results.push({ width, height, radars: 2, answers: 5, sequences: 243, png: [image.width, image.height, blob.size], passed: true });
    } finally { frame.remove(); }
  }
  return results;
}
window.testFebruaryResults = testFebruaryResults;
